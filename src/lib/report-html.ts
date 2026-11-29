import { humanizeProse, humanizeReportData } from './humanizer-filter.ts';
import type {
  FiveElement,
  PersonaProfile,
  PinnacleCycle,
} from './persona-engine.ts';
import {
  buildImprovedPrompt,
  type GeneratedNarrative,
  type NovelStoryBlock,
} from './prompt-builder.ts';

export interface RenderReportOptions {
  promptText?: string;
  modeUsed: 'gemini' | 'offline';
}

const ELEMENT_COLORS: Record<FiveElement, { fill: string; text: string }> = {
  water: { fill: '#0284C7', text: '#0369A1' },
  metal: { fill: '#475569', text: '#0F172A' },
  wood: { fill: '#15803D', text: '#166534' },
  fire: { fill: '#D97706', text: '#92400E' },
  earth: { fill: '#A16207', text: '#854D0E' },
};

const ELEMENT_ROLE_LABELS: Record<FiveElement, string> = {
  water: 'Air (Alur & Intuisi)',
  metal: 'Logam (Struktur & Ketajaman)',
  wood: 'Kayu (Pertumbuhan & Karya)',
  fire: 'Api (Eksekusi & Daya Tarik)',
  earth: 'Tanah (Batas & Stabilitas)',
};

const STATUS_LABELS_ID: Record<string, string> = {
  dominant: 'Dominan',
  strong: 'Sangat Kuat',
  moderate: 'Sedang',
  weak: 'Lemah',
  absent: 'Absen',
};

const NUMBER_ARCHETYPES: Record<number, { title: string; gift: string; trap: string; role: string }> = {
  1: {
    title: 'Perintis Mandiri',
    gift: 'punya inisiatif cepat, berani ambil keputusan sendiri, dan tahan banting membuka jalan baru',
    trap: 'keras kepala, susah percaya delegasi, dan gampang merasa semua harus lewat persetujuan lo dulu',
    role: 'The Autonomous Trailblazer (Penentu Arah Mandiri)',
  },
  2: {
    title: 'Diplomat Intuitif',
    gift: 'peka membaca suasana ruangan, jago menjembatani konflik, dan detail terhadap kebutuhan orang lain',
    trap: 'terlalu sering mengalah demi harmoni lalu memendam kesal diam-diam sampai meledak atau cabut tanpa pamit',
    role: 'The Empathetic Mediator (Pengikat Harmoni Strategis)',
  },
  3: {
    title: 'Komunikator Ekspresif',
    gift: 'cepat menangkap sudut pandang segar, hangat saat ngobrol, dan mampu bikin ide rumit jadi hidup',
    trap: 'energi gampang pecah ke terlalu banyak proyek sekaligus dan kehilangan fokus pas bagian teknis mulai membosankan',
    role: 'The Narrative Catalyst (Penggerak Ide & Cerita)',
  },
  4: {
    title: 'Arsitek Sistem',
    gift: 'rapi, konsisten, bisa diandalkan pas krisis, dan mampu mengubah wacana abstrak menjadi sistem kerja nyata',
    trap: 'terlalu kaku sama aturan buatan sendiri, curiga berlebihan pada perubahan mendadak, dan gampang kelelahan karena nanggung semuanya',
    role: 'The Quiet System Builder (Arsitek Eksekusi Andal)',
  },
  5: {
    title: 'Navigator Adaptif',
    gift: 'cepat belajar hal baru, gesit membaca peluang pasar, dan nggak gampang panik di situasi penuh perubahan',
    trap: 'gampang bosan sama rutinitas, tergoda ganti haluan di tengah jalan, dan kurang sabar menunggu hasil jangka panjang',
    role: 'The Agile Explorer (Navigator Perubahan Cepat)',
  },
  6: {
    title: 'Penjaga Keseimbangan',
    gift: 'bertanggung jawab tinggi, protektif ke lingkaran terdekat, dan punya standar kualitas serta estetika yang rapi',
    trap: 'hobi jadi juru selamat buat masalah orang lain sampai lupa batas waktu dan energi sendiri',
    role: 'The Grounded Steward (Penjaga Kualitas & Tim)',
  },
  7: {
    title: 'Analis Kedalaman',
    gift: 'pikiran tajam, jago riset mendalam, tidak gampang ketipu pencitraan luar, dan selalu nyari akar masalah',
    trap: 'overthinking berkepanjangan, terlalu tertutup, dan menunda eksekusi karena nunggu semua variabel terasa 100% pasti',
    role: 'The Deep Investigator (Detektif Pola & Strategi)',
  },
  8: {
    title: 'Eksekutor Skala Besar',
    gift: 'berorientasi hasil nyata, paham nilai daya ungkit, dan punya ketahanan mental menghadapi tekanan finansial maupun kuasa',
    trap: 'terlalu keras menilai diri sendiri dan orang lain berdasarkan pencapaian materi serta susah benar-benar santai',
    role: 'The Pragmatic Commander (Pengendali Skala & Aset)',
  },
  9: {
    title: 'Visioner Berdampak Luas',
    gift: 'berpikiran luas, mampu melihat gambaran besar lintas ego, dan punya daya tarik alami untuk misi yang bermakna',
    trap: 'terlalu idealis pada orang yang belum siap diajak maju, atau susah merelakan hal kecil yang sudah kedaluwarsa',
    role: 'The Big-Picture Humanist (Visioner Lintas Batas)',
  },
  11: {
    title: 'Master Intuitive',
    gift: 'antena intuisi sangat tajam, sering menangkap sinyal sebelum bukti muncul, dan bisa membaca motif orang dengan cepat',
    trap: 'kelebihan beban saraf karena menyerap drama sekitar tanpa filter, plus bimbang antara visi besar dan keraguan diri',
    role: 'The Intuitive Strategist (Radar Tajam di Balik Layar)',
  },
  22: {
    title: 'Master Builder',
    gift: 'mampu menggabungkan visi skala besar dengan eksekusi teknis yang terstruktur sampai benar-benar berwujud',
    trap: 'perfeksionisme ekstrem yang bikin langkah awal terasa terlalu berat sampai akhirnya menunda proyek besar sendiri',
    role: 'The Master Architect (Pembangun Infrastruktur Nyata)',
  },
  33: {
    title: 'Master Mentor',
    gift: 'kapasitas empati dan bimbingan sangat kuat, mampu mengangkat kualitas orang-orang di sekitar secara alami',
    trap: 'memikul beban emosional komunitas terlalu dalam sampai mengabaikan kebutuhan pribadi yang paling mendasar',
    role: 'The Catalytic Mentor (Pembimbing Berdaya Ubah)',
  },
};

const ELEMENT_BODY_GUIDE: Record<
  FiveElement,
  { organ: string; excessRisk: string; deficitFix: string; sport: string; food: string }
> = {
  water: {
    organ: 'sistem saraf, kualitas tidur, dan punggung bawah atau ginjal',
    excessRisk: 'kepala gampang muter terus sampai malam dan stamina drop diam-diam',
    deficitFix: 'hidrasi teratur, jeda hening tanpa layar, dan latihan napas dalam',
    sport: 'renang ritmis, jalan cepat di ruang terbuka, atau latihan mobilitas terarah',
    food: 'kuah kaldu hangat, jahe, kunyit, dan kurangi minuman serba es saat perut kosong',
  },
  metal: {
    organ: 'pernapasan, sinus, kulit, dan ketegangan bahu',
    excessRisk: 'perfeksionisme dingin yang bikin dada sesak pas rencana meleset',
    deficitFix: 'bangun struktur harian tertulis dan latihan pernapasan pagi',
    sport: 'lari jarak menengah berirama, bersepeda stabil, atau latihan beban terukur',
    food: 'pir hangat, sup bening, rempah ringan, dan hindari gorengan larut malam',
  },
  wood: {
    organ: 'hati, ketegangan otot leher, dan mata yang cepat lelah',
    excessRisk: 'frustrasi terpendam pas ruang gerak atau ide terasa dibatasi',
    deficitFix: 'salurkan ide ke catatan visual atau proyek kecil di luar rutinitas',
    sport: 'hiking alam, bulu tangkis, atau peregangan dinamis tiap pagi',
    food: 'sayuran hijau tumis hangat, protein bersih, dan kurangi kafein berlebihan',
  },
  fire: {
    organ: 'jantung, tekanan darah, dan ritme emosi yang naik turun',
    excessRisk: 'gampang kebakar semangat di awal lalu kehabisan bensin mendadak',
    deficitFix: 'cari paparan matahari pagi dan panggung sosial kecil yang hangat',
    sport: 'latihan interval terukur, futsal santai, atau olahraga beregu ringan',
    food: 'makanan hangat berbumbu seimbang, kurangi gula cepat serap dan begadang',
  },
  earth: {
    organ: 'pencernaan, lambung, dan kestabilan energi harian',
    excessRisk: 'kembung dan lesu kalau jam makan berantakan saat fokus kerja',
    deficitFix: 'patok jam makan tetap, jadwal tidur konsisten, dan batas kerja yang tegas',
    sport: 'latihan kekuatan inti, jalan kaki rutin 30 menit, atau yoga stabilitas',
    food: 'karbohidrat kompleks hangat, ubi, oat, dan hindari telat makan malam',
  },
};

