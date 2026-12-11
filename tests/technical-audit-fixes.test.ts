import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, access, rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import * as T from 'three';
import {AudioBus} from '../src/audio.ts';
import {CameraOcclusion} from '../src/cameraOcclusion.ts';
import {optimizeDist} from '../scripts/optimize-dist.mjs';

test('AudioBus ramp falls back safely when cancelAndHoldAtTime is missing (Firefox compatibility)', async () => {
  class FirefoxParam {
    value = 1;
    calls: unknown[][] = [];
    cancelScheduledValues(t: number) { this.calls.push(['cancel', t]); }
    setValueAtTime(v: number, t: number) { this.value = v; this.calls.push(['set', v, t]); }
    linearRampToValueAtTime(v: number, t: number) { this.value = v; this.calls.push(['linear', v, t]); }
    setValueCurveAtTime(v: Float32Array, t: number, d: number) { this.calls.push(['curve', v.length, t, d]); }
  }
  class Node {
    gain = new FirefoxParam();
    threshold = new FirefoxParam();
    knee = new FirefoxParam();
    ratio = new FirefoxParam();
    attack = new FirefoxParam();
    release = new FirefoxParam();
    playbackRate = new FirefoxParam();
    positionX = new FirefoxParam();
    positionY = new FirefoxParam();
    positionZ = new FirefoxParam();
    connect() {}
    disconnect() {}
    start() {}
    stop() {}
  }
  class FirefoxContext {
    currentTime = 2;
    state = 'running';
    destination = new Node();
    listener: Record<string, FirefoxParam> = Object.fromEntries(
      ['positionX','positionY','positionZ','forwardX','forwardY','forwardZ','upX','upY','upZ'].map(k => [k, new FirefoxParam()])
    );
    createGain() { return new Node(); }
    createWaveShaper() { return new Node(); }
    createDynamicsCompressor() { return new Node(); }
    createAnalyser() { return Object.assign(new Node(), { fftSize: 512, getFloatTimeDomainData: (buf: Float32Array) => buf.fill(0.05) }); }
    createBufferSource() { return new Node(); }
    createPanner() { return new Node(); }
    async resume() {}
    async decodeAudioData() { return { duration: 120 }; }
  }

  const prevWindow = (globalThis as any).window;
  const prevStorage = (globalThis as any).localStorage;
  const prevAudio = (globalThis as any).AudioContext;
  try {
    (globalThis as any).window = { setInterval: () => 1 };
    (globalThis as any).localStorage = { getItem: () => null, setItem: () => {} };
    (globalThis as any).AudioContext = FirefoxContext;
    const bus = new AudioBus();
    await bus.resume();
    bus.setVolume('sfx', 0.4);
    bus.setMuted(true);
    bus.setMuted(false);
    assert.equal(bus.volumes.sfx, 0.4);
    assert.equal(bus.errors.length, 0);
  } finally {
    (globalThis as any).window = prevWindow;
    (globalThis as any).localStorage = prevStorage;
    (globalThis as any).AudioContext = prevAudio;
  }
});

test('CameraOcclusion restores original shared material and disposes cloned materials on recovery and removal', () => {
  const group = new T.Group();
  const shared = new T.MeshStandardMaterial();
  const a = new T.Mesh(new T.BoxGeometry(3, 3, 1), shared);
  a.position.set(0, 1.5, 3);
  group.add(a);

  const arena = { group, revision: 0 };
  const camera = new T.PerspectiveCamera();
  camera.position.set(0, 2, 10);
  const occlusion = new CameraOcclusion();

  // Occlude mesh -> clones material
  for (let i = 0; i < 60; i++) occlusion.update(arena as never, camera, new T.Vector3(0, 0, 0), 1 / 60);
  const cloned = a.material as T.Material;
  assert.notEqual(cloned, shared);
  let disposed = 0;
  const origDispose = cloned.dispose.bind(cloned);
  cloned.dispose = () => { disposed++; origDispose(); };

  // Move player away -> returns to opacity 1, restores original shared material, and disposes clone
  for (let i = 0; i < 120; i++) occlusion.update(arena as never, camera, new T.Vector3(20, 0, 0), 1 / 60);
  assert.equal(a.material, shared);
  assert.equal(disposed, 1);

  // Occlude again, then remove mesh on revision change -> must still dispose cloned material
  for (let i = 0; i < 60; i++) occlusion.update(arena as never, camera, new T.Vector3(0, 0, 0), 1 / 60);
  const cloned2 = a.material as T.Material;
  assert.notEqual(cloned2, shared);
  let disposed2 = 0;
  const origDispose2 = cloned2.dispose.bind(cloned2);
  cloned2.dispose = () => { disposed2++; origDispose2(); };
  group.remove(a);
  arena.revision++;
  occlusion.update(arena as never, camera, new T.Vector3(0, 0, 0), 0.1);
  assert.equal(disposed2, 1);
  assert.equal(a.material, shared);
});

test('optimizeDist prunes unreferenced legacy audio and .DS_Store while keeping all manifest-referenced files', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'mars-opt-dist-'));
  try {
    const audioDir = path.join(tmp, 'assets', 'audio');
    await mkdir(path.join(audioDir, 'cinematic-elevenlabs-2026-10-26'), { recursive: true });
    await mkdir(path.join(audioDir, 'warfare-2026-10-26'), { recursive: true });
    await mkdir(path.join(audioDir, 'music'), { recursive: true });
    const manifest = {
      events: { 'weapon.AR01.fire': { files: ['/assets/audio/cinematic-elevenlabs-2026-10-26/ar01.wav'] } },
      music: { menu: { source: '/assets/audio/music/main_menu.mp3' } },
    };
    await writeFile(path.join(audioDir, 'manifest.json'), JSON.stringify(manifest));
    await writeFile(path.join(audioDir, 'inventory.json'), '[]');
    await writeFile(path.join(audioDir, 'cinematic-elevenlabs-2026-10-26', 'ar01.wav'), 'RIFFxxxx');
    await writeFile(path.join(audioDir, 'music', 'main_menu.mp3'), 'ID3xxxx');
    await writeFile(path.join(audioDir, 'warfare-2026-10-26', 'unused_legacy.wav'), 'legacy-unused-bytes');
    await writeFile(path.join(tmp, 'assets', '.DS_Store'), 'junk');

    const res = await optimizeDist(tmp, { compressAudio: false });
    assert.equal(res.removedJunk, 1);
    assert.equal(res.removedUnusedAudio, 1);
    assert.ok(res.bytesRemoved > 0);

    // Referenced files must remain intact
    await access(path.join(audioDir, 'cinematic-elevenlabs-2026-10-26', 'ar01.wav'));
    await access(path.join(audioDir, 'music', 'main_menu.mp3'));
    await access(path.join(audioDir, 'manifest.json'));

    // Unreferenced file & .DS_Store must be gone
    await assert.rejects(() => access(path.join(audioDir, 'warfare-2026-10-26', 'unused_legacy.wav')));
    await assert.rejects(() => access(path.join(tmp, 'assets', '.DS_Store')));
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});
