import fs from 'node:fs/promises';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import type { FiveElement, PersonaProfile } from './persona-engine.ts';

export type NovelThemeId =
  | 'kedai-kopi-hujan'
  | 'kereta-ekspres-senja'
  | 'ruang-rapat-rooftop'
  | 'pasar-pagi-akhir-pekan'
  | 'studio-tengah-malam'
  | 'perjalanan-darat-lintas-kota'
  | 'sudut-toko-buku-tua';

export interface NovelThemeSpec {
  id: NovelThemeId;
  label: string;
  settingId: string;
  moodId: string;
  visualCueEn: string;
  palette: {
    skyTop: string;
    skyBottom: string;
    glow: string;
    foreground: string;
    accent: string;
  };
}

export interface PartialIllustrationPair {
  heroDataUri?: string;
  novelDataUri?: string;
}

export interface IllustrationPair {
  heroDataUri: string;
  novelDataUri: string;
  heroSource: 'gemini' | 'file' | 'svg';
  novelSource: 'gemini' | 'file' | 'svg';
  theme: NovelThemeSpec;
}

export interface ResolveIllustrationOptions {
  theme?: NovelThemeSpec;
  heroImagePath?: string;
  novelImagePath?: string;
  heroDataUri?: string;
  novelDataUri?: string;
  apiKey?: string;
  enableGeminiImages?: boolean;
}

export const NOVEL_THEMES: readonly NovelThemeSpec[] = [
  {
    id: 'kedai-kopi-hujan',
    label: 'Kedai Kopi Hujan Malam',
    settingId: 'meja pojok kedai kopi kayu saat hujan malam turun di luar jendela berembun',
    moodId: 'hangat, tenang, tajam mengamati',
    visualCueEn:
      'cozy corner table in an Indonesian specialty coffee shop at night with rain streaks on glass window, warm pendant lamp, notebook and steaming mug',
    palette: {
      skyTop: '#0F172A',
      skyBottom: '#1E293B',
      glow: '#F59E0B',
      foreground: '#292524',
      accent: '#38BDF8',
    },
  },
  {
    id: 'kereta-ekspres-senja',
    label: 'Kereta Ekspres Senja',
    settingId: 'gerbong kereta eksekutif menjelang senja dengan jendela lebar menghadap sawah dan bukit',
    moodId: 'reflektif, bergerak maju, penuh kejutan obrolan',
    visualCueEn:
      'panoramic executive train cabin at golden twilight overlooking misty rice fields and distant hills, warm reading lamp, tea glass and open journal',
    palette: {
      skyTop: '#312E81',
      skyBottom: '#D97706',
      glow: '#FDE68A',
      foreground: '#1E1B4B',
      accent: '#FB923C',
    },
  },
  {
    id: 'ruang-rapat-rooftop',
    label: 'Ruang Rapat Rooftop',
    settingId: 'teras kaca lantai atas gedung kota saat lampu senja mulai menyala',
    moodId: 'cerdas, strategis, akrab namun kompetitif',
    visualCueEn:
      'glass-walled rooftop terrace overlooking glowing city skyline at dusk, string lights, sleek long table with sketchpad and coffee cups',
    palette: {
      skyTop: '#0F172A',
      skyBottom: '#1D4ED8',
      glow: '#93C5FD',
      foreground: '#172554',
      accent: '#FBBF24',
    },
  },
  {
    id: 'pasar-pagi-akhir-pekan',
    label: 'Pasar Pagi Akhir Pekan',
    settingId: 'sudut pasar pagi artisan akhir pekan dengan cahaya matahari miring dan aroma sarapan hangat',
    moodId: 'hidup, membumi, penuh detail manusiawi',
    visualCueEn:
      'lively weekend morning artisan market alley with slanted golden sunbeams, canvas awnings, crates of fresh produce and steaming street breakfast stall',
    palette: {
      skyTop: '#0369A1',
      skyBottom: '#FDE68A',
      glow: '#FEF08A',
      foreground: '#451A03',
      accent: '#EA580C',
    },
  },
  {
    id: 'studio-tengah-malam',
    label: 'Studio Tengah Malam',
    settingId: 'studio kreatif tengah malam dengan satu lampu meja hangat, papan sketsa, dan jendela tinggi',
    moodId: 'fokus, intim, penuh percikan ide tak terduga',
    visualCueEn:
      'late-night creative studio lit by a single warm brass desk lamp, drafting board, vinyl shelf, headphones and high window showing crescent moon',
    palette: {
      skyTop: '#090D16',
      skyBottom: '#1E293B',
      glow: '#38BDF8',
      foreground: '#18181B',
      accent: '#F59E0B',
    },
  },
  {
    id: 'perjalanan-darat-lintas-kota',
    label: 'Perjalanan Darat Lintas Kota',
    settingId: 'rest area tepi jalur lintas kota di bawah langit fajar menuju pegunungan',
    moodId: 'bebas, jujur, menguji ketahanan tim',
    visualCueEn:
      'scenic intercity highway overlook at dawn with curving road toward misty mountains, parked hatchback silhouette, warm thermos coffee and road map',
    palette: {
      skyTop: '#134E4A',
      skyBottom: '#F59E0B',
      glow: '#FDE68A',
      foreground: '#1C1917',
      accent: '#2DD4BF',
    },
  },
  {
    id: 'sudut-toko-buku-tua',
    label: 'Sudut Toko Buku Tua',
    settingId: 'lorong rak kayu tinggi di toko buku tua dengan lampu baca kuningan dan tangga kayu',
    moodId: 'hening, berkarakter, menyaring kebisingan',
    visualCueEn:
      'quiet corner of an atmospheric vintage bookstore with tall wooden shelves, rolling ladder, warm brass reading lamp and neatly stacked hardcovers',
    palette: {
      skyTop: '#271710',
      skyBottom: '#573222',
      glow: '#FBBF24',
      foreground: '#1C100B',
      accent: '#34D399',
    },
  },
] as const;

