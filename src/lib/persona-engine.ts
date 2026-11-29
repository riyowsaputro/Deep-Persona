export type FiveElement = 'water' | 'metal' | 'wood' | 'fire' | 'earth';
export type Polarity = 'Yang' | 'Yin';
export type ElementStatus = 'dominant' | 'strong' | 'moderate' | 'weak' | 'absent';

export interface NumerologyNumber {
  raw: number;
  value: number;
  reduced: number;
  masterNumber: 11 | 22 | 33 | null;
  karmicDebt: 13 | 14 | 16 | 19 | null;
  display: string;
  steps: number[];
}

export interface LetterBreakdownItem {
  letter: string;
  value: number;
  isVowel: boolean;
}

export interface NumerologyProfile {
  lifePath: NumerologyNumber;
  birthday: NumerologyNumber;
  expression: NumerologyNumber;
  soulUrge: NumerologyNumber;
  personality: NumerologyNumber;
  maturity: NumerologyNumber;
  karmicLessons: number[];
  karmicDebts: number[];
  karmicDebtSources: Array<{ number: number; source: string }>;
  letterBreakdown: LetterBreakdownItem[];
}

export interface PinnacleCycle {
  cycleNumber: 1 | 2 | 3 | 4;
  pinnacle: number;
  challenge: number;
  startAge: number;
  endAge: number | null;
  ageRangeLabel: string;
  yearRangeLabel: string;
  isCurrent: boolean;
}

export interface PinnaclesProfile {
  cycles: PinnacleCycle[];
  currentCycleIndex: number;
}

export interface WesternZodiac {
  sign: string;
  element: string;
  modality: string;
  dateRange: string;
  cuspNote: string | null;
  cuspSign: string | null;
}

export interface ChineseZodiac {
  animal: string;
  animalId: string;
  element: FiveElement;
  elementId: string;
  polarity: Polarity;
  stemBranch: string;
  hanzi: string;
  display: string;
}

export interface ZodiacProfile {
  western: WesternZodiac;
  chinese: ChineseZodiac;
}

export interface HiddenStemInfo {
  stem: string;
  stemHanzi: string;
  element: FiveElement;
  polarity: Polarity;
}

export interface PillarInfo {
  stem: string;
  stemHanzi: string;
  stemElement: FiveElement;
  stemPolarity: Polarity;
  branch: string;
  branchHanzi: string;
  branchAnimal: string;
  branchAnimalId: string;
  branchElement: FiveElement;
  branchPolarity: Polarity;
  hiddenStems: HiddenStemInfo[];
  display: string;
  hanzi: string;
  fullLabel: string;
}

export interface DayMasterInfo {
  stem: string;
  hanzi: string;
  element: FiveElement;
  elementId: string;
  polarity: Polarity;
  metaphorId: string;
}

export interface ElementDetail {
  score: number;
  labelId: string;
  status: ElementStatus;
  sources: string[];
}

export interface BaziProfile {
  yearPillar: PillarInfo;
  monthPillar: PillarInfo;
  dayPillar: PillarInfo;
  dayMaster: DayMasterInfo;
  elements: Record<FiveElement, number>;
  elementDetails: Record<FiveElement, ElementDetail>;
  dominantElements: FiveElement[];
  weakOrMissingElements: FiveElement[];
}

export interface PersonaProfile {
  name: string;
  birthDate: string;
  formattedBirthDate: string;
  age: number;
  numerology: NumerologyProfile;
  pinnacles: PinnaclesProfile;
  zodiac: ZodiacProfile;
  bazi: BaziProfile;
}

const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const ELEMENT_LABELS_ID: Record<FiveElement, string> = {
  water: 'Air',
  metal: 'Logam',
  wood: 'Kayu',
  fire: 'Api',
  earth: 'Tanah',
};

const MASTER_NUMBERS = new Set([11, 22, 33]);
const KARMIC_DEBTS = new Set([13, 14, 16, 19]);

interface StemDef {
  name: string;
  hanzi: string;
  element: FiveElement;
  polarity: Polarity;
  metaphorId: string;
}

