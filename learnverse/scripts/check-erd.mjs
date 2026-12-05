import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const migrationSource = fs.readFileSync(path.join(root, 'src/db/migrations.ts'), 'utf8');
const erdSource = fs.readFileSync(path.join(root, 'docs/ERD.md'), 'utf8');
const dbmlSource = fs.readFileSync(path.join(root, 'docs/learnverse.dbml'), 'utf8');
const targetSchema = migrationSource.match(/const TARGET_SCHEMA = `([\s\S]*?)`;/)?.[1];

if (!targetSchema) throw new Error('Could not find TARGET_SCHEMA in src/db/migrations.ts.');

const schemaTables = new Map();
for (const match of targetSchema.matchAll(/CREATE TABLE IF NOT EXISTS ([a-z0-9_]+)\s*\(([\s\S]*?)\n\);/gi)) {
  const [, name, body] = match;
  const columns = [];
  for (const line of body.split(/\r?\n/)) {
    const column = line.trim().match(/^(?:"([^"]+)"|([a-z0-9_]+))\s+(?:INTEGER|TEXT|REAL|BLOB)\b/i);
    if (column) columns.push(column[1] ?? column[2]);
  }
  schemaTables.set(name, columns);
}

function parseMermaidTables(source) {
  const body = source.match(/```mermaid\s*erDiagram([\s\S]*?)```/)?.[1];
  if (!body) throw new Error('ERD.md is missing a Mermaid erDiagram block.');
  const tables = new Map();
  const tablePattern = /^\s{2}([a-z][a-z0-9_]*)\s*\{([\s\S]*?)^\s{2}\}/gm;
  for (const match of body.matchAll(tablePattern)) {
    const columns = [...match[2].matchAll(/^\s{4}(?:integer|text|real|blob)\s+([a-z][a-z0-9_]*)\b/gim)]
      .map((column) => column[1]);
    tables.set(match[1], columns);
  }
  return tables;
}

function parseDbmlTables(source) {
  const tables = new Map();
  const tablePattern = /^Table\s+([a-z][a-z0-9_]*)\s*\{([\s\S]*?)^\}/gm;
  for (const match of source.matchAll(tablePattern)) {
    const columns = [];
    for (const line of match[2].split(/\r?\n/)) {
      const field = line.trim().match(/^([a-z][a-z0-9_]*)\s+(?:integer|text|real|blob)\b/i);
      if (field) columns.push(field[1]);
    }
    tables.set(match[1], columns);
  }
  return tables;
}

const documented = [
  ['ERD.md', parseMermaidTables(erdSource)],
  ['learnverse.dbml', parseDbmlTables(dbmlSource)],
];
const errors = [];

for (const [docName, docTables] of documented) {
  const missingTables = [...schemaTables.keys()].filter((name) => !docTables.has(name));
  const extraTables = [...docTables.keys()].filter((name) => !schemaTables.has(name));
  if (missingTables.length) errors.push(`${docName}: missing tables: ${missingTables.join(', ')}`);
  if (extraTables.length) errors.push(`${docName}: tables absent from TARGET_SCHEMA: ${extraTables.join(', ')}`);

  for (const [table, schemaColumns] of schemaTables) {
    if (!docTables.has(table)) continue;
    const docColumns = docTables.get(table);
    const missing = schemaColumns.filter((name) => !docColumns.includes(name));
    const extra = docColumns.filter((name) => !schemaColumns.includes(name));
    if (missing.length) errors.push(`${docName}.${table}: missing columns: ${missing.join(', ')}`);
    if (extra.length) errors.push(`${docName}.${table}: extra columns: ${extra.join(', ')}`);
  }
}

if (errors.length) {
  console.error(`ERD check failed (${errors.length} issue(s)):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(`ERD check passed: ${schemaTables.size} tables and their columns match migrations.ts.`);