export function hashPersonaSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function selectNovelTheme(profile: PersonaProfile): NovelThemeSpec {
  const normalizedName = profile.name.trim().replace(/\s+/g, ' ').toLowerCase();
  const seedKey = [
    normalizedName,
    profile.birthDate.trim(),
    profile.bazi.dayMaster.stem,
    String(profile.numerology.lifePath.value),
    profile.zodiac.western.sign,
  ].join('|');
  const hash = hashPersonaSeed(seedKey);
  return NOVEL_THEMES[hash % NOVEL_THEMES.length];
}

function escapeXml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface StemVisualStyle {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  orbColor: string;
  orbGlow: string;
  farRidge: string;
  midRidge: string;
  nearTerrain: string;
  accent: string;
  mist: string;
  isNight: boolean;
}

const STEM_VISUAL_STYLES: Record<string, StemVisualStyle> = {
  Jia: {
    skyTop: '#0F2E22',
    skyMid: '#1F5E43',
    skyBottom: '#A7D7B8',
    orbColor: '#FEF3C7',
    orbGlow: '#34D399',
    farRidge: '#1A4D38',
    midRidge: '#133B2B',
    nearTerrain: '#0B241A',
    accent: '#4ADE80',
    mist: '#D1FAE5',
    isNight: false,
  },
  Yi: {
    skyTop: '#163832',
    skyMid: '#2D6A5B',
    skyBottom: '#D8F3DC',
    orbColor: '#ECFDF5',
    orbGlow: '#6EE7B7',
    farRidge: '#26594D',
    midRidge: '#1B4339',
    nearTerrain: '#0F2923',
    accent: '#A7F3D0',
    mist: '#ECFDF5',
    isNight: false,
  },
  Bing: {
    skyTop: '#45121B',
    skyMid: '#B93822',
    skyBottom: '#FCD34D',
    orbColor: '#FFFBEB',
    orbGlow: '#F59E0B',
    farRidge: '#7C2D12',
    midRidge: '#4A1812',
    nearTerrain: '#260B09',
    accent: '#FB923C',
    mist: '#FDE68A',
    isNight: false,
  },
  Ding: {
    skyTop: '#1F1024',
    skyMid: '#6B213A',
    skyBottom: '#F59E0B',
    orbColor: '#FEF08A',
    orbGlow: '#FB7185',
    farRidge: '#4C1D35',
    midRidge: '#321124',
    nearTerrain: '#1A0914',
    accent: '#FBBF24',
    mist: '#FDBA74',
    isNight: true,
  },
  Wu: {
    skyTop: '#292018',
    skyMid: '#854D0E',
    skyBottom: '#FDE68A',
    orbColor: '#FFFBEB',
    orbGlow: '#D97706',
    farRidge: '#713F12',
    midRidge: '#4A2B11',
    nearTerrain: '#291709',
    accent: '#F59E0B',
    mist: '#FEF3C7',
    isNight: false,
  },
  Ji: {
    skyTop: '#2E261B',
    skyMid: '#78623B',
    skyBottom: '#EDE0C8',
    orbColor: '#FEF9C3',
    orbGlow: '#CA8A04',
    farRidge: '#5C4B2E',
    midRidge: '#3F3320',
    nearTerrain: '#231C12',
    accent: '#EAB308',
    mist: '#F5EFE2',
    isNight: false,
  },
  Geng: {
    skyTop: '#0F172A',
    skyMid: '#334155',
    skyBottom: '#CBD5E1',
    orbColor: '#F8FAFC',
    orbGlow: '#94A3B8',
    farRidge: '#475569',
    midRidge: '#1E293B',
    nearTerrain: '#090E1A',
    accent: '#E2E8F0',
    mist: '#E2E8F0',
    isNight: true,
  },
  Xin: {
    skyTop: '#111827',
    skyMid: '#312E81',
    skyBottom: '#C7D2FE',
    orbColor: '#EEF2FF',
    orbGlow: '#818CF8',
    farRidge: '#3730A3',
    midRidge: '#1E1B4B',
    nearTerrain: '#0B0F19',
    accent: '#A5B4FC',
    mist: '#E0E7FF',
    isNight: true,
  },
  Ren: {
    skyTop: '#081C3A',
    skyMid: '#0369A1',
    skyBottom: '#7DD3FC',
    orbColor: '#F0F9FF',
    orbGlow: '#38BDF8',
    farRidge: '#0C4A6E',
    midRidge: '#082F49',
    nearTerrain: '#041624',
    accent: '#38BDF8',
    mist: '#BAE6FD',
    isNight: false,
  },
  Gui: {
    skyTop: '#0B1424',
    skyMid: '#164E63',
    skyBottom: '#99F6E4',
    orbColor: '#ECFEFF',
    orbGlow: '#2DD4BF',
    farRidge: '#155E75',
    midRidge: '#0E3A4C',
    nearTerrain: '#071B26',
    accent: '#5EEAD4',
    mist: '#CCFBF1',
    isNight: true,
  },
};