const STEMS: readonly StemDef[] = [
  { name: 'Jia', hanzi: '甲', element: 'wood', polarity: 'Yang', metaphorId: 'Pohon Raksasa (Kayu Yang)' },
  { name: 'Yi', hanzi: '乙', element: 'wood', polarity: 'Yin', metaphorId: 'Tanaman Rambat / Bunga (Kayu Yin)' },
  { name: 'Bing', hanzi: '丙', element: 'fire', polarity: 'Yang', metaphorId: 'Matahari (Api Yang)' },
  { name: 'Ding', hanzi: '丁', element: 'fire', polarity: 'Yin', metaphorId: 'Api Lilin / Lentera (Api Yin)' },
  { name: 'Wu', hanzi: '戊', element: 'earth', polarity: 'Yang', metaphorId: 'Gunung / Batu Besar (Tanah Yang)' },
  { name: 'Ji', hanzi: '己', element: 'earth', polarity: 'Yin', metaphorId: 'Tanah Subur / Taman (Tanah Yin)' },
  { name: 'Geng', hanzi: '庚', element: 'metal', polarity: 'Yang', metaphorId: 'Pedang / Logam Mentah (Logam Yang)' },
  { name: 'Xin', hanzi: '辛', element: 'metal', polarity: 'Yin', metaphorId: 'Permata / Perhiasan (Logam Yin)' },
  { name: 'Ren', hanzi: '壬', element: 'water', polarity: 'Yang', metaphorId: 'Samudra / Sungai Deras (Air Yang)' },
  { name: 'Gui', hanzi: '癸', element: 'water', polarity: 'Yin', metaphorId: 'Air Embun / Hujan Rintik (Air Yin)' },
];

interface BranchDef {
  name: string;
  hanzi: string;
  animal: string;
  animalId: string;
  element: FiveElement;
  polarity: Polarity;
  hiddenStemIndices: readonly number[];
}

const BRANCHES: readonly BranchDef[] = [
  { name: 'Zi', hanzi: '子', animal: 'Rat', animalId: 'Tikus', element: 'water', polarity: 'Yang', hiddenStemIndices: [9] },
  { name: 'Chou', hanzi: '丑', animal: 'Ox', animalId: 'Kerbau', element: 'earth', polarity: 'Yin', hiddenStemIndices: [5, 9, 7] },
  { name: 'Yin', hanzi: '寅', animal: 'Tiger', animalId: 'Macan', element: 'wood', polarity: 'Yang', hiddenStemIndices: [0, 2, 4] },
  { name: 'Mao', hanzi: '卯', animal: 'Rabbit', animalId: 'Kelinci', element: 'wood', polarity: 'Yin', hiddenStemIndices: [1] },
  { name: 'Chen', hanzi: '辰', animal: 'Dragon', animalId: 'Naga', element: 'earth', polarity: 'Yang', hiddenStemIndices: [4, 1, 9] },
  { name: 'Si', hanzi: '巳', animal: 'Snake', animalId: 'Ular', element: 'fire', polarity: 'Yang', hiddenStemIndices: [2, 4, 6] },
  { name: 'Wu', hanzi: '午', animal: 'Horse', animalId: 'Kuda', element: 'fire', polarity: 'Yin', hiddenStemIndices: [3, 5] },
  { name: 'Wei', hanzi: '未', animal: 'Goat', animalId: 'Kambing', element: 'earth', polarity: 'Yin', hiddenStemIndices: [5, 3, 1] },
  { name: 'Shen', hanzi: '申', animal: 'Monkey', animalId: 'Monyet', element: 'metal', polarity: 'Yang', hiddenStemIndices: [6, 8, 4] },
  { name: 'You', hanzi: '酉', animal: 'Rooster', animalId: 'Ayam', element: 'metal', polarity: 'Yin', hiddenStemIndices: [7] },
  { name: 'Xu', hanzi: '戌', animal: 'Dog', animalId: 'Anjing', element: 'earth', polarity: 'Yang', hiddenStemIndices: [4, 7, 3] },
  { name: 'Hai', hanzi: '亥', animal: 'Pig', animalId: 'Babi', element: 'water', polarity: 'Yang', hiddenStemIndices: [8, 0] },
];

interface WesternSignDef {
  sign: string;
  element: string;
  modality: string;
  startMonth: number;
  startDay: number;
  endMonth: number;
  endDay: number;
  dateRange: string;
}

