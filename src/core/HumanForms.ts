import type { BeingForm } from './BeingForms';

/**
 * The HUMAN form of the lower stages (0D, 1D, 2D, 4D): instead of being the creature of that
 * dimension (a point, a worm on a line, a flatworm, a 4D being), you are a human at normal size who
 * meets that world through real things: temple bells and a veena string (0D), a tightrope (1D), a
 * shadow-puppet theatre (2D), a temple you can slide through along W (4D). The same ideas, felt
 * with human hands. (3D has one form: there the human IS the being of the dimension.)
 *
 * Each form has 3 puzzles and a breakout (the last lock). Same shape as the being forms.
 */
export const HUMAN_FORMS: Record<number, BeingForm> = {
  0: {
    title: 'THE TEMPLE OF BELLS',
    axesLabel: 'NO DIRECTIONS · ONLY SOUND AND TIME',
    pitch: 'Stand in a temple at night: a point has no size, so you can only hear it.',
    intro: 'Here you are a person, in a small temple at night. Floating in the middle is a bindu, a point with no size at all. You can’t touch it or walk round it. You can only listen.',
    lockTitles: [
      'LOCK I · THE WOBBLE (TUNE THE BELL)',
      'LOCK II · NĀRADA’S RHYTHM (LISTEN, THEN ANSWER)',
      'LOCK III · STILL THE SHAKING POOL',
      'BREAKOUT · TWO NOTES MAKE A LINE (0D → 1D)',
    ],
    controlsHint: '<strong>WASD</strong> Walk · <strong>Drag / ← →</strong> Turn · <strong>Q / E</strong> Lower / higher · <strong>SPACE</strong> Strike / use · <strong>A + D</strong> Pull the string',
    youAre: 'A HUMAN IN THE TEMPLE OF BELLS · a point has no size, only sound',
    creature: {
      name: 'AJITA · WHO LISTENS TO A POINT',
      kidLine: 'I can’t see a point, it has no size! But I can hear it ring, and feel when two notes agree.',
      subtitle: 'a person listening to a point',
      can: ['Walk round the temple (WASD)', 'Tune a bell lower or higher (Q / E)', 'Strike a bell in a rhythm (SPACE)'],
      cannot: ['Touch the point: it has no size', 'Walk round it: there is no “round” in 0D', 'Make it bigger, until two notes pull it into a line'],
      senses: 'Only sound, and the time between sounds.',
      emblem: 'veena',
    },
    goals: [
      { goal: 'Tune your bell until the wobble stops.', how: 'Two bells ring together. When their notes are nearly the same you hear a wobble: wah-wah-wah. Stand at your bell and hold Q (lower) or E (higher) until the wobble stops and the ring turns green. Then hold still.' },
      { goal: 'Answer Nārada’s rhythm (3 rounds).', how: 'Listen while his veena plays a few notes. When it is your turn, strike the bell with SPACE in the same rhythm: the same gaps between the notes.' },
      { goal: 'Make the shaking pool still.', how: 'A wave keeps shaking the lotus pool. Stand at the pool’s edge and hold Q or E to slide your own wave earlier or later, until it is exactly opposite and the water goes still. Then hold still.' },
      { goal: 'Stretch the point into a line.', how: 'Hold A and D together at the veena: the string pulls tight between its two ends, and the point becomes a line.' },
    ],
    lockIntros: [
      'There are two bells: Nārada’s, and yours. Ring them together and listen. When two notes are nearly the same, they wobble. Make the wobble stop.',
      'Nārada plays a little rhythm on his veena. A point has no size, but it does have “before” and “after”. Answer him with your bell.',
      'Something keeps shaking the lotus pool, wave after wave. A wave can be cancelled by the exact opposite wave. Try it.',
      'Two notes, one at each end of the veena’s string… Pull them apart, and the point becomes a line.',
    ],
    naradaLocks: [
      'The wobble stopped! The notes agree exactly. Musicians tune their instruments just like this.',
      'You kept the rhythm! And that last one, clap · clap-clap · pause · clap… I didn’t make it up. It came from far, far away. I wonder who sent it.',
      'Stillness. Two opposite waves cancel each other out: noise-cancelling headphones do exactly this.',
      'The point is stretched into a line. Welcome to length!',
    ],
  },
  1: {
    title: 'THE TIGHTROPE OF ANANTA',
    axesLabel: 'X · ONE DIRECTION: FORWARD AND BACK',
    pitch: 'Walk a tightrope where you can only go forward or back.',
    intro: 'You are a person on a tightrope over the mist. Forward, or back: that is all a line allows. Anything that crosses your rope, you only meet where it touches it.',
    lockTitles: [
      'LOCK I · THE ROLLING HOOP',
      'LOCK II · WHAT PASSED THROUGH?',
      'LOCK III · ECHOES IN THE DARK',
      'BREAKOUT · THE ROPE BUCKLES (1D → 2D)',
    ],
    controlsHint: '<strong>W / S</strong> Forward / back · <strong>Drag / ← →</strong> Look · <strong>SPACE</strong> Clap / choose · <strong>A + D</strong> Push the ends',
    youAre: 'A HUMAN ON A TIGHTROPE · you can only go forward and back',
    creature: {
      name: 'AJITA · ON THE TIGHTROPE',
      kidLine: 'On my rope I can only go forward or back. Things that cross my rope seem to pop up out of nowhere!',
      subtitle: 'a person on a line',
      can: ['Walk forward and back along the rope (W / S)', 'Clap and listen to the echo (SPACE)', 'Guess a shape from its slice (SPACE)'],
      cannot: ['Step sideways: there is no sideways on a line', 'Walk round anything in the way', 'See the whole of what crosses the rope, only where it touches'],
      senses: 'Only what touches the rope, and echoes along it.',
      emblem: 'bacterium',
    },
    goals: [
      { goal: 'Get past the rolling hoop.', how: 'A big hoop rolls across your rope. On the rope you only see its slice: a wall that appears, grows, shrinks and vanishes. Walk forward (W) the moment it vanishes, before the next one comes.' },
      { goal: 'Name the three shapes that pass through your rope.', how: 'Each shape crosses the rope and you only see how wide its slice is, moment by moment. Wide in the middle and narrow at the ends? Always the same width? Watch, then walk to the sign with that shape and press SPACE.' },
      { goal: 'Cross the dark tunnel by echoes.', how: 'It is too dark to see. Press SPACE to clap: a quick echo means a door is shut close ahead, a slow echo means the way is open. Walk forward only when the echo is slow.' },
      { goal: 'Make the rope buckle.', how: 'Stand in the middle and hold A and D together: both ends push in, and the rope bends sideways into a curve. Now there is a new direction!' },
    ],
    lockIntros: [
      'A big hoop is rolling across your rope. You can’t see the hoop, only the part of it that touches your rope.',
      'Three shapes will pass through your rope, one by one. All you see is their slice. Can you tell what they were?',
      'The rope runs into a dark tunnel with doors that open and close. You can’t see them… but you can hear them.',
      'You have walked the whole line. Now push both ends together, and see what a line does when there’s no room.',
    ],
    naradaLocks: [
      'Through! To you the hoop was a wall that grew and vanished. From above, it was only a hoop rolling by.',
      'From slices alone you named the shapes. Doctors do the same with scans: slice by slice, they see inside you.',
      'You crossed in the dark by sound. Bats and dolphins see this way every night.',
      'The rope bent sideways… into a direction that wasn’t there before. Welcome to width!',
    ],
  },
  2: {
    title: 'THE SHADOW THEATRE',
    axesLabel: 'X · Y · A FLAT WORLD ON A SCREEN',
    pitch: 'Your shadow on a puppet-theatre screen is a person in a flat world.',
    intro: 'This is a shadow-puppet theatre, like the tholu bommalata of Andhra. A lamp shines on a big white screen, and your shadow on it is a person in a flat world. You can step back into 3D whenever you need to.',
    lockTitles: [
      'LOCK I · THE BALL’S SHADOW',
      'LOCK II · TURN IT TO FIT THE DOOR',
      'LOCK III · STEP OVER THE WALL (HOP)',
      'BREAKOUT · OUT OF THE SCREEN (2D → 3D)',
    ],
    controlsHint: '<strong>WASD</strong> Walk · <strong>Drag / ← →</strong> Turn · <strong>Q / E</strong> Turn the shape · <strong>F</strong> Hop · <strong>SPACE</strong> Use',
    youAre: 'A HUMAN AT THE SHADOW THEATRE · your shadow lives in a flat world',
    creature: {
      name: 'AJITA · AND HIS SHADOW',
      kidLine: 'My shadow lives on the flat screen. It can’t see “up”. But I can, and I can help it!',
      subtitle: 'a person and the flat shadow they cast',
      can: ['Walk your shadow across the screen (WASD)', 'Turn a 3D shape so its shadow fits (Q / E)', 'Step up out of the screen and land beyond a wall (F)'],
      cannot: ['Make your shadow see “up”: the screen has no up', 'Get your shadow past a wall on the screen by walking', 'Make one shadow show a whole 3D thing at once'],
      senses: 'Flat shadows: every 3D thing becomes a flat shape on the screen.',
      emblem: 'flatworm',
    },
    goals: [
      { goal: 'Name the three things passing through the screen.', how: 'A ball, a cube and a cone pass through the screen one at a time, and on the screen you only see their shadow-slice grow and shrink. Watch, then stand on the matching picture and press SPACE.' },
      { goal: 'Turn the shape so its shadow fits the door.', how: 'Stand at the stand by the lamp and hold Q / E to turn the cone. Its shadow changes: a triangle, or a circle. Turn it until the shadow fits the door in the screen, and your shadow can walk through.' },
      { goal: 'Get your shadow past the wall.', how: 'A wall on the screen blocks your shadow. Press F to step UP off the screen (into 3D) and land on the other side of the wall.' },
      { goal: 'Step out of the screen.', how: 'Walk your shadow to the bright edge of the screen and hold SPACE.' },
    ],
    lockIntros: [
      'Things are passing through the screen. On the flat screen you only see where they cut it: shapes that grow, change and vanish.',
      'This door in the screen only lets a certain shadow through. A 3D shape can cast very different shadows, depending on how you turn it.',
      'Your shadow is shut in by a wall. On a flat screen, nobody can ever get round a wall… unless they step “up”, a direction the screen doesn’t have.',
      'You helped your flat shadow see what a flat creature never can. Now step right out of the screen, into the world of depth.',
    ],
    naradaLocks: [
      'A circle that grew and shrank was a ball; a square that stayed the same was a cube. Flat people can only ever see slices.',
      'The same cone made a triangle shadow and a circle shadow. One thing, many shadows. Turning it was the trick.',
      'One step up, and over the wall! Trivikrama strode over the worlds the same way.',
      'Out of the screen and into depth. Welcome to 3D!',
    ],
  },
  4: {
    title: 'THE TEMPLE OF W',
    axesLabel: 'X · Y · Z · W · A TEMPLE WITH A FOURTH DIRECTION',
    pitch: 'Walk a temple with a fourth direction, W, and slide along it.',
    intro: 'You are a person in a temple with one extra direction, W. Slide along W and the walls and boxes change: some are only there at some W. You can get into places nobody in 3D could.',
    lockTitles: [
      'LOCK I · THROUGH THE WALL ALONG W',
      'LOCK II · INSIDE THE CLOSED CHEST',
      'LOCK III · LEFT SANDAL, RIGHT SANDAL',
      'BREAKOUT · MANY MOMENTS AT ONCE (4D → 5D)',
    ],
    controlsHint: '<strong>WASD</strong> Walk · <strong>Drag / ← →</strong> Turn · <strong>Q / E</strong> Slide along W · <strong>SPACE</strong> Use',
    youAre: 'A HUMAN WHO CAN SLIDE ALONG W · a fourth direction',
    creature: {
      name: 'AJITA · WHO WALKS ALONG W',
      kidLine: 'I can slide along W, a direction you can’t point to! Then walls aren’t always there, and boxes have no lids.',
      subtitle: 'a person with a fourth direction',
      can: ['Walk the temple (WASD)', 'Slide along W (Q / E): the world changes as you go', 'Reach inside closed boxes from along W (SPACE)'],
      cannot: ['Point to W: it is at right angles to all three directions you know', 'See all of W at once', 'Stay in one moment: time is the next direction up'],
      senses: 'A 3D slice of a 4D world, changing as you slide along W.',
      emblem: 'hyperbeing',
    },
    goals: [
      { goal: 'Get into the locked room.', how: 'The room has no door. Slide along W (Q / E) until its wall fades away (in that W-slice there is no wall), walk in, then slide back along W.' },
      { goal: 'Take the key out of the closed chest without opening it.', how: 'Three chests, all shut. Slide along W (Q / E): at some W you can see inside them. Find the one with the key, stand beside it and press SPACE to reach in along W.' },
      { goal: 'Turn the left sandal into a right sandal.', how: 'Only a right sandal fits the footprint. Pick up the left one (SPACE), slide all the way along W and back (Q / E): it comes back flipped, a right sandal! Put it on the footprint (SPACE).' },
      { goal: 'Step into many moments at once.', how: 'Go to the shrine of the tesseract and hold SPACE.' },
    ],
    lockIntros: [
      'A room with no door. In 3D you could never get in. But walls aren’t the same all along W…',
      'Three chests, all shut tight. From along W, a closed box is open, just as a square drawn on paper is open to you from above.',
      'Only a RIGHT sandal fits the footprint, and you have a LEFT one. In 3D you could never turn one into the other… but through W you can.',
      'At the shrine, the tesseract waits. Beyond W there is one more direction: time. Hold SPACE.',
    ],
    naradaLocks: [
      'In! The wall simply wasn’t there at that W. Nothing in 3D can keep out someone who moves along W.',
      'You took the key without opening the chest. From one direction up, every box is open.',
      'A right sandal! Turned through W, a left thing comes back as its mirror. Try explaining that to a cobbler.',
      'Many moments at once… Next comes the fifth direction: time itself.',
    ],
  },
};

/** "Be the creature" lines for the card, for the stages whose original form is the creature. */
export const BEING_PITCH: Record<number, string> = {
  0: 'Be the spark itself: a point with no size, only vibration.',
  1: 'Be a little worm on a line, who can only go forward and back.',
  2: 'Be a flatworm on a page, who can never see “up”.',
  4: 'Be a 4D being, sliding through the slices of W.',
};

export function humanForm(stage: number): BeingForm | null {
  return HUMAN_FORMS[stage] ?? null;
}