const CONSTELLATION_NODES: Record<string, ReadonlyArray<readonly [number, number]>> = {
  Capricorn: [[0.14, 0.24], [0.22, 0.20], [0.31, 0.23], [0.28, 0.34], [0.19, 0.31], [0.14, 0.24]],
  Aquarius: [[0.14, 0.22], [0.19, 0.18], [0.24, 0.25], [0.29, 0.20], [0.34, 0.28], [0.30, 0.35]],
  Pisces: [[0.14, 0.20], [0.19, 0.26], [0.24, 0.32], [0.30, 0.27], [0.35, 0.21]],
  Aries: [[0.15, 0.20], [0.23, 0.22], [0.29, 0.26], [0.31, 0.31]],
  Taurus: [[0.14, 0.19], [0.20, 0.25], [0.26, 0.27], [0.32, 0.22], [0.24, 0.33]],
  Gemini: [[0.15, 0.17], [0.18, 0.27], [0.20, 0.36], [0.27, 0.19], [0.29, 0.29], [0.32, 0.37]],
  Cancer: [[0.22, 0.17], [0.23, 0.25], [0.16, 0.33], [0.30, 0.32]],
  Leo: [[0.15, 0.23], [0.19, 0.17], [0.24, 0.20], [0.22, 0.27], [0.31, 0.29], [0.35, 0.24]],
  Virgo: [[0.14, 0.22], [0.21, 0.26], [0.26, 0.19], [0.31, 0.28], [0.36, 0.24], [0.24, 0.34]],
  Libra: [[0.23, 0.17], [0.15, 0.26], [0.31, 0.26], [0.23, 0.34], [0.23, 0.17]],
  Scorpio: [[0.14, 0.20], [0.18, 0.22], [0.22, 0.26], [0.25, 0.32], [0.30, 0.35], [0.35, 0.31], [0.33, 0.27]],
  Sagittarius: [[0.15, 0.24], [0.22, 0.19], [0.29, 0.22], [0.27, 0.31], [0.20, 0.33], [0.34, 0.27]],
};

// Clean recognizable silhouette vector paths normalized inside a 220x180 box centered around (0,0)
const ANIMAL_SILHOUETTE_PATHS: Record<string, string> = {
  Rat: 'M-58,42 C-42,10 -10,-6 20,-4 C38,-2 50,-16 58,-28 C64,-18 60,-4 48,4 C64,8 78,22 76,38 C64,46 42,46 22,44 L-26,44 C-46,44 -68,36 -84,18 C-74,24 -64,34 -58,42 Z M42,-16 C40,-28 48,-38 56,-34 C58,-24 52,-14 42,-16 Z',
  Ox: 'M-64,44 L-58,4 C-56,-14 -36,-24 -8,-22 L28,-20 C44,-20 56,-12 66,-4 L82,-22 C84,-10 78,2 68,8 L74,24 C74,34 64,40 54,44 L44,44 L44,24 L12,24 L12,44 L-4,44 L-4,22 L-38,24 L-42,44 Z M48,-20 C44,-34 32,-42 22,-38 C30,-30 38,-24 48,-20 Z',
  Tiger: 'M-74,44 C-64,28 -52,18 -38,14 L-46,-4 C-44,-22 -24,-30 6,-26 L40,-20 C52,-22 60,-30 66,-36 L74,-22 L84,-14 C82,-2 72,6 60,10 L56,44 L40,44 L38,20 L-6,22 L-14,44 L-30,44 L-28,22 L-56,44 Z M-74,26 C-88,18 -92,2 -82,-10 C-82,4 -76,14 -64,18 Z',
  Rabbit: 'M-46,44 C-56,28 -52,4 -34,-8 C-16,-18 8,-14 22,-2 C28,-18 32,-46 22,-66 C32,-62 40,-38 38,-14 C48,-30 58,-52 68,-60 C66,-40 56,-16 46,-2 C60,4 68,18 62,32 C56,42 36,44 16,44 L-46,44 Z M-54,32 C-66,28 -70,18 -62,10 C-52,12 -46,22 -54,32 Z',
  Dragon: 'M-82,36 C-72,12 -52,-8 -28,-12 C-8,-14 4,4 22,-6 C40,-16 44,-42 64,-48 L82,-54 L72,-36 L88,-32 L70,-20 C68,-2 54,14 34,20 C14,26 -4,14 -24,22 C-42,30 -56,44 -82,36 Z M36,-30 L28,-54 L46,-40 Z M-14,-12 L-18,-36 L-2,-18 Z',
  Snake: 'M-68,42 C-66,24 -44,18 -18,22 C8,26 28,18 24,4 C20,-10 -8,-8 -16,-22 C-24,-38 0,-54 24,-52 C42,-50 56,-40 62,-28 L76,-30 L64,-18 C52,-10 30,-20 14,-24 C4,-26 -2,-16 10,-8 C28,4 48,14 44,32 C40,46 10,48 -24,44 Z',
  Horse: 'M-64,44 L-56,2 C-54,-16 -32,-24 4,-22 L28,-22 L44,-56 L54,-66 L60,-50 L82,-34 L72,-20 L54,-24 L46,4 L54,44 L38,44 L32,16 L-12,18 L-24,44 L-38,44 L-34,16 L-50,44 Z M-62,14 C-78,12 -86,26 -78,42 C-70,32 -66,22 -62,14 Z',
  Goat: 'M-58,44 L-52,6 C-48,-12 -24,-20 14,-18 L34,-18 L44,-40 C32,-54 14,-58 6,-48 C18,-66 44,-64 56,-44 L76,-30 L68,-16 L50,-16 L46,12 L52,44 L38,44 L34,18 L-10,18 L-16,44 L-30,44 L-28,18 L-44,44 Z',
  Monkey: 'M-36,44 C-46,24 -42,-4 -22,-18 C-14,-34 4,-46 22,-42 C36,-38 42,-24 38,-10 C50,-2 58,16 50,34 L40,44 L22,44 L24,22 L-4,24 L-12,44 Z M-40,24 C-68,26 -86,2 -76,-26 C-70,-40 -54,-42 -48,-28 C-58,-28 -64,-16 -60,-2 C-56,10 -46,16 -34,14 Z',
  Rooster: 'M-46,44 C-58,24 -52,-6 -30,-20 C-14,-28 8,-22 22,-12 C32,-26 36,-48 52,-52 L60,-62 L66,-50 L80,-44 L66,-34 C66,-18 58,-2 44,10 L40,30 L52,44 L26,44 L22,26 L-10,26 L-18,44 Z M-34,-18 C-54,-36 -74,-34 -80,-14 C-64,-14 -50,-8 -38,0 Z',
  Dog: 'M-62,44 L-54,4 C-50,-14 -26,-20 8,-18 L32,-20 L44,-46 L52,-58 L62,-42 L80,-34 L76,-20 L54,-16 L46,8 L50,44 L34,44 L30,18 L-10,18 L-18,44 L-34,44 L-32,18 L-48,44 Z M-58,8 C-74,-2 -80,-18 -72,-30 C-64,-16 -56,-6 -48,2 Z',
  Pig: 'M-58,44 C-68,28 -68,0 -50,-14 C-30,-28 12,-28 36,-16 C50,-10 62,-18 68,-26 C72,-14 68,-2 62,4 L80,10 L76,24 L60,24 L54,44 L36,44 L36,26 L-12,26 L-16,44 L-34,44 L-34,26 L-58,44 Z M-66,8 C-76,4 -78,-8 -68,-12 C-66,-4 -64,2 -60,6 Z',
};