function escapeHtml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatEditorialInline(raw: string): string {
  const clean = humanizeProse(raw);
  const escaped = escapeHtml(clean);
  return escaped
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/==(.+?)==/g, '<mark>$1</mark>');
}

function getArchetype(num: number) {
  return NUMBER_ARCHETYPES[num] ?? NUMBER_ARCHETYPES[((num - 1) % 9) + 1] ?? NUMBER_ARCHETYPES[4];
}

function buildOfflineNarrative(profile: PersonaProfile): GeneratedNarrative {
  const { numerology, bazi, zodiac, pinnacles } = profile;
  const lpNum = numerology.lifePath.masterNumber ?? numerology.lifePath.reduced;
  const expNum = numerology.expression.masterNumber ?? numerology.expression.reduced;
  const soulNum = numerology.soulUrge.masterNumber ?? numerology.soulUrge.reduced;
  const persNum = numerology.personality.masterNumber ?? numerology.personality.reduced;
  const matNum = numerology.maturity.masterNumber ?? numerology.maturity.reduced;

  const lpInfo = getArchetype(lpNum);
  const expInfo = getArchetype(expNum);
  const soulInfo = getArchetype(soulNum);
  const persInfo = getArchetype(persNum);
  const matInfo = getArchetype(matNum);

  const firstName = profile.name.split(/\s+/)[0] || profile.name;
  const dm = bazi.dayMaster;
  const dominantLabel = bazi.dominantElements
    .map((el) => bazi.elementDetails[el].labelId)
    .join(' dan ');
  const weakList = bazi.weakOrMissingElements.map((el) => bazi.elementDetails[el].labelId);
  const weakLabel = weakList.length > 0 ? weakList.join(' dan ') : 'keseimbangan sekunder';
  const bodyGuide = ELEMENT_BODY_GUIDE[dm.element];
  const fixEl = bazi.weakOrMissingElements[0] ?? 'earth';
  const fixGuide = ELEMENT_BODY_GUIDE[fixEl];

  const currentCycle =
    pinnacles.cycles[pinnacles.currentCycleIndex] ?? pinnacles.cycles[0];
  const currentArch = getArchetype(currentCycle.pinnacle);

  const cuspClause = zodiac.western.cuspNote
    ? ` (dengan sentuhan batas ${zodiac.western.cuspSign ?? 'tetangga'})`
    : '';

  const karmicLessonText =
    numerology.karmicLessons.length > 0
      ? `Angka ${numerology.karmicLessons.join(' & ')} absen di huruf nama lo. Ini titik latihan jangka panjang: lo perlu belajar menyalakan kualitas angka tersebut secara sadar tanpa menunggu keadaan memaksa.`
      : 'Semua angka 1 sampai 9 hadir di huruf nama lo, jadi modal adaptasinya lengkap asal nggak kebanyakan ragu.';

  const karmicDebtText =
    numerology.karmicDebtSources.length > 0
      ? ` Ada catatan Karmic Debt ${numerology.karmicDebtSources.map((k) => `${k.number} (${k.source})`).join(', ')} yang menuntut disiplin ekstra di kemandirian dan kejujuran batas.`
      : '';

  return {
    headline: `${profile.name}: Kombinasi ${lpInfo.title.toLowerCase()} dan energi ${dm.metaphorId}`,
    deck: `Bedah blak-blakan cetak biru energi lahir ==${profile.formattedBirthDate}== dan vibrasi nama **${profile.name}**, dari Life Path ${numerology.lifePath.display}, Bazi ${bazi.dayPillar.display}, sisi gelap yang jarang lo akui, sampai cerita pendek gaya novel.`,
    emblemCaption: `Simbolisme geometris ${profile.formattedBirthDate}: ${dm.metaphorId} (${dm.elementId} ${dm.polarity}) bertemu ${zodiac.chinese.display} dan Life Path ${numerology.lifePath.display}.`,
    introParagraphs: [
      `${firstName}, jujur aja ya, dari luar orang gampang banget salah baca gerak-gerik lo. Kombinasi Personality **${numerology.personality.display}** (${persInfo.title}) dan shio **${zodiac.chinese.display}** bikin kesan pertama lo terlihat terkendali, ==padahal di balik kepala lo lagi jalan perhitungan cepat yang jarang lo ucapkan keras-keras.==`,
      `Di astrologi Barat lo membawa karakter **${zodiac.western.sign}**${cuspClause} yang intens dan observatif, sementara nama **${profile.name}** mengunci jalur eksekusi di **${numerology.expression.display}** (${expInfo.title}) dengan dorongan batin **${numerology.soulUrge.display}**. Benturan antara topeng luar dan mesin batin inilah yang bikin lo sering kelihatan tenang padahal lagi menimbang langkah tiga tahap ke depan.`,
    ],
    lawOfVibration: {
      heading: `Law of Vibration: Frekuensi ${numerology.lifePath.display} bertemu mesin ${numerology.expression.display}`,
      paragraphs: [
        `Secara hukum vibrasi, tanggal lahir **${profile.birthDate}** memancarkan frekuensi dasar ${numerology.lifePath.display} (${lpInfo.title}) yang berpasangan dengan vibrasi nama ${numerology.expression.display} (${expInfo.title}).`,
        `Saat vibrasi lo lagi bersih dan istirahat cukup, lo ${lpInfo.gift}. Orang di sekitar gampang percaya karena aura lo terasa punya pegangan dan nggak gampang kebawa panik.`,
        `**Tapi ini sisi brutalnya:** kalau frekuensi lo keruh gara-gara kurang tidur atau memendam kesal, ==lo gampang jatuh ke jebakan klasik: ${lpInfo.trap}.==`,
      ],
    },
    lifePathAndBirthday: {
      heading: `Life Path ${numerology.lifePath.display} & Tanggal ${numerology.birthday.raw}: Bakat alami dan celah sabotasenya`,
      paragraphs: [
        `Penjumlahan penuh tanggal lahir lo (${numerology.lifePath.steps.join(' -> ')}) menghasilkan **Life Path ${numerology.lifePath.display}**, sementara **Birthday Number ${numerology.birthday.display}** memberi warna tambahan dalam cara lo membuka peluang sehari-hari.`,
        `Di titik terbaiknya, gabungan dua angka ini bikin lo cepat melihat pola yang dilewatkan orang lain. ==Tantangannya cuma satu: jangan korbankan arah hidup lo sendiri demi menjaga kenyamanan orang yang bahkan nggak ikut mikul beban lo.==`,
      ],
    },
    numerologyTable: {
      heading: `Numerology lengkap nama ${profile.name}`,
      intro: `Nama **${profile.name}** memusatkan vibrasi identitas lewat ${numerology.letterBreakdown.length} huruf dengan total nilai **${numerology.expression.raw} -> ${numerology.expression.display}**.`,
      insights: {
        expression: `Takdir kerja lo ada di ${expInfo.title}: lo ${expInfo.gift}. ==Uang dan kepercayaan datang saat hasil kerja lo konkret, bukan dari janji manis.==`,
        soulUrge: `Di balik sikap luar lo, batin lo ditarik oleh ${soulInfo.title} (${numerology.soulUrge.display}). Lo butuh ruang otonomi untuk menentukan standar sendiri.${karmicDebtText}`,
        personality: `Kesan pertama orang ke lo adalah ${persInfo.title} (${numerology.personality.display}): ${persInfo.gift}.`,
        maturity: `Semakin matang usia lo, pusat gravitasi hidup lo bergeser ke angka **${numerology.maturity.display}** (${matInfo.title}): fokus jangka panjang pada ${matInfo.gift}.`,
        karmicLessons: karmicLessonText,
      },
    },
    baziAnalysis: {
      heading: `Bazi: ${dm.metaphorId} (${bazi.dayPillar.display}) dengan dominasi ${dominantLabel}`,
      intro: `Menurut kalender solar untuk ${profile.formattedBirthDate}, tiga pilar utama lo adalah **${bazi.yearPillar.display} (${bazi.yearPillar.hanzi})** di Tahun, **${bazi.monthPillar.display} (${bazi.monthPillar.hanzi})** di Bulan, dan **${bazi.dayPillar.display} (${bazi.dayPillar.hanzi})** di Hari. (Catatan: tanpa jam lahir, Pilar Jam belum dihitung.)`,
      pillarInsights: {
        dayPillar: `Inti diri lo adalah **${dm.metaphorId} (${dm.elementId} ${dm.polarity})** di atas ${bazi.dayPillar.branchAnimalId} ${bazi.dayPillar.branchElement}: refleksi karakter dasar, insting bertahan, dan cara lo memproses tekanan harian.`,
        monthPillar: `Pilar Bulan **${bazi.monthPillar.fullLabel}** mengatur ritme karier dan lingkungan sosial. Kombinasi ${bazi.monthPillar.stemElement} dan ${bazi.monthPillar.branchElement} membentuk standar kerja dan cara lo bersaing di dunia profesional.`,
        yearPillar: `Pilar Tahun **${bazi.yearPillar.fullLabel}** menunjukkan akar keluarga dan citra publik pertama yang ditangkap dunia luar sebelum mereka mengenal lo lebih dekat.`,
      },
      elementChartTitle: `Elemen ${dominantLabel} mendominasi chart, sementara ${weakLabel} perlu diperkuat sadar`,
      elementSummary: [
        `Peta lima elemen lo menunjukkan berat di sisi **${dominantLabel}**, sedangkan sisi **${weakLabel}** tipis atau absen di tiga pilar utama. ==Artinya kecenderungan alami lo kuat di pola pikir ${dominantLabel}, tapi rawan macet di area yang diwakili ${weakLabel}.==`,
        `Obat paling praktis buat menyeimbangkan chart ini adalah membangun rutinitas elemen **${weakLabel}** secara fisik: aturan waktu yang jelas, keberanian menutup proyek yang sudah cukup matang, dan lingkungan sosial yang menghangatkan fokus lo.`,
      ],
    },
    zodiacAnalysis: {
      heading: `${zodiac.western.sign} + ${zodiac.chinese.display}: Dua lapisan strategi dalam satu kepala`,
      paragraphs: [
        `Di astrologi Barat, ${profile.formattedBirthDate} menempatkan lo di **${zodiac.western.sign}** (${zodiac.western.element}, ${zodiac.western.modality})${cuspClause}. Di kalender solar Tionghoa, lo membawa energi **${zodiac.chinese.display}**.`,
        `Perpaduan ini membuat cara lo bergerak jarang terbaca lurus. ==Saat orang lain sibuk menebak reaksi lo dari permukaan ${zodiac.chinese.animalId}, insting ${zodiac.western.sign} lo sebenarnya sudah mengunci kesimpulan jauh lebih awal.==`,
      ],
    },
    darkSide: {
      heading: 'Dark Side & Weakness: Titik buta yang harus lo akui',
      bullets: [
        {
          title: `Jebakan ${lpInfo.title} (Life Path ${numerology.lifePath.display})`,
          detail: `Saat lelah mental, lo cenderung ${lpInfo.trap}.`,
        },
        {
          title: `Overload elemen ${dominantLabel}`,
          detail: `Terlalu banyak energi ${dominantLabel} tanpa rem dari ${weakLabel} bikin lo ${bodyGuide.excessRisk}.`,
        },
        {
          title: `Kontradiksi Expression ${numerology.expression.display} vs Soul Urge ${numerology.soulUrge.display}`,
          detail: `Lo bisa terlihat kooperatif di permukaan tapi menolak keras secara batin saat merasa otonomi lo dilangkahi, lalu memilih menjauh tanpa konfrontasi sehat.`,
        },
        {
          title: `Ujian Tantangan ${currentCycle.challenge} di fase usia ${profile.age} tahun`,
          detail: `==Kalau lagi bosan atau tertekan oleh rutinitas yang berulang, lo rentan menunda hal penting atau kabur ke kesibukan sampingan yang terasa lebih seru.==`,
        },
      ],
    },
    pinnacleAnalysis: {
      heading: `Pinnacle Cycles: Peta 4 fase hidup (posisi aktif usia ${profile.age} tahun)`,
      intro: `Dengan Life Path ${numerology.lifePath.display}, empat siklus Pinnacle lo bergerak lewat angka **${pinnacles.cycles.map((c) => c.pinnacle).join(' - ')}** dengan tantangan **${pinnacles.cycles.map((c) => c.challenge).join(' - ')}**. Saat ini di usia ${profile.age} tahun, lo berada di **Pinnacle ${currentCycle.cycleNumber} (Angka ${currentCycle.pinnacle}, Tantangan ${currentCycle.challenge})**.`,
      timelineTitle: `Usia ${currentCycle.ageRangeLabel} adalah Pinnacle ${currentCycle.cycleNumber} (${currentArch.title}): fokus utama periode ${currentCycle.yearRangeLabel}`,
      cycleInsights: pinnacles.cycles.map((cycle) => {
        const arch = getArchetype(cycle.pinnacle);
        const nowTag = cycle.isCurrent ? ' (FASE LO SEKARANG)' : '';
        return `**Pinnacle ${cycle.cycleNumber} (${cycle.ageRangeLabel} | Angka ${cycle.pinnacle}, Tantangan ${cycle.challenge}${nowTag}):** Periode ${arch.title} yang menuntut lo ${arch.gift}, sambil menjaga disiplin terhadap ujian angka ${cycle.challenge}.`;
      }),
    },
    vocationalCognitiveCreative: {
      vocationalHeading: 'Vocational Leadership Archetype',
      vocationalParagraphs: [
        `Arketipe kepemimpinan lo adalah **${expInfo.role}**. Kekuatan utamanya ada pada kemampuan menggabungkan insting ${lpInfo.title} dengan eksekusi ${expInfo.title}.`,
        `==Kejujuran pahitnya:== kalau lo terlalu sungkan memasang batas kerja yang tegas ke tim atau klien, semua pekerjaan berantakan ujung-ujungnya bakal mampir lagi ke meja lo tengah malam.`,
      ],
      cognitiveHeading: 'Cognitive',
      cognitiveParagraphs: [
        `Cara otak lo bekerja bertumpu pada observasi detail dan deteksi pola lintas konteks (${dm.metaphorId} + ${zodiac.western.sign}). Lo jarang puas sama jawaban permukaan.`,
        `Risikonya adalah kelelahan analisis sebelum langkah pertama benar-benar diambil. Latih diri lo buat memisahkan keputusan besar yang butuh riset dengan keputusan kecil yang cukup dieksekusi dalam 15 menit.`,
      ],
      creativeHeading: 'Creative Blueprint',
      creativeParagraphs: [
        `Kreativitas lo muncul paling jernih saat kepala nggak diganggu kebisingan rapat, terutama di momen tenang yang memberi ruang buat menghubungkan dua ide yang tadinya nggak nyambung.`,
        `Cetak biru terbaik lo: jangan tunggu draf 100% sempurna baru dipamerkan. Rilis versi 70% yang sudah berjalan, lalu rapikan sambil bergerak.`,
      ],
    },
    healthSportsEats: {
      heading: `Healthiness, Sports & Eats: Menyeimbangkan ${dm.elementId} dengan ${bazi.elementDetails[fixEl].labelId}`,
      intro: `Dalam Bazi, dominasi ${dominantLabel} dengan elemen ${weakLabel} yang tipis memberi sinyal jelas pada bagian tubuh mana yang paling cepat bereaksi saat stres menumpuk.`,
      healthiness: {
        risk: `Perhatikan ${bodyGuide.organ}; saat beban pikiran menumpuk, ${bodyGuide.excessRisk}.`,
        recommendation: `Prioritaskan ${bodyGuide.deficitFix} serta ${fixGuide.deficitFix} secara konsisten.`,
      },
      sports: {
        risk: `Olahraga yang terlalu penuh benturan keras atau kompetitif berisik saat mental capek justru bikin sistem saraf makin tegang.`,
        recommendation: `==Pilih ritme yang terukur dan mengembalikan fokus: ${bodyGuide.sport} atau ${fixGuide.sport}.==`,
      },
      eats: {
        risk: `Pola makan yang acak-acakan pas lagi keasyikan kerja gampang mengganggu ritme cerna dan stabilitas energi sore.`,
        recommendation: `Perbanyak ${bodyGuide.food}, imbangi dengan ${fixGuide.food}, dan patok jam makan utama tanpa tawar-menawar.`,
      },
    },
    senseFeelingLove: {
      heading: 'Sense, Feeling, Love & Relationship',
      senseFeelingHeading: 'Sense & Feeling: Radar yang jarang meleset',
      senseText: `Kombinasi Life Path ${numerology.lifePath.display} dan ${zodiac.western.sign} bikin insting lo cepat menangkap perubahan nada bicara atau ketidakkonsistenan sikap orang sebelum ada bukti tertulis.`,
      feelingText: `Perasaan lo berjalan dalam di bawah permukaan yang kalem. ==Lo bisa terlihat santai jauh lebih lama dari orang lain, tapi sekali batas kepercayaan dilanggar berulang kali, pintu lo bisa tertutup dingin tanpa drama panjang.==`,
      loveHeading: 'Love & Relationship: Loyalitas dalam tindakan, bukan basa-basi',
      loveParagraphs: [
        `Dalam hubungan dekat, lo menunjukkan perhatian lewat tindakan nyata dan kepekaan terhadap detail kecil kebutuhan pasangan.`,
        `==Jebakan klasik lo:== berharap pasangan otomatis paham isi kepala lo tanpa lo ucapkan langsung. Mengungkapkan kebutuhan secara jujur dan jelas jauh lebih menyehatkan daripada menguji kepekaan diam-diam.`,
      ],
    },
    pullquote: `Kepekaan dan kecerdasan membaca situasi itu kompas buat melangkah jauh, ${firstName}, bukan alasan buat terus menanggung beban orang lain sambil diam-diam kelelahan sendiri.`,
    novelStory: {
      title: `Cerita pendek: Meja pojok dan rencana yang baru mulai`,
      subtitle: `Fiksi santai terinspirasi dari cetak biru ${profile.name}`,
      sceneCaption: `Suasana sore menjelang malam: ketika ruangan mulai bising oleh ide tanpa arah, ${firstName} diam-diam sudah menyusun peta yang paling masuk akal.`,
      blocks: [
        {
          kind: 'narration',
          text: `Di meja pojok sebuah kedai kopi yang kacanya mulai berembun, tiga teman ${firstName} lagi berdebat seru soal proyek sampingan yang bahkan namanya aja belum sepakat. Sementara yang lain sibuk berebut giliran ngomong, ${firstName} duduk tenang menyimak sambil mencoret dua garis kecil di buku catatannya.`,
        },
        {
          kind: 'dialogue',
          text: `"${firstName}, dari tadi lo cuma nyimak sambil senyum tipis aja," celetuk Raka sambil menunjuk gelas minumannya. "Menurut lo gimana? Keburu jalan nggak bulan depan?"`,
        },
        {
          kind: 'narration',
          text: `${firstName} menaruh pulpennya pelan. Tatapannya santai, khas energi ${zodiac.western.sign} dan ${dm.metaphorId} yang nggak pernah terburu-buru membongkar kartu.`,
        },
        {
          kind: 'dialogue',
          text: `"Idenya bagus, tapi ada dua lubang yang belum kalian hitung," ujar ${firstName} kalem. "Pertama, biaya logistik minggu pertama bakal jebol kalau pakai pola kirim yang tadi kalian sebut. Kedua, belum ada satu pun dari kalian yang mau pegang laporan kas tiap Jumat malam."`,
        },
        {
          kind: 'highlight',
          text: `"Gue udah bikin kerangkanya di halaman sebelah, tapi syaratnya jelas: mulai minggu ini kita eksekusi satu bagian kecil yang pasti jadi dulu, bukan nambah lima ide baru tiap malam."`,
        },
        {
          kind: 'narration',
          text: `Satu meja langsung terdiam dua detik, lalu tertawa bareng karena sadar mereka baru saja diselamatkan oleh orang yang paling sedikit bersuara sejak awal pertemuan. Di luar, angin sore bertiup lebih tenang, dan ${firstName} kembali menyeruput minumannya sambil tersenyum puas karena sekali lagi, kejelasan selalu menang melawan kebisingan.`,
        },
      ],
    },
  };
}

