# Dot Gallery

A spatial window switcher for Apple silicon Macs and Windows. Click the chrome sphere to see your open windows. Pick a window to center it, compare two previews, or open the original application. Draw a silhouette under **Shape Dot** to change the sphere.

## Mac preview

Download **Dot-Gallery-mac-arm64.zip** from [Releases](https://github.com/cgallic/dot-gallery/releases). Unzip it, drag Dot Gallery to Applications and open it. This preview is ad hoc signed and has no Apple notarization. If macOS blocks the first launch, review the source and checksum before deciding whether to use **System Settings → Privacy & Security → Open Anyway**.

Allow **Screen & System Audio Recording** for Dot Gallery to show window previews. Quit and reopen the app. Allow **Accessibility** to bring selected windows forward. These permissions are separate from ChatGPT's. Use **Control Option Command G** to return to the gallery. If that shortcut is taken, Dot Gallery tries **Control Option Shift G**. The header shows the registered shortcut.

## Skydive mode

Open two documents. Select **Skydive mode** to see numbered windows. On Mac, **Open Skydive** asks macOS to open Skydive by name. If it can't, select Skydive in ChatGPT or use your [Skydive shortcut](https://help.openai.com/en/articles/20001745-using-skydive-on-your-mac). Use the numbers you see in a request like this one.

> In Dot Gallery, click window 3, then window 1. Click Compare selected. Open the right preview.

Choose a single window and press **Open selected** to skip comparison. The numbers stay with open windows as you filter. Skydive uses the visible controls. No Dots account, local reporter or background connection is required.

## Optional Dots updates

Select **Dots → Enable Dots → Copy Dot prompt**. Paste into a [ChatGPT Dot](https://learn.chatgpt.com/docs/dots) connected to this computer, then append a task. The prompt points to the bundled [local skill](skill/dot-gallery/SKILL.md). It needs Python 3, local execution and access to the same home folder. **Show local skill** reveals the files. Skydive can stay closed.

The sphere follows the latest report in Dots view. Select a task to follow it, then select it again to resume automatic updates. A ring means working, a split sphere means approval requested, a sphere means completed and a diamond means interrupted. Approve actions in the originating conversation. Reports never authorize anything.

This is an opt-in local inbox. It receives only explicitly reported updates, with no access to private ChatGPT sessions or Activity View. Any program running as your user can write a report. The inbox stores up to 32 IDs, generic titles, statuses and timestamps in `~/.dot-gallery`. Active reports go stale after 15 minutes. Reports expire after 24 hours when the gallery next checks. Disabling Dots clears the reports. Gallery window groups last for the session, previews stay in memory, and custom shapes persist locally.

## Build

Use Node.js 22 and run `npm ci`, then `npm start`. On an Apple silicon Mac run `bash build-mac.sh` from a fresh checkout to package, verify and launch a smoke test of the extracted app. The test checks native window discovery for the app itself and the renderer without granting screen or accessibility access. Cross-app switching requires a user session with those permissions. The Mac adapter uses the private _AXUIElementGetWindow function to match exact windows and disables switching if unavailable.

On Windows run `python verify.py` with Python, Tk and Playwright installed to test using temporary windows. It briefly changes foreground focus and writes test screenshots in the working directory.

Inspired by [Microsoft Research’s Task Gallery](https://www.microsoft.com/en-us/research/video/task-gallery-3d-window-manager/). MIT licensed.