function renderTerrainByElement(element: FiveElement, style: StemVisualStyle): string {
  switch (element) {
    case 'water':
      return `
        <path d="M0,430 Q180,385 360,420 T720,405 T1080,425 L1200,410 L1200,675 L0,675 Z" fill="${style.farRidge}" opacity="0.82"/>
        <path d="M0,485 Q240,455 480,492 T960,478 T1200,495 L1200,675 L0,675 Z" fill="${style.midRidge}" opacity="0.92"/>
        <path d="M0,545 Q160,530 320,548 T640,542 T960,552 T1200,540 L1200,675 L0,675 Z" fill="${style.nearTerrain}"/>
        <path d="M70,582 Q240,570 410,584 M560,596 Q740,582 920,598 M180,624 Q390,612 610,626" fill="none" stroke="${style.accent}" stroke-width="2.5" stroke-opacity="0.45"/>`;
    case 'metal':
      return `
        <polygon points="0,675 0,465 185,345 360,440 540,310 735,430 925,335 1110,420 1200,370 1200,675" fill="${style.farRidge}"/>
        <polygon points="0,675 0,515 240,425 440,510 660,395 880,495 1060,435 1200,495 1200,675" fill="${style.midRidge}"/>
        <polygon points="0,675 0,565 310,520 620,560 930,515 1200,565 1200,675" fill="${style.nearTerrain}"/>
        <line x1="540" y1="310" x2="540" y2="560" stroke="${style.accent}" stroke-width="1.5" stroke-opacity="0.35"/>
        <line x1="925" y1="335" x2="925" y2="545" stroke="${style.accent}" stroke-width="1.5" stroke-opacity="0.3"/>`;
    case 'wood':
      return `
        <path d="M0,450 C140,390 290,410 430,445 C580,485 730,365 920,395 C1060,418 1140,400 1200,430 L1200,675 L0,675 Z" fill="${style.farRidge}"/>
        <path d="M0,505 C190,460 360,515 540,475 C720,435 890,505 1200,465 L1200,675 L0,675 Z" fill="${style.midRidge}"/>
        <path d="M0,560 C260,540 500,570 780,545 C980,528 1100,555 1200,548 L1200,675 L0,675 Z" fill="${style.nearTerrain}"/>
        <path d="M120,560 L132,455 L144,560 M170,562 L184,435 L198,562 M1010,552 L1026,430 L1042,552 M1065,550 L1078,465 L1091,550" fill="${style.nearTerrain}"/>`;
    case 'fire':
      return `
        <path d="M0,460 L210,360 L410,435 L650,335 L870,425 L1070,355 L1200,420 L1200,675 L0,675 Z" fill="${style.farRidge}"/>
        <path d="M0,510 Q280,455 560,510 T1200,490 L1200,675 L0,675 Z" fill="${style.midRidge}"/>
        <path d="M0,565 Q340,535 680,565 T1200,552 L1200,675 L0,675 Z" fill="${style.nearTerrain}"/>
        <circle cx="240" cy="495" r="3" fill="${style.accent}" opacity="0.8"/>
        <circle cx="380" cy="455" r="2.5" fill="${style.orbColor}" opacity="0.75"/>
        <circle cx="890" cy="445" r="3" fill="${style.accent}" opacity="0.85"/>
        <circle cx="1010" cy="485" r="2.2" fill="${style.orbColor}" opacity="0.7"/>`;
    case 'earth':
    default:
      return `
        <path d="M0,440 L180,440 L230,385 L430,385 L480,435 L740,435 L800,365 L1020,365 L1080,430 L1200,430 L1200,675 L0,675 Z" fill="${style.farRidge}"/>
        <path d="M0,505 L290,505 L340,465 L640,465 L700,515 L980,515 L1030,480 L1200,480 L1200,675 L0,675 Z" fill="${style.midRidge}"/>
        <path d="M0,565 L420,560 L540,575 L910,555 L1200,570 L1200,675 L0,675 Z" fill="${style.nearTerrain}"/>`;
  }
}

function renderConstellationOverlay(sign: string, accent: string, isNight: boolean): string {
  const pts = CONSTELLATION_NODES[sign] ?? CONSTELLATION_NODES.Scorpio;
  const coords = pts.map(([nx, ny]) => [Math.round(nx * 1200), Math.round(ny * 675)] as const);
  const polylinePoints = coords.map(([x, y]) => `${x},${y}`).join(' ');
  const stars = coords
    .map(
      ([x, y], idx) =>
        `<circle cx="${x}" cy="${y}" r="${idx === 0 || idx === coords.length - 1 ? 4.2 : 3}" fill="#FFFFFF" opacity="${isNight ? 0.92 : 0.72}"/>`,
    )
    .join('\n    ');
  return `
    <polyline points="${polylinePoints}" fill="none" stroke="${accent}" stroke-width="1.5" stroke-opacity="${isNight ? 0.65 : 0.45}" stroke-dasharray="4 4"/>
    ${stars}`;
}

