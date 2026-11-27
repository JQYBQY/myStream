# macOS: swap Command and Control

`MyStream-Feature: macos-swap-cmd-ctrl`

A toggle in the Input settings sends the host the opposite modifier: the
physical ⌘ sends Control, the physical ⌃ sends the host's Super key. For
hosts whose shortcut muscle memory runs the other way.

## What changes

- The setting `swap_cmd_ctrl` (Apple client, Input section, macOS only) sits
  under the existing Modifier keys picker, with the same described-row
  pattern.
- `InputCapture.swapCmdCtrlVKs` (PunktfunkKit/Input/KeyMaps.swift) remaps the
  four modifier VKs per side: 0x5B↔0xA2 and 0x5C↔0xA3 (VK_LWIN↔VK_LCONTROL,
  VK_RWIN↔VK_RCONTROL).
- `InputCapture.emitKey` — the single wire boundary every key event funnels
  through — applies the swap BEFORE the location-based `ModifierLayout`, so
  the physical-key swap wins over the layout remap. Press/release
  bookkeeping and client-local ⌘ shortcuts stay on the physical keys, and
  the swap is its own inverse, so no modifier sticks.

## Settings

`swap_cmd_ctrl` — off by default, macOS only, presetable per host.

## How to drop it

Revert the commits carrying the `MyStream-Feature: macos-swap-cmd-ctrl`
trailer. `tools/mystream_sync.py export-patches` produces the same change as
a patch file.
