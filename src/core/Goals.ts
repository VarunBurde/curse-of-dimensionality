import { formFor } from './Form';
import { beingForm } from './BeingForms';
import { humanForm } from './HumanForms';

/**
 * "YOUR GOAL": who you are in this world and what you're trying to do right now, in words a
 * child can follow. One entry per lock of every stage (the HUD shows it under the lock row).
 * The moment-to-moment instruction still comes from each chamber's centre prompt.
 */

export interface Goal {
  /** What you are trying to do. */
  goal: string;
  /** How to do it (keys in CAPITALS). */
  how: string;
}

/** "YOU ARE …" per stage. */
export const YOU_ARE: string[] = [
  'A TINY SPARK · a point with no size',
  'A LITTLE WORM ON A LINE · you can only go forward and back',
  'A FLATWORM ON A PAGE · you can’t see “up”',
  'A HUMAN · you walk in 3D and see with two eyes',
  'A 4D BEING · you can slide along W',
  'A HUMAN WHO HOLDS TIME · you can rewind and fast-forward things',
  'A HUMAN WHO SEES EVERY BRANCH · you can step into the world where you chose differently',
  'A HUMAN WHO FOLDS POSSIBILITY · you can jump to any world that could have happened',
  'A HUMAN WHO MAKES MATTER · you can turn energy into matter and back',
  'A HUMAN WHO TURNS THE LAWS · gravity and space are dials',
  'A HUMAN WHO CAN SHRINK TO THE HIDDEN DIMENSIONS · tiny curled dimensions are everywhere',
  'A HUMAN ON THE OCEAN OF UNIVERSES · whole universes float like bubbles',
];