function renderSubjectAtmosphere(profile: PersonaProfile, style: StemVisualStyle): string {
  const lpCount = Math.min(7, Math.max(2, profile.numerology.lifePath.reduced));
  const seed = hashPersonaSeed(`${profile.name}|${profile.birthDate}|${profile.bazi.dayPillar.display}`);
  const stars: string[] = [];
  for (let i = 0; i < 16 + lpCount * 2; i += 1) {
    const sx = 80 + ((seed + i * 197) % 1040);
    const sy = 40 + ((seed + i * 89) % 260);
    const sr = (i % 3 === 0 ? 2.2 : 1.3).toFixed(1);
    stars.push(
      `<circle cx="${sx}" cy="${sy}" r="${sr}" fill="${style.mist}" opacity="${style.isNight ? '0.65' : '0.35'}"/>`,
    );
  }
  const orbX = 820 + (seed % 180);
  const orbY = 175 + (seed % 65);
  const orbR = profile.bazi.dayMaster.polarity === 'Yang' ? 68 : 50;
  const rings = Array.from({ length: lpCount }, (_, idx) => {
    const r = orbR + 24 + idx * 20;
    return `<circle cx="${orbX}" cy="${orbY}" r="${r}" fill="none" stroke="${style.accent}" stroke-width="1.2" stroke-opacity="${(0.42 - idx * 0.05).toFixed(2)}" ${idx % 2 === 1 ? 'stroke-dasharray="6 6"' : ''}/>`;
  }).join('\n    ');

  const crescentCut =
    profile.bazi.dayMaster.polarity === 'Yin'
      ? `<circle cx="${orbX + 18}" cy="${orbY - 12}" r="${Math.round(orbR * 0.78)}" fill="${style.skyMid}" opacity="0.88"/>`
      : '';

  return `
    ${stars.join('\n    ')}
    <circle cx="${orbX}" cy="${orbY}" r="${orbR * 2.2}" fill="${style.orbGlow}" opacity="0.16"/>
    ${rings}
    <circle cx="${orbX}" cy="${orbY}" r="${orbR}" fill="${style.orbColor}" opacity="0.94"/>
    ${crescentCut}`;
}

