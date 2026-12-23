# Play a friend

Choose **Online Play** in Chess or Checkers, **Online** in Tetris, or the online option in the mode selector in JB Pool, JB Slope or Jon Royale. One player creates the room and accepts the second player. The host is P1. Each device controls one player. Jon Royale fills the island with 48 bots. Friend matches are unranked.

## Internet rooms

Send the eight-character code or invite link privately to a friend. Links open the live game. To use the downloaded HTML instead, open the same game and enter the code. Both players need internet access. PeerJS Cloud handles signaling and WebRTC carries game data. A direct connection can reveal your network address to the other player. Only share codes with people you trust. Some networks block WebRTC.

## Rooms on shared Wi-Fi

One computer runs the local lobby. Browsers cannot scan Wi-Fi for other players. Everyone who opens the lobby sees a list that refreshes automatically.

1. Install [Node.js](https://nodejs.org/) on one computer. [Download the latest source](https://github.com/jonlockyer/jonblocked/archive/refs/heads/main.zip), unzip it and open a terminal inside the folder containing package.json.
2. Run `npm ci --omit=dev` once with internet access. Then run `npm run lan`.
3. On both devices, open the same network address printed in the terminal, for example `http://192.168.1.20:8787`. Use the computer’s Wi-Fi address. The localhost and 127.0.0.1 links only work on the host computer.
4. Choose a game and **Create room**. On the second device select the room under **Join a room**, then press **Join**. Accept the request on the first device.

Keep the terminal and host game open. Press Ctrl+C to stop the server. The local lobby uses unencrypted HTTP and WebSockets. Use a trusted private network, never forward the port, and keep the lobby off the public internet. Guest Wi-Fi may isolate devices. This lobby serves its own game pages and works without internet after setup. Its codes are separate from internet rooms.

## Updates

Both devices must show the same build ID. If they differ, refresh both live pages or use **Settings → Offline edition and backups → Download latest offline edition** and open the new file. Older copies without the update button can use [the latest file on GitHub](https://github.com/jonlockyer/jonblocked/raw/refs/heads/main/Jonblocked-Offline.html). Export saves before replacing a file. For LAN play, update the host's source and restart the lobby, then reload both pages.

The offline build generates the multiplayer ID from the site, six games and shared room files. Run `npm run build:offline` before publishing and check with `npm run build:offline -- --check`.
