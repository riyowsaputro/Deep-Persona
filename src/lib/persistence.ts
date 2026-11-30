import fs from 'node:fs/promises';
import path from 'node:path';
import type { PersonaProfile } from './persona-engine.ts';

export type ReportTier = 'offline' | 'full';
export type ReportModeUsed = 'gemini' | 'offline' | 'antigravity-inline';

export interface PersistedReportEntry {
  key: string;
  name: string;
  birthDate: string;
  filename: string;
  tier: ReportTier;
  modeUsed: ReportModeUsed;
  createdAt: string;
  updatedAt: string;
}

export interface PersistedMatch {
  filename: string;
  path: string;
  tier: ReportTier;
  modeUsed: ReportModeUsed;
  entry: PersistedReportEntry;
}

interface PersistedIndexFile {
  version: number;
  entries: Record<string, PersistedReportEntry>;
}

const INDEX_FILENAME = '.persona-index.json';
const SOLAHUDIN_KEY = 'solahudin|1987-11-20';
const META_HEAD_BYTES = 16_384;

export function normalizePersonaKey(name: string, birthDate: string): string {
  const cleanName = String(name ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
  const cleanDate = String(birthDate ?? '').trim();
  return `${cleanName}|${cleanDate}`;
}

export function makeSafeFilename(profile: PersonaProfile): string {
  const baseSlug =
    profile.name
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'persona';

  return `${baseSlug}-${profile.birthDate}.html`;
}

function isSafeHtmlFilename(outputDir: string, rawFilename: string): string | null {
  const trimmed = String(rawFilename ?? '').trim();
  if (!trimmed || trimmed.includes('\0')) return null;
  if (trimmed.includes('/') || trimmed.includes('\\') || trimmed.includes('..')) {
    return null;
  }
  if (!trimmed.toLowerCase().endsWith('.html')) return null;

  const resolvedDir = path.resolve(outputDir);
  const resolvedFile = path.resolve(resolvedDir, trimmed);
  if (
    resolvedFile !== path.join(resolvedDir, trimmed) ||
    !resolvedFile.startsWith(resolvedDir + path.sep)
  ) {
    return null;
  }
  return resolvedFile;
}

function isValidTier(value: unknown): value is ReportTier {
  return value === 'offline' || value === 'full';
}

function isValidModeUsed(value: unknown): value is ReportModeUsed {
  return value === 'gemini' || value === 'offline' || value === 'antigravity-inline';
}

async function readIndexSafe(outputDir: string): Promise<PersistedIndexFile> {
  const indexPath = path.join(path.resolve(outputDir), INDEX_FILENAME);
  try {
    const raw = await fs.readFile(indexPath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedIndexFile>;
    if (!parsed || typeof parsed !== 'object' || !parsed.entries || typeof parsed.entries !== 'object') {
      return { version: 1, entries: {} };
    }
    const entries: Record<string, PersistedReportEntry> = {};
    for (const [k, v] of Object.entries(parsed.entries)) {
      if (!v || typeof v !== 'object') continue;
      const item = v as Partial<PersistedReportEntry>;
      if (
        typeof item.key === 'string' &&
        typeof item.name === 'string' &&
        typeof item.birthDate === 'string' &&
        typeof item.filename === 'string' &&
        isValidTier(item.tier) &&
        isValidModeUsed(item.modeUsed)
      ) {
        entries[k] = {
          key: item.key,
          name: item.name,
          birthDate: item.birthDate,
          filename: item.filename,
          tier: item.tier,
          modeUsed: item.modeUsed,
          createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date(0).toISOString(),
          updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date(0).toISOString(),
        };
      }
    }
    return {
      version: typeof parsed.version === 'number' ? parsed.version : 1,
      entries,
    };
  } catch {
    return { version: 1, entries: {} };
  }
}

async function readFilePrefix(filePath: string, maxBytes: number): Promise<string> {
  let handle: fs.FileHandle | null = null;
  try {
    handle = await fs.open(filePath, 'r');
    const buf = Buffer.alloc(maxBytes);
    const { bytesRead } = await handle.read(buf, 0, maxBytes, 0);
    return buf.subarray(0, bytesRead).toString('utf8');
  } catch {
    return '';
  } finally {
    if (handle) {
      await handle.close().catch(() => {});
    }
  }
}

function extractMetaContent(htmlHead: string, metaName: string): string | null {
  const escapedName = metaName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const reA = new RegExp(
    `<meta\\b[^>]*\\bname=["']${escapedName}["'][^>]*\\bcontent=["']([^"']*)["'][^>]*>`,
    'i',
  );
  const matchA = reA.exec(htmlHead);
  if (matchA) return matchA[1].trim();

  const reB = new RegExp(
    `<meta\\b[^>]*\\bcontent=["']([^"']*)["'][^>]*\\bname=["']${escapedName}["'][^>]*>`,
    'i',
  );
  const matchB = reB.exec(htmlHead);
  return matchB ? matchB[1].trim() : null;
}

async function inspectHtmlCandidate(
  filePath: string,
  filename: string,
  profile: PersonaProfile,
  targetKey: string,
  expectedFilename: string,
): Promise<PersistedMatch | null> {
  let stat: Awaited<ReturnType<typeof fs.stat>>;
  try {
    stat = await fs.stat(filePath);
    if (!stat.isFile()) return null;
  } catch {
    return null;
  }

  const head = await readFilePrefix(filePath, META_HEAD_BYTES);
  const metaKey = extractMetaContent(head, 'deep-persona-key');
  const metaTier = extractMetaContent(head, 'deep-persona-tier');
  const metaMode = extractMetaContent(head, 'deep-persona-mode');

  const isSolahudinSpecial =
    targetKey === SOLAHUDIN_KEY && filename.toLowerCase() === 'solahudin.html';
  const matchesFilename = filename.toLowerCase() === expectedFilename.toLowerCase();
  const matchesMetaKey = metaKey !== null && metaKey.toLowerCase() === targetKey;

  if (!isSolahudinSpecial && !matchesMetaKey && !matchesFilename) {
    return null;
  }

  // If the file explicitly belongs to a different persona key, skip it.
  if (metaKey !== null && metaKey.toLowerCase() !== targetKey) {
    return null;
  }

  let tier: ReportTier;
  let modeUsed: ReportModeUsed;

  if (isValidTier(metaTier)) {
    tier = metaTier;
  } else if (isSolahudinSpecial) {
    tier = 'full';
  } else {
    // Fallback inference for legacy files without deep-persona-tier meta.
    let fullText = head;
    try {
      fullText = await fs.readFile(filePath, 'utf8');
    } catch {
      fullText = head;
    }
    const hasPromptStudioBox =
      fullText.includes('class="col-full sec prompt-studio-box"') ||
      fullText.includes('id="antigravity-prompt-text"');
    if (hasPromptStudioBox) {
      tier = 'offline';
    } else if (/data:image\/(?:png|jpeg|webp);base64,/i.test(fullText)) {
      tier = 'full';
    } else {
      tier = 'offline';
    }
  }

  if (isValidModeUsed(metaMode)) {
    modeUsed = metaMode;
  } else if (tier === 'offline') {
    modeUsed = 'offline';
  } else if (isSolahudinSpecial) {
    modeUsed = 'antigravity-inline';
  } else {
    modeUsed = 'gemini';
  }

  const timestamp = stat.mtime.toISOString();
  const entry: PersistedReportEntry = {
    key: targetKey,
    name: profile.name,
    birthDate: profile.birthDate,
    filename,
    tier,
    modeUsed,
    createdAt: stat.birthtime ? stat.birthtime.toISOString() : timestamp,
    updatedAt: timestamp,
  };

  return {
    filename,
    path: filePath,
    tier,
    modeUsed,
    entry,
  };
}

export async function findPersistedReport(
  outputDir: string,
  profile: PersonaProfile,
): Promise<PersistedMatch | null> {
  const resolvedDir = path.resolve(outputDir);
  const key = normalizePersonaKey(profile.name, profile.birthDate);
  const expectedFilename = makeSafeFilename(profile);

  // 1. Check .persona-index.json first and verify the target file exists.
  const index = await readIndexSafe(resolvedDir);
  const indexed = index.entries[key];
  if (indexed) {
    const safePath = isSafeHtmlFilename(resolvedDir, indexed.filename);
    if (safePath) {
      try {
        const stat = await fs.stat(safePath);
        if (stat.isFile()) {
          return {
            filename: indexed.filename,
            path: safePath,
            tier: indexed.tier,
            modeUsed: indexed.modeUsed,
            entry: indexed,
          };
        }
      } catch {
        // Indexed file is missing on disk; fall through to directory scan.
      }
    }
  }

  // 2. Fallback-scan output/*.html safely.
  let dirEntries: Array<{ name: string; isFile(): boolean }> = [];
  try {
    dirEntries = await fs.readdir(resolvedDir, { withFileTypes: true });
  } catch {
    return null;
  }

  const candidates: PersistedMatch[] = [];
  for (const dirent of dirEntries) {
    if (!dirent.isFile() || !dirent.name.toLowerCase().endsWith('.html')) {
      continue;
    }
    const safePath = isSafeHtmlFilename(resolvedDir, dirent.name);
    if (!safePath) continue;

    const match = await inspectHtmlCandidate(
      safePath,
      dirent.name,
      profile,
      key,
      expectedFilename,
    );
    if (match) {
      candidates.push(match);
    }
  }

  if (candidates.length === 0) {
    return null;
  }

  // Prefer 'full' tier matches over 'offline', and Solahudin.html if tied.
  candidates.sort((a, b) => {
    const tierScore = (t: ReportTier) => (t === 'full' ? 2 : 1);
    const diff = tierScore(b.tier) - tierScore(a.tier);
    if (diff !== 0) return diff;
    if (a.filename.toLowerCase() === 'solahudin.html') return -1;
    if (b.filename.toLowerCase() === 'solahudin.html') return 1;
    return b.entry.updatedAt.localeCompare(a.entry.updatedAt);
  });

  return candidates[0];
}

export function shouldReusePersisted(
  existing: PersistedMatch | null,
  incomingTier: ReportTier,
): boolean {
  if (!existing) return false;
  if (existing.tier === 'full') return true;
  return existing.tier === 'offline' && incomingTier === 'offline';
}

export async function savePersistedEntry(
  outputDir: string,
  input: {
    name: string;
    birthDate: string;
    filename: string;
    tier: ReportTier;
    modeUsed: ReportModeUsed;
  },
): Promise<PersistedReportEntry> {
  const resolvedDir = path.resolve(outputDir);
  await fs.mkdir(resolvedDir, { recursive: true });

  const key = normalizePersonaKey(input.name, input.birthDate);
  const index = await readIndexSafe(resolvedDir);
  const previous = index.entries[key];
  const now = new Date().toISOString();

  const entry: PersistedReportEntry = {
    key,
    name: input.name.trim(),
    birthDate: input.birthDate.trim(),
    filename: input.filename,
    tier: input.tier,
    modeUsed: input.modeUsed,
    createdAt: previous?.createdAt ?? now,
    updatedAt: now,
  };

  index.version = 1;
  index.entries[key] = entry;

  const indexPath = path.join(resolvedDir, INDEX_FILENAME);
  const tmpSuffix = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const tmpPath = path.join(resolvedDir, `${INDEX_FILENAME}.tmp-${tmpSuffix}`);

  try {
    await fs.writeFile(tmpPath, `${JSON.stringify(index, null, 2)}\n`, 'utf8');
    await fs.rename(tmpPath, indexPath);
  } catch (err) {
    await fs.unlink(tmpPath).catch(() => {});
    throw err;
  }

  return entry;
}
