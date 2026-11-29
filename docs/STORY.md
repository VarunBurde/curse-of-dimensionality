# Ajita: The Kind One Who Forgot

The story script for *Curse of Dimensionality*. The words Patra speaks in the game are all in
`src/overworld/GuideScript.ts`; this file is the outline.

## Premise

A man wakes on a small island beneath a Nāga tree that hasn't flowered in an age. He is **Ajita**
("the unconquered"). Nobody has told him yet, but he is the one who will become **Maitreya**, the
kind one: the next and last Buddha of this age, foretold to wake beneath a flowering Nāga tree.

He can't be kind to every small creature until he remembers what being small is like. So he
borrows smaller bodies, comes home to his own, and then grows beyond it.

**Patra**, a glowing leaf of the Nāga tree, is his guide. She flits around him, chimes when she
has something to say, darts off to point at the next goal, and answers questions when you press **G**.

## The journey: one island, eight gates

| Gate | World | Ajita is… | Power it gives on the island | Which gate that power opens |
|---|---|---|---|---|
| 0D | Bindu, the Spark | a borrowed point | **Nāda Pulse** (SPACE): melts doubts, opens sound-seals | 1D: the silence-seal ring |
| 1D | The Thread | a borrowed worm on a line | **Echo** (Q): reveals hidden things | 2D: the hidden stepping-stones |
| 2D | Flatland | a borrowed flatworm | **Trivikrama's Hop** (F) | 3D: the hedge ring |
| 3D | The Monolith | **his own body**, home again | **Tiny / Giant** (Z / X), **W-Blink** (E) | 4D: the mouse-sized crack (or blink through) |
| 4D | The Tesseract | beyond his body | **Second Self** (C) | 5D: the two-plate door |
| 5D–6D | Brahmā's Loom | a self that branches | **Fold Time** (T): dawn ↔ dusk | 7D: the dusk bridge |
| 7D–9D | The Law-Fold | a walker across laws | **Lightness**: walk on water | 10D: across the river |
| 10D–11D | The Breath | one who sees every world | the Nāga tree flowers | the finale |

The powers also open secrets: a hedge-ringed casket (Hop), a ring of boulders (Giant), a casket
hidden in the grass (Echo), and one across the river (Lightness).

## Arcade layer

- **Hearts** (3). Māra's doubts, dark wisps that whisper "you are small", cost a heart if they touch you.
  At zero you sit and breathe back at the tree with full hearts. There's no game over.
- **Lotus petals** drop from melted doubts and lie around the island. Every 12 heal one heart.
- **Lotus caskets**: +5 petals and full hearts.

## Ending

With all eight gates walked, the Nāga tree flowers. Ajita sits beneath it, and Patra tells him
the old promise. Every world he was small in, Someone larger looked after him: a sound, a serpent,
a footstep, a leap. Now it's his turn to be large, and kind to the small. He wakes as Maitreya.

Sources: Metteyya in the Cakkavatti Sīhanāda Sutta (Dīgha Nikāya 26); the Nāga tree in the
Maitreyavyākaraṇa. The Hindu Watchers of each world (Nārada, Ananta, Vāmana, Hanumān, Kṛṣṇa,
Brahmā, Gaṅgā with Śiva, Viṣṇu) stay as they are in `src/core/characters.ts`.

Co-op rooms skip the island and play the stages back to back, as before.
