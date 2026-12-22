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
}

export const TALES: Tale[] = [
  {
    title: 'The Stair of the First Sound', power: 'Nāda', teacher: 'Kabīr', lender: 'Śiva’s drum',
    how: 'Stones come and go on the beat of the ḍamaru. E holds the note, so every stone stays for three breaths.',
    opening: ['Nārada: Before there was anywhere to stand, there was a drum. Śiva shook it fourteen times, and the letters fell out.', 'Nārada: The old teachers called you a bindu, a point with a whole world folded inside. A priest who read the stars, Lemaître, called the first moment a primeval atom.', 'Nārada: Walk on the beat, little spark. Between beats there is nothing at all.', 'Nārada: Kabīr the weaver heard it too, the unstruck sound that no hand plays. A man at a loom learned it. So can a spark.'],
    tirthas: ['Nārada: Drink. Tārā used to count like this, tapping on the cooking pots.', 'Nārada: You keep time without me now. Who rang that first note, I wonder? Śiva’s drum, I always said. Now I am not so sure.', 'Nārada: Hear it? One small bell, far above the drum.'],
    ending: 'Nārada: A point has no inside and no outside, yet it has crossed the whole stair. And listen. Your rhythm was answered, from above. Someone up there is listening.',
  },
  {
    title: 'The Coils of Ananta', power: 'Ananta’s thread', teacher: 'Gautama Svāmī', lender: 'Ananta, the endless serpent',
    how: 'E throws a thread to the golden knot ahead and draws you along it.',
    opening: ['Nārada: The world rests on a serpent with a thousand heads, and he has never once complained.', 'Nārada: He lends you a thread of himself. Do not ask which end it is. There is none.', 'Nārada: The Jains say Gautama Svāmī climbed Mount Aṣṭāpada holding on to the rays of the sun. A man did that. Hold on.'],
    tirthas: ['Nārada: A line knows only before and after. You already want more.', 'Nārada: Tārā tied this same knot on your wrist. Remember?', 'Nārada: He is humming. Serpents do, when they are pleased.'],
    ending: 'Nārada: Ananta means without end. You have walked it anyway. But feel the thread: it trembles from a place you cannot point to. Someone is holding the other end.',
  },
  {
    title: 'The Page and the Eagle', power: 'Garuḍa’s wings', teacher: 'Liezi', lender: 'Garuḍa, who stole the moon’s nectar',
    how: 'Press E in mid-air for one more beat of the wings.',
    opening: ['Nārada: Garuḍa broke his egg five hundred years late and went straight to heaven to free his mother.', 'Nārada: For love, then. That is what wings are for.', 'Nārada: In China, Zhuangzi tells of Liezi, who rode the wind and came home after fifteen days. Not a god. A man who learned to be light.'],
    tirthas: ['Nārada: On a page, a line of ink is a wall. From above, it is only ink.', 'Nārada: He carried the nectar past two serpents and a wheel of knives, and did not take a sip.', 'Nārada: You left someone behind on the page too.'],
    ending: 'Nārada: The page has an edge, and you found the direction it did not know. Look at the tear. A red thread runs through it, the same red as the knot on your wrist.',
  },
  {
    title: 'The House of the Sun', power: 'Chāyā', teacher: 'Padre Pio', lender: 'Saṃjñā, who left her shadow at home',
    how: 'E leaves your shadow standing where you are. She holds a lotus plate while you go on.',
    opening: ['Nārada: The Sun’s wife could not bear his brightness. She set her shadow in her place and slipped away.', 'Nārada: It was a long time before anyone noticed. A good shadow is a serious thing.', 'Nārada: People told of Padre Pio being seen in two places at once. Gods lend powers, Ajita. People learn them. Watch how.'],
    tirthas: ['Nārada: Here your body is truly yours. Run. Nobody is measuring.', 'Nārada: Hanumān jumped at the Sun once, thinking it a mango. He would like you.', 'Nārada: That bell on your wrist. She tied it so that you could be found.', 'Nārada: One last wall. The Sun is on the other side.'],
    ending: 'Nārada: Your shadow has caught up with you. It says you were in a hurry. And see this mango leaf on the wind, gone gold. It was spring when she tied that bell. It is autumn now.',
  },
  {
    title: 'The Mouth of Yaśodā’s Son', power: 'Māyā', teacher: 'Hildegard of Bingen', lender: 'Kṛṣṇa, who swallowed some dirt',
    how: 'Three sheets of one world lie in the same place. E steps you to the next one; its stones turn solid.',
    opening: ['Nārada: His mother said, open your mouth. She was looking for mud. She saw the stars.', 'Nārada: She saw herself too, looking. Do not stop on that thought. Climb.', 'Nārada: Hildegard of Bingen saw the whole universe as an egg, with a fire at its heart. A nun at a window saw that. Keep your eyes open.'],
    tirthas: ['Nārada: The stone is where it always was. You were standing beside it, in a way you had no word for.', 'Nārada: Then he closed his mouth, and she forgot, and gave him butter.', 'Nārada: You may forget too. The climb will remember.'],
    ending: 'Nārada: Three rooms, one door. Now you see why no wall could ever keep him in. And from outside the temple you can see Earth at last. Ajita, it is spinning far too fast.',
  },
  {
    title: 'Kakudmi’s Errand', power: 'Stambhana', teacher: 'Ramaṇa Maharṣi', lender: 'Brahmā, for whom an age is a moment',
    how: 'E holds time still for a few breaths. Axes stop where they hang: go round them.',
    opening: ['Nārada: King Kakudmi went to ask Brahmā one question and waited for a song to end.', 'Nārada: When he came home, everyone he knew had been dust for twenty-seven ages.', 'Nārada: Ramaṇa sat so still in a temple vault that the ants ate at his legs, and he never noticed. Stillness is learned, Ajita, like anything.'],
    tirthas: ['Nārada: Be quick. I do not say it to frighten you.', 'Nārada: Tārā is older today than she was at the last water. You are not.', 'Nārada: You can hold a moment. You cannot keep it.'],
    ending: 'Nārada: He gave his daughter to a man of the new age. The world is always already someone else’s. Go on. And Ajita? Someone else heard your bell tonight. Not Tārā. Something that does not want you home.',
  },
  {
    title: 'The Horse-Headed Twins', power: 'Aśvin twin', teacher: 'Neem Karoli Baba', lender: 'the Aśvins, who are never apart',
    how: 'Your twin walks where a mirror would put you. E changes places.',
    opening: ['Nārada: Two brothers ride out before dawn and mend whatever broke in the night.', 'Nārada: Nobody has ever seen just one of them. In this world, nobody ever sees just one of you.', 'Nārada: They say Neem Karoli Baba was seen in two towns on the same day. Two places, one man. You will need the knack.'],
    tirthas: ['Nārada: In that life you stayed at home. Look, she is teaching you the clapping song again.', 'Nārada: They gave a warrior queen an iron leg, and she won her race.', 'Nārada: Neither of you is the real one. It took me years to say that kindly.'],
    ending: 'Nārada: The road ran out for one of you, never for both. Back there, the you who stayed at home waved to you. He looked happy. Do not look back.',
  },
  {
    title: 'The River in Śiva’s Hair', power: 'Gaṅgā’s fold', teacher: 'the Sufi saints', lender: 'Gaṅgā, who goes by three roads',
    how: 'Stand on a river stone and press E. The river folds, and its far twin is under your feet.',
    opening: ['Nārada: She fell from heaven so hard that the earth would have split. Śiva caught her in his hair.', 'Nārada: She wandered there for years, looking for the way out. Every curl led to every other.', 'Nārada: The Sufis call it ṭayy al-arḍ, the folding of the earth: a saint takes one step in Baghdad and the next in Mecca. Fold, and step.'],
    tirthas: ['Nārada: She runs in heaven, on earth and below it. One river. Three roads.', 'Nārada: Far is a thing that happens to flat maps.', 'Nārada: She came down for the ashes of people she never met.'],
    ending: 'Nārada: You did not cross the river. The river crossed you. And on the far bank something was waiting, wearing your face. Saṃśaya.',
  },
  {
    title: 'Viśvakarman’s Scaffolding', power: 'Viśvakarman’s stone', teacher: 'Sai Baba of Shirdi', lender: 'Viśvakarman, builder of the gods’ houses',
    how: 'E makes a stone beneath your feet, even in mid-air. Three at most, until you touch real ground.',
    opening: ['Nārada: He built Laṅkā of gold, Dvārakā of sea-foam, and the thunderbolt out of a sage’s own bones.', 'Nārada: He also forgot to finish this stair. He says you will manage.', 'Nārada: They say Sai Baba of Shirdi, refused oil by the shopkeepers, filled his lamps with water and they burned all night. What a thing is made of is a matter of will.'],
    tirthas: ['Nārada: He shaved the Sun on his lathe once. The filings became Viṣṇu’s wheel.', 'Nārada: A stone made in a hurry lasts about as long as the hurry.', 'Nārada: Tārā built you a house of sticks. You said it was crooked. It is still standing.'],
    ending: 'Nārada: He asks if you would like work. I told him you are expected at home. Ajita, look at your bell. There is a crack in the brass. One more world, perhaps two.',
  },
  {
    title: 'The Hill on One Finger', power: 'Laghimā', teacher: 'Joseph of Cupertino', lender: 'the boy who lifted Govardhana',
    how: 'E makes you lighter than cotton. Leap far, fall slowly; press E again to be heavy.',
    opening: ['Nārada: It rained for seven days. He held a mountain up on his little finger, so the cows would stay dry.', 'Nārada: On the seventh day he was still telling jokes. Weight is partly an opinion.', 'Nārada: Joseph of Cupertino, a friar who could barely read, rose into the air whenever he prayed. His brothers had to tie him down for supper.'],
    tirthas: ['Nārada: Light is lovely. Light is also slow. Mind the axes.', 'Nārada: An hour here is a year in her garden. I counted the mangoes.', 'Nārada: You carry her bell. It weighs what it weighs.'],
    ending: 'Nārada: He put the hill back exactly where he found it. That is the harder trick. Far below, under the mango tree, Tārā’s hair has gone grey.',
  },
  {
    title: 'The Lotus Stem', power: 'Aṇimā', teacher: 'the Jain munis', lender: 'Hanumān, once the size of a cat',
    how: 'E makes you tiny, to pass beneath the walls. You leap less, so grow again after.',
    opening: ['Nārada: Brahmā woke on a lotus and climbed down inside its stem for a hundred years to find where it began.', 'Nārada: He never did. He was the wrong size.', 'Nārada: The Jain munis count aṇimā among the powers that long, patient practice brings: becoming as small as an atom. Patience, then.'],
    tirthas: ['Nārada: Hanumān walked into Laṅkā past every guard. Nobody arrests a cat.', 'Nārada: Six directions are curled up in here, each smaller than a wish.', 'Nārada: The smallest thing you own is a sound. Listen to your wrist.'],
    ending: 'Nārada: Now you know what the stem was for. It was for climbing back up. At the top the lotus has opened, and the seat is empty. He is waiting for you.',
  },
  {
    title: 'The Sleeper on the Ocean', power: 'The breath of Mahā-Viṣṇu', teacher: 'every teacher at once', lender: 'Mahā-Viṣṇu, asleep on the first water',
    how: 'Two worlds breathe in and out in the same place. E steps between them.',
    opening: ['Nārada: He breathes out, and universes come like bubbles. He breathes in.', 'Nārada: I have known you since you were a point. I may not follow you past the last water.', 'Nārada: Every teacher you met on the way is with you now. Kabīr, Liezi, Ramaṇa, Joseph, all of them. You hold what they held. Breathe.'],
    tirthas: ['Nārada: That one there, with the blue in it. That is where the bell is.', 'Nārada: The rhythm that woke you at the bottom of the stair. You never asked who was playing.', 'Nārada: She was small. She was only trying to call you in for dinner.', 'Nārada: This is as far as a storyteller goes.'],
    ending: 'Tārā: You took ages. Your rice is cold. Come in, come in.',
  },
];

/** Said over a fall while the wheel can still turn, and when it cannot. */
export const FALLS = ['Nārada: The wheel turns both ways, Ajita. Turn it.', 'Nārada: Gravity is very sincere. Try once more.', 'Nārada: Even the river falls. Then it is a river.', 'Nārada: I shall leave that verse out.'];
export const RETURNS = ['Nārada: The water kept your place.', 'Nārada: From the tīrtha, then. Nobody is counting. I am, but nobody else.', 'Nārada: Again. Songs are made of again.'];
