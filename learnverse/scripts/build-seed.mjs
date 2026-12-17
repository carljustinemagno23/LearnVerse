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


/* ------------------------------------------------------------------ *
 * Picture Pick (Grade 2 vocabulary).
 *
 * 360 rounds = 3 tiers x 10 levels x 12 rounds (4 Easy, 4 Normal, 4 Hard).
 * Rounds are composed deterministically from the Grade 2 picture words that
 * already have art under assets/images/g2/. Every round is
 * teacherReviewed: false until a teacher signs it off.
 * ------------------------------------------------------------------ */

const PICTURE_STAGES = [
  { key: 'easy', db: 'Easy', choices: 3 },
  { key: 'medium', db: 'Normal', choices: 3 },
  { key: 'hard', db: 'Hard', choices: 4 },
];
const PICTURE_TIERS = ['Beginner', 'Intermediate', 'Advanced'];
const PICTURE_ROUNDS_PER_STAGE = 4;

function buildPicturePick() {
  const sourcePath = path.join(sourceDir, 'picture_pick_words.json');
  const assetsPath = path.join(sourceDir, 'game_assets.json');
  if (!fs.existsSync(sourcePath)) fail('missing picture pick words');
  if (!fs.existsSync(assetsPath)) fail('missing game assets manifest');

  const source = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
  const assets = JSON.parse(fs.readFileSync(assetsPath, 'utf8'));
  const artWords = new Set(
    (assets.images ?? [])
      .filter((entry) => typeof entry === 'string' && entry.startsWith('images/g2/'))
      .map((entry) => entry.replace('images/g2/', '').replace(/\.png$/, ''))
  );

  const words = source.words ?? [];
  if (words.length < 4) fail('picture pick needs at least 4 words');
  const seenWords = new Set();
  for (const entry of words) {
    if (!entry || typeof entry.word !== 'string' || !/^[a-z]{2,5}$/.test(entry.word)) {
      fail(`bad picture word ${entry?.word}`);
    }
    if (typeof entry.group !== 'string' || entry.group.length === 0) {
      fail(`picture word ${entry.word} has no group`);
    }
    if (seenWords.has(entry.word)) fail(`duplicate picture word ${entry.word}`);
    if (!artWords.has(entry.word)) fail(`picture word ${entry.word} has no art at images/g2/${entry.word}.png`);
    seenWords.add(entry.word);
  }

  const allWords = words.map((entry) => entry.word);
  const byGroup = new Map();
  for (const entry of words) {
    const list = byGroup.get(entry.group) ?? [];
    list.push(entry.word);
    byGroup.set(entry.group, list);
  }

  const rounds = [];
  const seenIds = new Set();

  for (const [tierIndex, tier] of PICTURE_TIERS.entries()) {
    for (let level = 1; level <= 10; level += 1) {
      for (const [stageIndex, stage] of PICTURE_STAGES.entries()) {
        for (let roundNo = 1; roundNo <= PICTURE_ROUNDS_PER_STAGE; roundNo += 1) {
          const id = `G2-PP-${tier}-L${String(level).padStart(2, '0')}-${stage.db}-${roundNo}`;
          if (seenIds.has(id)) fail(`duplicate picture pick id ${id}`);
          seenIds.add(id);

          const random = mulberry32((tierIndex * 1000 + level * 100 + stageIndex * 10 + roundNo) * 7919 + 31);
          const target = words[Math.floor(random() * words.length)];
          const sameGroup = (byGroup.get(target.group) ?? []).filter((word) => word !== target.word);
          const otherGroup = allWords.filter((word) => word !== target.word && !sameGroup.includes(word));
          const needed = stage.choices - 1;
          const picks = [];
          const take = (pool) => {
            const candidates = pool.filter((word) => word !== target.word && !picks.includes(word));
            if (candidates.length === 0) return false;
            picks.push(candidates[Math.floor(random() * candidates.length)]);
            return true;
          };

          if (stage.key === 'easy') {
            while (picks.length < needed && take(otherGroup)) {
              // distractors from other groups only
            }
          } else if (stage.key === 'medium') {
            if (needed > 0 && sameGroup.length > 0) take(sameGroup);
            while (picks.length < needed && (take(otherGroup) || take(allWords))) {
              // remaining distractors from other groups, then any word
            }
          } else {
            while (picks.length < needed) {
              if (!take(sameGroup) && !take(allWords)) break;
            }
          }
          if (picks.length !== needed) fail(`${id}: could not build ${needed} distractors`);

          const choices = shuffle([target.word, ...picks], random);
          rounds.push({
            id,
            grade: 2,
            gameId: 'picture_pick',
            competencyId: source.skill,
            tier,
            level,
            difficulty: stage.db,
            lesson: source.skill,
            payload: {
              type: 'mcq',
              stem: 'What is this?',
              pictureWord: target.word,
              choices,
              answer: target.word,
              tts_prompt: 'What is this? Tap the word.',
              textbook_ref: source.source,
            },
            source: source.source,
            teacherReviewed: false,
          });
        }
      }
    }
  }

  if (rounds.length !== 360) fail(`picture pick produced ${rounds.length} rounds; expected 360`);

  const cells = new Map();
  for (const round of rounds) {
    const { pictureWord, choices, answer } = round.payload;
    if (round.grade !== 2) fail(`${round.id}: wrong grade`);
    if (round.teacherReviewed !== false) fail(`${round.id}: must need teacher review`);
    if (!seenWords.has(pictureWord)) fail(`${round.id}: picture word ${pictureWord} is not in the source list`);
    if (answer !== pictureWord) fail(`${round.id}: answer does not match the picture word`);
    if (!Array.isArray(choices) || choices.length !== new Set(choices).size) {
      fail(`${round.id}: choices repeat`);
    }
    if (!choices.includes(answer)) fail(`${round.id}: answer is not in choices`);
    for (const choice of choices) {
      if (!seenWords.has(choice)) fail(`${round.id}: choice ${choice} is not in the source list`);
    }
    if (choices.length !== PICTURE_STAGES.find((stage) => stage.db === round.difficulty)?.choices) {
      fail(`${round.id}: wrong number of choices for ${round.difficulty}`);
    }
    const key = `${round.tier}/${round.level}/${round.difficulty}`;
    cells.set(key, (cells.get(key) ?? 0) + 1);
  }
  if (cells.size !== 90) fail(`picture pick has ${cells.size} cells; expected 90`);
  for (const [key, count] of cells) {
    if (count !== PICTURE_ROUNDS_PER_STAGE) fail(`picture pick cell ${key} has ${count} rounds; expected ${PICTURE_ROUNDS_PER_STAGE}`);
  }

  const outputPath = path.join(outputDir, 'picture_pick.json');
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(outputPath, `${JSON.stringify(rounds, null, 2)}\n`, 'utf8');
  console.log(`Wrote ${rounds.length} Picture Pick rounds to ${path.relative(root, outputPath)}`);
}


