/** Offline inventory of the lines spoken by WorldRun and NarrationBar.
 * Run with vite-node scripts/dialogue.ts. Never makes network requests. */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import ts from 'typescript';
import { STAGE_CATALOG } from '../src/core/types';
import { dimensionInfo } from '../src/core/DimensionGuide';
import { STAGE_STORIES } from '../src/core/characters';
import { humanForm } from '../src/core/HumanForms';
import { beingForm } from '../src/core/BeingForms';
import { LOCK_INTROS } from '../src/core/LockStory';
import { COMET_YEARS, KAKUDMI_LINES, resetTara, setTaraChoice, taraAt } from '../src/core/TaraStory';
import { HOME_AT, brightness, fraction } from '../src/core/EightDirections';
import { MEMORY_LINES } from '../src/chambers/human/ocean/AnantaCoil';
import { THREADS } from '../src/core/Thread';
import { TALES, FALLS, RETURNS } from '../src/core/story/Tale';
import { ROADS } from '../src/core/roads/Atlas';
import { SAGAS, PROLOGUE, TRY_AGAIN, LOW_HEALTH } from '../src/core/expedition/Saga';
import { LORE, WITH } from '../src/core/world/Ascents';
import { WONDERS } from '../src/core/world/Countries';
import { DEEDS } from '../src/core/world/Deeds';
import { FOLK, QUESTS } from '../src/core/world/Towns';
import { BEATS, ANSWER, CHAPTERS, ofBlood } from '../src/core/world/Missions';
import { WYRMS } from '../src/core/world/Wyrms';
import { spoken, recordedScene } from '../src/ui/Cutscene';
import { recordingId } from '../src/audio/Dialogue';

const inventory = new Map<string, {who: string; words: string; source: string}>();
function add(source: string, who: string, words: string) {
  if (!words?.trim()) return;
  const id = recordingId(who, words);
  const old = inventory.get(id);
  if (old && (old.who !== who || old.words !== words)) throw Error('Dialogue collision: ' + words);
  inventory.set(id, { source, who, words });
}
function world(line: string) {
  const [who, words] = spoken(line);
  add('world', who || 'Nārada', words);
}
function narrator(words: string) {
  add('journey', 'Nārada', words.replace(/^Nārada: /, ''));
}

for (const b of BEATS) {
  [...b.say, ...(b.open ?? []), ...(b.tells ?? [])].forEach(world);
  if (b.kin) for (const size of [2, 3]) world(ofBlood(b.kin, size));
}
ANSWER.forEach(world);
CHAPTERS.forEach(c => world('Nārada: ' + c.before));
LORE.forEach(a => { world(a.come); world(a.lit); });
Object.values(WITH).forEach(a => world(a!.say));
WONDERS.forEach(w => world(w.said));
DEEDS.forEach(d => world(d.ask));
FOLK.forEach(f => [f.later, ...f.says].forEach(s => world(f.name.split(',')[0] + ': ' + s)));
for (const q of QUESTS) {
  world(q.ask);
  world(q.thanks);
  world(FOLK[q.who].name.split(',')[0] + ': ' + (q.limit ? 'Go, go! It will not wait.' : 'Not yet? No hurry. Some hurry.'));
}
for (const w of WYRMS) {
  world(FOLK[w.who].name.split(',')[0] + ': ' + w.plea);
  [w.thanks, w.yields, w.turns].forEach(world);
}

