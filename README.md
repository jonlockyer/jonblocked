# Jonblocked 3.0

Responsive browser game library with mobile controls and AI chat.

## GitHub Pages
In Settings → Pages, choose Deploy from a branch, main, / (root), then Save.

## AI backend
Enable Cloudflare Workers AI, install Wrangler, run `wrangler login`, then from the worker directory run `wrangler deploy`. Set API_URL in root index.html to the deployed HTTPS Worker URL ending in /api/chat. The allowed origin is configured for https://jonlockyer.github.io. Change it if using a custom domain.

The AI service is not deployed yet. Third-party games depend on their external providers. Review usage limits and add server-side rate limiting before public AI deployment.

## Online Poker

Open **Online Poker** in the game library, enter a name, and choose **Create table**. Share the invite link or the six-character code. Up to six players can join from any network, and only the host can deal. Players check or fold across four streets and score by hands won. Blackjack and Poker share points within the same browser profile and site address.

### Enable online tables

The site maintainer deploys a separate Cloudflare Worker once. From the repository root, sign in with Wrangler and run:

```sh
npx wrangler deploy --config poker/wrangler.toml
```

Set the `jonblocked-poker-api` meta tag in `games/poker.html` to the deployed Worker URL ending in `/poker-api`, then publish the updated frontend. The Worker configuration allows requests from `https://jonlockyer.github.io`. Change `ALLOWED_ORIGIN` if the site moves to another origin.

For local development, run `npm start` with Node.js 18 or newer and open the printed localhost link. This preview uses in-memory tables on the developer's computer.
