# Jonblocked 3.0

Responsive browser game library with mobile controls and AI chat.

## GitHub Pages
In Settings → Pages, choose Deploy from a branch, main, / (root), then Save.

## AI backend
Enable Cloudflare Workers AI, install Wrangler, run `wrangler login`, then from the worker directory run `wrangler deploy`. Set API_URL in root index.html to the deployed HTTPS Worker URL ending in /api/chat. The allowed origin is configured for https://jonlockyer.github.io. Change it if using a custom domain.

The AI service is not deployed yet. Third-party games depend on their external providers. Review usage limits and add server-side rate limiting before public AI deployment.
