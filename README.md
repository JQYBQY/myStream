# myStream

myStream is a fork of [punktfunk](https://git.unom.io/unom/punktfunk) with
extra features. The whole upstream project — the host, the Apple app, every
plugin, and the web repos — lives in this one repository. Upstream code and
our code sit in the same tree, so a clone gives you everything.

## What this repository does

- Tracks every repository of the [unom organization](https://git.unom.io/unom).
- Merges upstream updates into this tree automatically, once an hour.
- Keeps our feature commits on top of every upstream update.
- Opens a pull request when upstream rewrites code we changed, and a second
  pull request when upstream ships one of our features, so we can replace our
  code with theirs.
- Builds the iOS app and the macOS app on every update. The iOS build
  produces an unsigned IPA you can sideload.

## Layout

| Directory | Contents |
|---|---|
| `punktfunk/` | The main upstream project: host, protocol, Apple client, plugins SDK. Our features live inside `punktfunk/clients/apple/`. |
| `plugins/` | Every `punktfunk-plugin-*` repository, one directory per plugin. |
| `punktfunk-seats/`, `app-ui/`, `ui/`, `style/`, `website/`, `brand/`, `skia-binaries/`, `vite-sitemap-plugin/` | The other upstream repositories. |
| `tools/` | The sync engine (`mystream_sync.py`), the component manifest, and the feature map. |
| `docs/` | How the sync works, what each feature changes, and how to sideload. |

## The "upstream plus patches" model

Our changes are ordinary commits on top of vendored upstream code, and each
commit carries a `MyStream-Feature: <id>` trailer. Run
`python3 tools/mystream_sync.py export-patches --out patches` to get one
patch file per component. Each patch applies to the upstream repo at the
snapshot named in its `.meta.txt` sidecar:

```sh
git clone https://git.unom.io/unom/punktfunk.git
cd punktfunk
git apply --3way /path/to/patches/punktfunk.patch
```

## Features

- **iOS portrait streaming** — connect in portrait, zoom with two fingers,
  and the stream follows the remote pointer (see `docs/features/`).
- **iOS keyboard** — the keyboard opens when you tap a remote text field.
  Type or swipe, and paste text from the iPhone clipboard.
- **macOS Command/Control swap** — a toggle in the Input settings swaps
  Command and Control for the host.

## Build and sideload

`build-ios.yml` and `build-macos.yml` run on GitHub Actions after every
upstream update, and on demand from the Actions tab. The iOS workflow
attaches an unsigned `MyStream-iOS.ipa`. See `docs/sideloading.md` for the
Sideloadly and AltStore steps.

## License

Upstream code keeps its license: punktfunk is MIT OR Apache-2.0. Our commits
follow the same dual license.
