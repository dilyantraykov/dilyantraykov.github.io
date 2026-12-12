/**
 * Parses a structured GitHub Issue body for a "некъсмет" submission
 * and appends it to nekusmeti/data/fortunes.json.
 *
 * Expects env vars:
 *   ISSUE_BODY    - raw GitHub issue body markdown
 *   ISSUE_NUMBER  - issue number (for logging)
 *   FORTUNES_FILE - path to fortunes.json (defaults to nekusmeti/data/fortunes.json)
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

function extractSection(body, heading) {
  const normalized = body.replace(/\r\n/g, '\n');
  const escaped = heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`###\\s+${escaped}\\s*\\n([\\s\\S]*?)(?=\\n###\\s+|\\n---|$)`, 'i');
  const match = normalized.match(regex);
  return match ? match[1].trim() : '';
}

function sanitizeLine(str) {
  return str
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseSubmission(issueBody) {
  const rawText = extractSection(issueBody, 'Текст на некъсмета');
  const rawAuthor = extractSection(issueBody, 'Предложено от');

  const text = sanitizeLine(rawText);
  if (text.length < 10 || text.length > 220) {
    throw new Error(`Invalid fortune length (${text.length} chars). Must be 10-220.`);
  }

  let author = sanitizeLine(rawAuthor);
  if (
    !author ||
    author.toLowerCase() === 'анонимен' ||
    author.toLowerCase() === '_no response_' ||
    author === '-'
  ) {
    author = null;
  } else if (author.length > 40) {
    author = author.slice(0, 40);
  }

  return { text, author };
}

export function appendFortuneToFile(fortunesFilePath, { text, author }, now = new Date()) {
  const absPath = path.resolve(fortunesFilePath);
  const data = JSON.parse(fs.readFileSync(absPath, 'utf8'));

  if (!Array.isArray(data.fortunes)) {
    data.fortunes = [];
  }

  const normalizedNew = text.toLowerCase();
  const exists = data.fortunes.some((f) => (f.text || '').trim().toLowerCase() === normalizedNew);
  if (exists) {
    return { added: false, reason: 'duplicate' };
  }

  // Determine next sequential nk-NNN id
  let maxNum = 0;
  for (const f of data.fortunes) {
    const m = /^nk-(\d+)$/.exec(f.id || '');
    if (m) maxNum = Math.max(maxNum, Number(m[1]));
  }
  const nextId = `nk-${String(maxNum + 1).padStart(3, '0')}`;
  const today = now.toISOString().slice(0, 10);

  const entry = {
    id: nextId,
    text,
    author,
    addedAt: today,
  };

  data.updatedAt = today;
  data.fortunes.push(entry);

  fs.writeFileSync(absPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  return { added: true, entry };
}

// CLI execution when run directly from GitHub Actions
const isDirectRun = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isDirectRun || process.env.GITHUB_ACTIONS) {
  const issueBody = process.env.ISSUE_BODY || '';
  const fortunesFile = process.env.FORTUNES_FILE || 'nekusmeti/data/fortunes.json';
  const issueNumber = process.env.ISSUE_NUMBER || '?';

  const parsed = parseSubmission(issueBody);
  const result = appendFortuneToFile(fortunesFile, parsed);

  if (result.added) {
    console.log(`Added fortune ${result.entry.id} from issue #${issueNumber}: "${result.entry.text}"`);
  } else {
    console.log(`Skipped issue #${issueNumber}: ${result.reason}`);
  }
}
