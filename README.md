# YouTube Bookmark Marks

A Chrome Manifest V3 extension for saving up to five timestamp bookmarks on YouTube videos. Bookmarks are stored in the browser and shown as color-coded marks on the video timeline.

## Install

1. Download or clone this repository.
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode**.
4. Select **Load unpacked** and choose the repository folder containing `manifest.json`.
5. Open or refresh a YouTube video. The bookmark control appears with the player controls.

No build step or third-party dependencies are required. After updating the files, reload the extension at `chrome://extensions` and refresh open YouTube tabs.

## Use

- Click the bookmark control in the video player to save the current playback time.
- Open the extension popup to jump to, edit, or delete saved bookmarks.
- Timeline marks use the same color as their corresponding bookmark slot.
- When all five slots are full, saving another mark asks which slot to replace.

## Permissions and data

- `storage`: saves bookmarks locally in the browser.
- `tabs`: finds open YouTube tabs and opens or navigates to bookmarked videos.
- The content script runs on `https://www.youtube.com/*` to add player controls and timeline marks.

Bookmarks are stored in the current browser profile and are not uploaded by this extension.

## Project layout

- `manifest.json` — extension configuration and entry points.
- `Codes/` — popup interface and YouTube content scripts/styles.
- `Assets/` — extension icons.
- `Documentations/` — additional project documentation.

## Preview

![YouTube Bookmark Marks preview](Assets/ytAddon_Img.png)