export function renderHeroIllustrationDataUri(profile: PersonaProfile): string {
  const { bazi, zodiac, numerology } = profile;
  const style = STEM_VISUAL_STYLES[bazi.dayMaster.stem] ?? STEM_VISUAL_STYLES.Gui;
  const animalKey = zodiac.chinese.animal;
  const animalPath = ANIMAL_SILHOUETTE_PATHS[animalKey] ?? ANIMAL_SILHOUETTE_PATHS.Rabbit;

  const badgeTitle = `${bazi.dayPillar.display} | ${zodiac.chinese.display}`;
  const badgeSub = `${zodiac.western.sign} · Life Path ${numerology.lifePath.display}`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675" width="1200" height="675" role="img" aria-label="${escapeXml(profile.name)} ${escapeXml(badgeTitle)}">
  <defs>
    <linearGradient id="heroSky" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${style.skyTop}"/>
      <stop offset="56%" stop-color="${style.skyMid}"/>
      <stop offset="100%" stop-color="${style.skyBottom}"/>
    </linearGradient>
    <linearGradient id="mistBand" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${style.mist}" stop-opacity="0.05"/>
      <stop offset="50%" stop-color="${style.mist}" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="${style.mist}" stop-opacity="0.05"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="675" fill="url(#heroSky)"/>
  ${renderSubjectAtmosphere(profile, style)}
  ${renderConstellationOverlay(zodiac.western.sign, style.accent, style.isNight)}
  ${renderTerrainByElement(bazi.dayMaster.element, style)}
  <rect x="0" y="452" width="1200" height="44" fill="url(#mistBand)"/>

  <g transform="translate(885, 495) scale(1.75)">
    <ellipse cx="0" cy="48" rx="74" ry="10" fill="${style.accent}" opacity="0.24"/>
    <path d="${animalPath}" fill="${style.nearTerrain}" stroke="${style.accent}" stroke-width="1.6" stroke-opacity="0.72"/>
  </g>

  <g transform="translate(64, 535)">
    <rect x="0" y="0" width="460" height="84" fill="${style.nearTerrain}" fill-opacity="0.82" stroke="${style.accent}" stroke-opacity="0.55" stroke-width="1.5"/>
    <text x="24" y="34" font-family="Calibri, Carlito, Segoe UI, sans-serif" font-size="22" font-weight="700" fill="#FFFFFF">${escapeXml(badgeTitle)}</text>
    <text x="24" y="62" font-family="Calibri, Carlito, Segoe UI, sans-serif" font-size="16" fill="${style.mist}">${escapeXml(badgeSub)}</text>
  </g>
</svg>`;

  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}

function renderNovelSceneArt(theme: NovelThemeSpec, profile: PersonaProfile): string {
  const { palette } = theme;
  const dmStyle = STEM_VISUAL_STYLES[profile.bazi.dayMaster.stem] ?? STEM_VISUAL_STYLES.Gui;
  const firstName = profile.name.split(/\s+/)[0] || profile.name;

  switch (theme.id) {
    case 'kedai-kopi-hujan':
      return `
        <rect width="1200" height="675" fill="${palette.skyTop}"/>
        <rect x="64" y="52" width="520" height="390" fill="${palette.skyBottom}" stroke="${palette.accent}" stroke-width="3" stroke-opacity="0.55"/>
        <line x1="324" y1="52" x2="324" y2="442" stroke="#475569" stroke-width="4"/>
        <line x1="64" y1="248" x2="584" y2="248" stroke="#475569" stroke-width="4"/>
        <path d="M120,88 L104,160 M210,74 L190,175 M410,92 L392,188 M495,120 L478,220 M160,280 L142,375 M445,274 L426,385" stroke="#93C5FD" stroke-width="2" stroke-opacity="0.45"/>
        <circle cx="840" cy="140" r="120" fill="${palette.glow}" opacity="0.16"/>
        <line x1="840" y1="0" x2="840" y2="110" stroke="#94A3B8" stroke-width="3"/>
        <polygon points="780,155 900,155 872,110 808,110" fill="${palette.glow}"/>
        <rect x="0" y="472" width="1200" height="203" fill="${palette.foreground}"/>
        <rect x="660" y="420" width="460" height="32" fill="#44403C"/>
        <rect x="755" y="346" width="84" height="74" rx="4" fill="#F8FAFC"/>
        <path d="M839,364 C862,364 862,402 839,402" fill="none" stroke="#F8FAFC" stroke-width="8"/>
        <path d="M782,332 Q774,312 786,296 M808,332 Q800,308 812,290" fill="none" stroke="#FDE68A" stroke-width="3" stroke-opacity="0.7"/>
        <rect x="895" y="390" width="145" height="30" fill="${dmStyle.accent}" opacity="0.9"/>
        <rect x="905" y="378" width="125" height="12" fill="#F8FAFC"/>`;

    case 'kereta-ekspres-senja':
      return `
        <rect width="1200" height="675" fill="#1E1B4B"/>
        <rect x="84" y="72" width="1032" height="330" rx="12" fill="url(#novelSky)"/>
        <path d="M84,318 Q360,270 640,315 T1116,295 L1116,402 L84,402 Z" fill="#312E81" opacity="0.75"/>
        <path d="M84,352 L1116,352 L1116,402 L84,402 Z" fill="#1E1B4B"/>
        <circle cx="885" cy="182" r="54" fill="${palette.glow}" opacity="0.92"/>
        <line x1="340" y1="72" x2="340" y2="402" stroke="#0F172A" stroke-width="10"/>
        <line x1="760" y1="72" x2="760" y2="402" stroke="#0F172A" stroke-width="10"/>
        <rect x="0" y="450" width="1200" height="225" fill="${palette.foreground}"/>
        <rect x="190" y="422" width="380" height="26" fill="#475569"/>
        <rect x="260" y="372" width="130" height="50" fill="#F8FAFC"/>
        <rect x="440" y="362" width="44" height="60" fill="${dmStyle.accent}"/>`;

    case 'ruang-rapat-rooftop':
      return `
        <rect width="1200" height="675" fill="url(#novelSky)"/>
        <rect x="90" y="210" width="85" height="260" fill="#0F172A" opacity="0.72"/>
        <rect x="200" y="150" width="110" height="320" fill="#1E293B" opacity="0.78"/>
        <rect x="345" y="240" width="95" height="230" fill="#0F172A" opacity="0.75"/>
        <rect x="780" y="165" width="120" height="305" fill="#1E293B" opacity="0.82"/>
        <rect x="935" y="220" width="115" height="250" fill="#0F172A" opacity="0.78"/>
        <circle cx="240" cy="210" r="4" fill="#FDE68A"/>
        <circle cx="265" cy="240" r="4" fill="#FDE68A"/>
        <circle cx="835" cy="220" r="4" fill="#93C5FD"/>
        <circle cx="860" cy="255" r="4" fill="#FDE68A"/>
        <path d="M0,78 Q300,145 600,88 T1200,78" fill="none" stroke="#FDE68A" stroke-width="2.5" stroke-opacity="0.7"/>
        <circle cx="300" cy="116" r="8" fill="#FEF08A"/>
        <circle cx="600" cy="88" r="8" fill="#FEF08A"/>
        <circle cx="900" cy="112" r="8" fill="#FEF08A"/>
        <rect x="0" y="470" width="1200" height="205" fill="${palette.foreground}"/>
        <rect x="430" y="418" width="440" height="26" fill="#334155"/>
        <rect x="520" y="340" width="210" height="78" fill="#F8FAFC" stroke="${dmStyle.accent}" stroke-width="3"/>`;

    case 'pasar-pagi-akhir-pekan':
      return `
        <rect width="1200" height="675" fill="url(#novelSky)"/>
        <polygon points="160,0 440,0 780,520 340,520" fill="#FEF9C3" opacity="0.22"/>
        <polygon points="620,0 840,0 1160,520 820,520" fill="#FEF08A" opacity="0.16"/>
        <polygon points="80,155 520,155 480,225 40,225" fill="#DC2626"/>
        <polygon points="680,165 1120,165 1160,235 640,235" fill="#0284C7"/>
        <rect x="0" y="470" width="1200" height="205" fill="${palette.foreground}"/>
        <rect x="130" y="355" width="320" height="115" fill="#78350F"/>
        <rect x="740" y="370" width="300" height="100" fill="#92400E"/>
        <circle cx="240" cy="332" r="24" fill="${dmStyle.accent}"/>
        <circle cx="295" cy="332" r="24" fill="#F59E0B"/>
        <circle cx="350" cy="332" r="24" fill="#16A34A"/>`;

    case 'studio-tengah-malam':
      return `
        <rect width="1200" height="675" fill="${palette.skyTop}"/>
        <rect x="780" y="60" width="310" height="260" fill="${palette.skyBottom}" stroke="#334155" stroke-width="4"/>
        <circle cx="960" cy="145" r="34" fill="#E0F2FE"/>
        <circle cx="974" cy="136" r="28" fill="${palette.skyBottom}"/>
        <polygon points="360,150 470,150 690,480 140,480" fill="${palette.glow}" opacity="0.18"/>
        <path d="M230,480 L230,220 L380,150" fill="none" stroke="#94A3B8" stroke-width="8"/>
        <polygon points="345,175 435,175 415,130 365,130" fill="${palette.accent}"/>
        <rect x="0" y="480" width="1200" height="195" fill="${palette.foreground}"/>
        <rect x="330" y="395" width="290" height="85" fill="#1E293B" stroke="${dmStyle.accent}" stroke-width="2"/>
        <line x1="365" y1="425" x2="540" y2="425" stroke="${dmStyle.accent}" stroke-width="4"/>
        <line x1="365" y1="450" x2="495" y2="450" stroke="#94A3B8" stroke-width="4"/>`;

    case 'perjalanan-darat-lintas-kota':
      return `
        <rect width="1200" height="675" fill="url(#novelSky)"/>
        <path d="M0,395 L250,285 L510,370 L780,255 L1020,350 L1200,315 L1200,480 L0,480 Z" fill="#0F3D39"/>
        <circle cx="620" cy="245" r="56" fill="${palette.glow}" opacity="0.9"/>
        <rect x="0" y="470" width="1200" height="205" fill="${palette.foreground}"/>
        <polygon points="480,470 720,470 1050,675 150,675" fill="#292524"/>
        <line x1="600" y1="485" x2="600" y2="665" stroke="${palette.glow}" stroke-width="6" stroke-dasharray="22 18"/>
        <rect x="190" y="425" width="180" height="45" rx="8" fill="${dmStyle.accent}"/>`;

    case 'sudut-toko-buku-tua':
    default:
      return `
        <rect width="1200" height="675" fill="url(#novelSky)"/>
        <rect x="70" y="55" width="320" height="420" fill="#2C1810" stroke="#78350F" stroke-width="3"/>
        <rect x="810" y="55" width="320" height="420" fill="#2C1810" stroke="#78350F" stroke-width="3"/>
        <line x1="70" y1="165" x2="390" y2="165" stroke="#92400E" stroke-width="6"/>
        <line x1="70" y1="275" x2="390" y2="275" stroke="#92400E" stroke-width="6"/>
        <line x1="70" y1="385" x2="390" y2="385" stroke="#92400E" stroke-width="6"/>
        <line x1="810" y1="165" x2="1130" y2="165" stroke="#92400E" stroke-width="6"/>
        <line x1="810" y1="275" x2="1130" y2="275" stroke="#92400E" stroke-width="6"/>
        <line x1="810" y1="385" x2="1130" y2="385" stroke="#92400E" stroke-width="6"/>
        <rect x="105" y="95" width="24" height="68" fill="#D97706"/>
        <rect x="135" y="105" width="22" height="58" fill="#0284C7"/>
        <rect x="164" y="88" width="26" height="75" fill="${dmStyle.accent}"/>
        <rect x="845" y="95" width="24" height="68" fill="#15803D"/>
        <rect x="875" y="102" width="28" height="61" fill="#B45309"/>
        <circle cx="600" cy="240" r="145" fill="${palette.glow}" opacity="0.2"/>
        <circle cx="600" cy="240" r="46" fill="${palette.glow}" opacity="0.85"/>
        <rect x="0" y="475" width="1200" height="200" fill="${palette.foreground}"/>
        <rect x="460" y="425" width="280" height="28" fill="#78350F"/>
        <rect x="520" y="388" width="160" height="37" fill="#FEF3C7"/>`;
  }
}

export function renderNovelIllustrationDataUri(
  profile: PersonaProfile,
  theme: NovelThemeSpec = selectNovelTheme(profile),
): string {
  const { palette } = theme;
  const firstName = profile.name.split(/\s+/)[0] || profile.name;
  const captionTitle = `${theme.label}`;
  const captionSub = `${firstName} · ${profile.bazi.dayMaster.metaphorId}`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675" width="1200" height="675" role="img" aria-label="${escapeXml(captionTitle)} untuk ${escapeXml(profile.name)}">
  <defs>
    <linearGradient id="novelSky" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${palette.skyTop}"/>
      <stop offset="100%" stop-color="${palette.skyBottom}"/>
    </linearGradient>
  </defs>
  ${renderNovelSceneArt(theme, profile)}
  <g transform="translate(64, 540)">
    <rect x="0" y="0" width="480" height="82" fill="#0F172A" fill-opacity="0.84" stroke="${palette.accent}" stroke-width="1.5" stroke-opacity="0.7"/>
    <text x="24" y="33" font-family="Calibri, Carlito, Segoe UI, sans-serif" font-size="22" font-weight="700" fill="#FFFFFF">${escapeXml(captionTitle)}</text>
    <text x="24" y="61" font-family="Calibri, Carlito, Segoe UI, sans-serif" font-size="16" fill="#CBD5E1">${escapeXml(captionSub)}</text>
  </g>
</svg>`;

  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}

