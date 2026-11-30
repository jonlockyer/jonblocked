# Jonblocked 3.0

Responsive browser game library with mobile controls and AI chat.

## GitHub Pages
In Settings → Pages, choose Deploy from a branch, main, / (root), then Save.

## AI backend
Enable Cloudflare Workers AI, install Wrangler, run `wrangler login`, then from the worker directory run `wrangler deploy`. Set API_URL in root index.html to the deployed HTTPS Worker URL ending in /api/chat. The allowed origin is configured for https://jonlockyer.github.io. Change it if using a custom domain.

The AI service is not deployed yet. Third-party games depend on their external providers. Review usage limits and add server-side rate limiting before public AI deployment.

## LAN Poker

1. Install Node.js 18 or newer, then run `npm start` (no packages to install) from the repository root.
2. On the host computer, open the localhost link printed in the terminal and create a table. Choose 2–6 seats and a turn timer.
3. Share the Wi-Fi link shown after creating the table, or give friends the printed network URL and the six-character room code. Reopen the link with **Invite**. Everyone needs to connect to the same local network.
4. Once at least two players have joined, the host can deal. Open **Fullscreen** for the best view of the table.

The GitHub Pages game tile opens setup instructions. The host’s LAN server provides the playable table and keeps rooms and scores in memory until it stops. If players cannot connect, check that the host’s firewall allows Node.js on the private network and that the Wi-Fi allows devices to talk to one another. Use a trusted private network. To use another port, set the `PORT` environment variable before starting the server.

This is a hands-won version of Texas Hold’em. Players check or fold across four streets, then the server compares the best five-card hands. Sound, card motion, showdown effects, contrast, activity, and the scoreboard can be adjusted on each device.

Cash is a local score shared by Blackjack and Poker on the same browser profile and host address. Open both from the LAN server’s homepage for a shared balance. Browsers keep the public GitHub Pages balance separate from the LAN address.
