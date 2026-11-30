import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { computePersonaProfile } from '../src/lib/persona-engine.ts';
import { humanizeProse, humanizeReportData } from '../src/lib/humanizer-filter.ts';
import { resolveIllustrationPair } from '../src/lib/illustrations.ts';
import {
  findPersistedReport,
  normalizePersonaKey,
  savePersistedEntry,
  shouldReusePersisted,
} from '../src/lib/persistence.ts';
import { buildOfflineNarrative, renderReportHtml } from '../src/lib/report-html.ts';

test('Solahudin (1987-11-20) matches Solahudin.html math at 2026-11-29', () => {
  const refDate = new Date('2026-11-29');
  const profile = computePersonaProfile('Solahudin', '1987-11-20', refDate);

  assert.equal(profile.name, 'Solahudin');
  assert.equal(profile.birthDate, '1987-11-20');
  assert.equal(profile.formattedBirthDate, '20 November 1987');
  assert.equal(profile.age, 39);

  // Numerology
  assert.equal(profile.numerology.lifePath.raw, 29);
  assert.equal(profile.numerology.lifePath.value, 11);
  assert.equal(profile.numerology.lifePath.reduced, 2);
  assert.equal(profile.numerology.lifePath.masterNumber, 11);
  assert.equal(profile.numerology.lifePath.display, '11 / 2');

  assert.equal(profile.numerology.birthday.raw, 20);
  assert.equal(profile.numerology.birthday.reduced, 2);
  assert.equal(profile.numerology.birthday.display, '20 / 2');

  assert.equal(profile.numerology.expression.raw, 40);
  assert.equal(profile.numerology.expression.reduced, 4);
  assert.equal(profile.numerology.expression.display, '40 / 4');

  assert.equal(profile.numerology.soulUrge.raw, 19);
  assert.equal(profile.numerology.soulUrge.reduced, 1);
  assert.equal(profile.numerology.soulUrge.karmicDebt, 19);
  assert.equal(profile.numerology.soulUrge.display, '19 / 1');

  assert.equal(profile.numerology.personality.raw, 21);
  assert.equal(profile.numerology.personality.reduced, 3);
  assert.equal(profile.numerology.personality.display, '21 / 3');

  assert.equal(profile.numerology.maturity.reduced, 6);
  assert.equal(profile.numerology.maturity.display, '6');

  assert.deepEqual(profile.numerology.karmicLessons, [2, 7]);
  assert.deepEqual(profile.numerology.karmicDebts, [19]);

  // Pinnacles & Challenges
  assert.deepEqual(
    profile.pinnacles.cycles.map((c) => c.pinnacle),
    [4, 9, 4, 9],
  );
  assert.deepEqual(
    profile.pinnacles.cycles.map((c) => c.challenge),
    [0, 5, 5, 5],
  );
  assert.deepEqual(
    profile.pinnacles.cycles.map((c) => c.ageRangeLabel),
    ['0-34 th', '35-43 th', '44-52 th', '53+ th'],
  );
  assert.equal(profile.pinnacles.currentCycleIndex, 1);
  assert.equal(profile.pinnacles.cycles[0].isCurrent, false);
  assert.equal(profile.pinnacles.cycles[1].isCurrent, true);
  assert.equal(profile.pinnacles.cycles[2].isCurrent, false);
  assert.equal(profile.pinnacles.cycles[3].isCurrent, false);

  // Zodiac
  assert.equal(profile.zodiac.western.sign, 'Scorpio');
  assert.equal(profile.zodiac.western.cuspSign, 'Sagittarius');
  assert.ok(profile.zodiac.western.cuspNote?.includes('Sagittarius'));
  assert.equal(profile.zodiac.chinese.display, 'Kelinci Api (Ding Mao)');

  // Bazi 3 Pillars
  assert.equal(profile.bazi.yearPillar.display, 'Ding Mao');
  assert.equal(profile.bazi.monthPillar.display, 'Xin Hai');
  assert.equal(profile.bazi.dayPillar.display, 'Gui You');

  assert.equal(profile.bazi.dayMaster.stem, 'Gui');
  assert.equal(profile.bazi.dayMaster.element, 'water');
  assert.equal(profile.bazi.dayMaster.polarity, 'Yin');

  assert.equal(profile.bazi.elements.earth, 0);
  assert.ok(profile.bazi.elements.water > profile.bazi.elements.fire);
  assert.ok(profile.bazi.dominantElements.includes('water'));
  assert.ok(profile.bazi.dominantElements.includes('metal'));
  assert.ok(profile.bazi.weakOrMissingElements.includes('fire'));
  assert.ok(profile.bazi.weakOrMissingElements.includes('earth'));
});