const WESTERN_SIGNS: readonly WesternSignDef[] = [
  { sign: 'Capricorn', element: 'Tanah', modality: 'Cardinal', startMonth: 12, startDay: 22, endMonth: 1, endDay: 19, dateRange: '22 Desember - 19 Januari' },
  { sign: 'Aquarius', element: 'Udara', modality: 'Fixed', startMonth: 1, startDay: 20, endMonth: 2, endDay: 18, dateRange: '20 Januari - 18 Februari' },
  { sign: 'Pisces', element: 'Air', modality: 'Mutable', startMonth: 2, startDay: 19, endMonth: 3, endDay: 20, dateRange: '19 Februari - 20 Maret' },
  { sign: 'Aries', element: 'Api', modality: 'Cardinal', startMonth: 3, startDay: 21, endMonth: 4, endDay: 19, dateRange: '21 Maret - 19 April' },
  { sign: 'Taurus', element: 'Tanah', modality: 'Fixed', startMonth: 4, startDay: 20, endMonth: 5, endDay: 20, dateRange: '20 April - 20 Mei' },
  { sign: 'Gemini', element: 'Udara', modality: 'Mutable', startMonth: 5, startDay: 21, endMonth: 6, endDay: 20, dateRange: '21 Mei - 20 Juni' },
  { sign: 'Cancer', element: 'Air', modality: 'Cardinal', startMonth: 6, startDay: 21, endMonth: 7, endDay: 22, dateRange: '21 Juni - 22 Juli' },
  { sign: 'Leo', element: 'Api', modality: 'Fixed', startMonth: 7, startDay: 23, endMonth: 8, endDay: 22, dateRange: '23 Juli - 22 Agustus' },
  { sign: 'Virgo', element: 'Tanah', modality: 'Mutable', startMonth: 8, startDay: 23, endMonth: 9, endDay: 22, dateRange: '23 Agustus - 22 September' },
  { sign: 'Libra', element: 'Udara', modality: 'Cardinal', startMonth: 9, startDay: 23, endMonth: 10, endDay: 22, dateRange: '23 September - 22 Oktober' },
  { sign: 'Scorpio', element: 'Air', modality: 'Fixed', startMonth: 10, startDay: 23, endMonth: 11, endDay: 21, dateRange: '23 Oktober - 21 November' },
  { sign: 'Sagittarius', element: 'Api', modality: 'Mutable', startMonth: 11, startDay: 22, endMonth: 12, endDay: 21, dateRange: '22 November - 21 Desember' },
];

// 12 Jie (sectional) solar terms anchored to approximate Gregorian month and exact ecliptic longitude.
const SOLAR_TERMS_JIE: ReadonlyArray<{ monthApprox: number; targetDeg: number; monthOrder: number }> = [
  { monthApprox: 1, targetDeg: 285, monthOrder: 11 }, // Xiaohan -> Chou (month 12 of prev Bazi year)
  { monthApprox: 2, targetDeg: 315, monthOrder: 0 },  // Lichun -> Yin (month 1, starts new Bazi year)
  { monthApprox: 3, targetDeg: 345, monthOrder: 1 },  // Jingzhe -> Mao
  { monthApprox: 4, targetDeg: 15, monthOrder: 2 },   // Qingming -> Chen
  { monthApprox: 5, targetDeg: 45, monthOrder: 3 },   // Lixia -> Si
  { monthApprox: 6, targetDeg: 75, monthOrder: 4 },   // Mangzhong -> Wu
  { monthApprox: 7, targetDeg: 105, monthOrder: 5 },  // Xiaoshu -> Wei
  { monthApprox: 8, targetDeg: 135, monthOrder: 6 },  // Liqiu -> Shen
  { monthApprox: 9, targetDeg: 165, monthOrder: 7 },  // Bailu -> You
  { monthApprox: 10, targetDeg: 195, monthOrder: 8 }, // Hanlu -> Xu
  { monthApprox: 11, targetDeg: 225, monthOrder: 9 }, // Lidong -> Hai
  { monthApprox: 12, targetDeg: 255, monthOrder: 10 }, // Daxue -> Zi
];

interface ParsedDate {
  year: number;
  month: number;
  day: number;
}

