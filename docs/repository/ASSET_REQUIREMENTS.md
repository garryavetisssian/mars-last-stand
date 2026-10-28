# Required local assets

The full runtime bundle remains preserved locally under `public/assets/`. Model/image/audio binaries are withheld from Git until redistribution rights are established. This does not delete or replace them.

`asset-inventory.json` records the required relative filenames, byte sizes and SHA-256 hashes at repository preparation. Restore those paths from an authorized backup before running the complete game or asset-dependent tests. `public/assets/environment-index.json` and the audio JSON metadata are retained in Git; they reference binaries which must be restored separately. No external asset download location or new permission is implied.

Main groups: `models/characters/`, `models/bosses/`, environmental and weapon GLBs, `audio/`, UI imagery and textures. Legacy/backup files in the local tree are inventory entries, not recommendations to load duplicate assets.

Do not substitute placeholder actors and call a source-only clone visually complete. The original local game still has its full asset tree.
