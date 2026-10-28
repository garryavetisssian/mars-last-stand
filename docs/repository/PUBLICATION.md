# Publication status

No open-source license is selected or granted by this preparation. No public release is authorized.

Before any push, review the staged tree for secrets, personal identifiers, local paths and oversized binaries. Unresolved asset rights are not cleared by making a repository private.

Before public publication:

1. Establish redistribution and commercial-use rights for supplied models, textures, concepts, music, generated audio and derivative gameplay media. Record source/license evidence per asset.
2. Restore only cleared assets, choose appropriate Git LFS/external hosting for large permitted binaries, and verify a clean clone with the authorized bundle.
3. Authorize a source-code license, if desired; resolve third-party attribution requirements.
4. Replace the pending portfolio URL and add cleared real screenshots/videos.
5. Repeat tests, type check, build, privacy/secret/binary audit and long-session gameplay/performance checks.
6. Explicitly approve public visibility. Never force-push or overwrite existing remote history.

GitHub creation is conditional on authenticated access. With GitHub CLI installed and authorized to create private repositories, the owner can run:

```sh
gh auth login
gh auth status
gh repo create mars-last-stand --private --source=. --remote=origin --push
```

Check for an existing matching repository and remote first. These commands are instructions, not evidence that a remote exists. Do not place a token in a tracked file or share it in chat.