function renderDynamicHeaderSvg(profile: PersonaProfile): string {
  const { bazi, numerology, zodiac } = profile;
  const dmColor = ELEMENT_COLORS[bazi.dayMaster.element].fill;
  const accent2 = '#D97706';
  const ringCount = Math.min(6, Math.max(2, (numerology.lifePath.reduced % 5) + 2));
  const lpLabel = numerology.lifePath.display;

  const rings = Array.from({ length: ringCount }, (_, i) => {
    const r = 42 + i * 22;
    const opacity = (0.85 - i * 0.13).toFixed(2);
    const dash = i % 2 === 1 ? ' stroke-dasharray="6 6"' : '';
    return `<circle cx="220" cy="160" r="${r}" fill="none" stroke="${i === 0 ? dmColor : '#38BDF8'}" stroke-width="${i === 0 ? 3 : 1.5}" stroke-opacity="${opacity}"${dash}/>`;
  }).join('\n      ');

  const elements: FiveElement[] = ['water', 'metal', 'wood', 'fire', 'earth'];
  const maxScore = Math.max(1, ...elements.map((el) => bazi.elements[el]));
  const miniBars = elements
    .map((el, idx) => {
      const score = bazi.elements[el];
      const barW = Math.max(6, Math.round((score / maxScore) * 160));
      const y = 96 + idx * 34;
      const color = ELEMENT_COLORS[el].fill;
      return `
      <text x="860" y="${y + 12}" font-family="Calibri, Carlito, sans-serif" font-size="13" font-weight="700" fill="#CBD5E1">${bazi.elementDetails[el].labelId}</text>
      <rect x="920" y="${y}" width="160" height="14" fill="#1E293B"/>
      <rect x="920" y="${y}" width="${barW}" height="14" fill="${color}"/>
      <text x="1092" y="${y + 12}" font-family="Calibri, Carlito, sans-serif" font-size="12" fill="#94A3B8">${score.toFixed(1)}</text>`;
    })
    .join('');

  return `<svg viewBox="0 0 1200 320" width="100%" role="img" aria-label="Emblem geometris cetak biru ${escapeHtml(profile.name)}">
    <rect x="0" y="0" width="1200" height="320" fill="#0F172A"/>
    <rect x="0" y="0" width="1200" height="6" fill="${dmColor}"/>
    <rect x="0" y="314" width="1200" height="6" fill="${accent2}"/>
    <line x1="440" y1="36" x2="440" y2="284" stroke="#334155" stroke-width="1"/>
    <line x1="820" y1="36" x2="820" y2="284" stroke="#334155" stroke-width="1"/>
    ${rings}
    <polygon points="220,76 292,160 220,244 148,160" fill="none" stroke="${accent2}" stroke-width="2" stroke-opacity="0.75"/>
    <circle cx="220" cy="160" r="30" fill="${dmColor}"/>
    <text x="220" y="166" text-anchor="middle" font-family="Calibri, Carlito, sans-serif" font-size="22" font-weight="700" fill="#FFFFFF">${escapeHtml(bazi.dayPillar.hanzi)}</text>
    <text x="220" y="286" text-anchor="middle" font-family="Calibri, Carlito, sans-serif" font-size="13" font-weight="700" fill="#94A3B8">LIFE PATH ${escapeHtml(lpLabel)} | ${escapeHtml(bazi.dayPillar.display.toUpperCase())}</text>

    <text x="480" y="88" font-family="Calibri, Carlito, sans-serif" font-size="14" font-weight="700" fill="#38BDF8" letter-spacing="1">DEEP PERSONA BLUEPRINT</text>
    <text x="480" y="136" font-family="Calibri, Carlito, sans-serif" font-size="38" font-weight="700" fill="#FFFFFF">${escapeHtml(profile.name)}</text>
    <text x="480" y="172" font-family="Calibri, Carlito, sans-serif" font-size="18" fill="#CBD5E1">${escapeHtml(profile.formattedBirthDate)} (${profile.age} tahun)</text>
    <line x1="480" y1="196" x2="780" y2="196" stroke="#334155" stroke-width="1"/>
    <text x="480" y="224" font-family="Calibri, Carlito, sans-serif" font-size="15" fill="#FDE68A">Day Master: ${escapeHtml(bazi.dayMaster.metaphorId)} (${escapeHtml(bazi.dayMaster.elementId)} ${escapeHtml(bazi.dayMaster.polarity)})</text>
    <text x="480" y="250" font-family="Calibri, Carlito, sans-serif" font-size="15" fill="#CBD5E1">${escapeHtml(zodiac.western.sign)} | ${escapeHtml(zodiac.chinese.display)}</text>
    <text x="480" y="276" font-family="Calibri, Carlito, sans-serif" font-size="14" fill="#94A3B8">Tahun ${escapeHtml(bazi.yearPillar.display)} | Bulan ${escapeHtml(bazi.monthPillar.display)} | Hari ${escapeHtml(bazi.dayPillar.display)}</text>

    <text x="860" y="72" font-family="Calibri, Carlito, sans-serif" font-size="14" font-weight="700" fill="#38BDF8" letter-spacing="1">LIMA ELEMEN BAZI</text>
    ${miniBars}
  </svg>`;
}

