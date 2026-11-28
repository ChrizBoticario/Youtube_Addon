# YouTube Bookmark Marks

A Chrome Manifest V3 extension that saves up to five timestamp bookmarks for YouTube videos.

## Install in Chrome

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Select **Load unpacked**.
4. Choose this project folder, the one containing `manifest.json`.
5. Open a YouTube video and use the bookmark button in the player controls. Open the extension popup to edit or jump to saved marks.

After changing the extension files, select **Reload** on its card in `chrome://extensions` and refresh open YouTube tabs.

## Project layout

- `manifest.json` — extension entry point and permissions.
- `Codes/` — popup and YouTube content scripts/styles.
- `Assets/` — toolbar and extension icons.