function parseBirthDate(birthDate: string): ParsedDate {
  const trimmed = birthDate.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    throw new Error(`Format tanggal lahir tidak valid ("${birthDate}"). Gunakan format YYYY-MM-DD.`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12) {
    throw new Error(`Bulan lahir tidak valid (${month}) pada "${birthDate}".`);
  }

  const checkDate = new Date(Date.UTC(year, month - 1, day));
  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() !== month - 1 ||
    checkDate.getUTCDate() !== day
  ) {
    throw new Error(`Tanggal lahir kalender tidak valid ("${birthDate}").`);
  }

  return { year, month, day };
}

function extractReferenceYmd(referenceDate: Date): ParsedDate {
  if (!(referenceDate instanceof Date) || Number.isNaN(referenceDate.getTime())) {
    throw new Error('referenceDate harus berupa objek Date yang valid.');
  }

  // ISO date-only strings like new Date("2026-11-29") parse at 00:00:00.000Z.
  // In non-UTC timezones local getDate() can shift by 1 day, so use UTC components in that case.
  const isUtcMidnight =
    referenceDate.getUTCHours() === 0 &&
    referenceDate.getUTCMinutes() === 0 &&
    referenceDate.getUTCSeconds() === 0 &&
    referenceDate.getUTCMilliseconds() === 0 &&
    referenceDate.getHours() !== 0;

  if (isUtcMidnight) {
    return {
      year: referenceDate.getUTCFullYear(),
      month: referenceDate.getUTCMonth() + 1,
      day: referenceDate.getUTCDate(),
    };
  }

  return {
    year: referenceDate.getFullYear(),
    month: referenceDate.getMonth() + 1,
    day: referenceDate.getDate(),
  };
}

function computeAge(birth: ParsedDate, ref: ParsedDate): number {
  let age = ref.year - birth.year;
  if (ref.month < birth.month || (ref.month === birth.month && ref.day < birth.day)) {
    age -= 1;
  }
  return Math.max(0, age);
}

function sumDigits(n: number): number {
  let total = 0;
  let value = Math.abs(Math.trunc(n));
  while (value > 0) {
    total += value % 10;
    value = Math.floor(value / 10);
  }
  return total;
}

function buildNumerologyNumber(
  raw: number,
  allowedMasters: ReadonlySet<number>,
  mode: 'lifePath' | 'compound',
): NumerologyNumber {
  const steps: number[] = [raw];
  let current = raw;
  let masterNumber: 11 | 22 | 33 | null = null;
  let karmicDebt: 13 | 14 | 16 | 19 | null = null;

  if (KARMIC_DEBTS.has(current)) {
    karmicDebt = current as 13 | 14 | 16 | 19;
  }
  if (allowedMasters.has(current)) {
    masterNumber = current as 11 | 22 | 33;
  }

  while (current > 9) {
    current = sumDigits(current);
    steps.push(current);
    if (karmicDebt === null && KARMIC_DEBTS.has(current)) {
      karmicDebt = current as 13 | 14 | 16 | 19;
    }
    if (masterNumber === null && allowedMasters.has(current)) {
      masterNumber = current as 11 | 22 | 33;
    }
  }

  const reduced = current;
  const value = masterNumber ?? reduced;

  let display: string;
  if (masterNumber !== null) {
    display = `${masterNumber} / ${reduced}`;
  } else if (mode === 'compound' && raw !== reduced) {
    display = `${raw} / ${reduced}`;
  } else {
    display = `${reduced}`;
  }

  return {
    raw,
    value,
    reduced,
    masterNumber,
    karmicDebt,
    display,
    steps,
  };
}

function reduceSingleDigit(n: number): number {
  let current = Math.abs(Math.trunc(n));
  while (current > 9) {
    current = sumDigits(current);
  }
  return current;
}

function reducePinnacleValue(n: number): number {
  let current = Math.abs(Math.trunc(n));
  while (current > 9 && current !== 11 && current !== 22) {
    current = sumDigits(current);
  }
  return current;
}

function normalizeLetters(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
}

function pythagoreanValue(letter: string): number {
  return ((letter.charCodeAt(0) - 65) % 9) + 1;
}

