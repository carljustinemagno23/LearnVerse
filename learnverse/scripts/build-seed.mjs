import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const sourceDir = path.join(root, 'data', 'source');
const outputDir = path.join(root, 'src', 'data', 'generated');

const tierMap = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

const stageMap = {
  easy: 'Easy',
  medium: 'Normal',
  hard: 'Hard',
};

const gameMap = {
  mcq: 'pick_it',
  order: 'sentence_builder',
  spell: 'spell_it',
  combo: 'boss_battle',
};

function fail(message) {
  throw new Error(`Dataset validation failed: ${message}`);
}

function normalizeWord(value) {
  return String(value).toLowerCase().replace(/[^a-z0-9]/g, '');
}

function sorted(values) {
  return [...values].sort();
}

function validateItem(item, grade) {
  if (!item.id || typeof item.id !== 'string') fail('item has no id');
  if (item.grade !== grade) fail(`${item.id}: wrong grade`);
  if (!tierMap[item.tier]) fail(`${item.id}: invalid tier`);
  if (!stageMap[item.difficulty]) fail(`${item.id}: invalid difficulty`);
  if (item.level < 1 || item.level > 10) fail(`${item.id}: invalid level`);
  if (!['mcq', 'order', 'spell', 'combo'].includes(item.type)) {
    fail(`${item.id}: invalid item type ${item.type}`);
  }

  if (item.type === 'mcq') {
    if (!Array.isArray(item.choices) || item.choices.length === 0) {
      fail(`${item.id}: mcq has no choices`);
    }
    if (new Set(item.choices).size !== item.choices.length) {
      fail(`${item.id}: choices repeat`);
    }
    if (!item.choices.includes(item.answer)) {
      fail(`${item.id}: mcq answer is not in choices`);
    }
  }

  if (item.type === 'order') {
    if (!Array.isArray(item.tokens)) fail(`${item.id}: order has no tokens`);
    const tokenWords = sorted(item.tokens.map(normalizeWord).filter(Boolean));
    const answerWords = sorted(String(item.answer).split(/\s+/).map(normalizeWord).filter(Boolean));
    if (tokenWords.join('|') !== answerWords.join('|')) {
      fail(`${item.id}: order tokens do not rebuild the answer`);
    }
  }

  if (item.type === 'spell') {
    if (!Array.isArray(item.tokens)) fail(`${item.id}: spell has no tokens`);
    const tokenLetters = sorted(item.tokens.join('').toLowerCase().replace(/[^a-z]/g, '').split(''));
    const answerLetters = sorted(String(item.answer).toLowerCase().replace(/[^a-z]/g, '').split(''));
    if (tokenLetters.join('|') !== answerLetters.join('|')) {
      fail(`${item.id}: spell tokens do not rebuild the answer`);
    }
  }

  if (item.type === 'combo') {
    if (!Array.isArray(item.parts) || item.parts.length !== 2) {
      fail(`${item.id}: combo must have two parts`);
    }
    for (const part of item.parts) {
      if (!Array.isArray(part.choices) || !part.choices.includes(part.answer)) {
        fail(`${item.id}: combo answer is not in its choices`);
      }
      if (new Set(part.choices).size !== part.choices.length) {
        fail(`${item.id}: combo choices repeat`);
      }
    }
  }
}

function buildGrade(grade) {
  const sourcePath = path.join(sourceDir, `grade${grade}_item_bank.jsonl`);
  if (!fs.existsSync(sourcePath)) fail(`missing ${sourcePath}`);

  const items = fs.readFileSync(sourcePath, 'utf8')
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .map((line, index) => {
      try {
        return JSON.parse(line);
      } catch {
        fail(`grade ${grade} line ${index + 1} is not valid JSON`);
      }
    });

  const ids = new Set();
  const cells = new Map();
  for (const item of items) {
    validateItem(item, grade);
    if (ids.has(item.id)) fail(`duplicate id ${item.id}`);
    ids.add(item.id);

    const key = `${item.tier}/${item.level}/${item.difficulty}`;
    const cell = cells.get(key) ?? [];
    cell.push(item);
    cells.set(key, cell);
  }

  if (items.length !== 540) fail(`grade ${grade} count is ${items.length}; expected 540`);
  if (cells.size !== 90) fail(`grade ${grade} has ${cells.size} cells; expected 90`);
  for (const [key, cell] of cells) {
    if (cell.length !== 6) fail(`grade ${grade} cell ${key} has ${cell.length} items; expected 6`);
  }

  const output = items.map((item) => ({
    id: item.id,
    grade: item.grade,
    gameId: gameMap[item.type],
    competencyId: item.skill ?? null,
    tier: tierMap[item.tier],
    level: item.level,
    difficulty: stageMap[item.difficulty],
    lesson: item.skill ?? null,
    payload: {
      type: item.type,
      stem: item.stem,
      choices: item.choices,
      tokens: item.tokens,
      answer: item.answer,
      parts: item.parts,
      tts_prompt: item.tts_prompt,
      weight: item.weight,
      hints: item.hints,
      features: item.features,
      textbook_ref: item.textbook_ref,
    },
    source: item.textbook_ref ?? null,
    sourceId: null,
    teacherReviewed: false,
  }));

  fs.mkdirSync(outputDir, { recursive: true });
  const outputPath = path.join(outputDir, `grade${grade}.json`);
  fs.writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
  console.log(`Wrote ${output.length} items to ${path.relative(root, outputPath)}`);
}