for (const [stage, meta] of STAGE_CATALOG.entries()) {
  narrator(dimensionInfo(stage).projection);
  narrator('“' + meta.poeticScript + '”');
  STAGE_STORIES[stage].narada.locks.slice(0, -1).forEach(narrator);
  for (const form of [humanForm(stage), beingForm(stage)]) {
    if (!form) continue;
    scene('Nārada: ' + form.intro);
    form.lockIntros.forEach(s => s && narrator(s));
    form.naradaLocks.slice(0, -1).forEach(narrator);
  }
}
LOCK_INTROS.flat().forEach(s => s && narrator(s));
KAKUDMI_LINES.forEach(narrator);
MEMORY_LINES.forEach(narrator);
for (const star of Object.keys(HOME_AT).map(Number)) {
  const light = brightness(star);
  narrator('Your star is ' + (light < 1 ? 'a small one: ' + fraction(light) + ' as bright as the Sun' : 'brighter than the Sun, twice over and a little more') + '. Three rings circle it, at three distances.');
}
resetTara();
for (let stage = 4; stage <= 9; stage++) narrator('Meanwhile, back home: ' + taraAt(stage)!.line);
for (let years = 0; years <= COMET_YEARS; years++) {
  if (years === 1) continue;
  if (years) setTaraChoice('long', years);
  const age = taraAt(11)!.age;
  for (const stage of [10, 11]) narrator('Meanwhile, back home: ' + taraAt(stage)!.line);
  narrator('Far below, Tārā, ' + age + ', sits on her porch at dusk. Your light rings her little bell: clap · clap-clap · pause · clap… and she smiles.');
  narrator('Look closely at the 3D window: a porch at dusk, a mango tree… That is Tārā, ' + age + ' years old now, listening.');
}
resetTara();

function scene(line: string) {
  const part = recordedScene(line);
  if (part) add('scene', ...part);
}
THREADS.forEach(t => [t.climb, t.expedition, t.road].forEach(scene));
for (const t of TALES) {
  [...t.opening, ...t.tirthas, t.ending, t.chase.warning].forEach(scene);
  scene(`Nārada: ${t.chase.name[0].toUpperCase()}${t.chase.name.slice(1)} took you. Forgetting is patient, Ajita. Be quicker than it.`);
}
[...FALLS, ...RETURNS, ...PROLOGUE, TRY_AGAIN, LOW_HEALTH].forEach(scene);
for (const s of Object.values(SAGAS)) {
  [...s.guardian, ...s.ending].forEach(scene);
  scene(`Nārada: Your companion here is ${s.companion}.`);
  for (const a of s.acts) {
    [...a.scene, ...a.rooms, a.taunt].forEach(scene);
    scene(`Nārada: ${a.champion} guards the echo of this act. Defeat it.`);
  }
}
ROADS.forEach(r => r.story.forEach(s => scene('Nārada: ' + s)));
STAGE_STORIES.forEach(s => scene('Nārada: ' + s.narada.intro));

// Collect literal lines at their call sites. Data and interpolations are expanded above.
function scan(path: string) {
  const src = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
  function collect(node: ts.Node, emit: (s: string) => void) {
    if (ts.isStringLiteralLike(node)) emit(node.text);
    else if (ts.isArrayLiteralExpression(node)) node.elements.forEach(n => collect(n, emit));
    else if (ts.isConditionalExpression(node)) {
      collect(node.whenTrue, emit);
      collect(node.whenFalse, emit);
    }
  }
  function visit(n: ts.Node) {
    if (ts.isCallExpression(n) && n.arguments.length) {
      const method = n.expression.getText(src);
      if (method === 'this.speak') collect(n.arguments[0], world);
      if (/^this\.(ctx\.narrate(Now)?|tellOnce|sayStory|narration\.(say|prepend|interrupt))$/.test(method))
        collect(n.arguments[0], narrator);
    }
    if (ts.isArrayLiteralExpression(n) && n.elements.length === 4 && ts.isStringLiteralLike(n.elements[0]) &&
        /^\dD · THE /.test(n.elements[0].text)) collect(n.elements[1], narrator);
    ts.forEachChild(n, visit);
  }
  visit(src);
}
scan('src/main.ts');
scan('src/world/WorldRun.ts');
scan('src/chambers/being/Being11D_Breath.ts');
for (const file of readdirSync('src/chambers')) if (/^Chamber.*\.ts$/.test(file)) scan('src/chambers/' + file);
if (process.argv.includes('--json')) console.log(JSON.stringify(Object.fromEntries(inventory), null, 2));
else {
  const folder = 'public/assets/audio/dialogue';
  const files = new Set(readdirSync(folder));
  for (const [id, line] of inventory) {
    const file = id + '.mp3';
    if (!files.has(file) || statSync(folder + '/' + file).size < 1000)
      throw Error(`Missing recording for ${line.who} in ${line.source}: ${line.words} (${file})`);
    files.delete(file);
  }
  if (files.size) throw Error('Unreferenced recordings: ' + [...files].join(', '));
  console.log(`Verified ${inventory.size} dialogue files.`);
}
