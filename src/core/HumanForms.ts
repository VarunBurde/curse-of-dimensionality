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
    controlsHint: '<strong>WASD</strong> Walk · <strong>Q / E</strong> Lower / higher · <strong>SPACE</strong> Strike / use · <strong>A + D</strong> Pull the string',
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
      { goal: 'Make the lotus in the shaking pool sit still.', how: 'A wave keeps shaking the lotus pool. Stand at the pool’s edge and hold Q or E to slide your own wave earlier or later, until it is exactly opposite at the lotus. The lotus will sit still, though the water round it still moves. Then let go and wait.' },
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
      'The lotus sits still, right where the two waves are opposite. Elsewhere they still add up. That is why noise-cancelling headphones only work at your ear.',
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
    controlsHint: '<strong>W / S</strong> Forward / back · <strong>SPACE</strong> Clap / choose · <strong>A + D</strong> Push the ends',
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
      'LOCK I · THE SHADOW THAT OUTRUNS YOU',
      'LOCK II · TURN IT TO FIT THE DOOR',
      'LOCK III · STEP OVER THE WALL (HOP)',
      'BREAKOUT · OUT OF THE SCREEN (2D → 3D)',
    ],
    controlsHint: '<strong>WASD</strong> Walk · <strong>Q / E</strong> Turn the shape · <strong>F</strong> Hop · <strong>SPACE</strong> Use',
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
      { goal: 'Grow your shadow to ring the bell, then shrink it under the gate.', how: 'Toward the lamp (S) your shadow grows, and moves faster than you do. Toward the screen (W) it shrinks. Bring its head up to the glowing bell: the gate lifts. Then go small and slip under. Playing together: the gate stays up only while a friend’s shadow holds the bell.' },
      { goal: 'Turn the shape so its shadow fits the door.', how: 'Stand at the stand by the lamp and hold Q / E to turn the cone. Its shadow changes: a triangle, or a circle. Turn it until the shadow fits the door in the screen, and your shadow can walk through.' },
      { goal: 'Get your shadow past the wall.', how: 'A wall on the screen blocks your shadow. Press F to step UP off the screen (into 3D) and land on the other side of the wall.' },
      { goal: 'Step out of the screen.', how: 'Walk your shadow to the bright edge of the screen and hold SPACE.' },
    ],
    lockIntros: [
      'That tall fellow on the screen is your shadow. Step toward the lamp and see how he grows, and how he hurries! Half way to the lamp he is twice your size, and twice as fast.',
      'This door in the screen only lets a certain shadow through. A 3D shape can cast very different shadows, depending on how you turn it.',
      'Your shadow is shut in by a wall. On a flat screen, nobody can ever get round a wall… unless they step “up”, a direction the screen doesn’t have.',
      'You helped your flat shadow see what a flat creature never can. Now step right out of the screen, into the world of depth.',
    ],
    naradaLocks: [
      'One lamp, one straight line past your head, and a giant on the wall. They say Thales measured the great pyramid with nothing more than that.',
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
      'LOCK II · THE CLAP THAT WILL NOT END',
      'LOCK III · LEFT SANDAL, RIGHT SANDAL',
      'BREAKOUT · A FIFTH DIRECTION (4D → 5D)',
    ],
    controlsHint: '<strong>WASD</strong> Walk · <strong>Q / E</strong> Slide along W · <strong>SPACE</strong> Clap / use',
    youAre: 'A HUMAN WHO CAN SLIDE ALONG W · a fourth direction',
    creature: {
      name: 'AJITA · WHO WALKS ALONG W',
      kidLine: 'I can slide along W, a direction you can’t point to! Then walls aren’t always there. But every clap I make rings on and on.',
      subtitle: 'a person with a fourth direction',
      can: ['Walk the temple (WASD)', 'Slide along W (Q / E): the world changes as you go', 'Clap (SPACE), and turn things through W'],
      cannot: ['Point to W: it is at right angles to all three directions you know', 'See all of W at once', 'Clap twice quickly: in four directions every sound drags a tail'],
      senses: 'A 3D slice of a 4D world, changing as you slide along W.',
      emblem: 'hyperbeing',
    },
    goals: [
      { goal: 'Get into the locked room.', how: 'The room has no door. Slide along W (Q / E) until its wall fades away (in that W-slice there is no wall), walk in, then slide back along W.' },
      { goal: 'Give the listening gate three clean claps.', how: 'SPACE claps. In four directions a sound does not pass and stop: it leaves a tail. Wait until the disc over the gate shrinks inside its gold ring, then clap again. The gate’s ear moves along W: follow it with Q / E, because distance along W counts too.' },
      { goal: 'Turn the left sandal into a right sandal.', how: 'Three wheels each give the sandal a quarter turn (SPACE): FLAT on the ground, OVER on its back, and THROUGH W. It must lie on the right footprint, toes on toes and strap up.' },
      { goal: 'Open a fifth direction.', how: 'Go to the shrine of the tesseract and hold SPACE. Watch its 16 corners.' },
    ],
    lockIntros: [
      'A room with no door. In 3D you could never get in. But walls aren’t the same all along W…',
      'This gate has no lock. It listens. Clap, and hear what four directions do to a sound: her bell reached you just as blurred.',
      'Only a RIGHT sandal fits, and you have a LEFT one. Turn it any way you like in three directions and it stays a left. But there are three wheels here, and one of them turns through W.',
      'At the shrine the tesseract waits, with its 16 corners. There is one more direction, at right angles to all four. Hold SPACE.',
    ],
    naradaLocks: [
      'In! The wall simply wasn’t there at that W. Nothing in 3D can keep out someone who moves along W.',
      'Three clean claps! In four directions every sound drags a tail behind it. In three it passes and is gone, and in five as well. Remember that, when you want her to hear you.',
      'A right sandal! Half way round through W it was as thin as paper, and then it was its own mirror. Try explaining that to a cobbler.',
      'Sixteen corners became thirty-two. That is a fifth direction, one more that you can walk along.',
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
