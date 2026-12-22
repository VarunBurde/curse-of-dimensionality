import { ACTS, CHAPTERS, actOf } from './Chapters';
import { ROADS } from './roads/Atlas';
import { TALES } from './story/Tale';
import { WORLDS } from './expedition/Worlds';
import { THREADS } from './Thread';

/** The parts of one world's chapter, in the order the journey plays them. */
export type Part = 'chamber' | 'road' | 'climb' | 'expedition';

export interface Objective {
  part: Part;
  label: string;
  done: boolean;
}

const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

/** 0D has no expedition: the spark has nothing yet to fight with. */
export function partsOf(stage: number): Part[] {
  return stage === 0 ? ['chamber', 'road', 'climb'] : ['chamber', 'road', 'climb', 'expedition'];
}

/** "Chapter III · The Brass Bell", and its act. */
export function chapterHeading(stage: number): { chapter: string; act: string } {
  return { chapter: `Chapter ${ROMAN[stage]} · ${CHAPTERS[stage].name}`, act: `Act ${ACTS[actOf(stage)].replace(/\s+/g, ' ')}` };
}

/** The chapter's objectives as a mission list. `done` says which parts are finished. */
export function objectives(stage: number, done: (part: Part) => boolean): Objective[] {
  const road = ROADS[stage]?.names[0] ?? 'the bell road';
  const guardian = WORLDS.find((w) => w.dim === stage)?.guardian.split(',')[0];
  const label: Record<Part, string> = {
    chamber: `Break out of the ${stage}D chamber`,
    road: `Walk the bell road: ${road}`,
    climb: `Climb ${TALES[stage].title}`,
    expedition: `Defeat ${guardian ?? 'the guardian'}`,
  };
  return partsOf(stage).map((part) => ({ part, label: label[part], done: done(part) }));
}

/** One level of the campaign: a part of a chapter, numbered through the whole journey from 1. */
export interface Level {
  n: number;
  stage: number;
  part: Part;
  title: string;
}

export const LEVELS: Level[] = CHAPTERS.flatMap((_, stage) => objectives(stage, () => false).map((o) => ({ stage, part: o.part, title: o.label })))
  .map((l, i) => ({ n: i + 1, ...l }));

export function levelOf(stage: number, part: Part): Level {
  return LEVELS.find((l) => l.stage === stage && l.part === part) ?? LEVELS.find((l) => l.stage === stage)!;
}

/** The chapter's part after this one, or null when the chapter is complete. */
export function nextPart(stage: number, part: Part): Part | null {
  const parts = partsOf(stage);
  return parts[parts.indexOf(part) + 1] ?? null;
}

/** What brings Ajita into this level. */
export function storyInto(stage: number, part: Part): string {
  return part === 'chamber' ? CHAPTERS[stage].hook : THREADS[stage][part];
}

/** The first objective not yet done, or null when the chapter is complete. */
export function current(list: Objective[]): Objective | null {
  return list.find((o) => !o.done) ?? null;
}