test('Pythagorean Y rule treats Y as vowel only when no A/E/I/O/U in the word', () => {
  const lynn = computePersonaProfile('Lynn', '1990-05-10', new Date('2026-01-01'));
  // L(3) + Y(7) + N(5) + N(5) = 20; Y is the only vowel -> Soul Urge = 7, Personality = 3+5+5 = 13 -> 4
  assert.equal(lynn.numerology.soulUrge.raw, 7);
  assert.equal(lynn.numerology.personality.raw, 13);
  assert.equal(lynn.numerology.personality.karmicDebt, 13);

  const maya = computePersonaProfile('Maya', '1990-05-10', new Date('2026-01-01'));
  // M(4) + A(1) + Y(7) + A(1) = 13; A is present so Y is consonant -> Soul Urge = 1+1 = 2, Personality = 4+7 = 11
  assert.equal(maya.numerology.soulUrge.raw, 2);
  assert.equal(maya.numerology.personality.raw, 11);
  assert.equal(maya.numerology.personality.masterNumber, 11);
});

test('Bazi Lichun boundary and JDN day pillar references are accurate', () => {
  const beforeLichun = computePersonaProfile('Budi', '1987-02-03', new Date('2026-01-01'));
  assert.equal(beforeLichun.bazi.yearPillar.display, 'Bing Yin');
  assert.equal(beforeLichun.zodiac.chinese.display, 'Macan Api (Bing Yin)');

  const afterLichun = computePersonaProfile('Budi', '1987-02-05', new Date('2026-01-01'));
  assert.equal(afterLichun.bazi.yearPillar.display, 'Ding Mao');
  assert.equal(afterLichun.zodiac.chinese.display, 'Kelinci Api (Ding Mao)');

  const jiaZiDay = computePersonaProfile('Test', '1949-10-01', new Date('2026-01-01'));
  assert.equal(jiaZiDay.bazi.dayPillar.display, 'Jia Zi');

  const wuWuDay = computePersonaProfile('Test', '2000-01-01', new Date('2026-01-01'));
  assert.equal(wuWuDay.bazi.dayPillar.display, 'Wu Wu');
});

test('BirthDate and name validation rejects invalid inputs', () => {
  assert.throws(() => computePersonaProfile('Solahudin', '2023-02-29'));
  assert.throws(() => computePersonaProfile('Solahudin', '1987/11/20'));
  assert.throws(() => computePersonaProfile('Solahudin', '1987-13-01'));
  assert.throws(() => computePersonaProfile('   ', '1987-11-20'));
});

test('humanizeProse removes em dashes, en dashes in prose, AI wrappers, and accidental ALL-CAPS phrases', () => {
  const dirty =
    'Tentu, berikut analisis lengkap untuk Solahudin: ' +
    'Sol, jujur aja ya—lo itu kelihatan kalem—padahal mikir terus di fase 35–43 tahun. ' +
    'JANGAN LUPA EKSEKUSI HARI INI memakai API HTML dan Bazi! ' +
    'Semoga bermanfaat!';

  const cleaned = humanizeProse(dirty);

  assert.equal(cleaned.includes('—'), false);
  assert.equal(cleaned.includes('–'), false);
  assert.equal(cleaned.includes('Tentu, berikut'), false);
  assert.equal(cleaned.includes('Semoga bermanfaat'), false);
  assert.ok(cleaned.includes('35-43'));
  assert.ok(cleaned.includes('Jangan lupa eksekusi hari ini'));
  assert.ok(cleaned.includes('API HTML'));
  assert.ok(cleaned.includes('Bazi'));
});

test('humanizeProse formats title dashes cleanly and preserves URLs', () => {
  const input =
    'Bedah Total Solahudin — 20 November 1987. ' +
    'Cek referensi di https://example.com/foo—bar ya.';
  const cleaned = humanizeProse(input);

  assert.ok(cleaned.startsWith('Bedah Total Solahudin: 20 November 1987.'));
  assert.ok(cleaned.includes('https://example.com/foo—bar'));
});

test('humanizeReportData sanitizes nested objects and arrays without mutating input', () => {
  const raw = {
    headline: 'Tentu, berikut hasilnya: Radar tajam — Senyum kalem',
    bullets: ['Poin pertama — jangan kebanyakan mikir.', 'FASE SEKARANG HARUS FOKUS'],
    meta: { range: '35–43', count: 3 },
  };
  const snapshot = structuredClone(raw);
  const sanitized = humanizeReportData(raw);

  assert.deepEqual(raw, snapshot);
  assert.equal(sanitized.headline, 'Radar tajam: Senyum kalem');
  assert.equal(sanitized.bullets[0], 'Poin pertama, jangan kebanyakan mikir.');
  assert.equal(sanitized.bullets[1], 'Fase sekarang harus fokus');
  assert.equal(sanitized.meta.range, '35-43');
  assert.equal(sanitized.meta.count, 3);
});

