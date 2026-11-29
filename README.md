# Curse of Dimensionality: Ananta

A browser game about climbing from 0D to 11D. In every world you are a creature whose senses
match its dimension (sonar on a line, one eye on a flat sheet, two eyes in 3D), watched over by
a divine Watcher from one dimension higher.

**Play:** https://varunburde.github.io/curse-of-dimensionality/

**Play together (up to 3):** on the title screen choose *Play together*, create a room, and send
your friends the invite link. Players connect directly to each other (WebRTC); there is no server.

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