/* ------------------------------------------------------------------ *
 * Fix the Robot (Grade 3 proofreading).
 *
 * 360 rounds = 3 tiers x 10 levels x 12 rounds. The teacher-supplied
 * Beginner Level 1 rounds are used verbatim. The remaining 348 rounds are
 * built only from sentences that already exist in the Grade 3 item bank
 * (textbook-derived), by injecting capital, end-punctuation, proper-noun or
 * spelling mistakes. No new curriculum sentences are written here.
 * ------------------------------------------------------------------ */

const FIX_STAGES = [
  { key: 'easy', db: 'Easy' },
  { key: 'medium', db: 'Normal' },
  { key: 'hard', db: 'Hard' },
];
const FIX_TIERS = ['Beginner', 'Intermediate', 'Advanced'];
const FIX_ROUNDS_PER_STAGE = 4;
const FIX_SCENE_EMOJI = {
  cat_on_mat: '🐱🧶',
  kids_park: '🧒🌳',
  lost_bag: '🎒',
  boy_school: '🏫',
  friend_cebu: '👧🏝️',
  new_friend: '👭',
  market_stall: '🧺',
  teacher_cruz: '👩‍🏫',
  dogs_park: '🐕🌳',
  apple_basket: '🍎',
  grocery_bag: '🛒',
  rainy_window: '🌧️',
};
const CAPITAL_STOPWORDS = new Set([
  'I', 'The', 'A', 'An', 'My', 'We', 'She', 'He', 'They', 'It', 'You', 'This',
  'That', 'These', 'Those', 'First', 'Then', 'Next', 'Finally', 'After',
  'Before', 'When', 'If', 'There', 'Our', 'His', 'Her', 'Their', 'Its', 'Some',
  'Many', 'Every', 'At', 'In', 'On', 'And', 'But', 'So', 'Because', 'Mother',
  'Father', 'Teacher', 'Please', 'Let',
]);