function renderElementsChartSvg(profile: PersonaProfile): string {
  const ordered: FiveElement[] = ['water', 'metal', 'wood', 'fire', 'earth'];
  const maxScore = Math.max(2.5, ...ordered.map((el) => profile.bazi.elements[el]));

  const rows = ordered
    .map((el, idx) => {
      const detail = profile.bazi.elementDetails[el];
      const yText = 65 + idx * 55;
      const yRect = 45 + idx * 55;
      const width = detail.score <= 0 ? 8 : Math.max(44, Math.round((detail.score / maxScore) * 370));
      const color = detail.score <= 0 ? '#94A3B8' : ELEMENT_COLORS[el].fill;
      const textColor = detail.score <= 0 ? '#92400E' : ELEMENT_COLORS[el].text;
      const statusText = STATUS_LABELS_ID[detail.status] ?? detail.status;
      const sourceSummary =
        detail.sources.length > 0
          ? `${statusText} (${detail.score.toFixed(1)}: ${detail.sources.slice(0, 3).join(', ')})`
          : `0 (Absen di 3 pilar utama)`;

      return `
          <text x="168" y="${yText}" text-anchor="end" font-size="13.5" font-weight="700" fill="#0F172A">${escapeHtml(ELEMENT_ROLE_LABELS[el])}</text>
          <rect x="180" y="${yRect}" width="${width}" height="28" rx="2" fill="${color}"/>
          <text x="${180 + width + 10}" y="${yText - 1}" font-size="13.5" font-weight="700" fill="${textColor}">${escapeHtml(sourceSummary)}</text>`;
    })
    .join('\n');

  return `<svg viewBox="0 0 760 340" width="100%" role="img" aria-label="Grafik keseimbangan lima elemen Bazi ${escapeHtml(profile.formattedBirthDate)}">
          <line x1="180" y1="30" x2="180" y2="295" stroke="#CBD5E1" stroke-width="1"/>
          <line x1="290" y1="30" x2="290" y2="295" stroke="#E2E8F0" stroke-width="1"/>
          <line x1="400" y1="30" x2="400" y2="295" stroke="#E2E8F0" stroke-width="1"/>
          <line x1="510" y1="30" x2="510" y2="295" stroke="#E2E8F0" stroke-width="1"/>
          <line x1="620" y1="30" x2="620" y2="295" stroke="#E2E8F0" stroke-width="1"/>
          ${rows}
        </svg>`;
}

