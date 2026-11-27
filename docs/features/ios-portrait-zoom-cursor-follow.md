# iOS portrait streaming with pinch zoom and cursor follow

`MyStream-Feature: ios-portrait-zoom-cursor-follow`

The phone may stream in portrait, the picture zooms with two fingers, and the
view pans to keep the host cursor on screen — OpenParsec's model, on
punktfunk's video path.

## What changes

- **Portrait** — `LandscapeLock` (PunktfunkKit/Views/LandscapeLock.swift) no
  longer holds a phone in landscape under the stream when the new
  `allow portrait while streaming` setting is on. The console stays
  landscape-locked (it is a landscape layout). The plist already allowed all
  orientations; only the runtime lock stood in the way.
- **Zoom** — `StreamLayerUIView` (PunktfunkKit/Views/StreamViewIOS.swift)
  gains a viewport transform on the video layer: a pinch scales the picture
  1–4x around its start point (`handleViewportPinch`), a two-finger drag pans
  the zoomed picture (`handleViewportPan`), and `clampPan` keeps the picture
  covering the view. At 1x the drag is a no-op, so the touch-mouse scroll
  reads the same fingers exactly as before; zoomed, the engines stand down
  (`beginViewportGesture`). A pinch near 1x snaps back to the identity.
- **Input mapping** — `hostPoint(from:)` maps every touch, hover and pointer
  through the zoom's inverse first (`viewportContentPoint`), so a tap lands
  on the host pixel under the finger at any zoom level.
- **Cursor follow** — the connect advertises `CLIENT_CAP_CURSOR` under the
  `picture follows the pointer` setting (ConnectOffer.swift). A host that
  answers stops compositing the pointer and forwards cursor state on the
  cursor planes; a pump thread (`StreamViewController.startCursorPump`,
  mirroring macOS's `StreamView.startCursorPump`) hops each state to main.
  `StreamLayerUIView.noteCursor` pans the picture so the cursor stays inside
  a follow box, and a small ring (`StreamCursorDotView`) draws the cursor at
  its exact spot, counter-scaled against the zoom.

## Settings

`allow_portrait_streaming`, `pinch_zoom`, `cursor_follow` — all on by
default, in the Touch & pointer settings section, presetable per host.

## How to drop it

Revert the commits carrying the `MyStream-Feature:
ios-portrait-zoom-cursor-follow` trailer. `tools/mystream_sync.py
export-patches` produces the same change as a patch file.
