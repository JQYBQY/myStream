# iOS keyboard: auto open on tap, paste from the device clipboard

`MyStream-Feature: ios-keyboard-input`

The soft keyboard rises when you tap a remote text field, typing and swipe
typing reach the host, and the keyboard row carries a paste button for
whatever the iPhone clipboard holds.

## What changes

- **Typing and swipe typing already worked**: `StreamLayerUIView` conforms to
  `UIKeyInput` (PunktfunkKit/Views/StreamViewIOS.swift) and sends committed
  text as wire text toward a `HOST_CAP_TEXT_INPUT` host, or as US key
  positions otherwise. This feature adds the triggers around it.
- **Auto open** — the view watches fingers for a lone, still, quick tap (the
  tap that is a click on the host). The host gives no text-field-focus
  signal, so the tap itself is the trigger: `maybeAutoOpenKeyboard` raises
  the keyboard when the `keyboard on tap` setting is on. A manual dismissal
  (hide button, the ring's Keyboard slot, the three-finger swipe, blur)
  quiets the auto-open for ten seconds (`summonKeyRow`).
- **Paste** — the keyboard row (PunktfunkKit/Views/KeyRowView.swift) gains a
  pinned paste button beside hide. `StreamLayerUIView.pasteFromDeviceClipboard`
  sends the pasteboard's text — or a small UTF-8 file's contents, when the
  clipboard carries a file — through the same path the system keyboard types
  on.

## Settings

`auto_soft_keyboard` — on by default, in the Touch & pointer settings
section, presetable per host.

## Limits

Files paste as text only (UTF-8, up to 256 KB). A host without
`HOST_CAP_TEXT_INPUT` receives pasted text as US-layout key presses, so
non-ASCII characters fall away.

## How to drop it

Revert the commits carrying the `MyStream-Feature: ios-keyboard-input`
trailer. The iOS zoom feature shares its commit file set with this one — see
its doc for the joint revert note.
