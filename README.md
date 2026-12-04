# Curse of Dimensionality: Ajita, the Spark that Forgot

A browser game about climbing from 0D to 11D, one stage per dimension (12 in all). In the first
worlds you are a creature whose senses match its dimension (sonar on a line, one eye on a flat
sheet, two eyes in 3D). From 5D up you stay human, and each dimension gives you a new power
over the world: time (5D), choices (6D), possibility (7D), matter (8D), the laws of nature (9D),
the hidden curled dimensions (10D) and whole universes (11D). A divine Watcher from one
dimension higher looks down on every world, and Nārada narrates.

**Human or being?** On the opening card of every stage (all but 3D, where the human IS the being of
the dimension) you choose how to play it (buttons, or keys **1** / **2**). In 0D, 1D, 2D and 4D:
**as the creature** of that dimension (a point, a worm on a line, a flatworm, a 4D being) or **as a
human visiting it** (a temple of bells, a tightrope, a shadow-puppet theatre, a temple with a
direction W). From 5D to 11D: **as a human** who holds that dimension's power, walking the
world at human size, or **as a being of that dimension**, who sees all of it at once from outside:
your life as one thread of time (5D), the tree of every choice (6D), the plane of possible worlds
(7D), the threads of other Big Bangs (8D), the dials of the laws (9D), the curled lotus (10D) and
the ocean of universes (11D). The being forms keep the game's original higher-dimensional puzzles
(Brahmā's loom, the law-fold, the breath), now one stage per dimension, with new puzzles beside
them. Your last choice is remembered; in co-op the host chooses for the team.

**Tārā's Bell.** In 3D you meet your little sister Tārā, who teaches you a clapping rhythm and ties
a bell on your wrist. As you climb, time back home races by (Earth, seen from space behind the
higher worlds, spins faster and faster): ring her bell across time in 5D, choose between your
time and hers at the slow star in 9D (real gravitational time dilation), discover in 11D who sent
the rhythm that woke you at 0D, and come home to her at the end. See `docs/STORY.md`.

**The Watchers' cosmic forms.** Above every world stands that dimension's divine Watcher, in its
cosmic form (Viśvarūpa, Bhagavad Gītā 11: "in Your body I see all the worlds"): a real temple
sculpture whose body is made of stars and drifting nebulae, with a turning halo of stars. From 4D
up it is colossal, towering behind the world with Earth, home, hanging in front of it.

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

Every dimension has **ten stages**, alone or in co-op: after a world's own puzzles, you (and your team) are
lifted into an arena between worlds for trials before the world's breakout. Alone, every part of a trial is yours. There are 65 trial puzzles and none is used twice.
All the trials of a dimension share one rule, the thing that dimension lets you do (in 0D you cannot move, only
vibrate; in 1D nothing can pass anything; in 7D you choose how a world begins; in 9D the laws are dials), and each
explores a different piece of real science, which Nārada names: Bohr's atom, the Doppler effect, the light cone,
the double slit, Conway's Game of Life, quarks, Ehrenfest's proof that orbits need three dimensions, T-duality,
D-branes, M-theory. The rules and the papers behind them are in `src/core/DimensionGrammar.ts`. 4D ends with **the Tesseract**, a glowing four-dimensional cube you
charge (together, in co-op) until it opens a portal into 5D. Every stage gives a **siddhi**: ten per dimension, 120 in
all. They are listed in the Story Book.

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
