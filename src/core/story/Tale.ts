/** What Nārada tells while you climb. `tirthas`: one line for each holy water, in order. */
export interface Tale {
  title: string;
  /** The power, and who lends it. */
  power: string;
  lender: string;
  /** The person who learned this power, as their tradition tells it. */
  teacher: string;
  /** What E does, in one sentence. */
  how: string;
  opening: string[];
  tirthas: string[];
  ending: string;
  /** The last stretch's chase: what Saṃśaya's tide looks like in this world, its colour, and Nārada's warning. */
  chase: { name: string; colour: number; warning: string };
}

export const TALES: Tale[] = [
  {
    title: 'The Stair of the First Sound', power: 'Nāda', teacher: 'Kabīr', lender: 'Śiva’s drum',
    how: 'Stones come and go on the beat of the ḍamaru. E holds the note, so every stone stays for three breaths.',
    opening: ['Nārada: Before there was anywhere to stand, there was a drum. Śiva shook it fourteen times, and the letters fell out.', 'Nārada: The old teachers called you a bindu, a point with a whole world folded inside. A priest who read the stars, Lemaître, called the first moment a primeval atom.', 'Nārada: Walk on the beat, little spark. Between beats there is nothing at all.', 'Nārada: Kabīr the weaver heard it too, the unstruck sound that no hand plays. A man at a loom learned it. So can a spark.'],
    tirthas: ['Nārada: Drink. Tārā used to count like this, tapping on the cooking pots.', 'Nārada: You keep time without me now. Who rang that first note, I wonder? Śiva’s drum, I always said. Now I am not so sure.', 'Nārada: Hear it? One small bell, far above the drum.', 'Nārada: The drum speeds up. So does your heart. Keep to the beat, not to the fear.', 'Nārada: Kabīr said the sound is inside the one who listens. I think he meant you.', 'Nārada: Something is listening back. I can feel it in the gaps between beats.', 'Nārada: Last stone, little spark. After this, you will have a direction.'],
    ending: 'Nārada: A point has no inside and no outside, yet it has crossed the whole stair. And listen. Your rhythm was answered, from above. Someone up there is listening.',
    chase: { name: 'the Silence', colour: 0x22356e, warning: 'Nārada: The silence before the first sound is swallowing the stones behind you. Run!' },
  },
  {
    title: 'The Coils of Ananta', power: 'Ananta’s thread', teacher: 'Gautama Svāmī', lender: 'Ananta, the endless serpent',
    how: 'E throws a thread to the golden knot ahead and draws you along it.',
    opening: ['Nārada: The world rests on a serpent with a thousand heads, and he has never once complained.', 'Nārada: He lends you a thread of himself. Do not ask which end it is. There is none.', 'Nārada: The Jains say Gautama Svāmī climbed Mount Aṣṭāpada holding on to the rays of the sun. A man did that. Hold on.'],
    tirthas: ['Nārada: A line knows only before and after. You already want more.', 'Nārada: Tārā tied this same knot on your wrist. Remember?', 'Nārada: He is humming. Serpents do, when they are pleased.', 'Nārada: The thread goes on past where the serpent’s coils end. Who is holding it?', 'Nārada: Gautama Svāmī held the sunbeams the way you hold this thread. Lightly.', 'Nārada: A doubt whispers that the thread leads nowhere. Threads always lead somewhere.', 'Nārada: Almost to the end of a line with no end. Only you would try.'],
    ending: 'Nārada: Ananta means without end. You have walked it anyway. But feel the thread: it trembles from a place you cannot point to. Someone is holding the other end.',
    chase: { name: 'the Unravelling', colour: 0x8a4a1c, warning: 'Nārada: The thread is unravelling behind you, coil by coil. Run!' },
  },
  {
    title: 'The Page and the Eagle', power: 'Garuḍa’s wings', teacher: 'Liezi', lender: 'Garuḍa, who stole the moon’s nectar',
    how: 'Press E in mid-air for one more beat of the wings.',
    opening: ['Nārada: Garuḍa broke his egg five hundred years late and went straight to heaven to free his mother.', 'Nārada: For love, then. That is what wings are for.', 'Nārada: In China, Zhuangzi tells of Liezi, who rode the wind and came home after fifteen days. Not a god. A man who learned to be light.'],
    tirthas: ['Nārada: On a page, a line of ink is a wall. From above, it is only ink.', 'Nārada: He carried the nectar past two serpents and a wheel of knives, and did not take a sip.', 'Nārada: You left someone behind on the page too.', 'Nārada: The page is fraying at the edges. Something is pulling at it from above.', 'Nārada: Liezi rode the wind for fifteen days and came home bored. Do not get bored.', 'Nārada: Garuḍa’s mother was freed in the end. Mothers usually are, in the good stories.', 'Nārada: Tārā drew a door on her kite. Look for doors.', 'Nārada: That shadow below you. It moves when you do not.', 'Nārada: One more beat of the wings, and the page is behind you.'],
    ending: 'Nārada: The page has an edge, and you found the direction it did not know. Look at the tear. A red thread runs through it, the same red as the knot on your wrist.',
    chase: { name: 'the Blank Page', colour: 0xd9d4c4, warning: 'Nārada: The page is going blank behind you. What is erased was never drawn. Run!' },
  },
  {
    title: 'The House of the Sun', power: 'Chāyā', teacher: 'Padre Pio', lender: 'Saṃjñā, who left her shadow at home',
    how: 'E leaves your shadow standing where you are. She holds a lotus plate while you go on.',
    opening: ['Nārada: The Sun’s wife could not bear his brightness. She set her shadow in her place and slipped away.', 'Nārada: It was a long time before anyone noticed. A good shadow is a serious thing.', 'Nārada: People told of Padre Pio being seen in two places at once. Gods lend powers, Ajita. People learn them. Watch how.'],
    tirthas: ['Nārada: Here your body is truly yours. Run. Nobody is measuring.', 'Nārada: Hanumān jumped at the Sun once, thinking it a mango. He would like you.', 'Nārada: That bell on your wrist. She tied it so that you could be found.', 'Nārada: One last wall. The Sun is on the other side.', 'Nārada: This is your own world, Ajita. And you have already been away too long.', 'Nārada: Padre Pio was seen in two places. Your shadow is about to be seen in one without you.', 'Nārada: Tārā is waiting at the temple steps. I can hear the bell from here.', 'Nārada: The Sun is very bright today. Saṃjñā knew. Some things you face through a shadow.', 'Nārada: Higher. The mango tree is in flower. You still have time. For now.'],
    ending: 'Nārada: Your shadow has caught up with you. It says you were in a hurry. And see this mango leaf on the wind, gone gold. It was spring when she tied that bell. It is autumn now.',
    chase: { name: 'the Long Shadow', colour: 0x3a2216, warning: 'Nārada: The sun is setting on this world, and the shadow is longer than you. Run!' },
  },
  {
    title: 'The Mouth of Yaśodā’s Son', power: 'Māyā', teacher: 'Hildegard of Bingen', lender: 'Kṛṣṇa, who swallowed some dirt',
    how: 'Three sheets of one world lie in the same place. E steps you to the next one; its stones turn solid.',
    opening: ['Nārada: His mother said, open your mouth. She was looking for mud. She saw the stars.', 'Nārada: She saw herself too, looking. Do not stop on that thought. Climb.', 'Nārada: Hildegard of Bingen saw the whole universe as an egg, with a fire at its heart. A nun at a window saw that. Keep your eyes open.'],
    tirthas: ['Nārada: The stone is where it always was. You were standing beside it, in a way you had no word for.', 'Nārada: Then he closed his mouth, and she forgot, and gave him butter.', 'Nārada: You may forget too. The climb will remember.', 'Nārada: Rooms open into rooms that should not fit. Hildegard saw a universe in an egg. This is the egg.', 'Nārada: From here you can see inside every closed box. Do not look inside yourself yet.', 'Nārada: Earth is spinning faster. Each turn is one of Tārā’s days.', 'Nārada: Three sheets of one world, and you on all of them. Choose the one going up.'],
    ending: 'Nārada: Three rooms, one door. Now you see why no wall could ever keep him in. And from outside the temple you can see Earth at last. Ajita, it is spinning far too fast.',
    chase: { name: 'the Locked Rooms', colour: 0x4a3488, warning: 'Nārada: Room after room is locking behind you, with no door left in any of them. Run!' },
  },
  {
    title: 'Kakudmi’s Errand', power: 'Stambhana', teacher: 'Ramaṇa Maharṣi', lender: 'Brahmā, for whom an age is a moment',
    how: 'E holds time still for a few breaths. Axes stop where they hang: go round them.',
    opening: ['Nārada: King Kakudmi went to ask Brahmā one question and waited for a song to end.', 'Nārada: When he came home, everyone he knew had been dust for twenty-seven ages.', 'Nārada: Ramaṇa sat so still in a temple vault that the ants ate at his legs, and he never noticed. Stillness is learned, Ajita, like anything.'],
    tirthas: ['Nārada: Be quick. I do not say it to frighten you.', 'Nārada: Tārā is older today than she was at the last water. You are not.', 'Nārada: You can hold a moment. You cannot keep it.', 'Nārada: Time holds its breath for you. Do not make it hold it too long. It gets cross.', 'Nārada: Ramaṇa sat still while the world went on. You must go on while the world sits still.', 'Nārada: Down there, Tārā is thirty. She still claps the rhythm, every night.', 'Nārada: Something heard your bell besides Tārā. It is following. Faster.'],
    ending: 'Nārada: He gave his daughter to a man of the new age. The world is always already someone else’s. Go on. And Ajita? Someone else heard your bell tonight. Not Tārā. Something that does not want you home.',
    chase: { name: 'the Stopped Clock', colour: 0x9cc6e6, warning: 'Nārada: Time is freezing behind you. Whatever it touches will never have happened. Run!' },
  },
  {
    title: 'The Horse-Headed Twins', power: 'Aśvin twin', teacher: 'Neem Karoli Baba', lender: 'the Aśvins, who are never apart',
    how: 'Your twin walks where a mirror would put you. E changes places.',
    opening: ['Nārada: Two brothers ride out before dawn and mend whatever broke in the night.', 'Nārada: Nobody has ever seen just one of them. In this world, nobody ever sees just one of you.', 'Nārada: They say Neem Karoli Baba was seen in two towns on the same day. Two places, one man. You will need the knack.'],
    tirthas: ['Nārada: In that life you stayed at home. Look, she is teaching you the clapping song again.', 'Nārada: They gave a warrior queen an iron leg, and she won her race.', 'Nārada: Neither of you is the real one. It took me years to say that kindly.', 'Nārada: Your twin goes left when you go right. Trust him. He is you, with better timing.', 'Nārada: Neem Karoli Baba was in two towns at once and late for neither.', 'Nārada: In one branch you never left home. In that one, the mango tree has no swing.', 'Nārada: Do not ask which of you is the real one. Both of you are climbing.', 'Nārada: Yggdrasil has nine worlds. You only need this one to hold.', 'Nārada: Last branch. The other you waves. Wave back, then go.'],
    ending: 'Nārada: The road ran out for one of you, never for both. Back there, the you who stayed at home waved to you. He looked happy. Do not look back.',
    chase: { name: 'the Pruning', colour: 0x2a6a38, warning: 'Nārada: Branch by branch, the worlds behind you are being cut away. Run!' },
  },
  {
    title: 'The River in Śiva’s Hair', power: 'Gaṅgā’s fold', teacher: 'the Sufi saints', lender: 'Gaṅgā, who goes by three roads',
    how: 'Stand on a river stone and press E. The river folds, and its far twin is under your feet.',
    opening: ['Nārada: She fell from heaven so hard that the earth would have split. Śiva caught her in his hair.', 'Nārada: She wandered there for years, looking for the way out. Every curl led to every other.', 'Nārada: The Sufis call it ṭayy al-arḍ, the folding of the earth: a saint takes one step in Baghdad and the next in Mecca. Fold, and step.'],
    tirthas: ['Nārada: She runs in heaven, on earth and below it. One river. Three roads.', 'Nārada: Far is a thing that happens to flat maps.', 'Nārada: She came down for the ashes of people she never met.', 'Nārada: Every curl of the river leads to every other. Fold, and you are there.', 'Nārada: The Sufis say a saint can take one step in Baghdad and the next in Mecca. Mind your feet.', 'Nārada: The makers in the Popol Vuh tried four times. You may fall more than that. Fine.', 'Nārada: The far bank looks like home. It is not. Not yet.', 'Nārada: Saṃśaya is wearing your face over there. Do not look it in the eye.', 'Nārada: Gaṅgā found her way out of Śiva’s hair. So will you.'],
    ending: 'Nārada: You did not cross the river. The river crossed you. And on the far bank something was waiting, wearing your face. Saṃśaya.',
    chase: { name: 'the Flood', colour: 0x1e6a8a, warning: 'Nārada: The river has forgotten its banks. It is coming up the stair. Run!' },
  },
  {
    title: 'Viśvakarman’s Scaffolding', power: 'Viśvakarman’s stone', teacher: 'Sai Baba of Shirdi', lender: 'Viśvakarman, builder of the gods’ houses',
    how: 'E makes a stone beneath your feet, even in mid-air. Three at most, until you touch real ground.',
    opening: ['Nārada: He built Laṅkā of gold, Dvārakā of sea-foam, and the thunderbolt out of a sage’s own bones.', 'Nārada: He also forgot to finish this stair. He says you will manage.', 'Nārada: They say Sai Baba of Shirdi, refused oil by the shopkeepers, filled his lamps with water and they burned all night. What a thing is made of is a matter of will.'],
    tirthas: ['Nārada: He shaved the Sun on his lathe once. The filings became Viṣṇu’s wheel.', 'Nārada: A stone made in a hurry lasts about as long as the hurry.', 'Nārada: Tārā built you a house of sticks. You said it was crooked. It is still standing.', 'Nārada: Make the stone you need, not the stone you want. Viśvakarman learned that the hard way.', 'Nārada: Sai Baba lit lamps with water. You are lighting a stair with light.', 'Nārada: Your bell sounds thinner. Do not ring it more than you must.', 'Nārada: Obàtálá shaped bodies from clay. You are shaping a road from nothing. Keep going.'],
    ending: 'Nārada: He asks if you would like work. I told him you are expected at home. Ajita, look at your bell. There is a crack in the brass. One more world, perhaps two.',
    chase: { name: 'the Unmaking', colour: 0x5c5a56, warning: 'Nārada: Stone is crumbling back into dust behind you, and dust into nothing. Run!' },
  },
  {
    title: 'The Hill on One Finger', power: 'Laghimā', teacher: 'Joseph of Cupertino', lender: 'the boy who lifted Govardhana',
    how: 'E makes you lighter than cotton. Leap far, fall slowly; press E again to be heavy.',
    opening: ['Nārada: It rained for seven days. He held a mountain up on his little finger, so the cows would stay dry.', 'Nārada: On the seventh day he was still telling jokes. Weight is partly an opinion.', 'Nārada: Joseph of Cupertino, a friar who could barely read, rose into the air whenever he prayed. His brothers had to tie him down for supper.'],
    tirthas: ['Nārada: Light is lovely. Light is also slow. Mind the axes.', 'Nārada: An hour here is a year in her garden. I counted the mangoes.', 'Nārada: You carry her bell. It weighs what it weighs.', 'Nārada: Lighter. Lighter still. Weight is an opinion, and you are changing your mind.', 'Nārada: Joseph of Cupertino rose when he prayed. What do you think about when you rise?', 'Nārada: Down there a heavy star is pulling at time. Every second here is a season there.', 'Nārada: Tārā is teaching children the names of the stars. One of them is yours.', 'Nārada: Hesiod said first came the void. Do not look down into it.', 'Nārada: Put the hill back, and step off it.'],
    ending: 'Nārada: He put the hill back exactly where he found it. That is the harder trick. Far below, under the mango tree, Tārā’s hair has gone grey.',
    chase: { name: 'the Weight', colour: 0x3a1e4a, warning: 'Nārada: Gravity is gathering behind you. Everything it catches falls forever. Run!' },
  },
  {
    title: 'The Lotus Stem', power: 'Aṇimā', teacher: 'the Jain munis', lender: 'Hanumān, once the size of a cat',
    how: 'E makes you tiny, to pass beneath the walls. You leap less, so grow again after.',
    opening: ['Nārada: Brahmā woke on a lotus and climbed down inside its stem for a hundred years to find where it began.', 'Nārada: He never did. He was the wrong size.', 'Nārada: The Jain munis count aṇimā among the powers that long, patient practice brings: becoming as small as an atom. Patience, then.'],
    tirthas: ['Nārada: Hanumān walked into Laṅkā past every guard. Nobody arrests a cat.', 'Nārada: Six directions are curled up in here, each smaller than a wish.', 'Nārada: The smallest thing you own is a sound. Listen to your wrist.', 'Nārada: Smaller. The wall is a mountain now. The gap beneath it is a road.', 'Nārada: The Jain munis practised for years to be this small. You have the borrowed kind. Use it well.', 'Nārada: Inside every thread of the lotus there is a curled-up road. You are on one.', 'Nārada: Izanagi made an island from a single drop. You are a single drop. Make something.', 'Nārada: Tārā is old now. She climbs the roof each night to look at the sky. Slowly.', 'Nārada: Up the stem, Ajita. Brahmā went down it. You are going up.'],
    ending: 'Nārada: Now you know what the stem was for. It was for climbing back up. At the top the lotus has opened, and the seat is empty. He is waiting for you.',
    chase: { name: 'the Coil', colour: 0x7a1e5a, warning: 'Nārada: The curled dimensions are closing behind you like a fist. Run!' },
  },
  {
    title: 'The Sleeper on the Ocean', power: 'The breath of Mahā-Viṣṇu', teacher: 'every teacher at once', lender: 'Mahā-Viṣṇu, asleep on the first water',
    how: 'Two worlds breathe in and out in the same place. E steps between them.',
    opening: ['Nārada: He breathes out, and universes come like bubbles. He breathes in.', 'Nārada: I have known you since you were a point. I may not follow you past the last water.', 'Nārada: Every teacher you met on the way is with you now. Kabīr, Liezi, Ramaṇa, Joseph, all of them. You hold what they held. Breathe.'],
    tirthas: ['Nārada: That one there, with the blue in it. That is where the bell is.', 'Nārada: The rhythm that woke you at the bottom of the stair. You never asked who was playing.', 'Nārada: She was small. She was only trying to call you in for dinner.', 'Nārada: This is as far as a storyteller goes.', 'Nārada: The ocean is all universes. Each wave is a world. Walk on them gently.', 'Nārada: Every teacher you met is with you. Can you feel them? Kabīr is humming.', 'Nārada: Saṃśaya is forgetting the worlds one by one. Remember them as you pass.', 'Nārada: The serpent eats its tail. The end of this stair is its beginning.', 'Nārada: I cannot follow you past the last water. You have no bell now. Clap it, the way she taught you. She is waiting.'],
    ending: 'Tārā: You took ages. Your rice is cold. Come in, come in.',
    chase: { name: 'the Undertow', colour: 0x14234e, warning: 'Nārada: The first ocean is pulling every universe back under. Do not let it take you. Run!' },
  },
];

/** Said over a fall while the wheel can still turn, and when it cannot. */
export const FALLS = ['Nārada: The wheel turns both ways, Ajita. Turn it.', 'Nārada: Gravity is very sincere. Try once more.', 'Nārada: Even the river falls. Then it is a river.', 'Nārada: I shall leave that verse out.'];
export const RETURNS = ['Nārada: The water kept your place.', 'Nārada: From the tīrtha, then. Nobody is counting. I am, but nobody else.', 'Nārada: Again. Songs are made of again.'];
