# Curse of Dimensionality: Ananta

A browser game about climbing from 0D to 11D. In every world you are a creature whose senses
match its dimension (sonar on a line, one eye on a flat sheet, two eyes in 3D), watched over by
a divine Watcher from one dimension higher.

**Play:** https://varunburde.github.io/curse-of-dimensionality/

**Play together (up to 3):** on the title screen choose *Play together*, create a room, and send
your friends the invite link. Players connect directly to each other (WebRTC); there is no server.

On strict networks (mobile data, many school/office Wi-Fi) a direct connection is impossible and
players need a TURN relay. Get free TURN credentials (e.g. Metered.ca's free tier) and set them as
repo secrets (used by the deploy workflow) or in a local `.env`:

```bash
VITE_TURN_URLS="turn:example.metered.live:80,turns:example.metered.live:443?transport=tcp"
VITE_TURN_USERNAME=...
VITE_TURN_CREDENTIAL=...
```

## Develop

```bash
npm install
npm run dev     # http://localhost:5173
npm test
npm run build
```

Pushing to `main` deploys to GitHub Pages (`.github/workflows/deploy.yml`).

Third-party models, textures and lighting are listed with their licences in
`public/assets/CREDITS.md`.
