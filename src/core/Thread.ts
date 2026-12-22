import type { Part } from './Campaign';

/**
 * The thread that ties a chapter's levels together: why Ajita goes on from the last level into
 * this one. The chamber's own reason is its chapter's `hook` (Chapters.ts); these carry the story
 * through the bell road, the climb and the guardian. Each opens its level, and is the recap on Continue.
 */
type Bridge = Record<Exclude<Part, 'chamber'>, string>;

export const THREADS: Bridge[] = [
  {
    road: 'Nārada: You heard a bell, and you answered. But the one who rang it let four notes fall into the dark. Gather them, and we may learn her name.',
    climb: 'Nārada: Someone almost said your name, back there on the rooftops. The voice came from higher up. So up we go.',
    expedition: '', // (0D has no guardian)
  },
  {
    road: 'Nārada: You asked who was listening from above. Now you are a line, and a line can follow. There is a strand of saffron in this weave, the colour of a sister’s thread.',
    climb: 'Nārada: The saffron strand leaves the loom and winds up into the coils of a serpent. Someone is holding the far end. Climb to them.',
    expedition: 'Nārada: The thread trembles because something is sitting on it. Saṃśaya, the First Doubt, has caught a piece of Tārā’s song down there. Take it back.',
  },
  {
    road: 'Nārada: The hand that passed over the page wore a red knot. It left a trail through the torn map. Follow it before the ink runs.',
    climb: 'Nārada: The girl’s footprints stop at the edge of the page. She did not vanish, Ajita. She went up. So must you.',
    expedition: 'Nārada: A red thread runs through the tear. But the doubts have drawn a circle round the next piece of the song, and on a page a circle is a prison.',
  },
  {
    road: 'Nārada: You promised her: before the first mango ripens. The way home runs through the temple court, and ash has put on the guards’ armour. Keep her bell close.',
    climb: 'Nārada: The hollow king wore your face. That is how a doubt fights. The Sun’s own house stands above this court. From there you can see how late it is.',
    expedition: 'Nārada: A gold mango leaf, when it was spring this morning. Time is slipping, and Saṃśaya is holding a third piece of the song. Quickly now.',
  },
  {
    road: 'Nārada: You stepped through a wall to save time, and a season went by at home. Her bell has rung in every layer of this place. Follow it from room to room.',
    climb: 'Nārada: Three stairs in one place, and her bell went up them all. At the top there is a window. You should see what is outside it.',
    expedition: 'Nārada: You saw Earth spinning. Every turn is a day of hers. The echo is one step along W, and so is the thing that guards it.',
  },
  {
    road: 'Nārada: If the days run away from us, we shall go after them. Tārā sat at a window for five evenings. Walk back through them and leave her a light.',
    climb: 'Nārada: She saw your lights. She stopped crying. Now you know that time can be crossed, and you must learn how to hold it. Brahmā’s stair is this way.',
    expedition: 'Nārada: Something else heard you ring. It has gone ahead of us and sunk the next piece of the song in still water. It wants you to arrive too late.',
  },
  {
    road: 'Nārada: So that was the thought it left in you: what if I had never gone? Here there is a world for every if. Walk two of them at once, and look honestly.',
    climb: 'Nārada: One memory, sent to both homes. The one who stayed is kind, and he is not you. Climb beside him while the branch still holds you both.',
    expedition: 'Nārada: He waved, and you did not turn round. Saṃśaya saw that. It is waiting among the branches with the kindest offer you will ever have to refuse.',
  },
  {
    road: 'Nārada: You refused it, and now home is on the far bank of a river wider than the sky. Rivers fold. Sow something on this side before you go.',
    climb: 'Nārada: The seeds have taken, and the water runs uphill. Follow it to where Gaṅgā first touched the earth, in Śiva’s hair.',
    expedition: 'Nārada: It stood on the far bank wearing your face. It says every people forgets its makers, and you will forget her too. Go and tell it no.',
  },
  {
    road: 'Nārada: The bell sounds thin. You have rung it across six worlds, and brass is only brass. There are stonecutters here who know how to make a thing last.',
    climb: 'Nārada: You drew a coast out of light, and it held. The builder of the gods’ houses noticed. Go up. Ask him about the bell.',
    expedition: 'Nārada: A crack in the brass. It has one great blow left in it, perhaps two. Then spend none of them on doubt. Take the echo with your own hands.',
  },
  {
    road: 'Nārada: Her years are falling away toward that heavy star, and an old bell is caught there, going round and round. Learn how things fall before you leap.',
    climb: 'Nārada: You caught the bell’s glint on every side of the star. Now be lighter than what is pulling at you. A boy once held up a hill this way.',
    expedition: 'Nārada: Her hair is grey, Ajita. She still claps the rhythm each night. Saṃśaya says the void will have it all back. Go and be the reason it does not.',
  },
  {
    road: 'Nārada: You have looked for the way home in every great place. It was never there. Wind her thread around one petal, and see what opens.',
    climb: 'Nārada: The heart of the flower is a stem, and the stem goes all the way up. Brahmā climbed down it and found nothing. He was the wrong size.',
    expedition: 'Nārada: The lotus is open and the seat is empty. One coil still lies between you and it. Your bell has started ringing on its own. I do not like it.',
  },
  {
    road: 'Nārada: No bell now. Only the red thread. You asked in the first dark who rang the first note. The answer is on this shore, and you will not need brass for it.',
    climb: 'Nārada: You know now who answered the girl at the window. One stair left. It is the first stair and the last. Climb it as all of them.',
    expedition: 'Nārada: She is calling you in, and one thing stands in the doorway. It has followed you since the spark. Look at it well, Ajita. You know its face.',
  },
];
