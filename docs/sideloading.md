# Sideload the myStream iOS app

The iOS build produces an unsigned IPA. iOS refuses unsigned apps, so you
sign the IPA on your Mac or on the phone first. Sideloadly is the simplest
way. AltStore works too. TrollStore installs the IPA as is.

## Get the IPA

1. Open the [Actions tab](https://github.com/JQYBQY/myStream/actions).
2. Open the newest green `build-ios` run.
3. Download the `MyStream-iOS-<version>` artifact. Unzip it. You get
   `MyStream-iOS-<version>.ipa`.

Releases carry the same file. Open the
[releases page](https://github.com/JQYBQY/myStream/releases) and download
`MyStream-iOS-<version>.ipa` from the newest release.

## Sideload with Sideloadly (a Mac or Windows PC)

1. Install [Sideloadly](https://sideloadly.io).
2. Connect the iPhone with a cable.
3. Drag `MyStream-iOS-<version>.ipa` onto the Sideloadly window.
4. Enter your Apple ID. A free Apple ID works: the signature lasts 7 days,
   then you sign again. A paid Apple Developer account ($99 a year) signs
   for one year.
5. Press Start. The app appears on the iPhone.
6. On the iPhone, open Settings, General, VPN & Device Management, and trust
   the certificate under your Apple ID.

The app name on the phone is Punktfunk, because the fork keeps the upstream
bundle identity. myStream builds carry our features on top of it.

## AltStore

1. Install [AltStore](https://altstore.io) on the Mac and the iPhone.
2. Open AltServer. Press the menu bar icon, then Sideload .ipa.
3. Pick the IPA. AltStore refreshes the signature every 7 days on the same
   Wi-Fi as the Mac.

## TrollStore

TrollStore installs unsigned IPAs with no resigning and no 7-day limit. It
needs a specific iOS version. Check the TrollStore page for the supported
versions before you try this path.

## Local build (no CI)

On a Mac with Xcode 26.5 or newer:

```sh
rustup target add aarch64-apple-darwin x86_64-apple-darwin aarch64-apple-ios aarch64-apple-ios-sim
cd punktfunk
BUILD_IOS=1 bash scripts/build-xcframework.sh
cd clients/apple
xcodebuild archive \
  -project Punktfunk.xcodeproj -scheme Punktfunk-iOS \
  -destination 'generic/platform=iOS' \
  -archivePath /tmp/mystream.xcarchive \
  CODE_SIGNING_ALLOWED=NO
mkdir -p /tmp/Payload
cp -R /tmp/mystream.xcarchive/Products/Applications/*.app /tmp/Payload/
cd /tmp && zip -qry MyStream-iOS.ipa Payload
```

Then sideload `/tmp/MyStream-iOS.ipa` with Sideloadly.