export const GOALS: Goal[][] = [
  // 0D
  [
    { goal: 'Ring the bell in the dark (3 times).', how: 'One small push won’t ring it. The worm above rides its swing: tap A as it swings left and D as it swings right, once each time, and the swing grows. Push against it and you stop it. When two bells hang there, only the worm’s may ring. SPACE hushes them both. Playing together: one pushes each way.' },
    { goal: 'Find every note hidden in the hum (3 hums).', how: 'The hum is several pure notes at once. Slide your own note with A (lower) and D (higher). When it meets a hidden one, yours swells: press SPACE to take that note out. Take them all, and there is silence.' },
    { goal: 'Answer Nārada’s rhythm (3 rounds).', how: 'Listen while the ring flashes gold. When it turns green, tap SPACE with the same rhythm: the same gaps between the beats.' },
    { goal: 'Make your note match Nārada’s (2 times).', how: 'Two notes that are nearly the same wobble: wah-wah-wah. Hold A to slide your note lower, D to slide it higher. When the wobble stops and the ring turns green, hold still.' },
    { goal: 'Make the shaking stop (2 times).', how: 'A wave keeps shaking your point. Send your own wave exactly the opposite way: hold A or D to slide your wave earlier or later until the ring goes still, then hold still.' },
    { goal: 'Stretch yourself into a line!', how: 'Hold A and D together until your point tears open into a line.' },
  ],
  // 1D
  [
    { goal: 'Swim past the golden wall.', how: 'W / S moves the flatworm above you. A / D moves both of you. Wait for the golden slice to disappear, then swim right.' },
    { goal: 'Hide inside the hollow ring, then get out the other side.', how: 'Slip in when its left wall opens, wait while the red bead passes, and leave when the right wall opens.' },
    { goal: 'Make the right number of beads fly off each end.', how: 'Count the green rings over each end. A / D choose how many beads you strike in from the left, Q / E from the right, SPACE strikes. The big gold bead is three times as heavy, and sends some of the push back.' },
    { goal: 'Swim through the dark to the green beacon.', how: 'The doors are invisible. On the strip at the bottom, a blip shows up when your ping comes home: the further it bounced, the later it is. Close blip: wait. Far blip: swim (D). Three doors, and the last one slides.' },
    { goal: 'Reach the beacon behind the wall.', how: 'A wall blocks the short way. Swim the OTHER way (D) all the way to the end of your line… and keep going!' },
    { goal: 'Bend your line into a brand-new direction!', how: 'Two golden props hold the line stiff. Swim to each and press SPACE to pull it out (with friends, Ananta’s Hand pulls them: Q / E). Then push the crystal to the right end and hold SPACE.' },
  ],
  // 2D: the storybook
  [
    { goal: 'Guess which 3D toy is visiting your page (3 visitors).', how: 'Q / E raises or lowers Ajita. Watch the golden slice of the visiting toy. Move onto the matching picture with WASD.' },
    { goal: 'Cross the gap to the green hexagon.', how: 'The donut above can make a bridge. Hold Q or E until its two circles join, then slither across.' },
    { goal: 'Open all three doors and reach the green hexagon.', how: 'Turn each toy (Q / E) until its shadow matches the shape drawn on its door. Together: each of you turns the toy over your own coloured door.' },
    { goal: 'Find the Priest: the citizen with the most sides.', how: 'From above it is all fog. Slither round each citizen and watch your eye strip: every change in shading is a corner. Press SPACE beside the one with the most sides.' },
    { goal: 'Get the golden key out of the box that has no door.', how: 'Turn the rainbow (Q / E) so one foot lands on the key. Stand in the other foot, press SPACE, then take the key to the green hexagon.' },
    { goal: 'Collect 4 drops of Gangā and fill the lotus pot.', how: 'Face a square and press F to hop over its wall. Red walls are too tall to hop. Together: collect the drops with YOUR colour ring.' },
    { goal: 'Lay one thread round all eight seeds.', how: 'At the stake, Q / E lay the same thread in another shape (triangle, square, hexagon, circle). SPACE pulls it tight; every seed inside sprouts.' },
    { goal: 'Open both doors with the letter keys.', how: 'SPACE picks up a key. If the door wants it backwards, HOP (F) while carrying it. Turn it with Q / E, then SPACE at the door.' },
    { goal: 'Light the lotuses printed on the back of the page.', how: 'This page is a Möbius strip. Slither off the right (or left) edge: you come in at the other edge, upside down, on the back. Touch your lotus there. Together: each of you goes round for your own lotus.' },
    { goal: 'Ride the giant ball up out of Flatland!', how: 'Go to the middle of the circle. When it turns green (rising), hold SPACE.' },
  ],
  // 3D: the temple
  [
    { goal: 'Move the ring with your 2D shadow.', how: 'Stay on the star. Hold Q to aim the flatworm at the ring. SPACE lifts it over the wall. Hold E to reach the green socket, then SPACE to drop it.' },
    { goal: 'Push the magic block through all three holes.', how: 'Pick it up with SPACE and carry it to the wall. Q / E turns it to show its circle, square or triangle side (watch its shadow on the wall). Stand at the matching hole and press SPACE to push it through.' },
    { goal: 'Throw the lamp so it goes through the ring and comes back to you.', how: 'Stand on the golden ring on the floor. Q / E sets how fast you throw (white arrow), SPACE throws. Too slow: it falls into the stone. Past ×1.41: it never returns. Three rings: one far, one near, one to the side. Playing together: each ring is one player’s.' },
    { goal: 'Find the hidden picture.', how: 'There are three pairs of golden footprints. Stand on one (you will look through your own eyes) and turn slowly with ← → or by dragging. Only one spot makes the pieces join into a picture. Then hold still!' },
    { goal: 'Light the three lamps, each at the size its test needs.', how: 'First fetch the flame: press Z to go tiny, walk in through the mouse door, take it (SPACE), walk out. Z makes you tiny, X a giant. Your weight grows as size × size × size, your strength only as size × size. Stand on a test and press SPACE: the palm leaf, the jar on stilts, the stone lever. Playing together: each lamp is one player’s.' },
    { goal: 'Turn the left-handed crystal into a right-handed one.', how: 'Pick up the cyan crystal (SPACE) and put it in the purple well in the middle (SPACE). Hold E to turn it through W until it turns green, then put it in the green frame on the east side (SPACE).' },
    { goal: 'Rescue the 3 lamps from the sealed glass boxes.', how: 'Turn until the golden ring on the floor is inside a box: that is where you will land. Press F to blink inside, SPACE to take the lamp, blink out again with F, and put the lamps on the brass stand by the gate (SPACE). Playing together: each box has one player’s colour, and only that player can blink into it.' },
    { goal: 'Raise five different perfect solids on the five altars.', how: 'At an altar, Q / E choose the face (triangle, square, pentagon, hexagon) and SPACE how many meet at each corner. Under 360° round a corner it folds into a solid; exactly 360° it lies flat; more, it can’t close. Playing together: each altar is one player’s.' },
    { goal: 'Leap out of the sealed room after Hanumān!', how: 'Hold Q / E until the tesseract glows pink, step into its middle, then hold SPACE to follow Him through W.' },
  ],
  // 4D
  [
    { goal: 'Carry the glowing core to the pink ring.', how: 'SPACE picks up the core. At the middle, use Q / E to slide through W. Watch the human below change size as the next bridge appears.' },
    { goal: 'Trap the core so it can’t escape along W.', how: 'Six walls hold it in our three directions, and it slips out along W. Get to the end of W it is heading for (Q / E) before it does, and press SPACE as it arrives. It bounces: race it to the other end. Together: each of you has your own wall.' },
    { goal: 'Take the golden key out of a sealed chest without opening it.', how: 'At W = 0 the chests are solid. Slide along W (Q / E) until you can see inside them, stand at the chest with the key and press SPACE to reach in. Put the key on the glowing pedestal (SPACE).' },
    { goal: 'Untie the knotted thread without cutting it.', how: 'Stand in the pink ring under the knot. Slide along W with E until the rope glows pink, then press SPACE: one strand slips past the other along W.' },
    { goal: 'Make the tesseract’s shadow match the shape (3 times).', how: 'Stand at the turning stone. Hold Z or C to turn the tesseract through W, and watch its 3D shadow change shape. Stop when it matches the glowing outline.' },
    { goal: 'Spin the tesseract two ways at once, and part its corners.', how: 'Q / E turn it in one plane, Z / C in a second plane that meets the first in a single point. Give both the same speed and every corner goes round its own circle. Then hold SPACE. Together: each of you has one turn.' },
  ],
  // 5D: five directions
  [
    { goal: 'Light the lamp in the room with no door.', how: 'Q / E slides you along W, and the walls go on for ever that way. Hold C to slide along V until they end, then walk in and press SPACE.' },
    { goal: 'Cross the stream on stones that change size.', how: 'Each round stone has its own place in W and V. Get closer to it with Q / E and Z / C and it swells. Find a place where the stone you are on and the next one are both big, then step across.' },
    { goal: 'Turn the bronze rod into our space and climb it.', how: 'Only its shadow is short. Stand at its foot: Q / E turns it out of W, Z / C turns it out of V. When its whole length is here, it becomes solid.' },
    { goal: 'Ring the three bells with lanterns that bend.', how: 'Z / C chooses how many times the lantern goes round the hidden circle, and which way. More turns bend it more. SPACE sends it.' },
    { goal: 'Keep the moon circling the lamp for two whole orbits.', how: 'With five open directions, orbits fall apart. Q pulls the moon in, E pushes it out. Small, early nudges work best.' },
    { goal: 'Ring Tārā’s bell on the night you left.', how: 'Go to the still pool in the temple courtyard: it shows home. Hold Q / E to move along Tārā’s days until you find THE NIGHT YOU LEFT. Then tap SPACE in your rhythm: clap · clap-clap · (pause) · clap.' },
    { goal: 'Open a sixth direction.', how: 'Walk to the sundial inside the temple and hold SPACE.' },
  ],
  // 6D: branches
  [
    { goal: 'Bring both Ajitas to their lights at the same moment.', how: 'Q / E chooses which one walks, and holding SPACE moves both. Once the red thread is tied, every step moves both. A wall stops only the one in front of it, and that is how you change the gap between them.' },
    { goal: 'Board the ferry three times.', how: 'WASD pushes the raft, and it keeps gliding. Match the ferry’s place AND its speed, then press SPACE to throw the rope. The six lamps on its mast show which numbers agree.' },
    { goal: 'Turn the key until it fits the pale shape.', how: 'Touch one pillar (SPACE), then another: the key turns a quarter from the first direction toward the second. The small shapes above the pillars show where each part points now.' },
    { goal: 'Carry the long ladder round the corner.', how: 'WASD moves it, Q / E turns it. The map shows every place it could be at this angle as one bright patch, and the ladder as a point.' },
    { goal: 'Bring the kite down on your side of the wall.', how: 'Touch the chime or open the window, or neither, then let the kite go. Four tiny differences, four flights. Take the key from the one that falls on your side, and open the garden gate.' },
    { goal: 'Become one again.', how: 'Walk to the banyan, where the other Ajita waits, and hold SPACE.' },
  ],
  // 7D: the fold
  [
    { goal: 'Cross the wide river.', how: 'Press Q to pick a drier world (watch the map in the corner), then SPACE to fold there. In a world with little rain the river is a dry bed you can walk across.' },
    { goal: 'Reach the shrine on the island.', how: 'Touch one pillar (SPACE), then another: a bridge grows from the third pillar on their line. Touch the same two in the other order and it grows the other way. Someone must walk out to reach the last pair.' },
    { goal: 'Find the lamp that lies.', how: 'Each bell hears the four lamps in its circle. Two dots: an even number burn, and the bell is content. One dot: odd, and something is wrong. Go to the lamp that is lying, or to the bowl if none is. Four rounds.' },
    { goal: 'Raise the great stair with brackets alone.', how: 'Stand between two neighbouring stones and press SPACE to join them. Their order never changes. When one stone is left, ▲ raises the stair and ▼ sinks it. Climb to the cave.' },
    { goal: 'Stand under your own rainbow, and climb it.', how: 'Fold to a world with rain and a LOW Sun (C lowers it, E brings rain, SPACE folds). The bow goes where you go: find the place where its two feet rest on your two ringed stones, and hold still.' },
    { goal: 'Stand where Gaṅgā flows in every world.', how: 'Walk down to Gaṅgā’s ghat by the river, where her light falls from the sky, and hold SPACE.' },
  ],
  // 8D: matter
  [
    { goal: 'Make a path of stones across the void.', how: 'Light makes matter only in pairs. Face a square: Q makes a stone there and sends its anti-stone two squares west, E sends it east. A stone may never touch an anti-stone, or both flash back into light. SPACE takes a pair back. Playing together: one of you sends twins west, the other east.' },
    { goal: 'Start a universe that makes stars.', how: 'At the golden egg, press Q to add matter and E to take it away, then SPACE to let it begin. Too little flies apart and stays dark, too much falls back in. The amount in between is called the critical density.' },
    { goal: 'Light a star that lasts.', how: 'In the dark circle, each press of Q doubles the gas. Anything glows while it is squeezed. Press SPACE to let go and see if it goes on shining: too little cools and fades, far too much burns itself out. Playing together: everyone pulls.' },
    { goal: 'Make a planet where oceans could be.', how: 'Look at how bright your star is and how far out each ring lies. Twice as far is a quarter as warm. Find the ring that gets as much light as Earth, and press Q at its marker. E unmakes a planet that bakes or freezes. Playing together: one ring each.' },
    { goal: 'Fit the second stack into the gaps of the first.', how: 'The gaps between stacked balls grow with every new direction. At the left mark, Q / E choose how many directions there are. At the right mark, SPACE drops the second stack. It should fit with no room to spare.' },
    { goal: 'Step into Śiva’s ring of fire.', how: 'Walk into the ring and hold SPACE.' },
  ],
  // 9D: laws
  [
    { goal: 'Climb up to the high ledge.', how: 'Hold Q to turn gravity down. Then press SPACE to jump: with weak gravity you leap very high! Hop up the rocks to the ledge.' },
    { goal: 'Find the one lamp in 19,683.', how: 'Nine dials with three settings hide one lamp. Stand at a dial and turn it (Q / E): the bell says if you are nearer, further, or just as far. Change ONE dial at a time. You have eighteen flames, one for each turn. The lamp will bend space and bring the far cliff to you.' },
    { goal: 'Bring Gaṅgā down gently.', how: 'Water that falls further lands faster. From the stone platform move Śiva’s locks up and down (Q / E), so that every drop is short enough, then press SPACE to let her fall. Three falls.' },
    { goal: 'Make the iron stones line up into a path.', how: 'Stand at the lodestone: here Q / E turn the MAGNET law down and up. Turn it up until the iron stones lift out of the river and snap into a line, then walk across.' },
    { goal: 'Light the lamp behind the dark star, from both sides.', how: 'Heavy things bend space, and light follows. At the glass ring, Z / C aim the light and SPACE sends it. The nearer it passes the dark star, the more it bends; too near and it is swallowed. Send one over and one under (Q / E change sides). Three lamps.' },
    { goal: 'Catch the comet that comes once in 40 years.', how: 'Two ways. QUICK: stand in the ring by the heavy star and hold SPACE: near it your time runs slow, so 40 years outside pass in moments… but Tārā grows old. LONG: walk the long glowing path out to meet the comet. Your choice.' },
    { goal: 'Walk into Gaṅgā’s gentle spray.', how: 'Stand on the green land where she lands and hold SPACE.' },
  ],
  // 10D: the hidden lotus
  [
    { goal: 'Get past the knot on the rope.', how: 'Walk onto the rope and press Z to shrink. Now the rope is a big tube: walk sideways (A / D) to go around it, under the knot, and on to the end.' },
    { goal: 'Find where the pull starts to grow faster, three times over.', how: 'Each stone is half as far from the golden weight. Out in ordinary space the pull grows 4 times a stone. Nearer than a hidden pair of directions is wide, it grows 16 times, then 64, then 256. Press SPACE on the first stone of each change to plant a petal. Playing together: one change each.' },
    { goal: 'Make your little circle sing each door’s song.', how: 'A string can run round a circle (travel) or be wrapped round it (winding). Set both, and your circle’s size, with Q / E at the three stands, until your song and the door’s are one. The side panel shows both songs. Playing together: one stand each.' },
    { goal: 'Gather the three sparks in the donut world.', how: 'In this tiny world both directions are curled: walk off any edge and you come back on the other side. Use that to reach the sparks behind the walls (SPACE picks one up).' },
    { goal: 'Make the three particles the recipe asks for.', how: 'Only a whole number of waves fits on a string. Hold Q / E at a string to shake it slower or faster: it goes limp in between, then snaps to the next pattern. Match the green shape drawn behind it, then press SPACE to pluck it.' },
    { goal: 'Climb out of the universe.', how: 'Walk up the lotus stem to the top and hold SPACE.' },
  ],
  // 11D: the ocean of universes
  [
    { goal: 'Cross to the island on the string.', how: 'The string has a hidden circle inside. At a coupling stone, E doubles the pull and Q halves it: the more pull, the wider the road. Too thin and you fall through; too wide and it jams under an arch. One road keeps still, one shrinks, one grows. Playing together: someone must stay at a stone while the others cross.' },
    { goal: 'Make two sheet-worlds touch.', how: 'They swing, each at its own beat. At the control stone, Q pushes the top one and E the bottom one. A push helps only if the sheet is already swinging toward the other. Playing together: one sheet each.' },
    { goal: 'Send your light down to all four worlds below.', how: 'Walk to each window (0D, 1D, 2D, 3D) and press SPACE. Look closely at the 3D window, and at the 0D one…' },
    { goal: 'Walk Ananta’s coil and remember every world you climbed.', how: 'Open a lamp with SPACE. It asks for ten seconds of its world. Q / E change something, SPACE says “now” or “that’s it”. Do them in any order. Playing together: the lamps are shared out.' },
    { goal: 'Bring hungry Nārada three ripe mangoes.', how: 'A tree grows by its own clock, and clocks run slower deeper in a well. Measure each well (SPACE), work out how old each tree is in there, and pick the one that is just ripe. Playing together: each of you measures different wells.' },
    { goal: 'Go home to where you began.', how: 'Walk into the centre of the ocean of light and hold SPACE.' },
  ],
];

/** "YOU ARE …" for the stage in the form it is being played. */
export function youAre(stage: number): string {
  const b = formFor(stage) === 'being' ? beingForm(stage) : humanForm(stage);
  return b?.youAre ?? YOU_ARE[stage] ?? '';
}

export function goalFor(stage: number, lock: number): Goal | null {
  const b = formFor(stage) === 'being' ? beingForm(stage) : humanForm(stage);
  const g = b ? b.goals : GOALS[stage];
  if (!g) return null;
  return g[Math.min(g.length - 1, Math.max(0, lock))] ?? null;
}