function renderPinnacleTimelineSvg(profile: PersonaProfile): string {
  const xs = [100, 270, 440, 590];
  const nodes = profile.pinnacles.cycles
    .map((cycle: PinnacleCycle, idx: number) => {
      const cx = xs[idx] ?? 100 + idx * 160;
      const isLast = idx === 3;
      const r = cycle.isCurrent ? 28 : 22;
      const fill = cycle.isCurrent ? '#0284C7' : isLast ? '#D97706' : '#CBD5E1';
      const labelColor = cycle.isCurrent || isLast ? '#FFFFFF' : '#0F172A';
      const ageFill = cycle.isCurrent ? '#0F172A' : '#334155';
      const ageWeight = cycle.isCurrent ? '700' : '700';

      const currentCallout = cycle.isCurrent
        ? `<text x="${cx}" y="54" text-anchor="middle" font-size="13" font-weight="700" fill="#0369A1">Posisi sekarang (${profile.age} th)</text>`
        : '';

      const arch = getArchetype(cycle.pinnacle);

      return `
          <circle cx="${cx}" cy="130" r="${r}" fill="${fill}"/>
          <text x="${cx}" y="136" text-anchor="middle" font-size="${cycle.isCurrent ? 17 : 16}" font-weight="700" fill="${labelColor}">P${cycle.cycleNumber}: ${cycle.pinnacle}</text>
          ${currentCallout}
          <text x="${cx}" y="84" text-anchor="middle" font-size="13" font-weight="${ageWeight}" fill="${ageFill}">${escapeHtml(cycle.ageRangeLabel)}</text>
          <text x="${cx}" y="180" text-anchor="middle" font-size="12.5" font-weight="${cycle.isCurrent ? '700' : '400'}" fill="${cycle.isCurrent ? '#0F172A' : '#475569'}">${escapeHtml(arch.title)}</text>
          <text x="${cx}" y="200" text-anchor="middle" font-size="13" font-weight="${cycle.isCurrent ? '700' : '400'}" fill="#92400E">Tantangan: ${cycle.challenge}${cycle.isCurrent ? ' (Fokus)' : ''}</text>
          <text x="${cx}" y="220" text-anchor="middle" font-size="11.5" fill="#64748B">${escapeHtml(cycle.yearRangeLabel)}</text>`;
    })
    .join('\n');

  return `<svg viewBox="0 0 680 265" width="100%" role="img" aria-label="Timeline Pinnacle Cycles ${escapeHtml(profile.name)}">
          <line x1="40" y1="130" x2="640" y2="130" stroke="#CBD5E1" stroke-width="3"/>
          ${nodes}
        </svg>`;
}

function renderNovelSceneSvg(profile: PersonaProfile): string {
  const { bazi, zodiac } = profile;
  const dmColor = ELEMENT_COLORS[bazi.dayMaster.element].fill;
  return `<svg viewBox="0 0 960 220" width="100%" role="img" aria-label="Ilustrasi suasana cerita pendek ${escapeHtml(profile.name)}">
    <rect x="0" y="0" width="960" height="220" fill="#1E293B"/>
    <rect x="0" y="186" width="960" height="34" fill="#0B1220"/>
    <circle cx="140" cy="94" r="46" fill="${dmColor}" fill-opacity="0.28"/>
    <circle cx="140" cy="94" r="24" fill="#FDE68A"/>
    <line x1="250" y1="38" x2="250" y2="186" stroke="#334155" stroke-width="1.5"/>
    <rect x="300" y="56" width="180" height="106" fill="#0F172A" stroke="#38BDF8" stroke-width="1.5"/>
    <line x1="330" y1="88" x2="450" y2="88" stroke="#38BDF8" stroke-width="2"/>
    <line x1="330" y1="110" x2="430" y2="110" stroke="#475569" stroke-width="2"/>
    <line x1="330" y1="132" x2="410" y2="132" stroke="#D97706" stroke-width="2"/>
    <text x="530" y="88" font-family="Calibri, Carlito, sans-serif" font-size="13" font-weight="700" fill="#38BDF8" letter-spacing="1">NOVEL EPISODE</text>
    <text x="530" y="122" font-family="Calibri, Carlito, sans-serif" font-size="24" font-weight="700" fill="#FFFFFF">${escapeHtml(profile.name)}</text>
    <text x="530" y="150" font-family="Calibri, Carlito, sans-serif" font-size="14" fill="#CBD5E1">${escapeHtml(zodiac.western.sign)} | ${escapeHtml(zodiac.chinese.display)} | ${escapeHtml(bazi.dayMaster.metaphorId)}</text>
  </svg>`;
}

function renderNovelBlocks(blocks: NovelStoryBlock[]): string {
  return blocks
    .map((block) => {
      const content = formatEditorialInline(block.text);
      if (block.kind === 'dialogue') {
        return `<p class="dialogue">${content}</p>`;
      }
      if (block.kind === 'highlight') {
        return `<p><mark>${content}</mark></p>`;
      }
      return `<p>${content}</p>`;
    })
    .join('\n        ');
}

function renderPromptBox(promptText: string): string {
  return `
  <section class="col-full sec prompt-studio-box" aria-label="Prompt siap dijalankan di Antigravity">
    <div class="col-main measure">
      <div class="prompt-head">
        <div>
          <h2>Siap Dijalankan di Antigravity</h2>
          <p class="prompt-sub">Mode offline aktif. Salin prompt terstruktur di bawah ini yang sudah terisi seluruh hitungan exact Numerology, Pinnacle, Zodiac, dan Bazi untuk memperdalam cerita atau analisis di Antigravity / Gemini.</p>
        </div>
        <button type="button" class="copy-prompt-btn" onclick="copyReportPrompt(this)">Salin Prompt</button>
      </div>
      <pre id="antigravity-prompt-text" class="prompt-pre">${escapeHtml(promptText)}</pre>
    </div>
  </section>`;
}

