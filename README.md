# Dot Gallery

A spatial window switcher for Apple silicon Macs and Windows. Click the chrome sphere to see your open windows. Pick a window to center it, compare two previews, or open the original application. Draw a silhouette under **Shape Dot** to change the sphere.

## Mac preview

Download **Dot-Gallery-mac-arm64.zip** from [Releases](https://github.com/cgallic/dot-gallery/releases). Unzip it, drag Dot Gallery to Applications and open it. This preview is ad hoc signed and has no Apple notarization. If macOS blocks the first launch, review the source and checksum before deciding whether to use **System Settings → Privacy & Security → Open Anyway**.

Allow **Screen & System Audio Recording** for Dot Gallery to show window previews. Quit and reopen the app. Allow **Accessibility** to bring selected windows forward. These permissions are separate from ChatGPT's. Use **Control Option Command G** to return to the gallery. If that shortcut is taken, Dot Gallery tries **Control Option Shift G**. The header shows the registered shortcut.

## Try it with Skydive

Open two documents and bring Dot Gallery forward. In ChatGPT's Skydive, try “Click Compare in Dot Gallery. Use the right arrow until my second document is on the right. Open that document.” Skydive operates the visible controls. This independent project does not embed ChatGPT or access its sessions.

**New task** groups windows for the current session. Comparison shows periodically refreshed previews. Select a preview to work in the actual app. Window images stay in memory. Only your custom shape is saved by the gallery. Other screen-sharing software can see what's visible.

## Build

Use Node.js 22 and run `npm ci`, then `npm start`. On an Apple silicon Mac run `bash build-mac.sh` from a fresh checkout to package, verify and launch a smoke test of the extracted app. The test checks native window discovery for the app itself and the renderer without granting screen or accessibility access. Cross-app switching requires a user session with those permissions. The Mac adapter uses the private _AXUIElementGetWindow function to match exact windows and disables switching if unavailable.

On Windows run `python verify.py` with Python, Tk and Playwright installed to test using temporary windows. It briefly changes foreground focus and writes test screenshots in the working directory.

Inspired by [Microsoft Research’s Task Gallery](https://www.microsoft.com/en-us/research/video/task-gallery-3d-window-manager/). MIT licensed.
