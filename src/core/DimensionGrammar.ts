/**
 * The one rule every team trial of a dimension shares, and the real physics behind it.
 *
 * Each dimension's trials are played under the same rule (its "grammar": what you can do there,
 * and so how its puzzles are played), and each trial explores a different consequence of it, so no
 * two trials anywhere in the game are the same kind of puzzle (see `pattern` in TrialCatalog.ts and
 * tests/dimensionGrammar.test.ts). Pure data: no DOM, no Three.js.
 *
 * The ladder above 4D follows the game's story (time, branches, possible worlds…); where real
 * physics speaks to a dimension, the sources are the papers it comes from.
 */

export interface Source {
  /** Short citation: authors, year. */
  cite: string;
  title: string;
  /** Journal reference and/or arXiv id. */
  ref: string;
}

export interface DimensionRule {
  dimTag: string;
  /** What this dimension lets you do: the rule all its trials are played by. */
  rule: string;
  /** Said by Nārada before the first trial of the dimension. */
  intro: string;
  sources: Source[];
}

const s = (cite: string, title: string, ref: string): Source => ({ cite, title, ref });

export const DIMENSION_RULES: DimensionRule[] = [
  {
    dimTag: '0D',
    rule: 'A point cannot move. It can only vibrate.',
    intro: 'In these trials you are a point: you stay on your spot and change only what is inside you, your rhythm, your note, your energy, your spin.',
    sources: [
      s('Bohr 1913', 'On the Constitution of Atoms and Molecules', 'Phil. Mag. 26, 1'),
      s('Gerlach & Stern 1922', 'Der experimentelle Nachweis der Richtungsquantelung im Magnetfeld', 'Z. Phys. 9, 349'),
    ],
  },
  {
    dimTag: '1D',
    rule: 'Only forward and back. Nothing can pass anything.',
    intro: 'In these trials you live on a line: you move only forward and back, and nothing on a line can ever pass anything else.',
    sources: [
      s('d’Alembert 1747', 'Recherches sur la courbe que forme une corde tendue mise en vibration', 'Hist. Acad. Berlin 3, 214'),
      s('Doppler 1842', 'Über das farbige Licht der Doppelsterne', 'Abh. Böhm. Ges. Wiss. 2, 465'),
    ],
  },
  {
    dimTag: '2D',
    rule: 'Flat: things slide and turn on the page, but nothing can go over or under.',
    intro: 'In these trials the world is a page: things can slide and turn, but nothing can go over anything, so lines can never cross and light spreads out in a circle.',
    sources: [
      s('Abbott 1884', 'Flatland: A Romance of Many Dimensions', 'Seeley & Co., London'),
      s('Dewdney 1984', 'The Planiverse', 'Poseidon Press'),
      s('Kuratowski 1930', 'Sur le problème des courbes gauches en topologie', 'Fund. Math. 15, 271'),
    ],
  },
  {
    dimTag: '3D',
    rule: 'Up and down: things can stand on things.',
    intro: 'Up and down are new: in 3D one thing can stand on another.',
    sources: [s('Ehrenfest 1917', 'In what way does it become manifest in the fundamental laws of physics that space has three dimensions?', 'Proc. KNAW 20, 200')],
  },
  {
    dimTag: '4D',
    rule: 'A fourth direction, W: Q and E slide you along it, out of sight of 3D.',
    intro: 'In these trials there is a fourth direction, W. Whatever moves along it vanishes from 3D, and comes back somewhere a 3D eye never looked.',
    sources: [
      s('Hinton 1904', 'The Fourth Dimension', 'Swan Sonnenschein, London'),
      s('Banchoff 1990', 'Beyond the Third Dimension', 'Scientific American Library'),
    ],
  },
  {
    dimTag: '5D',
    rule: 'Time is a road you can walk along.',
    intro: 'In these trials time is a road: you can slow it, follow it back, and see where things will be.',
    sources: [
      s('Minkowski 1908', 'Raum und Zeit', 'Phys. Z. 10, 104 (1909)'),
      s('Kaluza 1921', 'Zum Unitätsproblem der Physik', 'Sitzungsber. Preuss. Akad. Wiss., 966'),
    ],
  },
  {
    dimTag: '6D',
    rule: 'Every choice splits the world into branches.',
    intro: 'In these trials every choice splits the world in two, and the branches can still add up, cancel, and carry information.',
    sources: [
      s('Everett 1957', '“Relative State” Formulation of Quantum Mechanics', 'Rev. Mod. Phys. 29, 454'),
      s('Feynman 1948', 'Space-Time Approach to Non-Relativistic Quantum Mechanics', 'Rev. Mod. Phys. 20, 367'),
      s('Shannon 1948', 'A Mathematical Theory of Communication', 'Bell Syst. Tech. J. 27, 379'),
    ],
  },
  {
    dimTag: '7D',
    rule: 'Same laws, different beginnings: choose the start, then let the world run.',
    intro: 'In these trials you choose how a world begins, then let it run. The laws never change; only the beginning does, and the beginning decides everything.',
    sources: [
      s('Laplace 1814', 'Essai philosophique sur les probabilités', 'Courcier, Paris'),
      s('Lorenz 1963', 'Deterministic Nonperiodic Flow', 'J. Atmos. Sci. 20, 130'),
      s('Lewis 1986', 'On the Plurality of Worlds', 'Blackwell'),
    ],
  },
  {
    dimTag: '8D',
    rule: 'Matter is built from smaller pieces, by the same few rules.',
    intro: 'In these trials you build matter: quarks into protons, protons into atoms, light into stars, and back again.',
    sources: [
      s('Gell-Mann 1964', 'A Schematic Model of Baryons and Mesons', 'Phys. Lett. 8, 214'),
      s('Bethe 1939', 'Energy Production in Stars', 'Phys. Rev. 55, 434'),
      s('Pauli 1925', 'Über den Zusammenhang des Abschlusses der Elektronengruppen im Atom mit der Komplexstruktur der Spektren', 'Z. Phys. 31, 765'),
    ],
  },
  {
    dimTag: '9D',
    rule: 'The laws are dials: Q and E turn one law of nature.',
    intro: 'In these trials each of you holds one law of nature as a dial. Turn it, and watch what a world with that law would do.',
    sources: [
      s('Rees 1999', 'Just Six Numbers', 'Weidenfeld & Nicolson'),
      s('Tegmark 1997', 'On the dimensionality of spacetime', 'Class. Quant. Grav. 14, L69 · arXiv:gr-qc/9702052'),
      s('Bousso & Polchinski 2000', 'Quantization of Four-form Fluxes and Dynamical Neutralization of the Cosmological Constant', 'JHEP 0006, 006 · arXiv:hep-th/0004134'),
    ],
  },
  {
    dimTag: '10D',
    rule: 'Tiny curled-up dimensions: go round them and things change.',
    intro: 'In these trials there are directions curled up so small you cannot see them. Going round one, wrapping round it, or changing its size changes what things are.',
    sources: [
      s('Klein 1926', 'Quantentheorie und fünfdimensionale Relativitätstheorie', 'Z. Phys. 37, 895'),
      s('Candelas, Horowitz, Strominger & Witten 1985', 'Vacuum Configurations for Superstrings', 'Nucl. Phys. B258, 46'),
      s('Sakai & Senda 1986', 'Vacuum Energies of String Compactified on Torus', 'Prog. Theor. Phys. 75, 692'),
      s('Arkani-Hamed, Dimopoulos & Dvali 1998', 'The Hierarchy Problem and New Dimensions at a Millimeter', 'Phys. Lett. B429, 263 · arXiv:hep-ph/9803315'),
    ],
  },
  {
    dimTag: '11D',
    rule: 'Universes are sheets (branes) floating in a bigger space.',
    intro: 'In these trials whole universes are sheets floating in a bigger space, the bulk. Light is stuck to its sheet; gravity can leak between them.',
    sources: [
      s('Witten 1995', 'String Theory Dynamics in Various Dimensions', 'Nucl. Phys. B443, 85 · arXiv:hep-th/9503124'),
      s('Hořava & Witten 1996', 'Heterotic and Type I String Dynamics from Eleven Dimensions', 'Nucl. Phys. B460, 506 · arXiv:hep-th/9510209'),
      s('Polchinski 1995', 'Dirichlet-Branes and Ramond-Ramond Charges', 'Phys. Rev. Lett. 75, 4724 · arXiv:hep-th/9510017'),
      s('Randall & Sundrum 1999', 'A Large Mass Hierarchy from a Small Extra Dimension', 'Phys. Rev. Lett. 83, 3370 · arXiv:hep-ph/9905221'),
      s('Khoury, Ovrut, Steinhardt & Turok 2001', 'The Ekpyrotic Universe: Colliding Branes and the Origin of the Hot Big Bang', 'Phys. Rev. D64, 123522 · arXiv:hep-th/0103239'),
    ],
  },
];

export function dimensionRule(stage: number): DimensionRule | null {
  return DIMENSION_RULES[stage] ?? null;
}