export function renderReportHtml(
  profile: PersonaProfile,
  narrative: GeneratedNarrative | null,
  options: RenderReportOptions = { modeUsed: 'offline' },
): string {
  const modeUsed = narrative ? options.modeUsed : 'offline';
  const rawNarrative = narrative ?? buildOfflineNarrative(profile);
  const data = humanizeReportData(rawNarrative);
  const promptText = humanizeProse(options.promptText ?? buildImprovedPrompt(profile));

  const { numerology, bazi, zodiac, pinnacles } = profile;
  const currentCycle =
    pinnacles.cycles[pinnacles.currentCycleIndex] ?? pinnacles.cycles[0];

  const karmicLessonsDisplay =
    numerology.karmicLessons.length > 0
      ? numerology.karmicLessons.join(' & ')
      : 'Lengkap (1-9)';

  const letterBreakdownFormula = numerology.letterBreakdown
    .map((item) => `${item.letter}(${item.value})`)
    .join('+');

  const vowelBreakdown = numerology.letterBreakdown
    .filter((item) => item.isVowel)
    .map((item) => `${item.letter}(${item.value})`)
    .join('+');

  const consonantBreakdown = numerology.letterBreakdown
    .filter((item) => !item.isVowel)
    .map((item) => `${item.letter}(${item.value})`)
    .join('+');

  const promptSection = modeUsed === 'offline' ? renderPromptBox(promptText) : '';

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Bedah Total ${escapeHtml(profile.name)}: ${escapeHtml(profile.formattedBirthDate)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Carlito:ital,wght@0,400;0,700;1,400;1,700&display=swap" rel="stylesheet">
<style>
:root {
  --paper: #F4F7F9;
  --ink: #0F172A;
  --ink2: #334155;
  --mute: #475569;
  --hair: #CBD5E1;
  --accent: #0284C7;
  --accent-text: #0369A1;
  --accent-2: #D97706;
  --accent-2-text: #92400E;
  --hl: #FDE68A;
  --hl-blue: #BAE6FD;
}

* { box-sizing: border-box; }

html {
  background: var(--paper);
  color: var(--ink);
  font-family: 'Calibri', 'Carlito', 'Segoe UI', sans-serif;
  font-size: 17px;
  line-height: 1.65;
  -webkit-font-smoothing: antialiased;
}

body {
  margin: 0;
  padding: 56px clamp(24px, 9vw, 112px) 96px;
}

.page {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  column-gap: 24px;
}

.col-full { grid-column: 1 / -1; }
.col-main { grid-column: 1 / 10; }
.col-wide { grid-column: 1 / 12; }
.col-left { grid-column: 1 / 5; }
.col-right { grid-column: 5 / -1; }

@media (max-width: 900px) {
  .col-main, .col-wide, .col-left, .col-right { grid-column: 1 / -1; }
}

.measure { max-width: 68ch; }

h1 {
  font-family: 'Calibri', 'Carlito', sans-serif;
  font-size: clamp(40px, 5.5vw, 72px);
  font-weight: 700;
  line-height: 1.08;
  letter-spacing: -0.02em;
  margin: 0 0 20px;
  text-wrap: balance;
  color: var(--ink);
}

h2 {
  font-family: 'Calibri', 'Carlito', sans-serif;
  font-size: clamp(27px, 3vw, 38px);
  font-weight: 700;
  line-height: 1.18;
  letter-spacing: -0.015em;
  margin: 0 0 18px;
  color: var(--ink);
}

h3 {
  font-family: 'Calibri', 'Carlito', sans-serif;
  font-size: 21px;
  font-weight: 700;
  line-height: 1.3;
  margin: 24px 0 8px;
  color: var(--accent-text);
}

p {
  margin: 0 0 16px;
  color: var(--ink2);
}

p.deck {
  font-size: clamp(19px, 2vw, 22.5px);
  line-height: 1.5;
  color: var(--ink);
  margin: 0 0 32px;
  max-width: 64ch;
}

mark {
  background: var(--hl);
  color: var(--ink);
  padding: 1px 5px;
  border-radius: 0;
  font-weight: 700;
}

.hl-blue {
  background: var(--hl-blue);
  color: #0C4A6E;
  padding: 1px 5px;
  border-radius: 0;
  font-weight: 700;
}

.sec {
  margin-top: 80px;
  padding-top: 36px;
  border-top: 1px solid var(--hair);
}

.hero-wrap {
  margin: 0 0 40px;
}

.img-wrap {
  width: 100%;
  border-radius: 0;
  overflow: hidden;
  display: block;
}

.img-wrap svg {
  width: 100%;
  height: auto;
  display: block;
}

figure {
  margin: 34px 0 42px;
}

figure .fig-title {
  font-size: 20px;
  font-weight: 700;
  color: var(--ink);
  margin: 0 0 12px;
  line-height: 1.3;
}

figcaption {
  font-size: 13.5px;
  color: var(--mute);
  margin-top: 10px;
  line-height: 1.45;
}

.emphasis-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 24px;
  padding: 28px 0;
  border-top: 2px solid var(--ink);
  border-bottom: 1px solid var(--hair);
  margin: 20px 0 44px;
}

@media (max-width: 760px) {
  .emphasis-row { grid-template-columns: repeat(2, 1fr); }
}

.stat-num {
  font-size: clamp(32px, 3.8vw, 50px);
  font-weight: 700;
  line-height: 1.05;
  color: var(--accent-text);
  margin-bottom: 6px;
}

.stat-label {
  font-size: 15px;
  font-weight: 700;
  color: var(--ink);
}

.stat-sub {
  font-size: 14px;
  color: var(--mute);
  margin-top: 2px;
}

.two-col {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 36px;
  margin-top: 16px;
}

.three-col {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 28px;
  margin-top: 16px;
}

@media (max-width: 820px) {
  .two-col, .three-col { grid-template-columns: 1fr; gap: 20px; }
}

.col-item {
  border-top: 1px solid var(--hair);
  padding-top: 16px;
}

.col-item h3 {
  margin-top: 0;
}

table {
  width: 100%;
  border-collapse: collapse;
  margin: 24px 0 36px;
  font-size: 15.5px;
}

th {
  text-align: left;
  font-weight: 700;
  color: var(--ink);
  padding: 12px 14px 12px 0;
  border-bottom: 2px solid var(--ink);
  white-space: nowrap;
}

td {
  padding: 13px 14px 13px 0;
  border-bottom: 1px solid var(--hair);
  color: var(--ink2);
  vertical-align: top;
}

td.num {
  font-weight: 700;
  color: var(--accent-text);
  white-space: nowrap;
}

blockquote.pull {
  margin: 44px 0;
  padding: 20px 0 20px 28px;
  border-left: 4px solid var(--accent);
  font-size: clamp(22px, 2.4vw, 29px);
  line-height: 1.38;
  font-style: italic;
  color: var(--ink);
  max-width: 50ch;
}

ul.clean {
  margin: 12px 0 20px;
  padding-left: 20px;
}

ul.clean li {
  margin-bottom: 10px;
  color: var(--ink2);
}

ul.clean li strong {
  color: var(--ink);
}

.novel-band {
  grid-column: 1 / -1;
  margin: 80px calc(-1 * clamp(24px, 9vw, 112px)) 0;
  padding: 72px clamp(24px, 9vw, 112px) 80px;
  background: #0F172A;
  color: #F1F5F9;
}

.novel-band h2 {
  color: #FFFFFF;
}

.novel-band p {
  color: #CBD5E1;
  max-width: 66ch;
}

.novel-band p.dialogue {
  color: #FFFFFF;
  padding-left: 18px;
  border-left: 2px solid #38BDF8;
}

.novel-band mark {
  background: #38BDF8;
  color: #0F172A;
}

.novel-band .fig-title {
  color: #FFFFFF;
}

.novel-band figcaption {
  color: #94A3B8;
}

.prompt-studio-box {
  margin-top: 64px;
}

.prompt-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 16px;
}

.prompt-sub {
  font-size: 15px;
  color: var(--mute);
  margin: 0;
}

.copy-prompt-btn {
  background: var(--ink);
  color: #FFFFFF;
  border: 1px solid var(--ink);
  padding: 10px 18px;
  font-family: inherit;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  min-height: 44px;
}

