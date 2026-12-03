/**
 * Every co-op team trial in the game: 65 puzzles plus the Tesseract, and no two alike. Each
 * dimension has its own (up to six, enough for the form of that world with the fewest puzzles of
 * its own); the other form of the same world plays the first of them. The mechanics live in
 * src/chambers/coop/puzzles/, under the same id.
 */

export interface TrialWords {
  id: string;
  name: string;
  goal: string;
  how: string;
  intro: string;
  hint: string;
}

const w = (id: string, name: string, goal: string, how: string, intro: string, hint: string): TrialWords => ({ id, name, goal, how, intro, hint });

export const TRIAL_CATALOG: TrialWords[][] = [
  // 0D · sound and stillness
  [
    w('notes', 'GATHER THE SCATTERED NOTES', 'Gather every note in your colour.', 'Walk into the glowing notes of your colour.', 'Nārada’s song has scattered into notes. Each note answers only its own colour: gather yours.', 'Only notes in your colour come to you. Call your friends to theirs.'),
    w('callAnswer', 'CALL AND ANSWER', 'Ring the bells back in the order they rang.', 'Watch the tune, then press SPACE at each bell when its ring glows.', 'Nārada plays a tune on three bells. Play it back, each bell on its turn.', 'A wrong bell starts the tune again. Watch which bell glows.'),
    w('countPulses', 'COUNT THE PULSES', 'Count the pulses of your light, and answer with the same number.', 'Watch your lamp pulse. Tap SPACE on your pad that many times, then SPACE on the green bell to answer.', 'A point has no size, but it can count. Each lamp pulses a few times: count yours.', 'A wrong answer clears your count. The lamp rests between counts.'),
    w('stillness', 'THE SILENT CENTRE', 'Stand perfectly still in your circle until it fills.', 'Walk into your circle and let go of every key.', 'The point that does not move hears everything. Be still, and the circle fills with light.', 'Any step, even a small one, empties your circle. Let go of the keys and wait.'),
    w('wobble', 'TUNE OUT THE WOBBLE', 'Tune your string until its light stops wobbling.', 'Stand at your string. Q lowers the note, E raises it. The slower the wobble, the closer you are.', 'Two notes that are nearly the same make a wobble, called “beats”. When they are exactly the same, the wobble stops.', 'Watch the wobble: if it gets faster, you went the wrong way.'),
    w('hush', 'HUSH THE DRONES', 'Quiet every droning spark of your colour.', 'Chase a drone and hold SPACE next to it until it falls silent.', 'Restless sparks hum around the point. Catch yours and hold them until they hush.', 'A drone drifts away while you chase it. Stay close and keep holding SPACE.'),
  ],
  // 1D · the line
  [
    w('lineBeads', 'BEADS ON THE THREAD', 'Catch the beads of your colour as they slide along your thread.', 'You can only move along your thread (A / D). Meet your beads; dodge the dark ones.', 'On a line there is only forward and back. Beads slide along your thread: catch yours, and let the dark beads pass… if you can.', 'A dark bead knocks a caught bead loose. Step aside by waiting at an end.'),
    w('sonar', 'THE ECHO ROUND', 'Find the hidden stones by their echoes, and dig them up.', 'Press SPACE to ping. Hidden stones flash when the echo touches them. Stand on one and press SPACE to dig.', 'The worm sees with sound. Ping, and listen where the echoes come back from.', 'The flash only lasts a moment. Ping again from somewhere new.'),
    w('bumpBeads', 'THE KNOTTED LINE', 'Push every bead into its own slot on the line.', 'Walk into a bead to push it along the line (A / D). Beads can’t pass each other; hold SPACE to slip past one.', 'On a line, nothing can pass anything. Push the beads in the right order, or they jam.', 'Push the bead nearest each end first; a bead can only go where the line is clear.'),
    w('relay', 'THE WORM’S RELAY', 'Carry the glowing baton from one end of the line to the other.', 'Each of you runs your own stretch. Press SPACE beside the baton to take it, and at the end of your stretch to hand it on.', 'Many little worms, one long line. Pass the light along it.', 'You can’t leave your own stretch. Wait at its end for the baton.'),
    w('holdKnots', 'HOLD THE THREE KNOTS', 'Light all three knots at the same moment.', 'Stand on the knot in your colour. It stays lit a few seconds after you step off.', 'Three knots on the thread must glow together. Count down, and step on!', 'A knot stays lit only a few seconds. Wait on yours until the others are lit.'),
    w('sonarHorns', 'TURN THE SONAR HORNS', 'Turn the three horns so every sound beam reaches the crystal.', 'Stand beside your horn and press SPACE to turn it one step.', 'Three horns, three beams of sound. When all three meet in the crystal, it sings.', 'A beam turns green when it hits the crystal.'),
  ],
  // 2D · the page
  [
    w('inkPage', 'INK THE PAGE', 'Colour every square of your part of the page.', 'Walk over the squares with your colour’s border.', 'A flatworm’s page has no up. Ink yours square by square.', 'The squares you still need glow faintly. Look for the gaps.'),
    w('flipSquares', 'FLIP THE SQUARES', 'Turn every square of the grid gold.', 'Stand on a square in your column and press SPACE. It flips, and so do its neighbours.', 'Every square you flip flips its neighbours too. Think before you press.', 'Flipping the same square twice undoes it. Work row by row from the top.'),
    w('shadowPuppets', 'SHADOW PUPPETS', 'Turn your shape until its shadow fits the outline on the page.', 'Stand by your shape. Q and E turn it.', 'A flatworm only ever sees shadows. Turn a 3D shape and its shadow changes completely.', 'Look at the outline’s length and width, then turn.'),
    w('inkLines', 'JOIN THE INK LINES', 'Turn the tiles so the ink runs from the well to the pen.', 'Stand on a tile in your row and press SPACE to turn it.', 'The ink can only flow along the page. Join the lines from the inkwell to the pen.', 'The ink shows how far it gets. Fix the first tile it stops at.'),
    w('tornPage', 'SLIDE THE TORN PAGE', 'Slide the pieces back so the picture is whole.', 'Stand on a piece of your colour beside the gap and press SPACE to slide it in.', 'A page torn into pieces, with one gap. In a flat world, pieces can only slide.', 'Only a piece beside the gap can move. Solve the top row first.'),
    w('whatPassed', 'WHAT PASSED THROUGH?', 'Name the shape that passes through the page from its slices.', 'Watch the slice grow and shrink, then stand on the right answer and press SPACE.', 'Something from 3D is passing through Flatland. You only see where it touches the page.', 'A circle that grows and shrinks is a ball. A square that stays a square is a cube. A circle that shrinks to a point is a cone.'),
  ],
  // 3D · the body
  [w('hanoi', 'HANUMĀN’S TOWER', 'Move the whole tower to the gold peg.', 'Press SPACE at a peg to lift its top disc, and at another to set it down. Never put a bigger disc on a smaller one.', 'Hanumān carried a whole mountain. You only need to move a tower, one disc at a time.', 'Move the smallest disc every other move, always the same way round.')],
  // 4D · W
  [
    w('wShards', 'SHARDS OF THE HYPERCUBE', 'Gather the shards of your colour. Each one is at its own W.', 'Q and E slide you through W. A shard appears when your W matches its W; then walk into it.', 'In 4D, a thing can be right beside you and invisible, because it is somewhere else along W.', 'The shard’s ring shows its W. Slide until the ring turns bright.'),
    w('foldedDoors', 'FOLDED DOORS', 'Reach the island in the middle, cut off by the void.', 'Step onto a door and press SPACE: you come out of its twin. Find the doors that lead in.', 'Fold space like a page and two far places touch. These doors come in pairs.', 'Doors of the same colour are twins. Try each pair once.'),
    w('wKnot', 'THE KNOT IN W', 'Free every ring from the post and hang it on its hook.', 'Press SPACE at your ring to lift it into W, then carry it out while it glows. Hang it with SPACE at its hook.', 'In 3D a ring around a post is stuck. In 4D you can lift it through W, past the post.', 'The ring falls back out of W after a few seconds. Lift it and walk straight out.'),
    w('turnHypercube', 'TURN THE HYPERCUBE', 'Turn the hypercube until the gold cell faces you.', 'Each of you turns it in one 4D plane: SPACE at your pedestal.', 'A hypercube can turn in ways a cube can’t: in planes that include W. Turn it in each.', 'Each turn is a quarter turn. Four turns bring a plane back to the start.'),
    w('manyMoments', 'MANY MOMENTS AT ONCE', 'Press both of your buttons at the same moment: one with you, one with your past self.', 'Hold SPACE to record your walk. Your past self replays it while you stand on the other button.', 'A 4D being sees many moments at once. Your past self can help your present self.', 'Record standing on the far button, then run to the near one while it replays.'),
    w('eightCells', 'THE EIGHT-CELL CAGE', 'Walk through every cell of the tesseract’s unfolded net, each once only.', 'Press SPACE on a cell of your colour next to the bead to draw the path on. Start on gold, end on cyan.', 'Unfold a tesseract and you get eight cubes. Walk them all without stepping back.', 'The end cell is right next to the start, so you must go all the way round. Stuck? SPACE on gold starts again.'),
  ],
  // 5D · time
  [
    w('noonClocks', 'STOP THE CLOCKS AT NOON', 'Stop every clock with its hand pointing straight up.', 'Press SPACE at your clock to stop it. A clock stopped wrong starts again.', 'Each clock runs at its own speed. Catch yours at noon.', 'Press just before the hand reaches the top; it moves while you press.'),
    w('footprints', 'FOOTPRINTS OF YESTERDAY', 'Follow your trail of yesterday’s footprints from its inner end to its outer end.', 'Step on the first print, then from print to print. Step off the trail and you start again.', 'Time is a road. Yesterday is still back there: follow its footprints without straying.', 'Walk slowly: the trail curves, and only the prints near you count as the trail.'),
    w('mangoTree', 'THE MANGO TREE', 'Grow your tree until it has ripe mangoes, then let go.', 'Hold SPACE at your tree to fast-forward it. Let go when the mangoes are golden.', 'With time in your hands, a seed becomes a tree in seconds. Too long, and the fruit falls.', 'Let go as soon as the fruit turns gold. If it rots, the tree starts again.'),
    w('fallingBridge', 'THE FALLING BRIDGE', 'Cross the crumbling bridge to your lamp at the far end.', 'Hold SPACE to slow time: the falling stones slow down for you. Walk between them.', 'The bridge is crumbling, and stones fall across it. With time in your hands, you can make them fall slowly.', 'The shadows show where stones will land. Slow time and slip past.'),
    w('upstream', 'AGAINST THE CURRENT', 'Walk up the river of time and touch your lamp at its spring.', 'Walk against the current. Floating logs push you back.', 'Time flows one way. Walking back up it takes effort.', 'Wait for a gap between the logs, then go.'),
  ],
  // 6D · branches
  [
    w('threeWorlds', 'STEP BETWEEN BRANCHES', 'Bring each key from the branch where it lies to the door in your own branch.', 'Q and E step between three branches. SPACE picks up a key and opens a door.', 'Every choice splits the world. Here, three branches lie on top of each other.', 'A key glows faintly in branches where it isn’t. Step into its branch to pick it up.'),
    w('forkGates', 'THE FORKING GATES', 'Set the switches so the light passes every gate.', 'Press SPACE at your switch to flip it. A square gate needs both its wires lit, a round one needs one, a triangle turns its wire round.', 'AND needs both. OR needs one. NOT turns it round. Set the switches to light the lamp.', 'Work back from the lamp: what does the last gate need?'),
    w('dominoes', 'THE BUTTERFLY’S DOMINOES', 'Fill the gaps in the line of dominoes, then flick the first one.', 'Press SPACE at a dashed gap to set a domino there. When the line is whole, press SPACE at the first.', 'A butterfly’s wing, a falling domino, a different world. Small things make the branches.', 'A domino set in the wrong place falls on its own. Only fill the dashed gaps.'),
    w('signposts', 'TURN THE SIGNPOSTS', 'Turn the signposts so the traveller reaches the temple.', 'Press SPACE at your signpost to point it left or right. Press SPACE at the bell to send the traveller.', 'At every fork, the traveller follows the sign. Point the signs right.', 'Follow the path from the start yourself before sending the traveller.'),
    w('weighChoices', 'WEIGH BOTH CHOICES', 'Balance the scale.', 'Carry stones (SPACE to pick up and put down) onto the pans until the scale is level.', 'Two choices, two pans. Find the balance.', 'The numbers on the stones are their weights. Add them up for each pan.'),
    w('rainFestival', 'THE RAIN FESTIVAL', 'Bring each lamp and garland to the stall of its colour.', 'Press SPACE to pick something up and again at the matching stall.', 'The festival is about to begin. Every stall needs its lamps and garlands.', 'You carry one thing at a time. Plan the shortest trips.'),
  ],
  // 7D · possible worlds
  [
    w('gangaDrops', 'DROPS OF GAṄGĀ', 'Catch the falling drops of your colour.', 'Stand under a drop before it lands. Its shadow shows where.', 'Gaṅgā falls from the sky. Catch her drops before they touch the ground.', 'Watch the shadows grow: the biggest shadow lands first.'),
    w('channel', 'CHANNEL THE RIVER', 'Dig a channel from the spring to every pool.', 'Hold SPACE on a sand square to dig it. Water flows through dug squares.', 'Every world has a different river. In this one, you decide where it runs.', 'Water only flows straight, not corner to corner.'),
    w('prisms', 'THE RAINBOW PRISMS', 'Mix the three lights until they make the colour on the sky.', 'Press SPACE at your lamp to turn it on or off.', 'Red and green light make yellow; all three make white. Mix the sky’s colour.', 'Light adds up, unlike paint. Try each lamp on and off.'),
    w('frozenLake', 'THE FROZEN LAKE', 'Slide across the ice and stop on your star.', 'On ice you slide until you hit a rock. Use the rocks to stop.', 'In this world the lake froze. Every step slides all the way.', 'Plan backwards: which rock would stop you on the star?'),
    w('ferry', 'THE FERRY AT THE GHAT', 'Ferry the tiger, the goat and the grass across the river.', 'SPACE beside your passenger loads it, SPACE on the white pad unloads; SPACE on the gold bell crosses. Never leave the tiger with the goat, or the goat with the grass.', 'The boat carries one thing at a time. What can safely be left alone?', 'The goat may have to cross back again.'),
    w('nightGhat', 'THE NIGHT GHAT', 'Find the floating lamps in the dark and light them.', 'Your light only reaches a little way. Find a lamp and press SPACE beside it.', 'In this world it is always night. Your own light is all you have.', 'Sweep the ghat in rings, from the middle outwards.'),
  ],
  // 8D · matter
  [
    w('forges', 'THREE FORGES', 'Keep your forge in the gold band until it is done.', 'Hold SPACE to pump the bellows; let go to cool it.', 'Matter is made in heat, but not too much. Keep the fire just right.', 'Tap, don’t hold: the heat keeps rising after you let go.'),
    w('shivaDrum', 'ŚIVA’S DRUM', 'Strike the drum notes as they reach your line.', 'Stand in your lane and press SPACE when a note crosses the line.', 'Śiva’s drum beats out the rhythm that makes the world.', 'Listen as well as look: the beat is steady.'),
    w('starFire', 'AIM THE STAR-FIRE', 'Throw your fireball into the target ring.', 'Hold SPACE to build power, and let go to throw.', 'Energy becomes matter becomes fire. Throw just hard enough.', 'If it lands short, hold a little longer next time.'),
    w('antimatter', 'MATTER MEETS ANTIMATTER', 'Push each particle into its dark twin.', 'Walk into a particle to push it.', 'When matter meets antimatter, both turn into pure light.', 'Push from the far side, straight towards the twin.'),
    w('bigCrunch', 'THE BIG CRUNCH', 'Gather the scattered matter and bring it to the centre.', 'Touch matter and it follows you. Walk into the centre to drop it.', 'All matter falls back together in the end. Lead it home.', 'Gather all your matter first, then bring it home in one trip.'),
    w('fusion', 'FUSE THE STARS', 'Bring two sparks into the core together so they fuse.', 'Press SPACE to pick up a spark and again in the core. A spark in the core fades after a few seconds.', 'Two light atoms pressed together make a heavier one, and a star shines.', 'Bring the second spark quickly after the first.'),
  ],
  // 9D · laws
  [
    w('lowGravity', 'LOW GRAVITY', 'Jump up and touch the stars of your colour.', 'SPACE jumps. Q lowers your gravity, E raises it. The higher the star, the lower the gravity you need.', 'Gravity is just a dial here. Turn it down and leap.', 'Turn gravity down for the high stars, then up again to land quickly.'),
    w('bendLight', 'BEND THE LIGHT', 'Place the heavy star so its gravity bends the light into the target.', 'Stand on a marked spot and press SPACE to set the heavy star there.', 'Heavy things bend space, and light follows the bend. That’s real: it’s called gravitational lensing.', 'The light bends towards the star. Try the spots on the side the light must curve to.'),
    w('magnets', 'THE MAGNET LAW', 'Steer the iron ball into the goal using the magnets.', 'Press SPACE at your magnet to switch it between pulling and pushing.', 'Opposites attract, likes repel. Make the ball roll where it must.', 'A magnet only reaches a little way. Pull with the next magnet, and let the one behind go.'),
    w('slowStar', 'THE SLOW STAR', 'Make your clock fall behind by just the marked amount.', 'Stand near the heavy star to slow your clock. Step away when the gap is right.', 'Close to a heavy star, time runs slower. That’s real too: GPS clocks have to correct for it.', 'The closer you stand, the faster your clock falls behind.'),
    w('softFall', 'SOFTEN THE FALL', 'Land your falling seed softly in its basket.', 'Stand at your basket. Q lowers gravity, E raises it. Land slowly, but before the time runs out.', 'With gravity in your hands, even a fall can be gentle.', 'Keep gravity low near the end, but not so low that time runs out.'),
  ],
  // 10D · the hidden and curled
  [
    w('untangle', 'THREE CURLED KNOTS', 'Move the knots until no threads cross.', 'Press SPACE to pick up a knot and again to put it down.', 'Tiny curled dimensions are tied in knots. Untangle them.', 'Move one knot at a time to where its threads go straight.'),
    w('harmonics', 'THE VEENA’S HARMONICS', 'Touch each string at the point that plays its harmonic.', 'Walk along your string and press SPACE to touch it. A half, a third or a quarter of the way along.', 'Touch a string lightly at a half and it sings an octave. At a third, higher still. Each string’s wave shows its loops.', 'Count the loops in the wave: touch where the first loop ends. The frets mark twelfths.'),
    w('lotusStem', 'UP THE LOTUS STEM', 'Climb the floating leaves to the flower at the top.', 'SPACE jumps. Jump from leaf to leaf as they turn.', 'The lotus grows out of the hidden dimensions. Climb its stem.', 'Wait until the next leaf swings close.'),
    w('donutWorld', 'THE DONUT WORLD', 'Catch the runaway spark. This world wraps round.', 'Walk off one edge and you come back on the other. So does the spark.', 'On a donut, there is no edge. Going far enough one way brings you back.', 'Cut it off by going the other way round.'),
    w('constellation', 'DRAW THE CONSTELLATION', 'Draw the whole figure in one stroke, never going over a line twice.', 'Press SPACE at a star joined to the gold one to draw that line.', 'An old riddle in a hidden sky: can you draw this house without lifting your pen?', 'Start at a star with an odd number of lines; you will finish at the other one.'),
    w('ropeTube', 'THE ROPE IS A TUBE', 'Shrink onto the rope and gather the seeds hidden around it.', 'Press SPACE by the rope to shrink onto it. Tiny, A and D walk you along it, W and S round it.', 'From far away a rope looks like a line. Up close it is a tube, with a hidden direction round it.', 'Seeds sit at every angle round the tube. Walk round as well as along.'),
  ],
  // 11D · universes
  [
    w('breath', 'RIDE THE BREATH', 'Be on your star when the world breathes all the way in.', 'Your star moves as the world breathes. Stand on it at the full breath.', 'Mahā-Viṣṇu breathes out universes and breathes them in.', 'At the full breath, the stars come closest to the middle.'),
    w('lightDown', 'SEND YOUR LIGHT DOWN', 'Place the prisms so the light reaches Earth.', 'Press SPACE on a marked spot to move your prism there.', 'Send your light down through the universes, all the way home.', 'Each prism bends the light the same way. Follow the beam.'),
    w('sortUniverses', 'SORT THE UNIVERSES', 'Put the universes in order, from the slowest clock to the fastest.', 'Press SPACE to pick up a universe and again on a slot.', 'Every universe has its own time. Watch their clocks.', 'Count the ticks of each clock for a few seconds.'),
    w('remember', 'REMEMBER THE CLIMB', 'Step on the dimensions in the order you climbed them.', 'Each stone has as many rings as its dimension. Press SPACE on them in order, from 0 rings to 11.', 'Ananta’s coil remembers every world. Do you?', 'Point, line, page, body, W, time, branches, worlds, matter, laws, the curled, the ocean.'),
    w('lastBreath', 'THE LAST BREATH', 'Breathe with the ocean: match the guide circle as it grows and shrinks.', 'Hold SPACE to breathe in (your circle grows), let go to breathe out.', 'At the end of everything, there is only breathing.', 'Start breathing in as soon as the guide starts to grow.'),
    w('sheetsTouch', 'TWO SHEETS TOUCH', 'Be where the sheets touch, at the moment they touch, and ring the bang.', 'Watch the two shadows close in. Stand where they meet and press SPACE when they touch.', 'In M-theory, when two universe sheets touch, a big bang may begin.', 'The shadows meet where the sheets will touch.'),
  ],
];

export const TESSERACT_WORDS: TrialWords = w(
  'tesseract',
  'THE TESSERACT',
  'THE TESSERACT: charge the glowing cube together, then step through its portal into 5D.',
  'Hold SPACE at the pylon in your colour until it is full. When the cube opens, walk into the portal.',
  'There it is: the Tesseract, a cube of blue fire that is really a four-dimensional cube turning through W. Whoever charges it can open a door to anywhere. Charge it together, and it will open the way to 5D.',
  'Each pylon fills only while its own player holds SPACE beside it. When every pylon is full, the cube opens: walk into the light at its heart.'
);
