import type { FiveElement, PersonaProfile } from './persona-engine.ts';

export interface PromptBuildOptions {
  tone?: string;
  customInstructions?: string;
}

export interface DarkSideBullet {
  title: string;
  detail: string;
}

export interface PhysicalAspectRow {
  risk: string;
  recommendation: string;
}

export interface NovelStoryBlock {
  kind: 'narration' | 'dialogue' | 'highlight';
  text: string;
}

export interface GeneratedNarrative {
  headline: string;
  deck: string;
  emblemCaption: string;
  introParagraphs: string[];
  lawOfVibration: {
    heading: string;
    paragraphs: string[];
  };
  lifePathAndBirthday: {
    heading: string;
    paragraphs: string[];
  };
  numerologyTable: {
    heading: string;
    intro: string;
    insights: {
      expression: string;
      soulUrge: string;
      personality: string;
      maturity: string;
      karmicLessons: string;
    };
  };
  baziAnalysis: {
    heading: string;
    intro: string;
    pillarInsights: {
      dayPillar: string;
      monthPillar: string;
      yearPillar: string;
    };
    elementChartTitle: string;
    elementSummary: string[];
  };
  zodiacAnalysis: {
    heading: string;
    paragraphs: string[];
  };
  darkSide: {
    heading: string;
    bullets: DarkSideBullet[];
  };
  pinnacleAnalysis: {
    heading: string;
    intro: string;
    timelineTitle: string;
    cycleInsights: string[];
  };
  vocationalCognitiveCreative: {
    vocationalHeading: string;
    vocationalParagraphs: string[];
    cognitiveHeading: string;
    cognitiveParagraphs: string[];
    creativeHeading: string;
    creativeParagraphs: string[];
  };
  healthSportsEats: {
    heading: string;
    intro: string;
    healthiness: PhysicalAspectRow;
    sports: PhysicalAspectRow;
    eats: PhysicalAspectRow;
  };
  senseFeelingLove: {
    heading: string;
    senseFeelingHeading: string;
    senseText: string;
    feelingText: string;
    loveHeading: string;
    loveParagraphs: string[];
  };
  pullquote: string;
  novelStory: {
    title: string;
    subtitle: string;
    sceneCaption: string;
    blocks: NovelStoryBlock[];
  };
}

export const CORE_PROMPT_DIRECTIVE =
  'Detail of Law of vibration, life path, Numerology, Bazi personal characteristics, zodiac sign and tell me the dark side and weakness for Date with name Name in bahasa Indonesia non formal terasa seperti teman. Then continue with Detail of Pinnacle Cycles, Vocational Leadership Archetype, Cognitive, Creative Blueprint, Healthiness, Sports, Eats, Sense, Feeling, Love and Relationship. Every explanation need to be as detail as possible and brutality honest. After that create the short story novel style based on the explanation with fun theme. Create a professional in html format ready to export using calibri font and sentence wording not only upper case and highlights important words or sentence, make more humanizes wording easy to read.';

const ELEMENT_ORDER: FiveElement[] = ['water', 'metal', 'wood', 'fire', 'earth'];

