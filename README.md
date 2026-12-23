# Froggy Auto Collect

A browser extension (Chrome, Edge, Opera and other Chromium browsers, on a computer) that automatically collects weather tokens, fall leaves, winter kindling and surprise sparkles in Google's *Froggy's World* game.

> **Unofficial.** Not made by or affiliated with Google. Automating a game may go against its terms of use. Use at your own risk.

## Features
- Collects day, night, rain and snow tokens, fall leaves, winter kindling and surprise sparkles
- Tick boxes to choose what to collect (remembered between visits)
- Can drag the map to reach items that are off screen
- Never taps the game's menus or buttons
- No data collected or sent anywhere

## Install
1. Download this repository (Code > Download ZIP) and unzip it.
2. Open `chrome://extensions` (or `opera://extensions`, `edge://extensions`).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and choose the unzipped folder that contains `manifest.json`.
5. Open the game link.
6. **Switch to phone view** (the game only works as a mobile page):
   - Press `F12` to open Developer Tools (Mac: `Cmd+Option+I`).
   - Click the **Toggle device toolbar** icon (a phone and tablet symbol), or press `Ctrl+Shift+M` (Mac: `Cmd+Shift+M`).
   - Pick a phone such as **Pixel** or **Responsive** from the device list at the top.
   - Reload the page.
7. Let the game load. A panel appears at the top right.

## How it works
It reads the item positions from the game's own save requests, projects them to screen coordinates using the game's camera, and sends taps to the game canvas.

## Limits
- Computer browsers only (no extension support on most phone browsers).
- The game can change at any time and break this.

## License
MIT