function computeNumerology(name: string, birth: ParsedDate): NumerologyProfile {
  const normalizedName = normalizeLetters(name);
  const words = normalizedName
    .split(/[^A-Z]+/)
    .filter((w) => w.length > 0);

  if (words.length === 0) {
    throw new Error('Nama harus mengandung minimal satu huruf A-Z.');
  }

  const letterBreakdown: LetterBreakdownItem[] = [];
  const presentDigits = new Set<number>();

  let expressionRaw = 0;
  let soulUrgeRaw = 0;
  let personalityRaw = 0;

  for (const word of words) {
    const hasStandardVowel = /[AEIOU]/.test(word);
    for (const ch of word) {
      const value = pythagoreanValue(ch);
      const isVowel = ch === 'A' || ch === 'E' || ch === 'I' || ch === 'O' || ch === 'U' || (!hasStandardVowel && ch === 'Y');

      letterBreakdown.push({ letter: ch, value, isVowel });
      presentDigits.add(value);
      expressionRaw += value;
      if (isVowel) {
        soulUrgeRaw += value;
      } else {
        personalityRaw += value;
      }
    }
  }

  const allDateDigits =
    sumDigits(birth.year) +
    sumDigits(birth.month) +
    sumDigits(birth.day);

  const lifePath = buildNumerologyNumber(allDateDigits, MASTER_NUMBERS, 'lifePath');
  const birthday = buildNumerologyNumber(birth.day, new Set([11, 22]), 'compound');
  const expression = buildNumerologyNumber(expressionRaw, MASTER_NUMBERS, 'compound');
  const soulUrge = buildNumerologyNumber(soulUrgeRaw, MASTER_NUMBERS, 'compound');
  const personality = buildNumerologyNumber(personalityRaw, MASTER_NUMBERS, 'compound');
  const maturity = buildNumerologyNumber(lifePath.reduced + expression.reduced, MASTER_NUMBERS, 'compound');

  const karmicLessons: number[] = [];
  for (let d = 1; d <= 9; d += 1) {
    if (!presentDigits.has(d)) {
      karmicLessons.push(d);
    }
  }

  const coreEntries: Array<[string, NumerologyNumber]> = [
    ['Life Path', lifePath],
    ['Birthday', birthday],
    ['Expression', expression],
    ['Soul Urge', soulUrge],
    ['Personality', personality],
    ['Maturity', maturity],
  ];

  const karmicDebtSources: Array<{ number: number; source: string }> = [];
  const debtSet = new Set<number>();
  for (const [source, item] of coreEntries) {
    if (item.karmicDebt !== null) {
      debtSet.add(item.karmicDebt);
      karmicDebtSources.push({ number: item.karmicDebt, source });
    }
  }

  return {
    lifePath,
    birthday,
    expression,
    soulUrge,
    personality,
    maturity,
    karmicLessons,
    karmicDebts: Array.from(debtSet).sort((a, b) => a - b),
    karmicDebtSources,
    letterBreakdown,
  };
}

function computePinnacles(birth: ParsedDate, lifePathReduced: number, age: number): PinnaclesProfile {
  const m = reduceSingleDigit(birth.month);
  const d = reduceSingleDigit(birth.day);
  const y = reduceSingleDigit(birth.year);

  const p1 = reducePinnacleValue(m + d);
  const p2 = reducePinnacleValue(d + y);
  const p3 = reducePinnacleValue(p1 + p2);
  const p4 = reducePinnacleValue(m + y);

  const c1 = Math.abs(m - d);
  const c2 = Math.abs(d - y);
  const c3 = Math.abs(c1 - c2);
  const c4 = Math.abs(m - y);

  const p1End = 36 - lifePathReduced;
  const p2Start = p1End + 1;
  const p2End = p1End + 9;
  const p3Start = p2End + 1;
  const p3End = p2End + 9;
  const p4Start = p3End + 1;

  const rawCycles: Array<{
    cycleNumber: 1 | 2 | 3 | 4;
    pinnacle: number;
    challenge: number;
    startAge: number;
    endAge: number | null;
  }> = [
    { cycleNumber: 1, pinnacle: p1, challenge: c1, startAge: 0, endAge: p1End },
    { cycleNumber: 2, pinnacle: p2, challenge: c2, startAge: p2Start, endAge: p2End },
    { cycleNumber: 3, pinnacle: p3, challenge: c3, startAge: p3Start, endAge: p3End },
    { cycleNumber: 4, pinnacle: p4, challenge: c4, startAge: p4Start, endAge: null },
  ];

  let currentCycleIndex = 0;
  const cycles: PinnacleCycle[] = rawCycles.map((c, idx) => {
    const isCurrent = c.endAge === null
      ? age >= c.startAge
      : age >= c.startAge && age <= c.endAge;
    if (isCurrent) {
      currentCycleIndex = idx;
    }

    const ageRangeLabel = c.endAge === null ? `${c.startAge}+ th` : `${c.startAge}-${c.endAge} th`;
    const startYear = birth.year + c.startAge;
    const yearRangeLabel = c.endAge === null ? `${startYear}+` : `${startYear}-${birth.year + c.endAge}`;

    return {
      ...c,
      ageRangeLabel,
      yearRangeLabel,
      isCurrent,
    };
  });

  return { cycles, currentCycleIndex };
}

