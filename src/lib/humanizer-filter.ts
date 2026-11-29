const PRESERVED_ACRONYMS = new Set([
  'AI',
  'API',
  'CEO',
  'CFO',
  'COO',
  'CSS',
  'CTO',
  'DNA',
  'EQ',
  'HPP',
  'HRD',
  'HTML',
  'HTTP',
  'HTTPS',
  'ID',
  'IDR',
  'IQ',
  'JS',
  'JSON',
  'KPI',
  'MBTI',
  'OKR',
  'PDF',
  'RI',
  'SD',
  'SMA',
  'SMP',
  'SQL',
  'SVG',
  'TS',
  'UI',
  'URL',
  'USD',
  'UTC',
  'UX',
  'VIP',
  'WCAG',
  'WIB',
  'WITA',
  'WIT',
  'XLSX',
]);

const SPECIAL_TITLE_WORDS: Record<string, string> = {
  BAZI: 'Bazi',
  SCORPIO: 'Scorpio',
  SOLAHUDIN: 'Solahudin',
};

const OPENING_WRAPPER_PATTERNS: readonly RegExp[] = [
  /^(?:(?:halo|hai|hi|hello)[,!.\s]+)?(?:tentu(?:\s+saja)?|baik(?:lah)?|oke|siap|dengan\s+senang\s+hati)[,!.\s]+(?:ini\s+dia|berikut(?:\s+adalah|\s+ini)?)\b[^\n:]*[:.]\s*/i,
  /^(?:tentu(?:\s+saja)?|baik(?:lah)?|oke|siap|dengan\s+senang\s+hati)[,!.\s]+(?:saya|aku|gue)\s+(?:akan|bisa|siap)\s+[^\n:.]*[:.]\s*/i,
  /^(?:berikut(?:\s+adalah|\s+ini)?)\s+(?:analisis|bedah|pembahasan|penjelasan|ringkasan|laporan|hasil|poin|ulasan)[^\n:]*[:.]\s*/i,
  /^(?:sure|certainly|of\s+course|absolutely)[,!.\s]+here(?:'s|\s+is|\s+are)\b[^\n:]*[:.]\s*/i,
];

const CLOSING_WRAPPER_PATTERNS: readonly RegExp[] = [
  /(?:\s*(?:\n+|[.!?]\s+|^))(?:semoga\s+(?:analisis|penjelasan|ringkasan|informasi|uraian|tulisan|ini\s+semua|ini)?\s*(?:bermanfaat|membantu|berguna)|semoga\s+bermanfaat|semoga\s+membantu)[^.!?\n]*[.!?]*\s*$/i,
  /(?:\s*(?:\n+|[.!?]\s+|^))(?:jika|kalau|bila)\s+(?:ada|lo\s+punya|kamu\s+punya|anda\s+punya)\s+pertanyaan[^.!?\n]*[.!?]*\s*$/i,
  /(?:\s*(?:\n+|[.!?]\s+|^))(?:jangan\s+ragu|silakan\s+(?:beri\s+tahu|tanya|hubungi)|kabari\s+(?:aja\s+)?(?:kalau|jika))[^.!?\n]*[.!?]*\s*$/i,
  /(?:\s*(?:\n+|[.!?]\s+|^))(?:hope\s+this\s+helps|feel\s+free\s+to\s+ask|let\s+me\s+know\s+if\s+you\s+need)[^.!?\n]*[.!?]*\s*$/i,
];

function stripAiWrappers(input: string): string {
  let out = input.trim();

  let changed = true;
  while (changed) {
    changed = false;
    for (const pattern of OPENING_WRAPPER_PATTERNS) {
      const next = out.replace(pattern, '').trimStart();
      if (next !== out) {
        out = next;
        changed = true;
      }
    }
  }

  changed = true;
  while (changed) {
    changed = false;
    for (const pattern of CLOSING_WRAPPER_PATTERNS) {
      const match = pattern.exec(out);
      if (match) {
        const prefix = out.slice(0, match.index);
        const endsWithPunct = /[.!?]$/.test(prefix);
        const matchStartsWithPunct = /^\s*[.!?]/.test(match[0]);
        out = (prefix + (!endsWithPunct && matchStartsWithPunct ? '.' : '')).trimEnd();
        changed = true;
      }
    }
  }

  return out.trim();
}

function replaceProseDashes(input: string): string {
  // 1. Keep numeric ranges (e.g. 35–43, 2022—2030) as clean ASCII hyphen '-'
  let out = input.replace(/(\d)\s*[—–]\s*(\d)/g, '$1-$2');

  // 2. Process line by line so paired parenthetical dashes vs single title/clause dashes behave cleanly
  out = out
    .split('\n')
    .map((line) => {
      if (!/[—–]/.test(line)) {
        return line;
      }

      const dashMatches = line.match(/[—–]/g);
      if (dashMatches && dashMatches.length === 1) {
        return line.replace(/([^\n—–]*?)\s*[—–]\s*([^\n—–]*)/, (_full, left: string, right: string) => {
          const trimmedLeft = left.trimEnd();
          const trimmedRight = right.trimStart();

          if (!trimmedLeft) return trimmedRight;
          if (!trimmedRight) return trimmedLeft;
          if (/[:.!?]$/.test(trimmedLeft)) return `${trimmedLeft} ${trimmedRight}`;

          const leftWordCount = trimmedLeft.split(/\s+/).filter(Boolean).length;
          const looksLikeShortTitleOrLabel =
            leftWordCount <= 4 &&
            !/[,;()]/.test(trimmedLeft) &&
            (/^\d/.test(trimmedRight) || /^[A-Z]/.test(trimmedRight));

          return looksLikeShortTitleOrLabel
            ? `${trimmedLeft}: ${trimmedRight}`
            : `${trimmedLeft}, ${trimmedRight}`;
        });
      }

      // Multiple dashes on the same line: treat as inline prose connectors / parentheticals
      return line
        .replace(/([:.!?])\s*[—–]\s*/g, '$1 ')
        .replace(/\s*[—–]\s*/g, ', ')
        .replace(/^[—–]\s*/, '');
    })
    .join('\n');

  // Clean accidental duplicate punctuation
  out = out
    .replace(/,\s*,+/g, ',')
    .replace(/([.!?])\s*,/g, '$1')
    .replace(/:\s*,/g, ':');

  return out;
}

function normalizeAllCapsRuns(input: string): string {
  // Match 3 or more consecutive ALL-CAPS words separated by single spaces
  const multiCapsRegex = /\b[A-Z]{2,}(?:\s+[A-Z]{1,}){2,}\b/g;

  return input.replace(multiCapsRegex, (match, offset: number, fullText: string) => {
    const tokens = match.split(/\s+/);
    const nonAcronyms = tokens.filter((t) => !PRESERVED_ACRONYMS.has(t));
    if (nonAcronyms.length < 2) {
      return match;
    }

    const before = fullText.slice(0, offset);
    const isSentenceStart =
      before.trim().length === 0 ||
      /(?:[.!?:\n]|<[^>]+>)\s*["“'(]*$/.test(before);

    return tokens
      .map((word, idx) => {
        if (PRESERVED_ACRONYMS.has(word)) {
          return word;
        }
        if (SPECIAL_TITLE_WORDS[word]) {
          return SPECIAL_TITLE_WORDS[word];
        }
        const lower = word.toLowerCase();
        if (idx === 0 && isSentenceStart) {
          return lower.charAt(0).toUpperCase() + lower.slice(1);
        }
        return lower;
      })
      .join(' ');
  });
}

export function humanizeProse(text: string): string {
  if (!text || typeof text !== 'string') {
    return text;
  }

  // Protect URLs and HTML tags from prose transformations
  const placeholders: string[] = [];
  const protect = (pattern: RegExp, source: string): string =>
    source.replace(pattern, (token) => {
      const idx = placeholders.length;
      placeholders.push(token);
      return `\u0000PH_${idx}\u0000`;
    });

  let working = protect(/https?:\/\/[^\s<>"']+/g, text);
  working = protect(/<[^>]+>/g, working);

  working = stripAiWrappers(working);
  working = replaceProseDashes(working);
  working = normalizeAllCapsRuns(working);

  // Restore protected URLs and HTML tags
  working = working.replace(/\u0000PH_(\d+)\u0000/g, (_m, idxStr: string) => placeholders[Number(idxStr)] ?? '');

  return working.trim();
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function humanizeReportData<T>(data: T): T {
  if (typeof data === 'string') {
    return humanizeProse(data) as unknown as T;
  }
  if (Array.isArray(data)) {
    return data.map((item) => humanizeReportData(item)) as unknown as T;
  }
  if (isPlainObject(data)) {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(data)) {
      result[key] = humanizeReportData(val);
    }
    return result as T;
  }
  return data;
}
