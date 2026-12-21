/** The roads are the crossings between the twelve chambers. Every world has
 * a landscape power and a related spell you can take into the 3D temple. */
export interface Road {
  power: string;
  rule: string;
  spell: string;
  effect: string;
  names: [string, string, string];
  story: [string, string, string];
  sea: number;
  foliage: number;
}

export const ROADS: Road[] = [
  {
    power: 'Nāda',
    rule: 'Each step changes the note. Ring in place until your note matches the bars ahead.',
    spell: 'Praṇava',
    effect: 'A shock wave knocks back the entire ring of enemies.',
    names: ['The Singing Wells', 'The Bell Foundry', 'A Name in the Dark'],
    story: [
      'A girl has dropped four notes down four wells. Move her lantern overhead. At the point beneath it, every step becomes sound.',
      'The brass has cooled. Bring the voices to the fire one by one. Listen as the bell takes shape.',
      'A voice tries to say your name. Follow its fragments across the rooftops until you can hear the last syllable.',
    ],
    sea: 0x163452,
    foliage: 0xf98862,
  },
  {
    power: 'Ananta’s thread',
    rule: 'Walk left or right. At a blue knot, jump along a vertical thread to the next strand. Q jumps up.',
    spell: 'Nāgapāśa',
    effect: 'Bind every foe in silk and interrupt their attacks.',
    names: ['The Weaver’s Daughters', 'Lantern Ferry', 'The Unravelling'],
    story: [
      'The loom has stopped. Four sisters still hold the ends of its threads. Find them before the silk goes slack.',
      'Float the lanterns home. Only the knots let you step from one thread onto the next.',
      'A single strand of saffron runs through the weave. Follow its knots. Someone tied it around a small wrist.',
    ],
    sea: 0x123e48,
    foliage: 0x54ddbf,
  },
  {
    power: 'Garuḍa’s wings',
    rule: 'Spread your wings, then move to leap over one missing square. Close them to walk.',
    spell: 'Garuḍa’s feathers',
    effect: 'Unfold a shower of sharp petals around every enemy.',
    names: ['The Torn Atlas', 'Kites of the Monsoon', 'The Ink Flood'],
    story: [
      'A giant hand tore the village map. Four houses drift on scraps of paper. Hop between the torn edges.',
      'Children stranded their kites on the far shore. Carry each one back to the blue spool.',
      'Ink is washing the footprints off the page. Retrace the girl’s route through the flooded streets.',
    ],
    sea: 0x344160,
    foliage: 0xff91aa,
  },
  {
    power: 'Chāyā’s strike',
    rule: 'Strike with Space; your shadow strikes too. Guard (G) as a blow lands to deflect it. Dodge red attacks with Shift.',
    spell: 'Saṃjñā and Chāyā',
    effect: 'Strike twice, once beside you and once at your reflection.',
    names: ['Court of Ash', 'The Last Lamp', 'The Hollow King'],
    story: [
      'Ash has taken the shape of the temple guards. Break their ranks. Watch the red rings and step through their blows.',
      'The last lamp still burns. Intercept the attackers before they reach it. Each rally mends the flame.',
      'The king wears your face. Break his guard, survive his archers and dodge the crowns of fire.',
    ],
    sea: 0x273447,
    foliage: 0xeb6147,
  },
  {
    power: 'Māyā',
    rule: 'Cycle through three W slices. Only bridges with the matching colour and bars are solid.',
    spell: 'Antardhāna',
    effect: 'Step outside the world and ignore damage for five seconds.',
    names: ['The Plinths of Glass', 'Rooms Without Doors', 'The Fourth Stair'],
    story: [
      'The watchmen have shut the gates. Pass between the layers of the same courtyard to relight their lamps.',
      'A mason built a room around each of his treasures. Carry them out through the wall he forgot.',
      'There are three staircases in the same place. A little brass bell left a route through all three.',
    ],
    sea: 0x262653,
    foliage: 0x9d89ff,
  },
  {
    power: 'Kāla’s echo',
    rule: 'Leave yesterday’s self behind. Blue bridges hold only in the same row or column as your echo.',
    spell: 'Mārkaṇḍeya’s hour',
    effect: 'Restore three hearts and freeze incoming shots.',
    names: ['The Hour Orchards', 'Before the Dam Broke', 'The Long Evening'],
    story: [
      'The orchard is gone. Ask yesterday’s gardener to hold the old paths in place while you search for the lights.',
      'Carry the village lamps upstream to the night before the flood. Your earlier self can still reach the bridges.',
      'Someone waits at the window. Walk through five evenings in order and leave a light in each one.',
    ],
    sea: 0x1c4451,
    foliage: 0xfbb546,
  },
  {
    power: 'Aśvin twin',
    rule: 'Your twin moves the opposite way. Your twin takes blue lights. You take gold. Swap places when a wall stops one of you.',
    spell: 'Māyā’s double',
    effect: 'Split a bright decoy from yourself to draw the next attacks.',
    names: ['Two Lives', 'The House We Kept', 'A Path for Both'],
    story: [
      'In one life you left. In another you stayed. The two of you can reach more windows than either alone.',
      'Both houses are burning the same oil. Let either twin take the lamp, then bring one of you to the blue house.',
      'Your footprints cross and part. At the fifth crossing you can finally send one memory to both homes.',
    ],
    sea: 0x22433a,
    foliage: 0xc2d55b,
  },
  {
    power: 'Gaṅgā’s fold',
    rule: 'Fold east to west with Space or north to south with Q. Land on the matching stone across the map.',
    spell: 'Gaṅgā’s descent',
    effect: 'Fold all foes together at the centre and crush them.',
    names: ['The Far Bank', 'Seeds on the Wind', 'The Waterfall Above'],
    story: [
      'Four villages shine on opposite shores. Fold the river in half to put a distant landing under your feet.',
      'Carry seeds from the scattered islands to the first patch of soil. Try folding the river the other way.',
      'The water runs uphill here. Follow the drifting lights from the delta all the way to the sky.',
    ],
    sea: 0x144765,
    foliage: 0x7ee3f5,
  },
  {
    power: 'Viśvakarman’s stone',
    rule: 'Forge a path over up to three water tiles. Each step on dry land recharges one stone.',
    spell: 'Karṇa’s kavaca',
    effect: 'Forge armour that absorbs the next four hits.',
    names: ['The Empty Quarry', 'Furnace of Stars', 'A Coast from Nothing'],
    story: [
      'No one built a road to the quarry. Borrow the light in your hands to cross the water and wake the stonecutters.',
      'The furnace needs three coals from the first stars. Save enough light for the return crossing.',
      'A carpenter has drawn a coastline in charcoal. Walk its outline until the ocean remembers the land.',
    ],
    sea: 0x462936,
    foliage: 0xff8d53,
  },
  {
    power: 'Laghimā',
    rule: 'Fall until a wall stops you. Arm the brake to stop at the next junction instead.',
    spell: 'Govardhana',
    effect: 'Slow every enemy and projectile to a crawl.',
    names: ['The Falling Gardens', 'Rain Catchers', 'Orbit of the Bell'],
    story: [
      'The gardens have fallen loose from the hillside. Turn the direction of falling to catch their fireflies.',
      'Carry the raindrops to the cistern. Tap the brake before a long fall to catch a turning.',
      'An old bell is caught in the pull of a star. Follow each glint of brass around its orbit.',
    ],
    sea: 0x172953,
    foliage: 0x879ffe,
  },
  {
    power: 'Aṇimā',
    rule: 'Shrink to pass the narrow veins and wrap around the edges. Grow to cross the rose petals.',
    spell: 'Padma',
    effect: 'Release a bloom that heals you and the temple lamp.',
    names: ['The Secret Garden', 'The Beekeeper', 'Around One Petal'],
    story: [
      'Inside a petal hides a garden. Follow a vein off the edge and discover where its far end grows.',
      'The hive needs its last pollen. Fly through the fine veins, then grow to carry it over the thick gold petals.',
      'The same thread keeps appearing at the opposite edge. Wind it around the flower to open its heart.',
    ],
    sea: 0x342654,
    foliage: 0xe495fa,
  },
  {
    power: 'Trivikrama’s stride',
    rule: 'Fold east to west with Space. Press Q to leave an echo holding blue bridges along its row and column.',
    spell: 'Pralaya',
    effect: 'Collapse every ordinary foe and shatter the king’s guard.',
    names: ['A Thousand Shores', 'The Cradle of Worlds', 'Before the First Sound'],
    story: [
      'Every light is a whole world. Fold the ocean, then leave your earlier self behind to keep a path open.',
      'Bring three tiny beginnings back to the cradle. Each will grow into a sky with its own sun.',
      'The girl at the window lifts her hand. Ring the notes she sent in the dark. This time you know who answers.',
    ],
    sea: 0x212143,
    foliage: 0xff8cb3,
  },
];

export const ROAD_KEYS = ['Search', 'Ferry', 'Procession'];
export const PITCH = ['Jade · I', 'Rose · II', 'Gold · III'];
export const TONES = [0x55e9d5, 0xff7095, 0xffc750];
export const ACTIONS = [
  'Ring',
  'Down',
  'Wings',
  'Strike',
  'Shift W',
  'Echo',
  'Swap',
  'Fold X',
  'Forge',
  'Brake',
  'Resize',
  'Fold X',
];
export const ALT: Record<number, string> = { 1: 'Up', 7: 'Fold Y', 11: 'Echo' };