function splitToken(token) {
  const match = String(token).match(/^(.*?)([.,!?;:]*)$/);
  return { word: match ? match[1] : String(token), punct: match ? match[2] : '' };
}

function sceneEmoji(imagePath) {
  const base = String(imagePath).split('/').pop()?.replace(/^scene_/, '').replace(/\.png$/, '') ?? '';
  return FIX_SCENE_EMOJI[base] ?? '📘';
}

function threeChoices(correct, alternatives) {
  const list = [correct];
  for (const alt of alternatives) {
    if (alt !== correct && !list.includes(alt)) list.push(alt);
  }
  return list.length === 3 ? list : null;
}

function buildCapitalError(words) {
  const first = words[0];
  const { word, punct } = splitToken(first);
  if (!/^[A-Z][a-z]*$/.test(word)) return null;
  const lower = word[0].toLowerCase() + word.slice(1);
  const mixed = word[0].toLowerCase() + (word[1] ?? '').toUpperCase() + word.slice(2);
  const choices = threeChoices(word + punct, [word.toUpperCase() + punct, mixed + punct]);
  if (!choices) return null;
  return { type: 'capital', tokenIndex: 0, wrong: lower + punct, correct: word + punct, choices };
}

function buildEndPunctError(words) {
  const index = words.length - 1;
  const { word, punct } = splitToken(words[index]);
  if (!word || !'.?!'.includes(punct)) return null;
  const alternatives = ['.', '?', '!'].filter((mark) => mark !== punct).map((mark) => word + mark);
  const choices = threeChoices(word + punct, alternatives);
  if (!choices) return null;
  return { type: 'end_punct', tokenIndex: index, wrong: word, correct: word + punct, choices };
}

function buildProperNounError(words) {
  for (let index = 1; index < words.length; index += 1) {
    const { word, punct } = splitToken(words[index]);
    if (!/^[A-Z][a-z]+$/.test(word)) continue;
    if (CAPITAL_STOPWORDS.has(word)) continue;
    const lower = word.toLowerCase();
    const choices = threeChoices(word + punct, [word.toUpperCase() + punct, lower + punct]);
    if (!choices) continue;
    return { type: 'proper_noun', tokenIndex: index, wrong: lower + punct, correct: word + punct, choices };
  }
  return null;
}

function buildSpellingError(words, random) {
  for (let index = 1; index < words.length; index += 1) {
    const { word, punct } = splitToken(words[index]);
    if (!/^[a-z]{5,9}$/.test(word)) continue;
    const middle = Math.floor(word.length / 2);
    const swapped = word.slice(0, middle - 1) + word[middle] + word[middle - 1] + word.slice(middle + 1);
    const dropped = word.slice(0, 1) + word.slice(2);
    if (swapped === word || dropped === word || swapped === dropped) continue;
    const wrong = random() < 0.5 ? swapped : dropped;
    const choices = threeChoices(word + punct, [swapped + punct, dropped + punct]);
    if (!choices) continue;
    return { type: 'spelling', tokenIndex: index, wrong: wrong + punct, correct: word + punct, choices };
  }
  return null;
}