function computeWesternZodiac(birth: ParsedDate): WesternZodiac {
  const dateUtc = Date.UTC(birth.year, birth.month - 1, birth.day);
  const msPerDay = 86_400_000;

  for (let i = 0; i < WESTERN_SIGNS.length; i += 1) {
    const def = WESTERN_SIGNS[i];
    let startUtc: number;
    let endUtc: number;

    if (def.startMonth <= def.endMonth) {
      startUtc = Date.UTC(birth.year, def.startMonth - 1, def.startDay);
      endUtc = Date.UTC(birth.year, def.endMonth - 1, def.endDay);
    } else if (birth.month === 12) {
      startUtc = Date.UTC(birth.year, def.startMonth - 1, def.startDay);
      endUtc = Date.UTC(birth.year + 1, def.endMonth - 1, def.endDay);
    } else {
      startUtc = Date.UTC(birth.year - 1, def.startMonth - 1, def.startDay);
      endUtc = Date.UTC(birth.year, def.endMonth - 1, def.endDay);
    }

    if (dateUtc >= startUtc && dateUtc <= endUtc) {
      const daysFromStart = Math.round((dateUtc - startUtc) / msPerDay);
      const daysToEnd = Math.round((endUtc - dateUtc) / msPerDay);

      let cuspSign: string | null = null;
      let cuspNote: string | null = null;

      if (daysFromStart <= 1) {
        const prev = WESTERN_SIGNS[(i + WESTERN_SIGNS.length - 1) % WESTERN_SIGNS.length];
        cuspSign = prev.sign;
        cuspNote = `Cusp ${prev.sign}-${def.sign}: awal tanda ${def.sign}, masih membawa sisa energi ${prev.sign}.`;
      } else if (daysToEnd <= 1) {
        const next = WESTERN_SIGNS[(i + 1) % WESTERN_SIGNS.length];
        cuspSign = next.sign;
        cuspNote = `Cusp ${def.sign}-${next.sign}: pengujung tanda ${def.sign}, mulai menyentuh energi ${next.sign}.`;
      }

      return {
        sign: def.sign,
        element: def.element,
        modality: def.modality,
        dateRange: def.dateRange,
        cuspNote,
        cuspSign,
      };
    }
  }

  throw new Error(`Gagal menentukan zodiak Barat untuk ${birth.year}-${birth.month}-${birth.day}.`);
}

