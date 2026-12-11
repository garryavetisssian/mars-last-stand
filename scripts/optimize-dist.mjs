#!/usr/bin/env node
/**
 * Non-destructive dist/ delivery size optimizer for MARS: LAST STAND.
 * Never modifies original files under public/.
 *
 * Usage:
 *   node scripts/optimize-dist.mjs                  # Prune unreferenced audio & .DS_Store from dist/
 *   node scripts/optimize-dist.mjs --compress-audio # Also transcode active WAV SFX in dist/ to Opus (.ogg) via ffmpeg
 */
import {readdir, readFile, stat, unlink, writeFile, rmdir} from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const AUDIO_DIR = path.join(DIST, 'assets', 'audio');
const MANIFEST_PATH = path.join(AUDIO_DIR, 'manifest.json');

async function walk(dir) {
  let entries;
  try {
    entries = await readdir(dir, {withFileTypes: true});
  } catch {
    return [];
  }
  const out = [];
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(full)));
    else out.push(full);
  }
  return out;
}

async function removeEmptyDirs(dir) {
  let entries;
  try {
    entries = await readdir(dir, {withFileTypes: true});
  } catch {
    return;
  }
  for (const e of entries) {
    if (e.isDirectory()) await removeEmptyDirs(path.join(dir, e.name));
  }
  const remaining = await readdir(dir);
  if (remaining.length === 0) await rmdir(dir).catch(() => {});
}

export async function optimizeDist(distDir = DIST, {compressAudio = false} = {}) {
  const summary = {
    removedJunk: 0,
    removedUnusedAudio: 0,
    bytesRemoved: 0,
    audioTranscoded: 0,
    audioBytesSaved: 0,
  };

  // 1. Remove OS junk files (.DS_Store) from dist/
  const allDistFiles = await walk(distDir);
  for (const file of allDistFiles) {
    if (path.basename(file) === '.DS_Store') {
      const info = await stat(file);
      await unlink(file);
      summary.removedJunk++;
      summary.bytesRemoved += info.size;
    }
  }

  // 2. Prune unreferenced audio files from dist/assets/audio/ using manifest.json
  const audioDir = path.join(distDir, 'assets', 'audio');
  const manifestPath = path.join(audioDir, 'manifest.json');
  let manifest;
  try {
    manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  } catch {
    return summary;
  }

  const referenced = new Set(['manifest.json', 'inventory.json']);
  for (const def of Object.values(manifest.events ?? {})) {
    for (const url of def.files ?? []) {
      referenced.add(url.replace(/^\/assets\/audio\//, ''));
    }
  }
  for (const def of Object.values(manifest.music ?? {})) {
    if (def.source) referenced.add(def.source.replace(/^\/assets\/audio\//, ''));
  }

  const audioFiles = await walk(audioDir);
  for (const file of audioFiles) {
    const rel = path.relative(audioDir, file).split(path.sep).join('/');
    if (!referenced.has(rel)) {
      const info = await stat(file);
      await unlink(file);
      summary.removedUnusedAudio++;
      summary.bytesRemoved += info.size;
    }
  }

  // 3. Optional build-time WAV -> Opus (.ogg) transcoding for dist/ only (originals untouched in public/)
  if (compressAudio) {
    let hasFfmpeg = true;
    try {
      execFileSync('ffmpeg', ['-version'], {stdio: 'ignore'});
    } catch {
      hasFfmpeg = false;
    }
    if (hasFfmpeg) {
      const converted = new Map();
      for (const def of Object.values(manifest.events ?? {})) {
        const nextFiles = [];
        for (const url of def.files ?? []) {
          if (!url.toLowerCase().endsWith('.wav')) {
            nextFiles.push(url);
            continue;
          }
          if (converted.has(url)) {
            nextFiles.push(converted.get(url));
            continue;
          }
          const rel = url.replace(/^\/assets\/audio\//, '');
          const srcFile = path.join(audioDir, rel);
          const dstUrl = url.replace(/\.wav$/i, '.ogg');
          const dstFile = srcFile.replace(/\.wav$/i, '.ogg');
          try {
            const before = (await stat(srcFile)).size;
            execFileSync(
              'ffmpeg',
              ['-y', '-loglevel', 'error', '-i', srcFile, '-c:a', 'libopus', '-b:a', '96k', '-ac', '1', dstFile],
              {stdio: 'ignore'},
            );
            const after = (await stat(dstFile)).size;
            if (after > 0 && after < before) {
              await unlink(srcFile);
              converted.set(url, dstUrl);
              nextFiles.push(dstUrl);
              summary.audioTranscoded++;
              summary.audioBytesSaved += before - after;
            } else {
              await unlink(dstFile).catch(() => {});
              nextFiles.push(url);
            }
          } catch {
            nextFiles.push(url);
          }
        }
        def.files = nextFiles;
      }
      if (summary.audioTranscoded > 0) {
        await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
      }
    }
  }

  await removeEmptyDirs(audioDir);
  return summary;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const compressAudio = process.argv.includes('--compress-audio');
  const result = await optimizeDist(DIST, {compressAudio});
  console.log('dist/ optimization summary:', JSON.stringify(result));
}
