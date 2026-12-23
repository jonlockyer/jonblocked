# Jonblocked 3.0

Responsive browser game library with mobile controls and AI chat.

[Play a friend online or start a local Wi-Fi lobby](ROOMS.md)

## GitHub Pages
In Settings → Pages, choose Deploy from a branch, main, / (root), then Save.

## Offline edition and backups

Open **Settings → Offline edition and backups** to download `Jonblocked-Offline.html`, then open that file in a browser. It includes the built-in games and site themes. Externally hosted games open online. JonAI chat and Live Mode run on the live site.

Use **Export saves** and **Import saves** in the same Settings section to move favorites, preferences, and supported game saves. The backup leaves out chat history, online sessions, and the separate Blackjack/Poker points balance. Browser storage for local files can vary. Keep a JSON backup when moving or replacing the file.

After changing the library or a bundled game, regenerate the downloadable file with `npm ci` and `npm run build:offline`. `npm run build:offline -- --check` verifies that the checked-in copy is current.

## JonAI backend

JonAI uses a separate Cloudflare Worker at `https://jonblockedai.jrlockyer0.workers.dev/api/chat`. In Workers & Pages, open the `jonblockedai` Worker, keep the Workers AI binding named `JONBLOCKED`, set `ALLOWED_ORIGIN` to `https://jonblocked.com`, and deploy the contents of `worker/src/index.js`. You can also deploy from the repository root with `npx wrangler deploy --config worker/wrangler.toml` after signing in.

The frontend shows image attachment controls when `GET /api/chat` returns `{"images":true}`. Inspect this endpoint after deploying the Worker, then test a text message and an image message from Jonblocked. The site converts one JPEG, PNG, or WebP image to a small JPEG before sending it to the Worker. The Worker uses the text model for plain chats and Llama 4 Scout for turns with an image.

## Online Poker

Open **Online Poker** in the game library, enter a name, and choose **Create table**. Share the invite link or the six-character code. Up to six players can join from any network, and only the host can deal. Players check or fold across four streets and score by hands won. Blackjack and Poker share points within the same browser profile and site address.

### Enable online tables

The site maintainer deploys a separate Cloudflare Worker once. From the repository root, sign in with Wrangler and run:

```sh
npx wrangler deploy --config poker/wrangler.toml
```

Set the `jonblocked-poker-api` meta tag in `games/poker.html` to the deployed Worker URL ending in `/poker-api`, then publish the updated frontend. The Worker configuration allows requests from `https://jonlockyer.github.io`. Change `ALLOWED_ORIGIN` if the site moves to another origin.

For local development, run `npm start` with Node.js 18 or newer and open the printed localhost link. This preview uses in-memory tables on the developer's computer.