function formatFactsBlock(profile: PersonaProfile): string {
  const { numerology, pinnacles, zodiac, bazi } = profile;

  const karmicLessonsText =
    numerology.karmicLessons.length > 0
      ? numerology.karmicLessons.join(', ')
      : 'Tidak ada (semua angka 1-9 terwakili)';

  const karmicDebtsText =
    numerology.karmicDebtSources.length > 0
      ? numerology.karmicDebtSources
          .map((item) => `${item.number} (${item.source})`)
          .join('; ')
      : 'Tidak ada';

  const letterSummary = numerology.letterBreakdown
    .map((item) => `${item.letter}(${item.value})`)
    .join('+');

  const pinnacleLines = pinnacles.cycles
    .map((c) => {
      const activeFlag = c.isCurrent ? ' [FASE AKTIF SEKARANG]' : '';
      return `  * Pinnacle ${c.cycleNumber} (${c.ageRangeLabel}, ${c.yearRangeLabel}): Angka ${c.pinnacle}, Tantangan ${c.challenge}${activeFlag}`;
    })
    .join('\n');

  const elementLines = ELEMENT_ORDER.map((el) => {
    const detail = bazi.elementDetails[el];
    const sourcesText =
      detail.sources.length > 0 ? detail.sources.join(', ') : 'absen di 3 pilar utama';
    return `  * ${detail.labelId}: skor ${detail.score} (${detail.status}; sumber: ${sourcesText})`;
  }).join('\n');

  const dominantText = bazi.dominantElements
    .map((el) => bazi.elementDetails[el].labelId)
    .join(', ');

  const weakText =
    bazi.weakOrMissingElements.length > 0
      ? bazi.weakOrMissingElements
          .map((el) => `${bazi.elementDetails[el].labelId} (${bazi.elementDetails[el].status})`)
          .join(', ')
      : 'Tidak ada elemen yang benar-benar lemah';

  return [
    `Identitas subjek:`,
    `- Nama Lengkap: ${profile.name}`,
    `- Tanggal Lahir: ${profile.formattedBirthDate} (${profile.birthDate})`,
    `- Usia Saat Ini: ${profile.age} tahun`,
    ``,
    `Numerology Pythagoras (angka sudah dihitung pasti, jangan diubah):`,
    `- Life Path Number: ${numerology.lifePath.display} (jumlah digit = ${numerology.lifePath.raw}, langkah: ${numerology.lifePath.steps.join(' -> ')})`,
    `- Birthday Number: ${numerology.birthday.display}`,
    `- Expression / Destiny Number: ${numerology.expression.display} (rincian huruf: ${letterSummary} = ${numerology.expression.raw})`,
    `- Soul Urge (Vokal): ${numerology.soulUrge.display} (raw ${numerology.soulUrge.raw})`,
    `- Personality (Konsonan): ${numerology.personality.display} (raw ${numerology.personality.raw})`,
    `- Maturity Number: ${numerology.maturity.display}`,
    `- Karmic Lessons (Angka Hilang): ${karmicLessonsText}`,
    `- Karmic Debts: ${karmicDebtsText}`,
    ``,
    `Pinnacle Cycles dan Challenges:`,
    pinnacleLines,
    ``,
    `Zodiac (Barat dan Shio Solar):`,
    `- Western Zodiac: ${zodiac.western.sign} (${zodiac.western.element}, ${zodiac.western.modality}, rentang ${zodiac.western.dateRange})${zodiac.western.cuspNote ? ` | Catatan Cusp: ${zodiac.western.cuspNote}` : ''}`,
    `- Chinese Zodiac (batas Lichun): ${zodiac.chinese.display} [${zodiac.chinese.hanzi}]`,
    ``,
    `Bazi 3 Pilar (tanpa jam lahir):`,
    `- Day Pillar (Day Master / Inti Diri): ${bazi.dayPillar.display} (${bazi.dayPillar.hanzi}) | ${bazi.dayMaster.metaphorId} (${bazi.dayMaster.elementId} ${bazi.dayMaster.polarity})`,
    `- Month Pillar (Karier & Sosial): ${bazi.monthPillar.display} (${bazi.monthPillar.hanzi}) | ${bazi.monthPillar.fullLabel}`,
    `- Year Pillar (Akar & Publik): ${bazi.yearPillar.display} (${bazi.yearPillar.hanzi}) | ${bazi.yearPillar.fullLabel}`,
    `- Distribusi Lima Elemen:`,
    elementLines,
    `- Elemen Dominan: ${dominantText}`,
    `- Elemen Lemah atau Absen: ${weakText}`,
  ].join('\n');
}

function describeTone(tone?: string): string {
  const normalized = (tone ?? '').trim().toLowerCase();
  if (normalized.includes('ekstra') || normalized.includes('blak')) {
    return 'Ekstra Blak-blakan: bicara seperti sahabat dekat yang berani menampar realitas dengan sayang, langsung tunjuk titik buta, kontradiksi batin, dan kebiasaan sabotase diri tanpa memperhalus fakta.';
  }
  return 'Santai Teman: bicara seperti teman ngopi yang cerdas, akrab ("lo/gue" atau sapaan personal yang natural), jujur apa adanya, tajam tapi tetap hangat dan bikin subjek merasa dipahami.';
}