function buildAAnError(words) {
  for (let index = 0; index < words.length - 1; index += 1) {
    const { word, punct } = splitToken(words[index]);
    const next = splitToken(words[index + 1]).word.toLowerCase();
    if (word !== 'a' && word !== 'an') continue;
    const needsAn = /^[aeiou]/.test(next);
    const correct = needsAn ? 'an' : 'a';
    if (word === correct) continue;
    const wrong = word;
    const choices = threeChoices(correct + punct, ['the' + punct, 'and' + punct]);
    if (!choices) continue;
    return { type: 'a_an', tokenIndex: index, wrong: wrong + punct, correct: correct + punct, choices };
  }
  return null;
}

/**
 * Swap is/are against the local subject. Only simple, clearly singular or
 * plural subjects are used, so the wrong form is unambiguously wrong.
 */
function buildAgreementError(words) {
  const pluralPronouns = new Set(['these', 'those', 'they', 'we', 'you']);
  const singularStopwords = new Set(['i', 'he', 'she', 'it', 'this', 'that', 'there']);
  for (let index = 1; index < words.length; index += 1) {
    const { word, punct } = splitToken(words[index]);
    const lower = word.toLowerCase();
    if (lower !== 'is' && lower !== 'are') continue;
    const subject = splitToken(words[index - 1]).word.toLowerCase();
    if (!subject) continue;
    const subjectIsPlural = pluralPronouns.has(subject)
      || (/^[a-z]+s$/.test(subject) && !/(is|was|has|does|this|his|us|ss)$/.test(subject));
    if (lower === 'are' && !subjectIsPlural) continue;
    if (lower === 'is' && subjectIsPlural) continue;
    if (lower === 'is' && singularStopwords.has(subject)) continue;
    const correct = word + punct;
    const wrongWord = lower === 'is' ? 'are' : 'is';
    const choices = threeChoices(correct, [wrongWord + punct, (lower === 'is' ? 'was' : 'were') + punct]);
    if (!choices) continue;
    return { type: 'agreement', tokenIndex: index, wrong: wrongWord + punct, correct, choices };
  }
  return null;
}

const FIX_ERROR_BUILDERS = {
  capital: buildCapitalError,
  end_punct: buildEndPunctError,
  proper_noun: buildProperNounError,
  spelling: buildSpellingError,
  a_an: buildAAnError,
  agreement: buildAgreementError,
};

