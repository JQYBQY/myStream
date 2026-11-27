# How upstream sync works

The sync engine is `tools/mystream_sync.py`. It reads `tools/manifest.json`,
which lists one component per upstream repository with the directory it
vendors into. A scheduled GitHub Actions job (`.github/workflows/sync.yml`)
runs it once an hour. You can also run it from the Actions tab, or locally:

```sh
python3 tools/mystream_sync.py status     # show recorded and pending SHAs
python3 tools/mystream_sync.py sync       # merge pending upstream commits
python3 tools/mystream_sync.py sync --only punktfunk
python3 tools/mystream_sync.py sync --dry-run
python3 tools/mystream_sync.py export-patches --out patches
```

## The merge model

For every component the engine stores the upstream commit SHA it last
vendored. On each run it asks the Gitea API for the current branch head.
When the head moved, it fetches the upstream branch and runs:

```sh
git merge --no-ff --no-commit -X subtree=<directory> <upstream-sha>
```

The subtree strategy turns the upstream tree into a three-way merge against
the snapshot already vendored under that directory. Our feature commits are
ordinary commits on top, so they stay in place and every upstream change
merges around them.

## The three merge outcomes

1. **Clean merge.** The engine records the new SHA in the manifest and
   pushes `main`. When the `punktfunk` component merged, it dispatches the
   `build-ios` and `build-macos` workflows.
2. **Conflicts.** The engine commits the conflicted merge (with conflict
   markers) to a `sync/<dir>-<sha>` branch, opens a pull request, and resets
   `main`. The usual resolution is to keep upstream's code and drop ours,
   because upstream most likely rewrote the code we changed.
3. **Feature match.** After each clean merge the engine diffs the upstream
   snapshot change against `tools/features.json`. Every feature declares the
   file globs it owns. When upstream commits touch those files, the engine
   opens a pull request that reverts our feature commits. Test upstream's
   implementation on that branch. Merge the pull request to replace our code
   with theirs. Close it to keep ours. When the revert itself conflicts, the
   engine opens an issue with the upstream commit list instead.

## Releases

The engine watches upstream releases of the `punktfunk` component. When
upstream publishes a new tag, the engine tags `main` as `mystream-<tag>`,
creates a GitHub release, and attaches a `mystream-patches.tar.gz`. The
build workflows run against that tag and attach the IPA and the macOS app
archive to the same release.

## Empty upstream repos

An upstream repository with no commits (today: `punktfunk-plugin-homeassistant`)
gets a `empty` marker in the manifest. The engine skips it. When upstream
pushes the first commit, the next sync vendors it automatically.

## Local identity

The engine never sets a commit identity. The workflow sets it to
`JQYBQY <JQYBQY@users.noreply.github.com>`. Configure the same identity
before you run the engine locally:

```sh
git config user.name "JQYBQY"
git config user.email "JQYBQY@users.noreply.github.com"
```
