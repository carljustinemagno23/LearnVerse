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

buildGrade(2);
buildGrade(3);
buildHints();