.copy-prompt-btn:hover {
  background: var(--accent-text);
  border-color: var(--accent-text);
}

.prompt-pre {
  background: #FFFFFF;
  color: var(--ink);
  border: 1px solid var(--hair);
  border-left: 4px solid var(--accent);
  padding: 20px;
  font-family: Consolas, 'Courier New', monospace;
  font-size: 13.5px;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-word;
  margin: 0;
}

.sources-sec {
  margin-top: 64px;
  padding-top: 32px;
  border-top: 1px solid var(--hair);
}

a {
  color: var(--accent-text);
  text-decoration: underline;
  text-underline-offset: 3px;
}

a:hover {
  color: var(--ink);
}

@media print {
  body { padding: 18mm 16mm; font-size: 11pt; background: #FFFFFF; }
  .sec, .novel-band { break-inside: avoid-page; }
  figure, table, blockquote { break-inside: avoid; }
  .prompt-studio-box { display: none; }
  .novel-band {
    margin: 24pt 0 0;
    padding: 20pt;
    background: #F8FAFC !important;
    color: #0F172A !important;
    border-top: 2px solid #0F172A;
  }
  .novel-band h2, .novel-band p, .novel-band p.dialogue, .novel-band .fig-title { color: #0F172A !important; }
}
</style>
</head>
<body>
<div class="page">

  <!-- Geometric Editorial Emblem ABOVE Headline -->
  <div class="col-full hero-wrap">
    <figure style="margin: 0;">
      <div class="img-wrap">
        ${renderDynamicHeaderSvg(profile)}
      </div>
      <figcaption>${formatEditorialInline(data.emblemCaption)}</figcaption>
    </figure>
  </div>

  <header class="col-wide">
    <h1>${formatEditorialInline(data.headline)}</h1>
    <p class="deck">${formatEditorialInline(data.deck)}</p>
  </header>

  <!-- Key Metrics Strip -->
  <section class="col-full emphasis-row" aria-label="Ringkasan angka inti">
    <div>
      <div class="stat-num">${escapeHtml(numerology.lifePath.display)}</div>
      <div class="stat-label">Life Path Number</div>
      <div class="stat-sub">${escapeHtml(getArchetype(numerology.lifePath.masterNumber ?? numerology.lifePath.reduced).title)} (total ${numerology.lifePath.raw})</div>
    </div>
    <div>
      <div class="stat-num">${escapeHtml(numerology.expression.display)}</div>
      <div class="stat-label">Destiny Number</div>
      <div class="stat-sub">Nama = ${numerology.expression.raw} (${escapeHtml(getArchetype(numerology.expression.masterNumber ?? numerology.expression.reduced).title)})</div>
    </div>
    <div>
      <div class="stat-num">${escapeHtml(bazi.dayPillar.display)}</div>
      <div class="stat-label">Day Master Bazi</div>
      <div class="stat-sub">${escapeHtml(bazi.dayMaster.metaphorId)} (${escapeHtml(bazi.dayPillar.hanzi)})</div>
    </div>
    <div>
      <div class="stat-num">Fase ${currentCycle.pinnacle}</div>
      <div class="stat-label">Pinnacle saat ini (${escapeHtml(currentCycle.ageRangeLabel)})</div>
      <div class="stat-sub">Usia ${profile.age} tahun | Tantangan ${currentCycle.challenge}</div>
    </div>
  </section>

  <!-- Direct Intro -->
  <div class="col-main measure">
    ${data.introParagraphs.map((p) => `<p>${formatEditorialInline(p)}</p>`).join('\n    ')}
  </div>

  <!-- 1. Law of Vibration -->
  <section class="col-full sec">
    <div class="page" style="padding:0;">
      <div class="col-left">
        <h2>${formatEditorialInline(data.lawOfVibration.heading)}</h2>
      </div>
      <div class="col-right measure">
        <p><span class="hl-blue">Frekuensi inti: Life Path ${escapeHtml(numerology.lifePath.display)} x Expression ${escapeHtml(numerology.expression.display)}</span></p>
        ${data.lawOfVibration.paragraphs.map((p) => `<p>${formatEditorialInline(p)}</p>`).join('\n        ')}
      </div>
    </div>
  </section>

  <!-- 2. Life Path & Birthday Number -->
  <section class="col-full sec">
    <div class="page" style="padding:0;">
      <div class="col-left">
        <h2>${formatEditorialInline(data.lifePathAndBirthday.heading)}</h2>
      </div>
      <div class="col-right measure">
        ${data.lifePathAndBirthday.paragraphs.map((p) => `<p>${formatEditorialInline(p)}</p>`).join('\n        ')}
      </div>
    </div>
  </section>

  <!-- 3. Numerology Lengkap -->
  <section class="col-full sec">
    <div class="col-main measure">
      <h2>${formatEditorialInline(data.numerologyTable.heading)}</h2>
      <p>${formatEditorialInline(data.numerologyTable.intro)}</p>
    </div>

    <div class="col-wide">
      <table>
        <thead>
          <tr>
            <th>Komponen Numerology</th>
            <th>Angka</th>
            <th>Makna jujur buat lo</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>Expression / Destiny</strong><br><span style="color:var(--mute);font-size:14px;">Huruf: ${escapeHtml(letterBreakdownFormula)} = ${numerology.expression.raw}</span></td>
            <td class="num">${escapeHtml(numerology.expression.display)}</td>
            <td>${formatEditorialInline(data.numerologyTable.insights.expression)}</td>
          </tr>
          <tr>
            <td><strong>Soul Urge (Keinginan hati)</strong><br><span style="color:var(--mute);font-size:14px;">Vokal: ${escapeHtml(vowelBreakdown || '0')} = ${numerology.soulUrge.raw}</span></td>
            <td class="num">${escapeHtml(numerology.soulUrge.display)}</td>
            <td>${formatEditorialInline(data.numerologyTable.insights.soulUrge)}</td>
          </tr>
          <tr>
            <td><strong>Personality (Kesan pertama)</strong><br><span style="color:var(--mute);font-size:14px;">Konsonan: ${escapeHtml(consonantBreakdown || '0')} = ${numerology.personality.raw}</span></td>
            <td class="num">${escapeHtml(numerology.personality.display)}</td>
            <td>${formatEditorialInline(data.numerologyTable.insights.personality)}</td>
          </tr>
          <tr>
            <td><strong>Maturity Number</strong><br><span style="color:var(--mute);font-size:14px;">Life Path (${numerology.lifePath.reduced}) + Destiny (${numerology.expression.reduced}) = ${numerology.maturity.raw}</span></td>
            <td class="num">${escapeHtml(numerology.maturity.display)}</td>
            <td>${formatEditorialInline(data.numerologyTable.insights.maturity)}</td>
          </tr>
          <tr>
            <td><strong>Karmic Lessons (Angka hilang)</strong><br><span style="color:var(--mute);font-size:14px;">Cek absensi huruf nilai 1-9</span></td>
            <td class="num">${escapeHtml(karmicLessonsDisplay)}</td>
            <td>${formatEditorialInline(data.numerologyTable.insights.karmicLessons)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>

  <!-- 4. Bazi Personal Characteristics -->
  <section class="col-full sec">
    <div class="col-main measure">
      <h2>${formatEditorialInline(data.baziAnalysis.heading)}</h2>
      <p>${formatEditorialInline(data.baziAnalysis.intro)}</p>
    </div>

    <div class="col-wide">
      <table>
        <thead>
          <tr>
            <th>Pilar</th>
            <th>Stem &amp; Branch</th>
            <th>Elemen utama</th>
            <th>Pengaruh ke karakter lo</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>Pilar Hari (Day Master)</strong></td>
            <td class="num">${escapeHtml(bazi.dayPillar.display)} (${escapeHtml(bazi.dayPillar.hanzi)})</td>
            <td>${escapeHtml(bazi.dayMaster.elementId)} ${escapeHtml(bazi.dayMaster.polarity)} di atas ${escapeHtml(bazi.dayPillar.branchAnimalId)}</td>
            <td>${formatEditorialInline(data.baziAnalysis.pillarInsights.dayPillar)}</td>
          </tr>
          <tr>
            <td><strong>Pilar Bulan (Karier &amp; Sosial)</strong></td>
            <td class="num">${escapeHtml(bazi.monthPillar.display)} (${escapeHtml(bazi.monthPillar.hanzi)})</td>
            <td>${escapeHtml(bazi.monthPillar.fullLabel)}</td>
            <td>${formatEditorialInline(data.baziAnalysis.pillarInsights.monthPillar)}</td>
          </tr>
          <tr>
            <td><strong>Pilar Tahun (Akar &amp; Publik)</strong></td>
            <td class="num">${escapeHtml(bazi.yearPillar.display)} (${escapeHtml(bazi.yearPillar.hanzi)})</td>
            <td>${escapeHtml(bazi.yearPillar.fullLabel)}</td>
            <td>${formatEditorialInline(data.baziAnalysis.pillarInsights.yearPillar)}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="col-wide">
      <figure>
        <div class="fig-title">${formatEditorialInline(data.baziAnalysis.elementChartTitle)}</div>
        ${renderElementsChartSvg(profile)}
        <figcaption>Distribusi Lima Elemen dari Pilar Tahun (${escapeHtml(bazi.yearPillar.display)}), Bulan (${escapeHtml(bazi.monthPillar.display)}), dan Hari (${escapeHtml(bazi.dayPillar.display)}).</figcaption>
      </figure>
    </div>

    <div class="col-main measure">
      ${data.baziAnalysis.elementSummary.map((p) => `<p>${formatEditorialInline(p)}</p>`).join('\n      ')}
    </div>
  </section>

  <!-- 5 & 6. Zodiac & Dark Side -->
  <section class="col-full sec">
    <div class="two-col">
      <div class="col-item">
        <h2>${formatEditorialInline(data.zodiacAnalysis.heading)}</h2>
        ${data.zodiacAnalysis.paragraphs.map((p) => `<p>${formatEditorialInline(p)}</p>`).join('\n        ')}
      </div>
      <div class="col-item">
        <h2>${formatEditorialInline(data.darkSide.heading)}</h2>
        <ul class="clean">
          ${data.darkSide.bullets
            .map(
              (b) =>
                `<li><strong>${escapeHtml(humanizeProse(b.title))}:</strong> ${formatEditorialInline(b.detail)}</li>`,
            )
            .join('\n          ')}
        </ul>
      </div>
    </div>
  </section>

  <!-- 7. Pinnacle Cycles -->
  <section class="col-full sec">
    <div class="col-main measure">
      <h2>${formatEditorialInline(data.pinnacleAnalysis.heading)}</h2>
      <p>${formatEditorialInline(data.pinnacleAnalysis.intro)}</p>
    </div>

    <div class="col-wide">
      <figure>
        <div class="fig-title">${formatEditorialInline(data.pinnacleAnalysis.timelineTitle)}</div>
        ${renderPinnacleTimelineSvg(profile)}
        <figcaption>Empat siklus Pinnacle dan Challenge untuk kelahiran ${escapeHtml(profile.formattedBirthDate)}.</figcaption>
      </figure>
    </div>

    <div class="col-main measure">
      <ul class="clean">
        ${data.pinnacleAnalysis.cycleInsights
          .map((insight) => `<li>${formatEditorialInline(insight)}</li>`)
          .join('\n        ')}
      </ul>
    </div>
  </section>

  <!-- 8. Vocational Leadership, Cognitive & Creative Blueprint -->
  <section class="col-full sec">
    <div class="three-col">
      <div class="col-item">
        <h2>${formatEditorialInline(data.vocationalCognitiveCreative.vocationalHeading)}</h2>
        ${data.vocationalCognitiveCreative.vocationalParagraphs.map((p) => `<p>${formatEditorialInline(p)}</p>`).join('\n        ')}
      </div>
      <div class="col-item">
        <h2>${formatEditorialInline(data.vocationalCognitiveCreative.cognitiveHeading)}</h2>
        ${data.vocationalCognitiveCreative.cognitiveParagraphs.map((p) => `<p>${formatEditorialInline(p)}</p>`).join('\n        ')}
      </div>
      <div class="col-item">
        <h2>${formatEditorialInline(data.vocationalCognitiveCreative.creativeHeading)}</h2>
        ${data.vocationalCognitiveCreative.creativeParagraphs.map((p) => `<p>${formatEditorialInline(p)}</p>`).join('\n        ')}
      </div>
    </div>
  </section>

  <!-- 9. Healthiness, Sports & Eats -->
  <section class="col-full sec">
    <div class="col-main measure">
      <h2>${formatEditorialInline(data.healthSportsEats.heading)}</h2>
      <p>${formatEditorialInline(data.healthSportsEats.intro)}</p>
    </div>

    <div class="col-wide">
      <table>
        <thead>
          <tr>
            <th>Aspek fisik</th>
            <th>Kondisi &amp; risiko jujur</th>
            <th>Rekomendasi praktis buat lo</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>Healthiness</strong></td>
            <td>${formatEditorialInline(data.healthSportsEats.healthiness.risk)}</td>
            <td>${formatEditorialInline(data.healthSportsEats.healthiness.recommendation)}</td>
          </tr>
          <tr>
            <td><strong>Sports</strong></td>
            <td>${formatEditorialInline(data.healthSportsEats.sports.risk)}</td>
            <td>${formatEditorialInline(data.healthSportsEats.sports.recommendation)}</td>
          </tr>
          <tr>
            <td><strong>Eats</strong></td>
            <td>${formatEditorialInline(data.healthSportsEats.eats.risk)}</td>
            <td>${formatEditorialInline(data.healthSportsEats.eats.recommendation)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>

  <!-- 10. Sense, Feeling, Love & Relationship -->
  <section class="col-full sec">
    <div class="col-main measure">
      <h2>${formatEditorialInline(data.senseFeelingLove.heading)}</h2>
    </div>
    <div class="two-col">
      <div class="col-item">
        <h3>${formatEditorialInline(data.senseFeelingLove.senseFeelingHeading)}</h3>
        <p><strong>Sense (Insting):</strong> ${formatEditorialInline(data.senseFeelingLove.senseText)}</p>
        <p><strong>Feeling (Perasaan):</strong> ${formatEditorialInline(data.senseFeelingLove.feelingText)}</p>
      </div>
      <div class="col-item">
        <h3>${formatEditorialInline(data.senseFeelingLove.loveHeading)}</h3>
        ${data.senseFeelingLove.loveParagraphs.map((p) => `<p>${formatEditorialInline(p)}</p>`).join('\n        ')}
      </div>
    </div>
  </section>

  <blockquote class="col-main pull">
    "${formatEditorialInline(data.pullquote)}"
  </blockquote>

  <!-- 11. Short Story Novel Style -->
  <section class="novel-band">
    <div class="page" style="padding:0;">
      <div class="col-main">
        <h2>${formatEditorialInline(data.novelStory.title)}</h2>
        <p style="color:#94A3B8;font-size:15px;margin-bottom:28px;">${formatEditorialInline(data.novelStory.subtitle)}</p>
      </div>

      <div class="col-wide">
        <figure style="margin-top:0;">
          <div class="img-wrap">
            ${renderNovelSceneSvg(profile)}
          </div>
          <figcaption>${formatEditorialInline(data.novelStory.sceneCaption)}</figcaption>
        </figure>
      </div>

      <div class="col-main measure">
        ${renderNovelBlocks(data.novelStory.blocks)}
      </div>
    </div>
  </section>

  ${promptSection}

  <!-- Sources -->
  <section class="col-full sources-sec">
    <h2>Referensi &amp; metode perhitungan</h2>
    <ol style="padding-left:20px;color:var(--ink2);">
      <li>Pythagorean Numerology Engine (A=1..I=9, J=1..R=9, S=1..Z=8) untuk ${escapeHtml(profile.name)} (${escapeHtml(profile.formattedBirthDate)}).</li>
      <li>Kalender Solar Bazi 3 Pilar (Lichun &amp; 12 Jieqi, Five Tigers Rule, Julian Day Number 60 Jiazi): ${escapeHtml(bazi.yearPillar.display)} / ${escapeHtml(bazi.monthPillar.display)} / ${escapeHtml(bazi.dayPillar.display)}.</li>
      <li>Western Zodiac (${escapeHtml(zodiac.western.sign)}, ${escapeHtml(zodiac.western.dateRange)}) &amp; Pinnacle Cycles (4 fase usia + Challenge numbers).</li>
    </ol>
  </section>

</div>
${
  modeUsed === 'offline'
    ? `<script>
function copyReportPrompt(btn) {
  var el = document.getElementById('antigravity-prompt-text');
  if (!el) return;
  var text = el.textContent || '';
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(function() {
      btn.textContent = 'Tersalin!';
      setTimeout(function() { btn.textContent = 'Salin Prompt'; }, 1800);
    });
  }
}
</script>`
    : ''
}
</body>
</html>`;
}