function buildHints() {
  const hintOutput = {};
  for (const grade of [2, 3]) {
    const sourcePath = path.join(sourceDir, `grade${grade}_hints.json`);
    const source = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
    hintOutput[`grade${grade}`] = source;
  }
  const outputPath = path.join(root, 'src', 'config', 'hints.json');
  fs.writeFileSync(outputPath, `${JSON.stringify(hintOutput, null, 2)}\n`, 'utf8');
  console.log(`Wrote grade hints to ${path.relative(root, outputPath)}`);
}

/* ------------------------------------------------------------------ *
 * Star Catcher (Grade 2 phonics).
 *
 * 360 rounds = 3 tiers x 10 levels x 12 rounds (4 Easy, 4 Medium, 4 Hard).
 * Rounds are composed deterministically from the Grade 2 rime families, so
 * rebuilding produces byte-identical output. Every round is
 * needs_validation: true until a teacher signs it off.
 * ------------------------------------------------------------------ */

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, random) {
  const copy = [...list];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

const STAR_STAGES = [
  { key: 'easy', db: 'Easy' },
  { key: 'medium', db: 'Normal' },
  { key: 'hard', db: 'Hard' },
];
const STAR_TIERS = ['Beginner', 'Intermediate', 'Advanced'];
const STAR_ROUNDS_PER_STAGE = 4;
const STAR_MATCHES = 3;

function buildStarCatcher() {
  const sourcePath = path.join(sourceDir, 'star_catcher_families.json');
  if (!fs.existsSync(sourcePath)) fail('missing star catcher families');
  const source = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
  const families = source.families;
  const pictures = source.pictures ?? {};
  const scaling = source.level_scaling_beginner;

  if (families.length < 6) fail('star catcher needs at least 6 rime families');
  for (const family of families) {
    if (!/^-?[a-z]{2,3}$/.test(family.rime)) fail(`bad rime ${family.rime}`);
    if (family.words.length < STAR_MATCHES) fail(`rime ${family.rime} needs ${STAR_MATCHES} words`);
    for (const word of family.words) {
      if (!/^[a-z]{3,6}$/.test(word)) fail(`bad star word ${word} in ${family.rime}`);
    }
  }

  const rimeOf = (word) => word.slice(-2);
  const endsLike = (word, rime) => `-${rimeOf(word)}` === rime || `-${word.slice(-3)}` === rime;

  const nearMiss = (target, candidate) => {
    if (candidate.rime === target.rime) return false;
    const targetVowel = target.rime.replace(/^-/, '')[0];
    const candidateVowel = candidate.rime.replace(/^-/, '')[0];
    return targetVowel === candidateVowel || target.rime.slice(-1) === candidate.rime.slice(-1);
  };

  const rounds = [];
  const seenIds = new Set();

  // The teacher-authored Beginner Level 1 sample is used verbatim. The build
  // script only generates the 348 rounds that are still missing.
  const suppliedPath = path.join(sourceDir, 'star_catcher_beginner_l1.json');
  const suppliedCells = new Map();
  if (fs.existsSync(suppliedPath)) {
    const supplied = JSON.parse(fs.readFileSync(suppliedPath, 'utf8'));
    if (supplied.tier !== 'Beginner' || supplied.level !== 1) {
      fail('supplied Star Catcher rounds must be Beginner level 1');
    }
    const stageFromSource = { easy: 'Easy', medium: 'Normal', hard: 'Hard' };
    for (const round of supplied.rounds) {
      const dbStage = stageFromSource[round.stage];
      if (!dbStage) fail(`supplied round ${round.round} has an unknown stage ${round.stage}`);
      if (round.needsValidation !== true) fail(`supplied round ${round.round} must need validation`);
      const key = `Beginner/1/${dbStage}`;
      const list = suppliedCells.get(key) ?? [];
      list.push(round);
      suppliedCells.set(key, list);
    }
    for (const [key, list] of suppliedCells) {
      if (list.length !== STAR_ROUNDS_PER_STAGE) fail(`supplied ${key} has ${list.length} rounds`);
    }
  }

  for (const tier of STAR_TIERS) {
    const tierRule = source.tier_scaling?.[tier] ?? null;
    const maxWordLength = tierRule?.max_word_length ?? 3;
    const fallMultiplier = tierRule?.fall_multiplier ?? 1;
    const starBonus = tierRule?.star_bonus ?? 0;

    for (let level = 1; level <= 10; level += 1) {
      const levelRule = scaling[level - 1];
      if (!levelRule) fail(`missing level scaling for level ${level}`);

      for (const [stageIndex, stage] of STAR_STAGES.entries()) {
        for (let roundNo = 1; roundNo <= STAR_ROUNDS_PER_STAGE; roundNo += 1) {
          const id = `G2-SC-${tier}-L${String(level).padStart(2, '0')}-${stage.db}-${roundNo}`;
          if (seenIds.has(id)) fail(`duplicate star catcher id ${id}`);
          seenIds.add(id);

          const supplied = tier === 'Beginner' && level === 1
            ? suppliedCells.get(`${tier}/${level}/${stage.db}`)?.[roundNo - 1] ?? null
            : null;

          let rime;
          let mustCatch;
          let showPicture;
          let starClueWord;
          let stars;
          let starsOnScreen;

          if (supplied) {
            rime = supplied.rime;
            mustCatch = supplied.mustCatch;
            showPicture = supplied.showPicture;
            starClueWord = supplied.starClueWord;
            stars = supplied.stars.map((star) => ({
              word: star.word,
              match: Boolean(star.match),
              ...(pictures[star.word] ? { emoji: pictures[star.word] } : {}),
            }));
            starsOnScreen = stars.length;
          } else {
            const random = mulberry32(rounds.length * 7919 + 13);

            const usable = families.filter((family) => family.words.some((word) => word.length <= maxWordLength));
            const target = usable[(level * 3 + stageIndex * 5 + roundNo * 2 + STAR_TIERS.indexOf(tier)) % usable.length];
            const targetWords = target.words.filter((word) => word.length <= maxWordLength);
            const matches = (targetWords.length >= STAR_MATCHES ? targetWords : target.words).slice(0, STAR_MATCHES);

            const pool = families.filter((family) => {
              if (family.rime === target.rime) return false;
              if (stage.key === 'easy') return !nearMiss(target, family);
              if (stage.key === 'hard') return nearMiss(target, family);
              return true;
            });
            const safePool = pool.length >= 2 ? pool : families.filter((family) => family.rime !== target.rime);

            starsOnScreen = Math.min(
              7,
              levelRule.stars_on_screen + starBonus + (stage.key === 'hard' ? 1 : 0)
            );
            const distractors = [];
            let cursor = Math.floor(random() * safePool.length);
            while (distractors.length < starsOnScreen - STAR_MATCHES) {
              const family = safePool[cursor % safePool.length];
              cursor += 1 + Math.floor(random() * (safePool.length - 1));
              const word = family.words[Math.floor(random() * family.words.length)];
              if (endsLike(word, target.rime)) continue;
              if (matches.includes(word) || distractors.some((item) => item.word === word)) continue;
              distractors.push({ word, match: false });
            }

            stars = shuffle(
              [
                ...matches.map((word) => ({ word, match: true })),
                ...distractors,
              ],
              random
            ).map((star) => ({
              word: star.word,
              match: star.match,
              ...(pictures[star.word] ? { emoji: pictures[star.word] } : {}),
            }));
            rime = target.rime;
            mustCatch = STAR_MATCHES;
            showPicture = stage.key === 'easy';
            starClueWord = matches[0];
          }

          const stageFall = stage.key === 'hard' ? 0.8 : 1;
          const fallSeconds = Number((levelRule.fall_seconds * fallMultiplier * stageFall).toFixed(2));

          rounds.push({
            id,
            grade: 2,
            gameId: 'star_catcher',
            competencyId: source.skill,
            tier,
            level,
            difficulty: stage.db,
            lesson: source.skill,
            payload: {
              type: 'catch_rhyme',
              rime,
              mustCatch,
              showPicture,
              fallSeconds,
              starsOnScreen,
              stars,
              starClueWord,
              tts_prompt: `Catch ${mustCatch} stars that end like ${rime.replace('-', '')}.`,
              textbook_ref: source.source,
            },
            source: source.source,
            teacherReviewed: false,
          });
        }
      }
    }
  }

  if (rounds.length !== 360) fail(`star catcher produced ${rounds.length} rounds; expected 360`);

  for (const round of rounds) {
    const { rime, stars, mustCatch } = round.payload;
    const matches = stars.filter((star) => star.match);
    if (matches.length !== mustCatch) {
      fail(`${round.id}: ${matches.length} matching stars, expected ${mustCatch}`);
    }
    for (const star of stars) {
      if (star.match && !endsLike(star.word, rime)) {
        fail(`${round.id}: match ${star.word} does not end like ${rime}`);
      }
      if (!star.match && endsLike(star.word, rime)) {
        fail(`${round.id}: distractor ${star.word} ends like ${rime}`);
      }
    }
    if (new Set(stars.map((star) => star.word)).size !== stars.length) {
      fail(`${round.id}: a word appears twice`);
    }
    if (round.grade !== 2) fail(`${round.id}: wrong grade`);
    if (round.teacherReviewed !== false) fail(`${round.id}: must need teacher review`);
  }

  const outputPath = path.join(outputDir, 'star_catcher.json');
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(outputPath, `${JSON.stringify(rounds, null, 2)}\n`, 'utf8');
  console.log(`Wrote ${rounds.length} Star Catcher rounds to ${path.relative(root, outputPath)}`);
}


buildGrade(2);
buildGrade(3);
buildStarCatcher();
buildHints();