function buildFixTheRobot() {
  const suppliedPath = path.join(sourceDir, 'fix_the_robot_beginner_l1.json');
  const rulesPath = path.join(sourceDir, 'fix_the_robot_rules.json');
  const bankPath = path.join(sourceDir, 'grade3_item_bank.jsonl');
  if (!fs.existsSync(suppliedPath)) fail('missing fix the robot supplied rounds');
  if (!fs.existsSync(rulesPath)) fail('missing fix the robot rules');
  if (!fs.existsSync(bankPath)) fail('missing grade3 item bank');

  const supplied = JSON.parse(fs.readFileSync(suppliedPath, 'utf8'));
  const rules = JSON.parse(fs.readFileSync(rulesPath, 'utf8'));
  const scaling = rules.level_scaling_beginner;

  if (supplied.grade !== 3 || supplied.tier !== 'Beginner' || supplied.level !== 1) {
    fail('supplied Fix the Robot rounds must be Grade 3 Beginner level 1');
  }

  const suppliedCells = new Map();
  const stageFromSource = { easy: 'Easy', medium: 'Normal', hard: 'Hard' };
  for (const round of supplied.rounds) {
    const dbStage = stageFromSource[round.stage];
    if (!dbStage) fail(`supplied robot round ${round.round} has an unknown stage`);
    if (round.needsValidation !== true) fail(`supplied robot round ${round.round} must need validation`);
    const key = `Beginner/1/${dbStage}`;
    const list = suppliedCells.get(key) ?? [];
    list.push(round);
    suppliedCells.set(key, list);
  }
  for (const [key, list] of suppliedCells) {
    if (list.length !== FIX_ROUNDS_PER_STAGE) fail(`supplied robot ${key} has ${list.length} rounds`);
  }

  const bank = fs.readFileSync(bankPath, 'utf8')
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line));

  const seen = new Set();
  const sentences = [];
  for (const item of bank) {
    if (item.type !== 'order' || typeof item.answer !== 'string') continue;
    const words = item.answer.trim().split(/\s+/);
    const text = words.join(' ');
    if (seen.has(text)) continue;
    seen.add(text);
    sentences.push({ text, words, ref: item.textbook_ref ?? 'Grade 3 item bank' });
  }
  if (sentences.length < 20) fail(`fix the robot needs textbook sentences; found ${sentences.length}`);

  // Every correct sentence a generated round may use must already exist.
  const allowedSentences = new Set(sentences.map((sentence) => sentence.text));
  for (const round of supplied.rounds) allowedSentences.add(round.sentenceCorrect);

  const scenes = rules.scene_images ?? [];
  const rounds = [];
  const seenIds = new Set();

  for (const [tierIndex, tier] of FIX_TIERS.entries()) {
    for (let level = 1; level <= 10; level += 1) {
      const levelRule = scaling[level - 1];
      if (!levelRule) fail(`missing robot level scaling for level ${level}`);
      const targetLength = levelRule.sentence_words;
      const targetTypes = levelRule.error_types;

      for (const [stageIndex, stage] of FIX_STAGES.entries()) {
        for (let roundNo = 1; roundNo <= FIX_ROUNDS_PER_STAGE; roundNo += 1) {
          const id = `G3-FR-${tier}-L${String(level).padStart(2, '0')}-${stage.db}-${roundNo}`;
          if (seenIds.has(id)) fail(`duplicate fix the robot id ${id}`);
          seenIds.add(id);

          const seed = (tierIndex * 1000 + level * 100 + stageIndex * 10 + roundNo) * 7919 + 23;
          const random = mulberry32(seed);
          const suppliedRound = tier === 'Beginner' && level === 1
            ? suppliedCells.get(`${tier}/${level}/${stage.db}`)?.[roundNo - 1] ?? null
            : null;
          const sceneImage = scenes.length > 0
            ? scenes[(tierIndex * 120 + (level - 1) * 12 + stageIndex * 4 + roundNo) % scenes.length]
            : null;

          let payload;
          let source;
          let competencyId;

          if (suppliedRound) {
            payload = {
              type: 'fix_sentence',
              robotLine: suppliedRound.robotLine,
              tokens: suppliedRound.tokens,
              sentenceCorrect: suppliedRound.sentenceCorrect,
              errors: suppliedRound.errors,
              mustFix: suppliedRound.errors.length,
              glow: stage.key === 'easy',
              sceneImage: suppliedRound.sceneImage,
              sceneEmoji: sceneEmoji(suppliedRound.sceneImage),
              tts_sentence: suppliedRound.sentenceCorrect,
              textbook_ref: supplied.source,
            };
            source = supplied.source;
            competencyId = 'Proofreading: capitals, punctuation, proper nouns, spelling';
          } else {
            const ranked = [...sentences].sort((a, b) => {
              const distance = Math.abs(a.words.length - targetLength) - Math.abs(b.words.length - targetLength);
              return distance !== 0 ? distance : a.text.localeCompare(b.text);
            });
            const window = ranked.slice(0, Math.min(12, ranked.length));
            const sentence = window[Math.floor(random() * window.length)];

            const rotation = (level + stageIndex + roundNo) % targetTypes.length;
            const orderedTypes = targetTypes.slice(rotation).concat(targetTypes.slice(0, rotation));
            const limit = stage.key === 'hard' ? 2 : 1;
            const usedTokens = new Set();
            const built = [];
            for (const type of orderedTypes) {
              if (built.length >= limit) break;
              const builder = FIX_ERROR_BUILDERS[type];
              if (!builder) continue;
              const error = builder(sentence.words, random);
              if (!error) continue;
              if (usedTokens.has(error.tokenIndex)) continue;
              usedTokens.add(error.tokenIndex);
              const correct = error.choices[0];
              const choices = shuffle(error.choices, random);
              built.push({
                type: error.type,
                tokenIndex: error.tokenIndex,
                wrong: error.wrong,
                choices,
                correctChoice: choices.indexOf(correct),
                correct: error.correct,
              });
            }
            if (built.length === 0) fail(`${id}: no constructible mistake for "${sentence.text}"`);

            const tokens = [...sentence.words];
            for (const error of built) tokens[error.tokenIndex] = error.wrong;

            payload = {
              type: 'fix_sentence',
              robotLine: 'Beep! Something is wrong with my sentence.',
              tokens,
              sentenceCorrect: sentence.text,
              errors: built.map(({ type, tokenIndex, choices, correctChoice }) => ({ type, tokenIndex, choices, correctChoice })),
              mustFix: built.length,
              glow: stage.key === 'easy',
              sceneImage,
              sceneEmoji: sceneEmoji(sceneImage ?? ''),
              tts_sentence: sentence.text,
              textbook_ref: sentence.ref,
            };
            source = sentence.ref;
            competencyId = 'Proofreading: capitals, punctuation, proper nouns, spelling';
          }

          rounds.push({
            id,
            grade: 3,
            gameId: 'fix_the_robot',
            competencyId,
            tier,
            level,
            difficulty: stage.db,
            lesson: competencyId,
            payload,
            source,
            teacherReviewed: false,
          });
        }
      }
    }
  }

  if (rounds.length !== 360) fail(`fix the robot produced ${rounds.length} rounds; expected 360`);

  for (const round of rounds) {
    const { tokens, sentenceCorrect, errors, mustFix } = round.payload;
    if (round.grade !== 3) fail(`${round.id}: wrong grade`);
    if (round.teacherReviewed !== false) fail(`${round.id}: must need teacher review`);
    if (!allowedSentences.has(sentenceCorrect)) {
      fail(`${round.id}: sentence is not from the textbook bank`);
    }
    if (!Array.isArray(errors) || errors.length < 1 || errors.length > 2) {
      fail(`${round.id}: needs one or two mistakes`);
    }
    if (mustFix !== errors.length) fail(`${round.id}: mustFix does not match the mistakes`);
    const repaired = [...tokens];
    const seenTokens = new Set();
    for (const error of errors) {
      if (!Number.isInteger(error.tokenIndex) || error.tokenIndex < 0 || error.tokenIndex >= tokens.length) {
        fail(`${round.id}: bad token index`);
      }
      if (seenTokens.has(error.tokenIndex)) fail(`${round.id}: two mistakes on one token`);
      seenTokens.add(error.tokenIndex);
      if (!Array.isArray(error.choices) || error.choices.length !== 3) {
        fail(`${round.id}: every mistake needs three fix choices`);
      }
      if (new Set(error.choices).size !== 3) fail(`${round.id}: fix choices repeat`);
      if (!Number.isInteger(error.correctChoice) || !error.choices[error.correctChoice]) {
        fail(`${round.id}: missing correct fix choice`);
      }
      repaired[error.tokenIndex] = error.choices[error.correctChoice];
    }
    if (repaired.join(' ') !== sentenceCorrect) {
      fail(`${round.id}: the correct fixes do not rebuild the sentence`);
    }
  }

  const outputPath = path.join(outputDir, 'fix_the_robot.json');
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(outputPath, `${JSON.stringify(rounds, null, 2)}\n`, 'utf8');
  console.log(`Wrote ${rounds.length} Fix the Robot rounds to ${path.relative(root, outputPath)}`);
}


buildGrade(2);
buildGrade(3);
buildStarCatcher();
buildPicturePick();
buildFixTheRobot();
