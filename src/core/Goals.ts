import { formFor } from './Form';
import { beingForm } from './BeingForms';
import { humanForm } from './HumanForms';
import { activeSlot, activeTrial } from './CoopTrials';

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
    { goal: 'Find out what a point can do.', how: 'Try to move every way: W, A, S and D. Then find the one thing that still changes: press SPACE 3 times.' },
    { goal: 'Find which way the tide leans.', how: 'Hold A when the light turns blue (cold). Hold D when it turns gold (warm). Fill both bars.' },
    { goal: 'Answer Nārada’s rhythm (3 rounds).', how: 'Listen while the ring flashes gold. When it turns green, tap SPACE with the same rhythm: the same gaps between the beats.' },
    { goal: 'Make your note match Nārada’s (2 times).', how: 'Two notes that are nearly the same wobble: wah-wah-wah. Hold A to slide your note lower, D to slide it higher. When the wobble stops and the ring turns green, hold still.' },
    { goal: 'Make the shaking stop (2 times).', how: 'A wave keeps shaking your point. Send your own wave exactly the opposite way: hold A or D to slide your wave earlier or later until the ring goes still, then hold still.' },
    { goal: 'Stretch yourself into a line!', how: 'Hold A and D together until your point tears open into a line.' },
  ],
  // 1D
  [
    { goal: 'Swim past the golden wall.', how: 'The wall is a slice of a disk passing by. Wait until it shrinks away, then swim through (A / D).' },
    { goal: 'Hide inside the hollow ring, then get out the other side.', how: 'Slip in when its left wall opens, wait while the red bead passes, and leave when the right wall opens.' },
    { goal: 'Name the 3 flat shapes passing through your line.', how: 'Watch the golden slice: a square pops in and out, a circle swells smoothly, a triangle shrinks steadily. Swim under the matching outline (A / D) and press SPACE.' },
    { goal: 'Swim through the dark to the green beacon.', how: 'The doors are invisible now. Watch the sonar strip at the bottom: a grey echo just ahead means a door is shut. When that echo vanishes, swim (D) through. Three doors.' },
    { goal: 'Reach the beacon behind the wall.', how: 'A wall blocks the short way. Swim the OTHER way (D) all the way to the end of your line… and keep going!' },
    { goal: 'Bend your line into a brand-new direction!', how: 'Push the golden block all the way to the right, then hold SPACE.' },
  ],
  // 2D: the storybook
  [
    { goal: 'Guess which 3D toy is visiting your page (3 visitors).', how: 'Watch the golden slice grow and shrink, then stand on the picture of the toy it is.' },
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
    { goal: 'Lift the ring out of Flatland and put it in the socket.', how: 'Walk over the golden ring under the glass floor, press SPACE to lift it, carry it over the little wall, SPACE at the green socket.' },
    { goal: 'Push the magic block through all three holes.', how: 'Pick it up with SPACE and carry it to the wall. Q / E turns it to show its circle, square or triangle side (watch its shadow on the wall). Stand at the matching hole and press SPACE to push it through.' },
    { goal: 'Bring Rāma’s ring to the high altar.', how: 'Press Z to become tiny, walk through the mouse door and pick up the ring (SPACE). Walk out, press Z again, then X to become a giant and put the ring on the tall altar (SPACE).' },
    { goal: 'Find the hidden picture.', how: 'There are three pairs of golden footprints. Stand on one (you will look through your own eyes) and turn slowly with ← → or by dragging. Only one spot makes the pieces join into a picture. Then hold still!' },
    { goal: 'Light the three lamps, each at the size its test needs.', how: 'Z makes you tiny, X a giant. Your weight grows as size × size × size, your strength only as size × size. Stand on a test and press SPACE: the palm leaf, the jar on stilts, the stone lever. Playing together: each lamp is one player’s.' },
    { goal: 'Turn the left-handed crystal into a right-handed one.', how: 'Pick up the cyan crystal (SPACE) and put it in the purple well in the middle (SPACE). Hold E to turn it through W until it turns green, then put it in the green frame on the east side (SPACE).' },
    { goal: 'Rescue the 3 lamps from the sealed glass boxes.', how: 'Turn until the golden ring on the floor is inside a box: that is where you will land. Press F to blink inside, SPACE to take the lamp, blink out again with F, and put the lamps on the brass stand by the gate (SPACE). Playing together: each box has one player’s colour, and only that player can blink into it.' },
    { goal: 'Raise five different perfect solids on the five altars.', how: 'At an altar, Q / E choose the face (triangle, square, pentagon, hexagon) and SPACE how many meet at each corner. Under 360° round a corner it folds into a solid; exactly 360° it lies flat; more, it can’t close. Playing together: each altar is one player’s.' },
    { goal: 'Leap out of the sealed room after Hanumān!', how: 'Hold Q / E until the tesseract glows pink, step into its middle, then hold SPACE to follow Him through W.' },
  ],
  // 4D
  [
    { goal: 'Carry the glowing core to the pink ring.', how: 'SPACE picks up the core. Halfway across, slide along W (Q / E) so the next bridge appears under you. F blinks you ahead.' },
    { goal: 'Trap the core so it can’t escape along W.', how: 'A box only has walls in 3D. Slide to W −1.5 (Q) and press SPACE, then to W +1.5 (E) and press SPACE.' },
    { goal: 'Take the golden key out of a sealed chest without opening it.', how: 'At W = 0 the chests are solid. Slide along W (Q / E) until you can see inside them, stand at the chest with the key and press SPACE to reach in. Put the key on the glowing pedestal (SPACE).' },
    { goal: 'Untie the knotted thread without cutting it.', how: 'Stand in the pink ring under the knot. Slide along W with E until the rope glows pink, then press SPACE: one strand slips past the other along W.' },
    { goal: 'Make the tesseract’s shadow match the shape (3 times).', how: 'Stand at the turning stone. Hold Z or C to turn the tesseract through W, and watch its 3D shadow change shape. Stop when it matches the glowing outline.' },
    { goal: 'Stand on three plates at once!', how: 'Visit each plate at its own W (blue, violet, pink) and press SPACE to leave a golden copy of yourself there: you, from that moment. Friends can hold plates too!' },
  ],
  // 5D: time
  [
    { goal: 'Mend the old woman’s broken clay pot.', how: 'Walk up to the broken pot by the well. Hold Q to rewind it until it is whole again.' },
    { goal: 'Cross the stream on the bridge that fell long ago.', how: 'Stand at the end of the broken bridge and hold Q to rewind it until every plank is back. Then walk across to the light.' },
    { goal: 'Climb up to the temple terrace.', how: 'Stand by the mango seed and hold E to fast-forward it. Stop when the tree is big and its branches make steps (the green zone). Gone too far and it fell? Hold Q to go back. Then climb the branch steps.' },
    { goal: 'Open the temple door: both plates must be pressed at the same time.', how: 'Press T to start a Time Echo, walk onto the GOLD plate, and press T again. You jump back in time, and your echo walks to the gold plate again while you stand on the BLUE one. Playing together? A friend can stand on a plate instead!' },
    { goal: 'Find the little girl who got lost yesterday.', how: 'Stand on the glowing sand and hold Q to look back in time: a golden glow shows where she was at each moment. Follow her path through the grove (E brings the glow back toward now) until you find her, then press SPACE.' },
    { goal: 'Ring Tārā’s bell on the night you left.', how: 'Go to the still pool in the temple courtyard: it shows home. Hold Q / E to move along Tārā’s days until you find THE NIGHT YOU LEFT. Then tap SPACE in your rhythm: clap · clap-clap · (pause) · clap.' },
    { goal: 'Step onto the road where time splits.', how: 'Walk to the sundial inside the temple and hold SPACE.' },
  ],
  // 6D: branches
  [
    { goal: 'Get past the hungry calf AND through the locked gate.', how: 'Choose what to do with your sweet. Then press Q or E to step into the other branch, the world where you chose the other way. Walk past the calf in one world and through the gate in the other.' },
    { goal: 'Find the three keys for the shrine door.', how: 'Each key lies in a different branch (look at its coloured tag). Step between branches with Q / E, pick each key up with SPACE, and bring all three to the shrine door.' },
    { goal: 'Bring a lit lamp AND a fresh garland to the shrine.', how: 'It starts to rain, and you can only save one. Choose! Then fetch the lamp from the branch where you saved the lamps, and the garland from the branch where you saved the flowers. Put both on the shrine (SPACE).' },
    { goal: 'Cross the river on a bridge that is only finished across three branches.', how: 'In each branch the villagers built a different part of the bridge. Walk onto the planks, and when they end, press Q or E to step into the branch where the next part was built.' },
    { goal: 'Find the world where the kite dropped the key on your side of the wall.', how: 'At the choice stone, make two tiny choices (SPACE). They make four worlds. Step through them with Q / E, look where the kite landed in each, pick up the key in the world where it fell on your side, then open the garden gate with it.' },
    { goal: 'Fold the whole tree of choices.', how: 'Stand under the great banyan tree and hold SPACE.' },
  ],
  // 7D: the fold
  [
    { goal: 'Cross the wide river.', how: 'Press Q to pick a drier world (watch the map in the corner), then SPACE to fold there. In a world with little rain the river is a dry bed you can walk across.' },
    { goal: 'Reach the island shrine in the middle of the lake.', how: 'Pick a cold, wet world: press C for an ice age and E for plenty of rain. Then SPACE to fold. The lake freezes: walk across the ice.' },
    { goal: 'Collect three lotus seeds, each from a different world.', how: 'The map shows which world each seed grows in. Fold there (Q / E / Z / C, then SPACE), pick up the seed (SPACE) and bring all three to the stone pot.' },
    { goal: 'Reach the cave high on the cliff.', how: 'Fold to a warm, dry world (Q, Z, then SPACE) so a sand dune piles up against the cliff, and climb it. At the top, fold to an ice age (C, E, then SPACE) so the frozen waterfall makes a bridge to the cave.' },
    { goal: 'Walk across the rainbow to the floating island.', how: 'A rainbow needs sunshine AND rain at the same time. Fold to a warm world with a little rain (Q / E, Z / C, then SPACE). When the rainbow appears, walk up it.' },
    { goal: 'Stand where Gaṅgā flows in every world.', how: 'Walk down to Gaṅgā’s ghat by the river, where her light falls from the sky, and hold SPACE.' },
  ],
  // 8D: matter
  [
    { goal: 'Make a path of stones across the void.', how: 'Face the gap and press Q to make a stone out of energy. Out of energy? Press E at a boulder (or at a stone behind you) to turn it back into energy.' },
    { goal: 'Start a universe that makes stars.', how: 'At the golden egg, press Q to add matter and E to take it away, then SPACE to let it begin. Too little stays dark, too much collapses. Find “just right”.' },
    { goal: 'Light a star in the dark universe.', how: 'Stand in the dark circle and press Q again and again to pile matter up. With enough, gravity squeezes it until it lights up! Playing together: everyone adds matter.' },
    { goal: 'Make a planet where oceans and life could be.', how: 'Three rings circle your new star. Stand at a ring and press Q to make a planet there. Too close, it bakes; too far, it freezes. Find the ring where water stays liquid.' },
    { goal: 'Clear the wall of antimatter.', how: 'The shimmering blocks are antimatter. Press Q to make matter in front of a block: they meet, flash into light, and both vanish. Clear a path through, but don’t unmake the stones you stand on!' },
    { goal: 'Step into Śiva’s ring of fire.', how: 'Walk into the ring and hold SPACE.' },
  ],
  // 9D: laws
  [
    { goal: 'Climb up to the high ledge.', how: 'Hold Q to turn gravity down. Then press SPACE to jump: with weak gravity you leap very high! Hop up the rocks to the ledge.' },
    { goal: 'Cross the chasm.', how: 'Hold C to bend space until the two cliffs come close together (watch the grid on the ground), then walk across.' },
    { goal: 'Make Gaṅgā fall gently onto the dry land.', how: 'Stand on the stone platform. Set gravity (Q / E) and the bend of space (Z / C) until both needles are in the green, then press SPACE. Playing together: one of you on each dial.' },
    { goal: 'Make the iron stones line up into a path.', how: 'Stand at the lodestone: here Q / E turn the MAGNET law down and up. Turn it up until the iron stones lift out of the river and snap into a line, then walk across.' },
    { goal: 'Light the lamp hidden behind the dark planet.', how: 'Starlight travels in a straight line, but bent space bends it too. Stand at the lens stone and turn Z / C until the beam curves around the planet into the lamp.' },
    { goal: 'Catch the comet that comes once in 40 years.', how: 'Two ways. QUICK: stand in the ring by the heavy star and hold SPACE: near it your time runs slow, so 40 years outside pass in moments… but Tārā grows old. LONG: walk the long glowing path out to meet the comet. Your choice.' },
    { goal: 'Walk into Gaṅgā’s gentle spray.', how: 'Stand on the green land where she lands and hold SPACE.' },
  ],
  // 10D: the hidden lotus
  [
    { goal: 'Get past the knot on the rope.', how: 'Walk onto the rope and press Z to shrink. Now the rope is a big tube: walk sideways (A / D) to go around it, under the knot, and on to the end.' },
    { goal: 'See all three curled dimensions in the lotus bud.', how: 'Each pedestal is a probe: hold E for more energy (a shorter wave), Q for less. A curl appears once its probe is strong enough; smaller curls need more. The three share one budget that is only just enough, so find the least each one needs. Playing together: each of you holds one probe.' },
    { goal: 'Choose the universe Brahmā will shape.', how: 'Walk up to a bubble and press SPACE to look inside. Choose the one that can hold stars, rivers and life.' },
    { goal: 'Gather the three sparks in the donut world.', how: 'In this tiny world both directions are curled: walk off any edge and you come back on the other side. Use that to reach the sparks behind the walls (SPACE picks one up).' },
    { goal: 'Make the three particles the recipe asks for.', how: 'Each string can wobble in different patterns (Q / E at a string), and each pattern is a different particle. Match the pattern drawn above each string, then press SPACE to pluck it.' },
    { goal: 'Climb out of the universe.', how: 'Walk up the lotus stem to the top and hold SPACE.' },
  ],
  // 11D: the ocean of universes
  [
    { goal: 'Cross to the island on the string.', how: 'The string is a membrane wrapped round a hidden 11th dimension. At the coupling stone, hold E: as the coupling grows, so does the 11th dimension, until the string is a tube wide enough to walk on (green). Too wide (red) jams the arches: hold Q.' },
    { goal: 'Make two sheet-worlds touch.', how: 'Stand at the control stone and hold E to push the two glowing sheets together along the 11th dimension until they touch.' },
    { goal: 'Send your light down to all four worlds below.', how: 'Walk to each window (0D, 1D, 2D, 3D) and press SPACE. Look closely at the 3D window, and at the 0D one…' },
    { goal: 'Walk Ananta’s coil and light a lamp for every world you climbed.', how: 'Walk along the glowing coil. At each lamp press SPACE to remember that dimension. Light all of them.' },
    { goal: 'Bring hungry Nārada a ripe mango.', how: 'In each bubble, time runs at a different speed. Look into the three bubbles (SPACE). Find the one where time ran fastest and the mango is already ripe, take it (SPACE), and bring it to Nārada’s stone.' },
    { goal: 'Go home to where you began.', how: 'Walk into the centre of the ocean of light and hold SPACE.' },
  ],
];

/** "YOU ARE …" for the stage in the form it is being played. */
export function youAre(stage: number): string {
  const b = formFor(stage) === 'being' ? beingForm(stage) : humanForm(stage);
  return b?.youAre ?? YOU_ARE[stage] ?? '';
}

export function goalFor(stage: number, combinedLock: number): Goal | null {
  // Co-op: the team trials slotted in before the breakout have goals of their own
  const trial = activeTrial(stage, combinedLock);
  if (trial) return trial.goal;
  const slot = activeSlot(stage, combinedLock);
  const lock = slot.kind === 'inner' ? slot.lock : combinedLock;
  const b = formFor(stage) === 'being' ? beingForm(stage) : humanForm(stage);
  const g = b ? b.goals : GOALS[stage];
  if (!g) return null;
  return g[Math.min(g.length - 1, Math.max(0, lock))] ?? null;
}