export function buildImprovedPrompt(
  profile: PersonaProfile,
  options: PromptBuildOptions = {},
): string {
  const factsBlock = formatFactsBlock(profile);
  const toneGuide = describeTone(options.tone);
  const customBlock = options.customInstructions?.trim()
    ? `\nInstruksi tambahan dari pengguna:\n${options.customInstructions.trim()}\n`
    : '';

  return [
    `Core prompt directive:`,
    CORE_PROMPT_DIRECTIVE,
    `Target subjek: Date = ${profile.formattedBirthDate} (${profile.birthDate}), Name = ${profile.name}.`,
    ``,
    `Peran dan nada bicara:`,
    `Kamu adalah analis karakter lintas disiplin (Pythagorean Numerology, Solar Bazi, Western & Chinese Zodiac, dan psikologi praktis) yang berbicara dalam Bahasa Indonesia non-formal yang terasa seperti teman dekat.`,
    `- Gaya bahasa: ${toneGuide}`,
    `- Setiap penjelasan wajib sedetail mungkin, tajam, membumi, manusiawi, mudah dibaca, dan brutally honest (jangan manis-manis kalau memang ada kontradiksi atau sabotase diri).`,
    `- Dilarang keras memakai basa-basi AI di awal atau akhir (seperti "Tentu, berikut...", "Sebagai AI...", atau "Semoga bermanfaat!").`,
    `- Dilarang keras memakai tanda em dash (U+2014) atau en dash (U+2013) sebagai pemisah kalimat. Gunakan koma, titik dua, titik, atau tanda hubung biasa (-) khusus untuk rentang angka seperti 35-43.`,
    `- Semua judul bagian menggunakan sentence wording / sentence case (hanya huruf pertama kalimat dan nama diri yang kapital), tidak boleh hanya upper case.`,
    `- Tandai kata atau kalimat paling penting untuk highlight agar nyaman dibaca saat diekspor ke format HTML Calibri profesional: gunakan ==teks== untuk highlight kuning (<mark>) pada punchline kunci, **teks** untuk penekanan tebal, dan siapkan kalimat frekuensi inti yang selaras dengan gaya .hl-blue.`,
    ``,
    factsBlock,
    customBlock,
    `Tugas analisis (wajib mencakup 13 pilar dan cerita pendek gaya novel bertema fun):`,
    `Susun bedah persona lengkap untuk ${profile.name} (${profile.formattedBirthDate}) dengan mengaitkan angka dan pilar di atas secara presisi (jangan mengarang angka baru):`,
    `1. Headline, deck ringkas, caption emblem geometris, dan 2 paragraf pembuka yang langsung menohok kontradiksi utama ${profile.name}.`,
    `2. Law of Vibration: bagaimana frekuensi inti ${profile.numerology.lifePath.display} berinteraksi dengan ${profile.numerology.expression.display} saat bersih vs saat keruh.`,
    `3. Life Path (${profile.numerology.lifePath.display}) & Birthday Number (${profile.numerology.birthday.display}): dinamika bakat alami dan jebakan sehari-hari.`,
    `4. Numerology Lengkap: insight jujur untuk tabel Expression/Destiny (${profile.numerology.expression.display}), Soul Urge (${profile.numerology.soulUrge.display}), Personality (${profile.numerology.personality.display}), Maturity (${profile.numerology.maturity.display}), serta Karmic Lessons & Debts.`,
    `5. Bazi Personal Characteristics: bedah 3 pilar (Day Master ${profile.bazi.dayPillar.display}, Month ${profile.bazi.monthPillar.display}, Year ${profile.bazi.yearPillar.display}) beserta analisis distribusi Lima Elemen dan elemen penyeimbangnya.`,
    `6. Western Zodiac (${profile.zodiac.western.sign}) & Chinese Zodiac (${profile.zodiac.chinese.display}): bagaimana dua topeng ini bekerja bersamaan.`,
    `7. Dark Side & Weakness: 4 sampai 5 poin brutal yang sering disembunyikan atau disangkal.`,
    `8. Pinnacle Cycles & Challenges: baca peta 4 fase hidup (soroti fase aktif usia ${profile.age} tahun) beserta tantangan angkanya.`,
    `9. Vocational Leadership Archetype: beri nama arketipe kepemimpinan yang spesifik dan kejujuran pahitnya di dunia kerja.`,
    `10. Cognitive: cara otak memproses informasi, mendeteksi pola, dan risiko analysis paralysis atau impulsif.`,
    `11. Creative Blueprint: kondisi terbaik ide muncul dan cara mengubah draf mentah jadi eksekusi nyata.`,
    `12. Healthiness, Sports & Eats: risiko fisik spesifik berdasarkan keseimbangan elemen Bazi dan rekomendasi praktis yang masuk akal.`,
    `13. Sense, Feeling, Love & Relationship + Pullquote: kepekaan insting, pola emosi, jebakan klasik dalam hubungan, dan 1 kutipan pengingat yang ngena.`,
    `14. Short Story Novel Style (Fun Theme): cerita pendek gaya novel bertema fun yang ringan tapi tajam (8-12 blok narasi dan dialog hidup) tentang ${profile.name} berdasarkan seluruh penjelasan di atas, lengkap dengan satu kalimat punchline yang layak diberi highlight.`,
  ]
    .filter((line) => line !== undefined)
    .join('\n');
}