function toJulianDayNumber(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

function sunApparentLongitude(jd: number): number {
  const t = (jd - 2451545.0) / 36525.0;
  const l0 = (280.46646 + t * (36000.76983 + 0.0003032 * t)) % 360;
  const mRad = ((357.52911 + t * (35999.05029 - 0.0001537 * t)) * Math.PI) / 180;
  const center =
    (1.914602 - t * (0.004817 + 0.000014 * t)) * Math.sin(mRad) +
    (0.019993 - 0.000101 * t) * Math.sin(2 * mRad) +
    0.000289 * Math.sin(3 * mRad);
  const trueLong = l0 + center;
  const omegaRad = ((125.04 - 1934.136 * t) * Math.PI) / 180;
  const apparent = trueLong - 0.00569 - 0.00478 * Math.sin(omegaRad);
  return ((apparent % 360) + 360) % 360;
}

function findSolarTermJdnUtc8(year: number, monthApprox: number, targetDeg: number): number {
  let jd = toJulianDayNumber(year, monthApprox, 1) - 0.5;
  for (let i = 0; i < 12; i += 1) {
    const lon = sunApparentLongitude(jd);
    let diff = targetDeg - lon;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    jd += diff / 0.9856;
  }
  // Convert UTC instant to UTC+8 calendar day JDN
  const jdUtc8 = jd + 8 / 24 + 0.5;
  return Math.floor(jdUtc8);
}

function buildPillarInfo(stemIdx: number, branchIdx: number): PillarInfo {
  const stem = STEMS[stemIdx];
  const branch = BRANCHES[branchIdx];
  const hiddenStems: HiddenStemInfo[] = branch.hiddenStemIndices.map((idx) => {
    const hs = STEMS[idx];
    return {
      stem: hs.name,
      stemHanzi: hs.hanzi,
      element: hs.element,
      polarity: hs.polarity,
    };
  });

  const display = `${stem.name} ${branch.name}`;
  const hanzi = `${stem.hanzi}${branch.hanzi}`;

  return {
    stem: stem.name,
    stemHanzi: stem.hanzi,
    stemElement: stem.element,
    stemPolarity: stem.polarity,
    branch: branch.name,
    branchHanzi: branch.hanzi,
    branchAnimal: branch.animal,
    branchAnimalId: branch.animalId,
    branchElement: branch.element,
    branchPolarity: branch.polarity,
    hiddenStems,
    display,
    hanzi,
    fullLabel: `${display} (${hanzi})`,
  };
}

function computeBaziAndChineseZodiac(birth: ParsedDate): { bazi: BaziProfile; chinese: ChineseZodiac } {
  const birthJdn = toJulianDayNumber(birth.year, birth.month, birth.day);
  const lichunJdn = findSolarTermJdnUtc8(birth.year, 2, 315);

  const baziYear = birthJdn < lichunJdn ? birth.year - 1 : birth.year;
  const yearStemIdx = (((baziYear - 4) % 10) + 10) % 10;
  const yearBranchIdx = (((baziYear - 4) % 12) + 12) % 12;

  // Determine solar month order (0 = Yin/Feb, ..., 11 = Chou/Jan)
  let monthOrder = 10; // Default Zi (before Xiaohan in January, started at Dec Daxue of previous year)
  for (let i = SOLAR_TERMS_JIE.length - 1; i >= 0; i -= 1) {
    const term = SOLAR_TERMS_JIE[i];
    const termJdn = findSolarTermJdnUtc8(birth.year, term.monthApprox, term.targetDeg);
    if (birthJdn >= termJdn) {
      monthOrder = term.monthOrder;
      break;
    }
  }

  // Five Tigers rule (Wu Hu Dun) for Yin month stem
  const yinMonthStemIdx = ((yearStemIdx % 5) * 2 + 2) % 10;
  const monthStemIdx = (yinMonthStemIdx + monthOrder) % 10;
  const monthBranchIdx = (monthOrder + 2) % 12;

  // Day pillar using exact Julian Day Number offset from verified reference:
  // 1987-11-20 = Gui You (index 9 in 60 Jiazi cycle)
  const refJdn = toJulianDayNumber(1987, 11, 20);
  const jiaziIdx = (((birthJdn - refJdn + 9) % 60) + 60) % 60;
  const dayStemIdx = jiaziIdx % 10;
  const dayBranchIdx = jiaziIdx % 12;

  const yearPillar = buildPillarInfo(yearStemIdx, yearBranchIdx);
  const monthPillar = buildPillarInfo(monthStemIdx, monthBranchIdx);
  const dayPillar = buildPillarInfo(dayStemIdx, dayBranchIdx);

  const dayStemDef = STEMS[dayStemIdx];
  const dayMaster: DayMasterInfo = {
    stem: dayStemDef.name,
    hanzi: dayStemDef.hanzi,
    element: dayStemDef.element,
    elementId: ELEMENT_LABELS_ID[dayStemDef.element],
    polarity: dayStemDef.polarity,
    metaphorId: dayStemDef.metaphorId,
  };

  const scores: Record<FiveElement, number> = {
    water: 0,
    metal: 0,
    wood: 0,
    fire: 0,
    earth: 0,
  };
  const sources: Record<FiveElement, string[]> = {
    water: [],
    metal: [],
    wood: [],
    fire: [],
    earth: [],
  };

  const pillars: Array<{ label: string; pillar: PillarInfo; isMonth: boolean }> = [
    { label: 'Tahun', pillar: yearPillar, isMonth: false },
    { label: 'Bulan', pillar: monthPillar, isMonth: true },
    { label: 'Hari', pillar: dayPillar, isMonth: false },
  ];

  const hiddenWeights = [0.5, 0.3, 0.2] as const;

  for (const entry of pillars) {
    const p = entry.pillar;
    scores[p.stemElement] += 1;
    sources[p.stemElement].push(`Stem ${p.stem} (${entry.label})`);

    const branchWeight = entry.isMonth ? 1.5 : 1;
    scores[p.branchElement] += branchWeight;
    sources[p.branchElement].push(`Branch ${p.branch} (${entry.label})`);

    p.hiddenStems.forEach((hs, idx) => {
      const w = hiddenWeights[idx] ?? 0.2;
      scores[hs.element] += w;
      sources[hs.element].push(`Hidden ${hs.stem} (${p.branch})`);
    });
  }

  const elements: Record<FiveElement, number> = {
    water: Math.round(scores.water * 10) / 10,
    metal: Math.round(scores.metal * 10) / 10,
    wood: Math.round(scores.wood * 10) / 10,
    fire: Math.round(scores.fire * 10) / 10,
    earth: Math.round(scores.earth * 10) / 10,
  };

  const classifyStatus = (score: number): ElementStatus => {
    if (score === 0) return 'absent';
    if (score >= 2.8) return 'dominant';
    if (score >= 2.2) return 'strong';
    if (score >= 1.4) return 'moderate';
    return 'weak';
  };

  const orderedElements: FiveElement[] = ['water', 'metal', 'wood', 'fire', 'earth'];
  const elementDetails = {} as Record<FiveElement, ElementDetail>;
  for (const el of orderedElements) {
    elementDetails[el] = {
      score: elements[el],
      labelId: ELEMENT_LABELS_ID[el],
      status: classifyStatus(elements[el]),
      sources: sources[el],
    };
  }

  const sortedDesc = [...orderedElements].sort((a, b) => elements[b] - elements[a]);
  const maxScore = elements[sortedDesc[0]];
  const dominantElements = sortedDesc.filter(
    (el) => elements[el] >= 2.0 || (maxScore > 0 && elements[el] === maxScore),
  );
  const weakOrMissingElements = orderedElements.filter((el) => elements[el] <= 1.0);

  const chinese: ChineseZodiac = {
    animal: yearPillar.branchAnimal,
    animalId: yearPillar.branchAnimalId,
    element: yearPillar.stemElement,
    elementId: ELEMENT_LABELS_ID[yearPillar.stemElement],
    polarity: yearPillar.stemPolarity,
    stemBranch: yearPillar.display,
    hanzi: yearPillar.hanzi,
    display: `${yearPillar.branchAnimalId} ${ELEMENT_LABELS_ID[yearPillar.stemElement]} (${yearPillar.display})`,
  };

  return {
    bazi: {
      yearPillar,
      monthPillar,
      dayPillar,
      dayMaster,
      elements,
      elementDetails,
      dominantElements,
      weakOrMissingElements,
    },
    chinese,
  };
}

export function computePersonaProfile(
  name: string,
  birthDate: string,
  referenceDate: Date = new Date(),
): PersonaProfile {
  const cleanName = name.trim().replace(/\s+/g, ' ');
  if (!cleanName) {
    throw new Error('Nama tidak boleh kosong.');
  }

  const birth = parseBirthDate(birthDate);
  const ref = extractReferenceYmd(referenceDate);
  const age = computeAge(birth, ref);
  const formattedBirthDate = `${birth.day} ${INDONESIAN_MONTHS[birth.month - 1]} ${birth.year}`;

  const numerology = computeNumerology(cleanName, birth);
  const pinnacles = computePinnacles(birth, numerology.lifePath.reduced, age);
  const western = computeWesternZodiac(birth);
  const { bazi, chinese } = computeBaziAndChineseZodiac(birth);

  return {
    name: cleanName,
    birthDate: birthDate.trim(),
    formattedBirthDate,
    age,
    numerology,
    pinnacles,
    zodiac: {
      western,
      chinese,
    },
    bazi,
  };
}