test('normalizePersonaKey normalizes whitespace and casing deterministically', () => {
  assert.equal(
    normalizePersonaKey('  Solahudin  ', ' 1987-11-20 '),
    'solahudin|1987-11-20',
  );
  assert.equal(
    normalizePersonaKey('Nadia   Kusuma  Putri', '1993-04-14'),
    'nadia kusuma putri|1993-04-14',
  );
});

test('findPersistedReport detects Solahudin.html as full and preserves repeat persistence rules', async () => {
  const tempOutput = await fs.mkdtemp(path.join(os.tmpdir(), 'dp-persist-test-'));
  try {
    const solahudinProfile = computePersonaProfile('Solahudin', '1987-11-20');
    const missing = await findPersistedReport(tempOutput, solahudinProfile);
    assert.equal(missing, null);

    // Legacy Solahudin.html without index or meta should be detected as full
    const legacyContent = '<!DOCTYPE html><html><head><title>Solahudin</title></head><body>Legacy full</body></html>';
    await fs.writeFile(path.join(tempOutput, 'Solahudin.html'), legacyContent, 'utf8');

    // Corrupt index file should not crash lookup
    await fs.writeFile(path.join(tempOutput, '.persona-index.json'), '{not-valid-json', 'utf8');

    const detected = await findPersistedReport(tempOutput, solahudinProfile);
    assert.ok(detected);
    assert.equal(detected.filename, 'Solahudin.html');
    assert.equal(detected.tier, 'full');
    assert.equal(shouldReusePersisted(detected, 'offline'), true);
    assert.equal(shouldReusePersisted(detected, 'full'), true);

    // Offline persisted entry can reuse offline and upgrade to full
    const nadia = computePersonaProfile('Nadia Kusuma', '1993-04-14');
    await fs.writeFile(path.join(tempOutput, 'Nadia-Kusuma-1993-04-14.html'), '<html>offline</html>', 'utf8');
    await savePersistedEntry(tempOutput, {
      name: nadia.name,
      birthDate: nadia.birthDate,
      filename: 'Nadia-Kusuma-1993-04-14.html',
      tier: 'offline',
      modeUsed: 'offline',
    });

    const nadiaMatch = await findPersistedReport(tempOutput, nadia);
    assert.ok(nadiaMatch);
    assert.equal(nadiaMatch.tier, 'offline');
    assert.equal(shouldReusePersisted(nadiaMatch, 'offline'), true);
    assert.equal(shouldReusePersisted(nadiaMatch, 'full'), false);
  } finally {
    await fs.rm(tempOutput, { recursive: true, force: true });
  }
});

test('renderReportHtml and illustrations differentiate two distinct subjects cleanly', async () => {
  const refDate = new Date('2026-11-29');
  const p1 = computePersonaProfile('Siti Rahmawati', '1995-03-08', refDate);
  const p2 = computePersonaProfile('Nadia Kusuma', '1993-04-14', refDate);

  const n1 = buildOfflineNarrative(p1);
  const n2 = buildOfflineNarrative(p2);

  assert.notEqual(n1.headline, n2.headline);
  assert.notEqual(n1.novelStory.title, n2.novelStory.title);

  const ill1 = await resolveIllustrationPair(p1);
  const ill2 = await resolveIllustrationPair(p2);

  assert.ok(ill1.heroDataUri.startsWith('data:image/svg+xml;base64,'));
  assert.ok(ill1.novelDataUri.startsWith('data:image/svg+xml;base64,'));
  assert.notEqual(ill1.heroDataUri, ill2.heroDataUri);
  assert.notEqual(ill1.novelDataUri, ill2.novelDataUri);

  const html1 = renderReportHtml(p1, n1, {
    modeUsed: 'offline',
    tier: 'offline',
    illustrations: ill1,
  });
  const html2 = renderReportHtml(p2, n2, {
    modeUsed: 'offline',
    tier: 'offline',
    illustrations: ill2,
  });

  for (const [html, ill] of [
    [html1, ill1],
    [html2, ill2],
  ]) {
    const imgWrapMatches = html.match(/<div class="img-wrap">\s*<img\b/g) ?? [];
    assert.equal(imgWrapMatches.length, 2, 'Report HTML must render Hero and Novel <div class="img-wrap"><img elements');
    assert.ok(html.includes(ill.heroDataUri));
    assert.ok(html.includes(ill.novelDataUri));
    assert.equal(html.includes('prompt-studio-box'), false, 'Report HTML must not include .prompt-studio-box');
    assert.equal(html.includes('\u2014'), false, 'Report HTML must contain zero em dashes');
    assert.ok(html.includes('name="deep-persona-key"'));
    assert.ok(html.includes('name="deep-persona-tier"'));
  }
});