export interface GeminiRequestSpec {
  systemInstruction: string;
  input: string;
  responseFormat: {
    type: 'text';
    mime_type: 'application/json';
    schema: Record<string, unknown>;
  };
}

export function buildGeminiRequestSpec(
  profile: PersonaProfile,
  options: PromptBuildOptions = {},
): GeminiRequestSpec {
  const systemInstruction = [
    'Kamu adalah penulis editorial dan analis karakter Deep Persona dalam Bahasa Indonesia non-formal yang terasa seperti teman.',
    `Spesifikasi inti: ${CORE_PROMPT_DIRECTIVE}`,
    'Gaya tulisan harus sedetail mungkin, brutal tapi hangat, manusiawi, mudah dibaca, dan terasa seperti teman lama yang jujur apa adanya.',
    'Aturan ketat:',
    '1. Keluarkan hanya JSON valid sesuai schema yang ditentukan (siap dirender ke HTML Calibri profesional untuk ekspor).',
    '2. Jangan taruh tag HTML mentah di dalam JSON; gunakan ==teks== untuk menandai kata/kalimat penting agar menjadi highlight kuning (<mark>) dan **teks** untuk tebal (sistem rendering juga memberi highlight biru .hl-blue pada frekuensi inti).',
    '3. Dilarang memakai em dash (U+2014) atau en dash (U+2013) di mana pun. Gunakan koma, titik dua, atau titik (tanda hubung - hanya untuk rentang angka seperti 35-43).',
    '4. Semua judul dan isi wajib memakai sentence wording / sentence case, bukan hanya upper case.',
    '5. Dilarang menulis basa-basi pembuka atau penutup AI.',
    '6. Semua angka Numerology, Pinnacle, Zodiac, dan Bazi harus konsisten persis dengan data input yang diberikan.',
  ].join('\n');

  const input = buildImprovedPrompt(profile, options);

  const physicalRowSchema = {
    type: 'object',
    properties: {
      risk: { type: 'string', description: 'Kondisi dan risiko jujur dalam 1-2 kalimat.' },
      recommendation: { type: 'string', description: 'Rekomendasi praktis dan spesifik.' },
    },
    required: ['risk', 'recommendation'],
  };

  const schema: Record<string, unknown> = {
    type: 'object',
    properties: {
      headline: {
        type: 'string',
        description: 'Judul utama sentence case yang tajam, format "<Nama>: <frasa punchy>".',
      },
      deck: {
        type: 'string',
        description: 'Ringkasan pengantar 1-2 kalimat tentang cetak biru energi subjek.',
      },
      emblemCaption: {
        type: 'string',
        description: 'Keterangan singkat di bawah emblem geometris hero yang merujuk elemen Day Master dan shio.',
      },
      introParagraphs: {
        type: 'array',
        items: { type: 'string' },
        description: 'Tepat 2 paragraf pembuka yang langsung membedah kontradiksi utama subjek.',
      },
      lawOfVibration: {
        type: 'object',
        properties: {
          heading: { type: 'string' },
          paragraphs: { type: 'array', items: { type: 'string' } },
        },
        required: ['heading', 'paragraphs'],
      },
      lifePathAndBirthday: {
        type: 'object',
        properties: {
          heading: { type: 'string' },
          paragraphs: { type: 'array', items: { type: 'string' } },
        },
        required: ['heading', 'paragraphs'],
      },
      numerologyTable: {
        type: 'object',
        properties: {
          heading: { type: 'string' },
          intro: { type: 'string' },
          insights: {
            type: 'object',
            properties: {
              expression: { type: 'string' },
              soulUrge: { type: 'string' },
              personality: { type: 'string' },
              maturity: { type: 'string' },
              karmicLessons: { type: 'string' },
            },
            required: ['expression', 'soulUrge', 'personality', 'maturity', 'karmicLessons'],
          },
        },
        required: ['heading', 'intro', 'insights'],
      },
      baziAnalysis: {
        type: 'object',
        properties: {
          heading: { type: 'string' },
          intro: { type: 'string' },
          pillarInsights: {
            type: 'object',
            properties: {
              dayPillar: { type: 'string' },
              monthPillar: { type: 'string' },
              yearPillar: { type: 'string' },
            },
            required: ['dayPillar', 'monthPillar', 'yearPillar'],
          },
          elementChartTitle: { type: 'string' },
          elementSummary: { type: 'array', items: { type: 'string' } },
        },
        required: ['heading', 'intro', 'pillarInsights', 'elementChartTitle', 'elementSummary'],
      },
      zodiacAnalysis: {
        type: 'object',
        properties: {
          heading: { type: 'string' },
          paragraphs: { type: 'array', items: { type: 'string' } },
        },
        required: ['heading', 'paragraphs'],
      },
      darkSide: {
        type: 'object',
        properties: {
          heading: { type: 'string' },
          bullets: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                detail: { type: 'string' },
              },
              required: ['title', 'detail'],
            },
          },
        },
        required: ['heading', 'bullets'],
      },
      pinnacleAnalysis: {
        type: 'object',
        properties: {
          heading: { type: 'string' },
          intro: { type: 'string' },
          timelineTitle: { type: 'string' },
          cycleInsights: {
            type: 'array',
            items: { type: 'string' },
            description: 'Tepat 4 insight untuk Pinnacle 1 sampai Pinnacle 4 secara berurutan.',
          },
        },
        required: ['heading', 'intro', 'timelineTitle', 'cycleInsights'],
      },
      vocationalCognitiveCreative: {
        type: 'object',
        properties: {
          vocationalHeading: { type: 'string' },
          vocationalParagraphs: { type: 'array', items: { type: 'string' } },
          cognitiveHeading: { type: 'string' },
          cognitiveParagraphs: { type: 'array', items: { type: 'string' } },
          creativeHeading: { type: 'string' },
          creativeParagraphs: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'vocationalHeading',
          'vocationalParagraphs',
          'cognitiveHeading',
          'cognitiveParagraphs',
          'creativeHeading',
          'creativeParagraphs',
        ],
      },
      healthSportsEats: {
        type: 'object',
        properties: {
          heading: { type: 'string' },
          intro: { type: 'string' },
          healthiness: physicalRowSchema,
          sports: physicalRowSchema,
          eats: physicalRowSchema,
        },
        required: ['heading', 'intro', 'healthiness', 'sports', 'eats'],
      },
      senseFeelingLove: {
        type: 'object',
        properties: {
          heading: { type: 'string' },
          senseFeelingHeading: { type: 'string' },
          senseText: { type: 'string' },
          feelingText: { type: 'string' },
          loveHeading: { type: 'string' },
          loveParagraphs: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'heading',
          'senseFeelingHeading',
          'senseText',
          'feelingText',
          'loveHeading',
          'loveParagraphs',
        ],
      },
      pullquote: {
        type: 'string',
        description: 'Satu kutipan pengingat langsung kepada subjek tanpa tanda kutip berlebih.',
      },
      novelStory: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          subtitle: { type: 'string' },
          sceneCaption: { type: 'string' },
          blocks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                kind: { type: 'string', enum: ['narration', 'dialogue', 'highlight'] },
                text: { type: 'string' },
              },
              required: ['kind', 'text'],
            },
          },
        },
        required: ['title', 'subtitle', 'sceneCaption', 'blocks'],
      },
    },
    required: [
      'headline',
      'deck',
      'emblemCaption',
      'introParagraphs',
      'lawOfVibration',
      'lifePathAndBirthday',
      'numerologyTable',
      'baziAnalysis',
      'zodiacAnalysis',
      'darkSide',
      'pinnacleAnalysis',
      'vocationalCognitiveCreative',
      'healthSportsEats',
      'senseFeelingLove',
      'pullquote',
      'novelStory',
    ],
  };

  return {
    systemInstruction,
    input,
    responseFormat: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
  };
}
