# Curse of Dimensionality: Ajita, the Spark that Forgot

A browser game about climbing from 0D to 11D, one stage per dimension (12 in all). In the first
worlds you are a creature whose senses match its dimension (sonar on a line, one eye on a flat
sheet, two eyes in 3D). From 5D up you stay human, and each dimension gives you a new power
over the world: time (5D), choices (6D), possibility (7D), matter (8D), the laws of nature (9D),
the hidden curled dimensions (10D) and whole universes (11D). A divine Watcher from one
dimension higher looks down on every world, and Nārada narrates.

Plays on phones and tablets too: a joystick walks, buttons appear for each stage's own actions,
and dragging on the world turns the camera (add `?touch=1` to the URL to try the touch controls on
a computer).

Press **B** for the Story Book (what each dimension means, with examples and the real science,
your powers, and the story so far, which is kept between visits) and **G** to ask Nārada.
Nārada's running narration can be read aloud: press **READ ALOUD** in his panel. The **⚙ Settings**
button (in the game and on the title screen) also offers bigger text and calm visuals (much less
flashing and warping). The outline is in
`docs/STORY.md`.

**Play:** https://varunburde.github.io/curse-of-dimensionality/

**Play together (up to 3):** on the title screen choose *Play together* (or press **+ FRIENDS**
in the middle of a game), create a room, and send your friends the invite link. Every puzzle
gives each player a part, and keys **1–4** send quick messages (👋 Hi, 👉 Over here, 🆘 Help,
🎉 Yay) that pop up over your head on your friends' screens. Players connect directly to each other (WebRTC); there is no server.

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
