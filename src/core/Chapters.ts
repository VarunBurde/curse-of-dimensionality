/** The same beats introduce a chapter in the atlas, in play and in the journal. */
export const ACTS = ['I  ·  The shadow', 'II  ·  The promise', 'III  ·  The distance', 'IV  ·  The return'];

export const CHAPTERS = [
  {
    name: 'The First Sound', key: 'Spark',
    preview: 'Ring a bell you cannot see, with pushes too small to matter. Take a hum apart until it is silent. All from a single point.',
    hook: '“Ajita? If you can hear me, ring it back.” A girl’s voice reaches you in the dark. You remember the sound of her bell. You’ve forgotten how to move.',
  },
  {
    name: 'A Thread of Light', key: 'Thread',
    preview: 'Read the echoes of a passing shape. A solid wall can vanish when the world above you moves.',
    hook: 'The line you saw overhead runs through you now. A creature on a page casts your shadow here. Follow the tremor in the thread.',
  },
  {
    name: 'The Paper Sky', key: 'Page',
    preview: 'Identify a visitor from the slice it leaves on a page. Above the paper, a human casts your shadow.',
    hook: 'A hand passes over your whole world. For a heartbeat you see a thin loop of thread tied around its wrist. You know that knot.',
  },
  {
    name: 'The Brass Bell', key: 'Body',
    preview: 'Stand in the temple of glass. Aim a shadow to reach a ring behind a wall, then lift the ring out of its world.',
    hook: 'Your little sister Tārā runs down the temple steps. She knows your name. She has a small brass bell in her fist and a promise to ask of you.',
  },
  {
    name: 'Beyond the Wall', key: 'Beyond',
    preview: 'Walk through a sealed room along a direction the eye cannot see. Watch your human shadow change size.',
    hook: '“Before the first mango ripens,” you promised. One step through the fourth direction takes you outside the temple. A petal falls back home.',
  },
  {
    name: 'The Night You Left', key: 'Five',
    preview: 'Walk into a room with no door. Cross on stones that swell and shrink as you move along two hidden directions. Keep a moon from flying away.',
    hook: 'The river carries every evening you missed. Somewhere along its banks, Tārā is listening at the window. Find a way to answer.',
  },
  {
    name: 'The Other Path', key: 'Choices',
    preview: 'Step between lives separated by one choice. Find the branch where a closed path still lies open.',
    hook: 'In one branch you stayed. In another, the bell never rang. As the paths fork again, decide what to carry from one life to the next.',
  },
  {
    name: 'A Fold in the River', key: 'Fold',
    preview: 'Bring distant worlds together. Cross a river by finding a version of it that ran dry.',
    hook: 'The two banks of the Gaṅgā are a world apart. Fold the worlds until they touch. Somewhere among them a seed can still take root.',
  },
  {
    name: 'What Light Becomes', key: 'Matter',
    preview: 'Trade light for matter. Change what the world was made of and see what survives.',
    hook: 'The brass is wearing thin. If light can become stone, perhaps a song can become something Tārā can hold.',
  },
  {
    name: 'The Slow Star', key: 'Laws',
    preview: 'Search nine directions for one lamp. At the slow star, a shortcut comes at a cost.',
    hook: 'A heavy star offers a shortcut. Your wrist will feel a moment pass. At home, Tārā may live through forty monsoons. Choose your way carefully.',
  },
  {
    name: 'Inside a Petal', key: 'Lotus',
    preview: 'Shrink until a strand becomes a road. Explore the hidden directions inside a single petal.',
    hook: 'You’ve searched the sky for a way home. Look closer. A door is curled up inside the smallest thread of a lotus petal.',
  },
  {
    name: 'The Answer', key: 'Ocean',
    preview: 'Walk between sheets of reality. Trace one shadow all the way back to the point where you began.',
    hook: 'Below the last ocean, a spark waits in the dark. You feel a small brass bell against your wrist. You know what the spark needs to hear.',
  },
];

export function actOf(stage: number): number {
  return Math.floor(stage / 3);
}

export function chapterLabel(stage: number): string {
  return `Act ${ACTS[actOf(stage)]}   /   ${stage}D`;
}