function detectMimeFromBuffer(buf: Buffer, ext: string): string | null {
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return 'image/png';
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  if (buf.length >= 6 && buf.subarray(0, 3).toString('ascii') === 'GIF') {
    return 'image/gif';
  }

  switch (ext) {
    case '.png':
      return 'image/png';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.webp':
      return 'image/webp';
    case '.gif':
      return 'image/gif';
    case '.svg':
      return 'image/svg+xml';
    default:
      return null;
  }
}

export async function imageFileToDataUri(filePath: string): Promise<string | null> {
  const trimmed = String(filePath ?? '').trim();
  if (!trimmed) return null;

  try {
    const buf = await fs.readFile(path.resolve(trimmed));
    if (buf.length === 0) return null;
    const ext = path.extname(trimmed).toLowerCase();
    const mime = detectMimeFromBuffer(buf, ext);
    if (!mime) return null;
    return `data:${mime};base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
}

function extractImageDataUriFromInteraction(interaction: unknown): string | undefined {
  if (!interaction || typeof interaction !== 'object') return undefined;
  const record = interaction as {
    output_image?: { data?: string; mime_type?: string; uri?: string };
    outputs?: Array<{ type?: string; data?: string; mime_type?: string; uri?: string }>;
  };

  const candidates: Array<{ data?: string; mime_type?: string; uri?: string }> = [];
  if (record.output_image) {
    candidates.push(record.output_image);
  }
  if (Array.isArray(record.outputs)) {
    for (const item of record.outputs) {
      if (item && item.type === 'image') {
        candidates.push(item);
      }
    }
  }

  for (const img of candidates) {
    if (typeof img.data === 'string' && img.data.trim()) {
      const trimmed = img.data.trim();
      if (trimmed.startsWith('data:image/')) {
        return trimmed;
      }
      const mime = typeof img.mime_type === 'string' && img.mime_type.trim()
        ? img.mime_type.trim()
        : 'image/png';
      return `data:${mime};base64,${trimmed}`;
    }
    if (typeof img.uri === 'string' && img.uri.trim().startsWith('data:image/')) {
      return img.uri.trim();
    }
  }

  return undefined;
}

export async function generateGeminiImagePair(
  profile: PersonaProfile,
  apiKey: string,
  theme: NovelThemeSpec = selectNovelTheme(profile),
): Promise<PartialIllustrationPair> {
  const cleanKey = String(apiKey ?? '').trim();
  if (!cleanKey) {
    return {};
  }

  const ai = new GoogleGenAI({ apiKey: cleanKey });
  const dm = profile.bazi.dayMaster;

  const heroInput = [
    `Create a warm, handcrafted editorial illustration in 16:9 widescreen composition.`,
    `Subject symbolism: ${profile.zodiac.chinese.display} paired with ${dm.metaphorId} (${dm.elementId} ${dm.polarity}) and subtle ${profile.zodiac.western.sign} night sky constellation.`,
    `Style: refined editorial gouache and ink printmaking, rich atmospheric lighting, layered landscape, zero text or letters anywhere in the artwork.`,
  ].join(' ');

  const novelInput = [
    `Create an evocative 16:9 widescreen editorial storybook illustration.`,
    `Scene: ${theme.visualCueEn}.`,
    `Mood: ${theme.moodId}, harmonized with subtle ${dm.elementId} element lighting.`,
    `Style: contemporary magazine fiction illustration, warm expressive brushwork, zero text or captions anywhere in the image.`,
  ].join(' ');

  const createImageCall = async (input: string): Promise<string | undefined> => {
    const interaction = await ai.interactions.create({
      model: 'gemini-nano-banana-2.1',
      input,
      response_format: {
        type: 'image',
        aspect_ratio: '16:9',
        image_size: '1K',
      },
    });
    return extractImageDataUriFromInteraction(interaction);
  };

  try {
    const [heroRes, novelRes] = await Promise.allSettled([
      createImageCall(heroInput),
      createImageCall(novelInput),
    ]);

    const result: PartialIllustrationPair = {};
    if (heroRes.status === 'fulfilled' && heroRes.value) {
      result.heroDataUri = heroRes.value;
    }
    if (novelRes.status === 'fulfilled' && novelRes.value) {
      result.novelDataUri = novelRes.value;
    }
    return result;
  } catch {
    return {};
  }
}

export async function resolveIllustrationPair(
  profile: PersonaProfile,
  options: ResolveIllustrationOptions = {},
): Promise<IllustrationPair> {
  const theme = options.theme ?? selectNovelTheme(profile);

  let heroDataUri =
    typeof options.heroDataUri === 'string' && options.heroDataUri.startsWith('data:image/')
      ? options.heroDataUri
      : undefined;
  let heroSource: 'gemini' | 'file' | 'svg' = heroDataUri ? 'file' : 'svg';

  let novelDataUri =
    typeof options.novelDataUri === 'string' && options.novelDataUri.startsWith('data:image/')
      ? options.novelDataUri
      : undefined;
  let novelSource: 'gemini' | 'file' | 'svg' = novelDataUri ? 'file' : 'svg';

  if (!heroDataUri && options.heroImagePath) {
    const fromFile = await imageFileToDataUri(options.heroImagePath);
    if (fromFile) {
      heroDataUri = fromFile;
      heroSource = 'file';
    }
  }

  if (!novelDataUri && options.novelImagePath) {
    const fromFile = await imageFileToDataUri(options.novelImagePath);
    if (fromFile) {
      novelDataUri = fromFile;
      novelSource = 'file';
    }
  }

  if (
    options.apiKey &&
    options.enableGeminiImages !== false &&
    (!heroDataUri || !novelDataUri)
  ) {
    const generated = await generateGeminiImagePair(profile, options.apiKey, theme);
    if (!heroDataUri && generated.heroDataUri) {
      heroDataUri = generated.heroDataUri;
      heroSource = 'gemini';
    }
    if (!novelDataUri && generated.novelDataUri) {
      novelDataUri = generated.novelDataUri;
      novelSource = 'gemini';
    }
  }

  if (!heroDataUri) {
    heroDataUri = renderHeroIllustrationDataUri(profile);
    heroSource = 'svg';
  }

  if (!novelDataUri) {
    novelDataUri = renderNovelIllustrationDataUri(profile, theme);
    novelSource = 'svg';
  }

  return {
    heroDataUri,
    novelDataUri,
    heroSource,
    novelSource,
    theme,
  };
}
