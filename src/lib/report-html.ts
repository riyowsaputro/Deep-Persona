import { humanizeProse, humanizeReportData } from './humanizer-filter.ts';
import {
  hashPersonaSeed,
  renderHeroIllustrationDataUri,
  renderNovelIllustrationDataUri,
  selectNovelTheme,
  type NovelThemeId,
  type NovelThemeSpec,
} from './illustrations.ts';
import { normalizePersonaKey, type ReportModeUsed, type ReportTier } from './persistence.ts';
import type {
  FiveElement,
  PersonaProfile,
  PinnacleCycle,
} from './persona-engine.ts';
import type {
  GeneratedNarrative,
  NovelStoryBlock,
} from './prompt-builder.ts';

export interface ReportIllustrationsInput {
  heroDataUri?: string;
  novelDataUri?: string;
  theme?: NovelThemeSpec;
}

export interface RenderReportOptions {
  promptText?: string;
  modeUsed: ReportModeUsed;
  tier?: ReportTier;
  illustrations?: ReportIllustrationsInput;
}

interface ElementThemePalette {
  paper: string;
  ink: string;
  ink2: string;
  mute: string;
  hair: string;
  accent: string;
  accentText: string;
  accent2: string;
  accent2Text: string;
  hl: string;
  hlBlue: string;
  hlBlueText: string;
}

const DAY_MASTER_PALETTES: Record<FiveElement, ElementThemePalette> = {
  water: {
    paper: '#F4F7F9',
    ink: '#0F172A',
    ink2: '#334155',
    mute: '#475569',
    hair: '#CBD5E1',
    accent: '#0284C7',
    accentText: '#0369A1',
    accent2: '#D97706',
    accent2Text: '#92400E',
    hl: '#FDE68A',
    hlBlue: '#BAE6FD',
    hlBlueText: '#0C4A6E',
  },
  metal: {
    paper: '#F6F7F9',
    ink: '#111827',
    ink2: '#374151',
    mute: '#4B5563',
    hair: '#CBD5E1',
    accent: '#475569',
    accentText: '#334155',
    accent2: '#B45309',
    accent2Text: '#9A3412',
    hl: '#FDE68A',
    hlBlue: '#E2E8F0',
    hlBlueText: '#1E293B',
  },
  wood: {
    paper: '#F6F8F5',
    ink: '#142018',
    ink2: '#2F3E34',
    mute: '#46584C',
    hair: '#C7D3C9',
    accent: '#15803D',
    accentText: '#166534',
    accent2: '#D97706',
    accent2Text: '#92400E',
    hl: '#FEF08A',
    hlBlue: '#DCFCE7',
    hlBlueText: '#14532D',
  },
  fire: {
    paper: '#FBF7F4',
    ink: '#1F1412',
    ink2: '#44322E',
    mute: '#5C4742',
    hair: '#E2D2CA',
    accent: '#C2410C',
    accentText: '#9A3412',
    accent2: '#BE123C',
    accent2Text: '#9F1239',
    hl: '#FDE68A',
    hlBlue: '#FFEDD5',
    hlBlueText: '#7C2D12',
  },
  earth: {
    paper: '#FAF7F2',
    ink: '#1C1917',
    ink2: '#3F3A36',
    mute: '#57534E',
    hair: '#D6CFC7',
    accent: '#A16207',
    accentText: '#854D0E',
    accent2: '#0F766E',
    accent2Text: '#115E59',
    hl: '#FDE68A',
    hlBlue: '#FEF3C7',
    hlBlueText: '#713F12',
  },
};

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

interface NumberArchetypeSpec {
  title: string;
  gift: string;
  trap: string;
  role: string;
  vibrationClean: string;
  vibrationMuddy: string;
  pinnacleLesson: string;
}

const NUMBER_ARCHETYPES: Record<number, NumberArchetypeSpec> = {
  1: {
    title: 'Perintis Mandiri',
    gift: 'punya inisiatif cepat, berani memotong kebuntuan sendiri, dan tahan banting membuka jalan baru',
    trap: 'keras kepala saat dikritik, susah percaya delegasi, dan diam-diam merasa semua keputusan harus lewat meja lo dulu',
    role: 'The Autonomous Trailblazer (Penentu Arah Mandiri)',
    vibrationClean: 'kehadiran lo langsung memberi kompas di ruangan yang bingung arah; orang mengikuti karena ketegasan lo terasa nyata',
    vibrationMuddy: 'ego kemandirian berubah jadi defensif; lo menolak bantuan lalu diam-diam marah karena merasa sendirian memikul beban',
    pinnacleLesson: 'berani berdiri di depan sambil tetap memberi ruang orang lain tumbuh tanpa dikontrol tiap menit',
  },
  2: {
    title: 'Diplomat Intuitif',
    gift: 'peka membaca perubahan suasana ruangan, jago menjembatani gesekan tim, dan teliti menangkap kebutuhan orang terdekat',
    trap: 'sering mengalah demi menjaga suasana lalu menumpuk kekesalan sampai akhirnya mundur dingin tanpa penjelasan',
    role: 'The Empathetic Mediator (Pengikat Harmoni Strategis)',
    vibrationClean: 'aura lo menenangkan situasi tegang; orang datang buat berdiskusi karena merasa didengar secara utuh',
    vibrationMuddy: 'antena emosi lo penuh sampah drama sekitar, membuat lo ragu mengambil sikap tegas demi menghindari konflik',
    pinnacleLesson: 'membedakan empati sehat dari kebiasaan memikul masalah emosional orang lain',
  },
  3: {
    title: 'Komunikator Ekspresif',
    gift: 'cepat menangkap sudut pandang segar, hangat saat berbicara, dan mampu membuat gagasan rumit terdengar hidup',
    trap: 'fokus gampang pecah ke terlalu banyak proyek menarik dan kehilangan tenaga pas masuk fase teknis yang berulang',
    role: 'The Narrative Catalyst (Penggerak Ide & Cerita)',
    vibrationClean: 'kata-kata lo menyalakan semangat ruangan dan membuka pintu relasi baru hampir tanpa paksaan',
    vibrationMuddy: 'obrolan jadi tameng untuk menunda pekerjaan berat, atau emosi meledak lewat sindiran tajam',
    pinnacleLesson: 'mengunci satu karya sampai tuntas sebelum mengejar percikan ide berikutnya',
  },
  4: {
    title: 'Arsitek Sistem',
    gift: 'rapi, konsisten, bisa diandalkan saat krisis, dan mampu mengubah wacana abstrak menjadi sistem kerja yang berjalan',
    trap: 'terlalu kaku dengan aturan buatan sendiri, curiga pada perubahan mendadak, dan gampang kelelahan karena menahan semuanya sendiri',
    role: 'The Quiet System Builder (Arsitek Eksekusi Andal)',
    vibrationClean: 'orang menaruh kepercayaan besar ke lo karena janji lo selalu berujung hasil konkret dan terukur',
    vibrationMuddy: 'perfeksionisme teknis mengunci lo dalam rutinitas sempit hingga lupa melihat peluang besar di luar pagar',
    pinnacleLesson: 'membangun fondasi kokoh tanpa mengurung diri dalam jadwal kaku yang mematikan keluwesan',
  },
  5: {
    title: 'Navigator Adaptif',
    gift: 'cepat membaca arah perubahan, lincah belajar keterampilan baru, dan tetap luwes di situasi yang mendadak bergeser',
    trap: 'gampang bosan saat ritme mulai datar, tergoda ganti haluan di tengah jalan, dan kurang sabar menunggu hasil jangka panjang',
    role: 'The Agile Explorer (Navigator Perubahan Cepat)',
    vibrationClean: 'energi gerak lo membawa udara segar dan menyelamatkan tim dari kebiasaan basi',
    vibrationMuddy: 'gelisah kronis bikin lo kabur dari komitmen tepat sebelum buah kerja kerasnya sempat dipanen',
    pinnacleLesson: 'menemukan kebebasan lewat penguasaan mendalam, bukan dengan terus berpindah tempat',
  },
  6: {
    title: 'Penjaga Keseimbangan',
    gift: 'bertanggung jawab penuh, protektif ke lingkaran inti, dan punya standar mutu serta rasa estetika yang tinggi',
    trap: 'gemar menjadi penyelamat untuk urusan orang lain sampai batas waktu dan tenaga pribadi habis terpakai',
    role: 'The Grounded Steward (Penjaga Kualitas & Tim)',
    vibrationClean: 'lingkungan kerja dan rumah terasa stabil karena lo menjaga standar tanpa banyak drama',
    vibrationMuddy: 'standar tinggi berubah menjadi cerewet yang mengontrol atau rasa bersalah saat memilih istirahat',
    pinnacleLesson: 'merawat orang terdekat sambil membiarkan mereka belajar dari konsekuensi pilihannya sendiri',
  },
  7: {
    title: 'Analis Kedalaman',
    gift: 'pikiran tajam, tekun membedah akar persoalan, tahan terhadap pencitraan kosong, dan jeli melihat celah data',
    trap: 'overthinking berkepanjangan, terlalu menutup pintu batin, dan menunda eksekusi karena menunggu kepastian mutlak',
    role: 'The Deep Investigator (Detektif Pola & Strategi)',
    vibrationClean: 'ketenangan berpikir lo memotong kebisingan dan menghasilkan analisis yang langsung kena sasaran',
    vibrationMuddy: 'keraguan dingin membuat lo sinis pada niat orang lain dan terisolasi di dalam menara pikiran sendiri',
    pinnacleLesson: 'membawa hasil riset tajam keluar ke dunia nyata walau risikonya tidak pernah nol',
  },
  8: {
    title: 'Eksekutor Skala Besar',
    gift: 'berorientasi hasil nyata, paham nilai daya ungkit, dan punya nyali menghadapi tekanan finansial maupun tanggung jawab besar',
    trap: 'terlalu keras menilai harga diri dari pencapaian luar dan sulit benar-benar mematikan mode kerja',
    role: 'The Pragmatic Commander (Pengendali Skala & Aset)',
    vibrationClean: 'otoritas alami lo terasa kuat dan adil, menarik peluang bisnis serta mitra berkaliber tinggi',
    vibrationMuddy: 'ambisi berubah jadi keras hati atau perhitungan untung-rugi yang menggerus kehangatan relasi',
    pinnacleLesson: 'mengelola kuasa dan uang sebagai alat dampak jangka panjang, bukan pelarian rasa tidak aman',
  },
  9: {
    title: 'Visioner Berdampak Luas',
    gift: 'berpandangan luas lintas ego, mampu merangkul gambaran besar, dan mudah menarik dukungan untuk misi bermakna',
    trap: 'terlalu sabar memaklumi orang yang jelas-jelas merugikan, atau enggan melepas bab lama yang sudah selesai',
    role: 'The Big-Picture Humanist (Visioner Lintas Batas)',
    vibrationClean: 'kebesaran hati dan wawasan luas lo membuat orang merasa diajak naik kelas bersama',
    vibrationMuddy: 'kecewa berat pada realitas yang lambat berubah, lalu menarik diri ke idealisme pahit',
    pinnacleLesson: 'melepas hal-hal receh yang sudah kedaluwarsa agar kapasitas besar lo bisa dipakai penuh',
  },
  11: {
    title: 'Master Intuitive',
    gift: 'antena intuisi sangat tajam, sering menangkap sinyal sebelum bukti tertulis muncul, dan cepat membaca motif tersembunyi',
    trap: 'kelelahan saraf akibat menyerap ketegangan sekitar tanpa saringan, lalu bimbang antara visi besar dan keraguan diri',
    role: 'The Intuitive Strategist (Radar Tajam di Balik Layar)',
    vibrationClean: 'lo menjadi menara pemancar yang jernih; solusi lo terasa tepat waktu seakan sudah melihat tiga langkah ke depan',
    vibrationMuddy: 'overthinking dan sikap pasif-agresif muncul saat lo terus memendam hal yang seharusnya diucapkan tegas',
    pinnacleLesson: 'mempercayai kilatan intuisi lalu menguncinya dengan langkah teknis yang membumi',
  },
  22: {
    title: 'Master Builder',
    gift: 'mampu menyambungkan visi berskala besar dengan eksekusi teknis yang terstruktur sampai berwujud nyata',
    trap: 'standar terlalu berat di kepala membuat langkah pertama terasa menakutkan hingga proyek besar mandek di draf',
    role: 'The Master Architect (Pembangun Infrastruktur Nyata)',
    vibrationClean: 'lo sanggup mengubah gagasan raksasa menjadi lembaga, produk, atau sistem yang bertahan lama',
    vibrationMuddy: 'beban ekspektasi diri bikin lo kaku, cemas gagal, dan gampang menyalahkan ketidaksempurnaan tim',
    pinnacleLesson: 'memulai bangunan besar dari bata pertama yang sederhana tanpa menunggu kondisi ideal',
  },
  33: {
    title: 'Master Mentor',
    gift: 'daya empati dan bimbingan sangat kuat, mampu mengangkat mutu orang di sekitar lewat keteladanan langsung',
    trap: 'memikul krisis emosional banyak orang sekaligus sambil mengabaikan sinyal lelah tubuh sendiri',
    role: 'The Catalytic Mentor (Pembimbing Berdaya Ubah)',
    vibrationClean: 'kehadiran lo mendorong orang di sekitar bertindak lebih jujur, berani, dan bertanggung jawab',
    vibrationMuddy: 'peran penolong berubah menjadi kelelahan batin karena lupa memasang pagar batas pribadi',
    pinnacleLesson: 'mengajar lewat contoh yang sehat dan tahu kapan harus membiarkan orang lain berdiri sendiri',
  },
};

interface StemTraitSpec {
  coreNature: string;
  pressureHabit: string;
  cognitiveStyle: string;
  creativeSpark: string;
  relationalPulse: string;
}

const STEM_TRAITS: Record<string, StemTraitSpec> = {
  Jia: {
    coreNature: 'seperti pohon besar yang butuh tumbuh lurus ke atas, berprinsip kuat, dan enggan membungkuk hanya demi menyenangkan suasana',
    pressureHabit: 'saat ditekan habis-habisan, lo lebih memilih bertahan kaku di tempat daripada berkompromi setengah hati',
    cognitiveStyle: 'berpikir linear dari akar ke cabang: lo selalu mencari prinsip utama sebelum setuju pada detail teknis',
    creativeSpark: 'ide muncul saat lo melihat ruang tumbuh jangka panjang atau proyek yang masih liar untuk ditata',
    relationalPulse: 'setia dan protektif sebagai tempat berteduh, meski kadang lambat menangkap kode emosi yang halus',
  },
  Yi: {
    coreNature: 'seperti tanaman rambat yang lentur dan cerdik mencari celah cahaya, tampak lembut namun akarnya mencengkeram kuat',
    pressureHabit: 'saat ruang gerak ditutup, lo jarang menabrak tembok frontal; lo memutar haluan dan menang lewat kesabaran panjang',
    cognitiveStyle: 'asosiatif dan diplomatis: lo membaca hubungan antarorang dan jalur alternatif yang luput dari pemain kaku',
    creativeSpark: 'ide terbaik muncul ketika lo memadukan dua referensi berbeda menjadi format baru yang luwes',
    relationalPulse: 'perhatian pada detail kecil dan suasana hati pasangan, tapi bisa lihai menghindar saat merasa terpojok',
  },
  Bing: {
    coreNature: 'seperti matahari siang yang hangat, terbuka, cepat menyalakan semangat ruangan, dan susah menyembunyikan isi hati terlalu lama',
    pressureHabit: 'ketika lelah atau diremehkan, cahaya hangat itu berubah cepat menjadi ketidaksabaran dan ledakan emosi sesaat',
    cognitiveStyle: 'melihat gambaran besar dengan cepat; lo menangkap inti masalah dalam hitungan menit walau detail kecil kadang terlewat',
    creativeSpark: 'gagasan paling terang lahir saat berdiskusi hidup dengan orang yang setara energinya atau di bawah cahaya pagi',
    relationalPulse: 'murah hati dan langsung terasa hangat, namun mudah tersinggung kalau ketulusan lo dibalas sikap dingin',
  },
  Ding: {
    coreNature: 'seperti api lilin atau lentera malam: ukurannya terfokus, hangatnya terasa intim, dan cahayanya paling jelas di situasi gelap',
    pressureHabit: 'bisa menghabiskan energi dalam diam karena terus menyalakan api untuk urusan orang lain sampai sumbu diri menipis',
    cognitiveStyle: 'fokus tajam pada satu titik; lo sanggup membedah detail halus dan suasana batin yang gagal ditangkap orang berisik',
    creativeSpark: 'kreativitas menyala di jam hening malam ketika gangguan luar mereda dan fokus lo mengumpul di satu meja',
    relationalPulse: 'hangat ke lingkaran pilihan yang kecil dan sangat peka pada perubahan niat orang di sekitar',
  },
  Wu: {
    coreNature: 'seperti gunung batu yang tenang dan stabil: tidak mudah goyah oleh gosip sesaat dan membuat tim merasa punya pijakan',
    pressureHabit: 'saat terlalu banyak perubahan mendadak, lo cenderung mengunci posisi dan lambat merespons peluang baru',
    cognitiveStyle: 'realistis, menimbang daya tahan jangka panjang, dan tidak mudah silau oleh janji manis tanpa bukti pondasi',
    creativeSpark: 'ide matang muncul saat lo merapikan kekacauan menjadi struktur yang bisa dipakai berulang kali',
    relationalPulse: 'loyal luar biasa dan tidak suka drama murahan, walau kadang terlalu pelit mengungkapkan isi hati lewat kata',
  },
  Ji: {
    coreNature: 'seperti tanah subur yang menampung benih ide dan orang dari berbagai latar, sabar merawat proses sampai berbuah',
    pressureHabit: 'kebanyakan menampung urusan orang lain sampai batas diri sendiri becek oleh kekhawatiran yang berputar',
    cognitiveStyle: 'pragmatis dan penuh pertimbangan praktis; lo memikirkan bagaimana rencana bertahan di lapangan setiap hari',
    creativeSpark: 'ide paling berguna muncul saat lo memecahkan masalah keseharian orang-orang di sekitar',
    relationalPulse: 'hangat, memelihara, dan penuh perhatian nyata, namun rawan memendam rasa kurang dihargai',
  },
  Geng: {
    coreNature: 'seperti logam tempaan yang lugas, tegas memotong basa-basi, dan menguji ketahanan diri lewat tantangan nyata',
    pressureHabit: 'kalau situasi berlarut tanpa keputusan, nada bicara lo langsung menajam dan terdengar terlalu keras bagi yang sensitif',
    cognitiveStyle: 'kritis, cepat memisahkan fakta dari omong kosong, dan berani mengambil keputusan pahit saat diperlukan',
    creativeSpark: 'ide tajam muncul justru di tengah krisis yang menuntut pemotongan proses bertele-tele',
    relationalPulse: 'berkomitmen lewat pembelaan nyata, meski perlu belajar melunakkan cara mengoreksi orang tercinta',
  },
  Xin: {
    coreNature: 'seperti permata terasah: punya standar tinggi, peka pada keindahan maupun cacat detail, dan menjaga harga diri dengan rapi',
    pressureHabit: 'kritik dalam kepala sendiri bisa lebih kejam daripada komentar siapa pun, memicu cemas terhadap kesalahan kecil',
    cognitiveStyle: 'presisi, selektif, dan cepat mendeteksi ketidaksesuaian gaya, angka, maupun motif di balik kalimat sopan',
    creativeSpark: 'karya terbaik lahir saat lo menyunting materi mentah menjadi bentuk yang jernih, ringkas, dan berkelas',
    relationalPulse: 'setia pada standar rasa yang dalam, namun mudah kecewa kalau pasangan bersikap ceroboh pada hal prinsipil',
  },
  Ren: {
    coreNature: 'seperti sungai deras atau samudra luas: pikirannya terus bergerak lintas batas, haus wawasan baru, dan tidak betah dikurung aturan sempit',
    pressureHabit: 'saat ruang gerak dicekik, arus lo menggelegak tidak sabar atau meluber ke terlalu banyak arah sekaligus',
    cognitiveStyle: 'strategis, lincah menghubungkan tren besar, dan sanggup melihat peluang jauh di luar kebiasaan lokal',
    creativeSpark: 'gagasan paling liar namun masuk akal datang saat bepergian, berpindah suasana, atau menatap cakrawala terbuka',
    relationalPulse: 'menarik dan penuh cerita segar, tetapi butuh pasangan yang tidak mengekang ruang bernapas intelektual lo',
  },
  Gui: {
    coreNature: 'seperti air embun atau hujan rintik: tampak halus dan kalem di luar, tapi pelan-pelan meresap ke setiap celah yang tidak dijaga',
    pressureHabit: 'saat kecewa berulang, lo tidak selalu berteriak; lo meresap pergi dengan senyap dan membiarkan jarak berbicara',
    cognitiveStyle: 'seperti detektif bawah air yang tenang di permukaan sementara di bawahnya memproses detail, motif, dan skenario cadangan',
    creativeSpark: 'ide paling jernih muncul saat sendirian di perjalanan malam, kamar mandi, atau ketika hujan meredam kebisingan kota',
    relationalPulse: 'perhatian pada hal-hal tak terucap, namun sering menuntut pasangan peka tanpa berani mengucapkannya lebih dulu',
  },
};

interface WesternTraitSpec {
  mask: string;
  shadow: string;
  loveHabit: string;
}

const WESTERN_TRAITS: Record<string, WesternTraitSpec> = {
  Capricorn: {
    mask: 'terlihat dewasa, terukur, dan hemat emosi di ruang publik',
    shadow: 'gampang menuntut diri sendiri terlalu keras dan menganggap istirahat sebagai kemewahan yang belum pantas dinikmati',
    loveHabit: 'menunjukkan sayang lewat keandalan jangka panjang daripada gombalan sesaat, tapi sering lupa menurunkan perisai lelahnya',
  },
  Aquarius: {
    mask: 'terbuka di permukaan namun menjaga jarak pengamatan yang unik dari kerumunan',
    shadow: 'bisa menjadi terlalu dingin saat logika lo berbenturan dengan kebutuhan emosional orang terdekat',
    loveHabit: 'butuh persahabatan intelektual yang setara dan ruang pribadi tanpa interogasi tiap jam',
  },
  Pisces: {
    mask: 'mudah berempati dan cepat menyerap nuansa tak terucap di ruangan',
    shadow: 'rawan mengaburkan batas antara menolong dan kabur dari kenyataan teknis yang terasa kering',
    loveHabit: 'romantis dan pemaaf berulang kali, sampai suatu hari menghilang karena energi batinnya habis total',
  },
  Aries: {
    mask: 'cepat bergerak, jujur langsung ke inti, dan pantang terlihat lembek',
    shadow: 'gampang tersulut persaingan jangka pendek dan kehabisan sabar menghadapi birokrasi lamban',
    loveHabit: 'mencintai dengan terang-terangan dan penuh inisiatif, asal tidak dikekang oleh sikap pasif-agresif',
  },
  Taurus: {
    mask: 'tenang, kokoh, dan punya selera tinggi pada kenyamanan nyata',
    shadow: 'keras kepala mempertahankan kebiasaan lama meski situasinya jelas sudah berubah',
    loveHabit: 'setia dan konsisten merawat kebersamaan lewat tindakan fisik, namun butuh waktu lama untuk benar-benar percaya',
  },
  Gemini: {
    mask: 'cepat nyambung di berbagai lingkaran obrolan dengan humor dan rasa ingin tahu tinggi',
    shadow: 'pikiran gampang melompat ke banyak tab terbuka sehingga komitmen mendalam terasa mengikat',
    loveHabit: 'jatuh cinta pada percakapan yang hidup dan pikiran yang gesit, cepat layu jika hubungan berubah menjadi monolog hambar',
  },
  Cancer: {
    mask: 'hangat dan penuh kepedulian pada orang yang sudah masuk lingkaran rumah',
    shadow: 'ingatan emosional yang panjang bikin lo susah melepas luka lama dan kadang menguji kesetiaan lewat diam',
    loveHabit: 'protektif dan rela berkorban untuk rasa aman keluarga, asal kepekaannya tidak dianggap remeh',
  },
  Leo: {
    mask: 'berani mengambil ruang, hangat, dan punya daya tarik alami saat memimpin',
    shadow: 'gampang terluka diam-diam bila kontribusi lo tidak diakui atau dikritik di depan umum',
    loveHabit: 'royal, setia, dan bangga membela pasangan, menuntut ketulusan penuh tanpa permainan tarik-ulur murah',
  },
  Virgo: {
    mask: 'rapi, teliti, dan langsung melihat celah perbaikan sebelum orang lain sadar ada masalah',
    shadow: 'suara pengkritik internal yang cerewet membuat lo jarang puas dengan pencapaian sendiri',
    loveHabit: 'menyatakan cinta lewat merapikan hidup pasangan, tapi harus belajar menerima ketidaksempurnaan manusiawi',
  },
  Libra: {
    mask: 'halus, menawan, dan piawai menjaga keseimbangan di antara kubu yang berbeda',
    shadow: 'kebiasaan menimbang semua sisi terlalu lama membuat keputusan penting sering tertunda',
    loveHabit: 'mendambakan kemitraan yang adil dan indah, tetapi rawan menghindari obrolan sulit demi menjaga kedamaian semu',
  },
  Scorpio: {
    mask: 'kalem, tertutup, dan menyimpan radar tajam terhadap motif asli orang lain',
    shadow: 'ingatan tajam pada pengkhianatan membuat lo sanggup melakukan silent cut-off tanpa memberi kesempatan kedua',
    loveHabit: 'loyal sampai ke tulang bila sudah percaya penuh, namun posesif halus dan benci setengah-setengah',
  },
  Sagittarius: {
    mask: 'optimis, jujur ceplas-ceplos, dan selalu mencari horizon pengalaman lebih luas',
    shadow: 'janji terlalu besar di awal lalu gelisah saat eksekusi menuntut rutinitas sempit',
    loveHabit: 'butuh pasangan yang siap bertumbuh dan tertawa bersama tanpa drama posesif yang mencekik',
  },
};

interface ChineseTraitSpec {
  socialStyle: string;
  defense: string;
}

const CHINESE_TRAITS: Record<string, ChineseTraitSpec> = {
  Rat: {
    socialStyle: 'cepat membaca peluang kecil dan cermat menyimpan cadangan di balik obrolan santai',
    defense: 'saat merasa terancam, lo mengamankan aset dan informasi lebih dulu sebelum membalas',
  },
  Ox: {
    socialStyle: 'tenang, tahan banting, dan tidak suka banyak gaya sebelum hasil kerjanya berdiri tegak',
    defense: 'bila didesak seenaknya, lo mengunci kaki dan hampir mustahil digeser seinci pun',
  },
  Tiger: {
    socialStyle: 'karismatik, berani pasang badan, dan tidak nyaman tunduk pada aturan yang tidak masuk akal',
    defense: 'reaksi pertama saat kehormatan diinjak adalah melawan langsung daripada memendam basa-basi',
  },
  Rabbit: {
    socialStyle: 'diplomatis, manis, halus dalam memilih kata, dan membuat lawan bicara merasa aman',
    defense: 'membenci keributan terbuka, jadi lo lebih sering menyiapkan jalur keluar diam-diam tiga langkah lebih awal',
  },
  Dragon: {
    socialStyle: 'berwibawa, berambisi besar, dan sulit puas bermain di target yang terlalu kecil',
    defense: 'menolak diremehkan; saat kepercayaan diri lo terusik, standar tuntutan lo naik berlipat ganda',
  },
  Snake: {
    socialStyle: 'mengamati dengan tenang, berbicara hemat, dan jarang membocorkan kartu utama terlalu cepat',
    defense: 'menunggu waktu paling tepat dengan sabar lalu memotong akar masalah dalam satu langkah akurat',
  },
  Horse: {
    socialStyle: 'energetik, ekspresif, cepat akrab, dan butuh ruang gerak yang terasa hidup',
    defense: 'kalau merasa dikurung atau dikendalikan sepihak, lo langsung menarik diri dan lari ke arena baru',
  },
  Goat: {
    socialStyle: 'halus rasa estetikanya, empatik, dan terlihat mudah menyesuaikan diri di kelompok',
    defense: 'di balik sikap lembutnya, lo punya sikap keras untuk menolak hal yang melukai nurani',
  },
  Monkey: {
    socialStyle: 'cerdik, jenaka, cepat memecahkan teka-teki rumit dengan cara yang tidak terduga',
    defense: 'mengalihkan ketegangan lewat kecerdikan kata sebelum orang sadar posisi aslinya sudah berubah',
  },
  Rooster: {
    socialStyle: 'rapi, jeli pada detail teknis, dan berani menyampaikan kebenaran yang tidak populer',
    defense: 'memakai ketepatan data dan ketajaman argumen untuk membungkam lawan yang asal bunyi',
  },
  Dog: {
    socialStyle: 'setia pada prinsip keadilan, protektif ke teman dekat, dan peka mendeteksi kepalsuan',
    defense: 'kewaspadaan tinggi bikin lo lama membuka pintu penuh ke orang baru yang baru dikenal',
  },
  Pig: {
    socialStyle: 'tulus, dermawan, suka menikmati hidup, dan membuat orang betah duduk lama mengobrol',
    defense: 'terlalu sering memaklumi niat buruk orang lain hingga akhirnya meledak kecewa setelah batas sabar habis',
  },
};

const CHALLENGE_GUIDES: Record<number, string> = {
  0: 'Tantangan 0 menuntut kedewasaan penuh sejak dini: hampir semua hal besar terasa mungkin sekaligus rawan dijalani tanpa pagar tegas',
  1: 'Tantangan 1 menguji keberanian berdiri di atas keputusan sendiri tanpa bergantung pada restu orang lain',
  2: 'Tantangan 2 menguji kepekaan batas: berhenti terlalu gampang baper atau mengalah demi pengakuan semu',
  3: 'Tantangan 3 menguji keberanian menyuarakan isi kepala secara jujur daripada menahannya jadi sindiran',
  4: 'Tantangan 4 menguji ketekunan membangun rutinitas nyata tanpa menyerah saat pekerjaan terasa membosankan',
  5: 'Tantangan 5 menguji fokus: menahan dorongan kabur atau ganti arah setiap kali rutinitas mulai terasa menekan',
  6: 'Tantangan 6 menguji keseimbangan tanggung jawab: merawat keluarga atau tim tanpa berubah jadi pengontrol cemas',
  7: 'Tantangan 7 menguji kepercayaan diri pada analisis pribadi agar tidak tenggelam dalam keraguan dingin',
  8: 'Tantangan 8 menguji relasi dengan uang, kuasa, dan pencapaian agar tidak mengukur nilai diri dari angka semata',
};

const ELEMENT_BODY_GUIDE: Record<
  FiveElement,
  { organ: string; excessRisk: string; deficitFix: string; sport: string; food: string }
> = {
  water: {
    organ: 'sistem saraf, kualitas tidur, dan punggung bawah atau ginjal',
    excessRisk: 'kepala berputar terus sampai larut malam dan stamina turun diam-diam',
    deficitFix: 'hidrasi air hangat teratur, jeda hening tanpa layar, dan latihan napas dalam',
    sport: 'renang ritmis, jalan cepat di ruang terbuka, atau latihan mobilitas terarah',
    food: 'kuah kaldu hangat, jahe, kunyit, serta membatasi minuman serba es saat perut kosong',
  },
  metal: {
    organ: 'pernapasan, sinus, kulit, dan ketegangan bahu serta leher',
    excessRisk: 'perfeksionisme dingin yang membuat dada terasa sesak saat rencana meleset',
    deficitFix: 'bangun struktur harian tertulis dan latihan pernapasan pagi di udara segar',
    sport: 'lari jarak menengah berirama, bersepeda stabil, atau latihan beban terukur',
    food: 'pir hangat, sup bening, rempah ringan, dan mengurangi gorengan larut malam',
  },
  wood: {
    organ: 'hati, ketegangan otot leher, dan mata yang cepat lelah menatap layar',
    excessRisk: 'frustrasi terpendam ketika ruang gerak atau ide lo terasa dibatasi',
    deficitFix: 'salurkan ide ke catatan visual atau proyek kecil yang memberi rasa bergerak',
    sport: 'hiking alam, bulu tangkis, atau peregangan dinamis setiap pagi',
    food: 'sayuran hijau tumis hangat, protein bersih, dan membatasi kafein berlebih',
  },
  fire: {
    organ: 'jantung, tekanan darah, dan ritme emosi yang naik turun cepat',
    excessRisk: 'gampang terbakar semangat di awal lalu kehabisan bahan bakar mendadak',
    deficitFix: 'cari paparan sinar matahari pagi dan ruang sosial kecil yang menghangatkan',
    sport: 'latihan interval terukur, futsal santai, atau olahraga beregu ringan',
    food: 'makanan hangat berbumbu seimbang, kurangi gula cepat serap dan kebiasaan begadang',
  },
  earth: {
    organ: 'pencernaan, lambung, dan kestabilan energi sepanjang sore',
    excessRisk: 'perut kembung dan lesu kalau jam makan berantakan saat tenggelam dalam kerja',
    deficitFix: 'patok jam makan tetap, jadwal tidur konsisten, dan batas tutup laptop yang tegas',
    sport: 'latihan kekuatan inti, jalan kaki rutin 30 menit, atau latihan stabilitas tubuh',
    food: 'karbohidrat kompleks hangat, ubi, oat, dan hindari menunda makan malam',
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

function getArchetype(num: number): NumberArchetypeSpec {
  return NUMBER_ARCHETYPES[num] ?? NUMBER_ARCHETYPES[((num - 1) % 9) + 1] ?? NUMBER_ARCHETYPES[4];
}

function buildNovelStoryForTheme(
  profile: PersonaProfile,
  theme: NovelThemeSpec,
): GeneratedNarrative['novelStory'] {
  const firstName = profile.name.split(/\s+/)[0] || profile.name;
  const { bazi, zodiac, numerology, pinnacles } = profile;
  const currentCycle = pinnacles.cycles[pinnacles.currentCycleIndex] ?? pinnacles.cycles[0];
  const lpNum = numerology.lifePath.masterNumber ?? numerology.lifePath.reduced;
  const lpArch = getArchetype(lpNum);
  const dm = bazi.dayMaster;

  const stories: Record<NovelThemeId, GeneratedNarrative['novelStory']> = {
    'kedai-kopi-hujan': {
      title: `Cerita pendek: Catatan diam di meja sudut berembun`,
      subtitle: `${theme.label} · Terinspirasi dari cetak biru ${profile.name}`,
      sceneCaption: `${theme.settingId}: saat obrolan meja sebelah makin bising oleh wacana mentah, ${firstName} menyusun peta paling masuk akal dalam senyap.`,
      blocks: [
        {
          kind: 'narration',
          text: `Di meja pojok sebuah kedai kopi yang kacanya mulai berembun oleh hujan malam, empat teman ${firstName} berdebat panas soal rencana membuka usaha katering kantor. Ada yang sudah memilih palet warna kemasan, ada yang meributkan nama merek, sementara dapurnya saja belum disewa. ${firstName} duduk paling ujung, menyeruput teh jahe hangat sambil menulis angka kecil di buku saku.`,
        },
        {
          kind: 'dialogue',
          text: `"${firstName}, dari tadi lo cuma diam sambil senyum tipis," celetuk Dimas sambil mengetuk meja. "Menurut lo keren nggak konsep kita?"`,
        },
        {
          kind: 'narration',
          text: `${firstName} menutup pulpennya pelan. Tatapannya tenang, membawa ketajaman ${zodiac.western.sign} dan kehati-hatian ${zodiac.chinese.display} yang jarang membuka kartu sebelum hitungan matang.`,
        },
        {
          kind: 'dialogue',
          text: `"Konsepnya hidup, tapi ada dua lubang yang belum kalian hitung," ujar ${firstName} kalem. "Pertama, ongkos kirim jam sebelas siang bakal memakan untung menu utama kalian. Kedua, belum ada satu pun dari kalian yang sanggup pegang kontrol kas harian."`,
        },
        {
          kind: 'highlight',
          text: `"Gue udah bikinin kerangka jadwal dan daftar tiga pemasok di halaman sebelah, tapi syaratnya jelas: mulai Senin kita jalankan satu menu uji coba dulu, bukan menambah sepuluh ide baru sebelum tidur."`,
        },
        {
          kind: 'narration',
          text: `Satu meja mendadak sunyi tiga detik sebelum semuanya tertawa lega karena sadar baru saja diselamatkan oleh orang yang paling sedikit bersuara sejak awal. Di luar jendela, rintik hujan masih turun rata, dan ${firstName} kembali meneguk minumannya sambil merasa cukup karena kejelasan ${lpArch.title} akhirnya menang melawan kebisingan.`,
        },
      ],
    },
    'kereta-ekspres-senja': {
      title: `Cerita pendek: Gerbong empat sebelum lampu kota menyala`,
      subtitle: `${theme.label} · Terinspirasi dari cetak biru ${profile.name}`,
      sceneCaption: `${theme.settingId}: perjalanan tiga jam yang membongkar siapa yang cuma ramai di awal dan siapa yang benar-benar siap menuntaskan tujuan.`,
      blocks: [
        {
          kind: 'narration',
          text: `Matahari senja memantul di jendela lebar gerbong empat saat kereta melaju meninggalkan batas kota. Di kursi seberang, dua rekan kerja ${firstName} masih sibuk memoles slide presentasi untuk rapat besok pagi dengan nada panik. ${firstName} justru menatap hamparan sawah di luar kaca sambil menyusun ulang urutan argumen di kepala, persis watak ${dm.metaphorId}.`,
        },
        {
          kind: 'dialogue',
          text: `"Lo kok santai banget sih, ${firstName}?" tanya Nadia sambil menunjuk layar laptopnya yang penuh grafik. "Klien kita besok terkenal galak lho."`,
        },
        {
          kind: 'narration',
          text: `${firstName} memutar gelas teh hangat di meja lipat, lalu menggeser selembar catatan ringkas berisi empat pertanyaan saja.`,
        },
        {
          kind: 'dialogue',
          text: `"Mereka nggak butuh tiga puluh slide," kata ${firstName} santai. "Mereka cuma pengen tahu kenapa biaya bulan lalu bocor dan berapa hari lagi perbaikannya kelar. Sisanya cuma hiasan buat nutupin rasa gugup kita sendiri."`,
        },
        {
          kind: 'highlight',
          text: `"Buang dua puluh slide pembuka, taruh solusi dan jadwal eksekusi di halaman pertama, lalu tutup rapat tepat waktu supaya mereka ingat kejelasan kita."`,
        },
        {
          kind: 'narration',
          text: `Nadia menatap lembar ringkas itu lama sebelum menutup dua belas tab yang sejak tadi bikin kepalanya penuh. Lampu-lampu kota tujuan mulai bermunculan di kejauhan, dan ${firstName} tersenyum tipis karena kombinasi Life Path ${numerology.lifePath.display} serta Pinnacle ${currentCycle.pinnacle} kembali bekerja di saat paling genting.`,
        },
      ],
    },
    'ruang-rapat-rooftop': {
      title: `Cerita pendek: Vonis tenang di lantai tujuh belas`,
      subtitle: `${theme.label} · Terinspirasi dari cetak biru ${profile.name}`,
      sceneCaption: `${theme.settingId}: ketika semua kepala ruangan beradu ego soal strategi kuartal depan, satu kalimat tenang mengubah arah keputusan.`,
      blocks: [
        {
          kind: 'narration',
          text: `Angin sore berembus tipis di teras kaca lantai tujuh belas, membawa suara klakson dari jalan utama jauh di bawah. Di meja panjang, lima manajer proyek saling lempar istilah rumit tentang ekspansi pasar. ${firstName} menyimak dari kursi sudut, jari telunjuknya mengetuk pelan tepi buku catatan sambil membaca siapa yang bicara berdasar data dan siapa yang sekadar melindungi posisi.`,
        },
        {
          kind: 'dialogue',
          text: `"Jadi kubu lo ikut yang mana, ${firstName}?" potong Bagas yang suaranya paling dominan sejak menit pertama. "Ekspansi cepat sekarang atau nunggu kuartal tiga?"`,
        },
        {
          kind: 'narration',
          text: `Suasana meja seketika mengeras. Semua mata menoleh menunggu jawaban diplomatis, karena gaya ${zodiac.chinese.display} memang sering terlihat netral sebelum bertindak.`,
        },
        {
          kind: 'dialogue',
          text: `"Nggak keduanya," jawab ${firstName} datar tapi hangat. "Ekspansi sekarang bakal nabrak kapasitas gudang kita yang sudah 92 persen, sementara nunggu kuartal tiga bikin tim kompetitor nyolong dua klien utama."`,
        },
        {
          kind: 'highlight',
          text: `"Kita buka satu kota penyangga minggu depan pakai tim kecil yang gesit, uji dua minggu, lalu baru kunci anggaran penuh setelah angkanya terbukti hidup."`,
        },
        {
          kind: 'narration',
          text: `Bagas bersandar ke kursi dan mengangguk pelan, mengakui celah yang sedari tadi ia abaikan. Lampu kota di bawah baru saja menyala serempak, sementara ${firstName} membereskan catatannya dengan tenang karena sekali lagi, ketajaman Expression ${numerology.expression.display} bicara lebih keras daripada pidato panjang.`,
        },
      ],
    },
    'pasar-pagi-akhir-pekan': {
      title: `Cerita pendek: Negosiasi jam tujuh di lorong sarapan`,
      subtitle: `${theme.label} · Terinspirasi dari cetak biru ${profile.name}`,
      sceneCaption: `${theme.settingId}: situasi ramai di pagi hari justru menjadi panggung paling jujur untuk menguji insting praktis dan selera manusiawi.`,
      blocks: [
        {
          kind: 'narration',
          text: `Cahaya matahari pagi menyelinap miring di antara tenda kanvas pasar akhir pekan, bercampur uap soto hangat dan suara tawar-menawar pedagang buah. ${firstName} menemani sepupunya berbelanja bahan untuk acara komunitas sore nanti, meski di kepala ${firstName} sudah tergambar daftar prioritas yang jauh lebih rapi daripada daftar belanja di ponsel sepupunya.`,
        },
        {
          kind: 'dialogue',
          text: `"Eh, lihat tuh diskon alpukatnya menggiurkan banget, ambil lima kilo sekalian yuk!" seru sepupunya sambil menunjuk tumpukan keranjang.`,
        },
        {
          kind: 'narration',
          text: `${firstName} melirik sekilas tekstur kulit buah di baris paling bawah dan langsung menangkap hal yang luput dari mata tergesa-gesa.`,
        },
        {
          kind: 'dialogue',
          text: `"Setengahnya baru matang empat hari lagi, sedangkan acara kita jam empat sore nanti," ucap ${firstName} sambil tersenyum. "Mending ambil dua kilo yang pas matang di lapak ujung kiri, sisanya pakai buat beli buah potong segar."`,
        },
        {
          kind: 'highlight',
          text: `"Murah di depan tapi nggak bisa dipakai sore nanti itu bukan hemat, cuma memindahkan repotnya ke dapur."`,
        },
        {
          kind: 'narration',
          text: `Pedagang di lapak sebelah ikut mengangguk sambil tertawa kecil mendengar hitungan cepat itu. Di tengah riuhnya pasar pagi, ${firstName} berjalan santai membawa dua kantong belanja yang pas takaran, membuktikan betapa membumi perpaduan ${zodiac.western.sign} dan energi ${dm.elementId} dalam urusan sehari-hari.`,
        },
      ],
    },
    'studio-tengah-malam': {
      title: `Cerita pendek: Satu draf sebelum pukul dua pagi`,
      subtitle: `${theme.label} · Terinspirasi dari cetak biru ${profile.name}`,
      sceneCaption: `${theme.settingId}: pertempuran paling sunyi melawan perfeksionisme kepala sendiri, di mana draf 70 persen harus berani dilepas ke dunia nyata.`,
      blocks: [
        {
          kind: 'narration',
          text: `Jarum jam dinding studio hampir menyentuh pukul satu dini hari. Hanya satu lampu meja kuningan yang menyala, memantulkan bayangan papan sketsa dan cangkir kopi yang tinggal separuh. ${firstName} sudah memandangi rancangan proyek yang sama selama tiga malam berturut-turut, terus menggeser detail kecil yang sebenarnya cuma disadari oleh matanya sendiri.`,
        },
        {
          kind: 'dialogue',
          text: `"Masih lo poles lagi?" tanya pesan masuk dari mitra kerjanya, Rendi, disertai foto layar jam. "Klien sudah nunggu pratinjau pertamanya besok jam sembilan."`,
        },
        {
          kind: 'narration',
          text: `${firstName} menghela napas panjang. Di dalam dirinya, tarik-menarik antara standar tinggi ${dm.metaphorId} dan ujian Tantangan ${currentCycle.challenge} terasa sangat nyata malam itu.`,
        },
        {
          kind: 'dialogue',
          text: `"Jujur gue masih ngerasa bagian pembukanya kurang nendang sepuluh persen," balas ${firstName} lewat pesan suara pendek. "Tapi kalau gue tahan sampai pagi, yang ada malah nggak pernah keluar dari meja."`,
        },
        {
          kind: 'highlight',
          text: `"Gue kirim versi yang paling jernih sekarang. Biar dunia nyata ikut menguji, bukan terus gue tahan sendirian di dalam kepala."`,
        },
        {
          kind: 'narration',
          text: `Begitu tombol kirim ditekan, bahu ${firstName} yang sejak sore menegang mendadak turun lega. Bulan sabit di balik jendela tinggi studio tampak lebih tenang, dan malam itu ${firstName} belajar satu hal penting tentang siklus Pinnacle ${currentCycle.pinnacle}: keberanian menyelesaikan jauh lebih mahal daripada obsesi menyempurnakan tanpa batas.`,
        },
      ],
    },
    'perjalanan-darat-lintas-kota': {
      title: `Cerita pendek: Peta cadangan di rest area kilometer seratus`,
      subtitle: `${theme.label} · Terinspirasi dari cetak biru ${profile.name}`,
      sceneCaption: `${theme.settingId}: saat rute utama tersendat dan semua penumpang mulai saling menyalahkan aplikasi peta, insting pembaca pola mengambil kendali.`,
      blocks: [
        {
          kind: 'narration',
          text: `Langit fajar baru saja membiru di atas jalur lintas kota ketika rombongan mobil berhenti mendadak di rest area kilometer seratus. Di depan, antrean truk panjang menutup jalur utama hampir delapan kilometer. Dua teman di kursi belakang mulai sibuk menyalahkan siapa yang tadi telat berangkat, sementara sinyal ponsel di aplikasi peta ikut berputar lambat.`,
        },
        {
          kind: 'dialogue',
          text: `"Kacau nih, kalau nunggu di sini bisa-bisa acara keluarga di Bandung lewat semua," gerutu Arif sambil menyender ke kap mobil.`,
        },
        {
          kind: 'narration',
          text: `${firstName} membuka termos kopi hitam hangat, menyodorkan gelas kertas ke sopir, lalu membuka catatan rute alternatif yang diam-diam sudah disimpan luring semalam sebelum berangkat.`,
        },
        {
          kind: 'dialogue',
          text: `"Tenang, jalur keluar tiga ratus meter di belakang rest area nyambung ke jalan lama lewat kebun teh," ujar ${firstName} sambil menunjuk garis biru di peta cadangan. "Memang mutar dua puluh menit, tapi jalannya lancar dan nggak macet total."`,
        },
        {
          kind: 'highlight',
          text: `"Pas jalan utama macet, orang panik sibuk menyalahkan jam berangkat, padahal yang dibutuhkan cuma satu rencana cadangan yang sudah disiapkan sebelum berangkat."`,
        },
        {
          kind: 'narration',
          text: `Tiga puluh menit kemudian mobil meluncur mulus di jalan berliku yang sejuk dengan kabut tipis pegunungan di kiri kanan. Di kursi depan, ${firstName} tersenyum puas karena naluri antisipasi ${zodiac.western.sign} dan struktur angka ${numerology.expression.display} baru saja menyelamatkan jadwal satu rombongan tanpa perlu meninggikan suara.`,
        },
      ],
    },
    'sudut-toko-buku-tua': {
      title: `Cerita pendek: Dua halaman yang terlewat di lorong rak kayu`,
      subtitle: `${theme.label} · Terinspirasi dari cetak biru ${profile.name}`,
      sceneCaption: `${theme.settingId}: tempat paling pas untuk melihat bagaimana ketenangan pengamatan mengalahkan kebiasaan menebak-nebak dari sampul luar.`,
      blocks: [
        {
          kind: 'narration',
          text: `Di sudut paling belakang sebuah toko buku tua beraroma kertas lama dan kayu jati, lampu baca kuningan menyala temaram menerangi dua kursi kulit usang. ${firstName} sedang menemani seorang teman lama, Lita, yang kebingungan memilih arah karier baru sambil menumpuk lima buku pengembangan diri di pangkuannya.`,
        },
        {
          kind: 'dialogue',
          text: `"Dari lima buku ini semuanya nyuruh berani resign cepat, tapi kok dada gue malah makin sesak ya, ${firstName}?" tanya Lita jujur.`,
        },
        {
          kind: 'narration',
          text: `${firstName} tidak langsung menjawab. Energi ${dm.metaphorId} membuatnya terbiasa menyaring kepalsuan slogan manis sebelum memberi saran.`,
        },
        {
          kind: 'dialogue',
          text: `"Karena semua buku itu jualan keberanian tanpa bahas tabungan darurat dan keahlian inti lo," kata ${firstName} pelan sambil mengambil satu buku sejarah bisnis kecil dari rak tengah. "Lo nggak butuh pidato motivasi baru. Lo cuma butuh enam bulan memvalidasi klien sampingan sebelum melepas gaji tetap."`,
        },
        {
          kind: 'highlight',
          text: `"Keputusan besar yang tenang selalu lahir dari hitungan jujur di atas kertas, bukan dari rasa takut ketinggalan tren orang lain."`,
        },
        {
          kind: 'narration',
          text: `Lita menaruh kembali empat buku tebal tadi ke rak dengan senyum lega, lalu mulai mencatat rencana enam bulannya di halaman belakang buku agenda. Di sudut toko buku yang hening itu, ${firstName} kembali membuka bab bacaannya sendiri dengan perasaan utuh, persis cara ${lpArch.title} menolong orang tanpa pernah kehilangan pijakan.`,
        },
      ],
    },
  };

  return stories[theme.id] ?? stories['kedai-kopi-hujan'];
}

export function buildOfflineNarrative(
  profile: PersonaProfile,
  explicitTheme?: NovelThemeSpec,
): GeneratedNarrative {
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
  const stemTrait = STEM_TRAITS[dm.stem] ?? STEM_TRAITS.Gui;
  const westTrait = WESTERN_TRAITS[zodiac.western.sign] ?? WESTERN_TRAITS.Scorpio;
  const chineseTrait = CHINESE_TRAITS[zodiac.chinese.animal] ?? CHINESE_TRAITS.Rabbit;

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
  const challengeGuide =
    CHALLENGE_GUIDES[currentCycle.challenge] ?? CHALLENGE_GUIDES[5];

  const theme = explicitTheme ?? selectNovelTheme(profile);
  const hash = hashPersonaSeed(
    `${normalizePersonaKey(profile.name, profile.birthDate)}|${dm.stem}|${lpNum}|${zodiac.western.sign}`,
  );

  const headlineOptions = [
    `${profile.name}: ${lpInfo.title} dengan ketajaman ${dm.metaphorId}`,
    `${profile.name}: Antara kendali ${expInfo.title} dan insting ${zodiac.western.sign}`,
    `${profile.name}: Cetak biru ${dm.elementId} ${dm.polarity} di fase Pinnacle ${currentCycle.pinnacle}`,
    `${profile.name}: Topeng kalem ${zodiac.chinese.animalId} dan mesin ${lpInfo.title}`,
  ];
  const headline = headlineOptions[hash % headlineOptions.length];

  const cuspClause = zodiac.western.cuspNote
    ? ` (${zodiac.western.cuspNote.replace(/\.$/, '')})`
    : '';

  const karmicLessonText =
    numerology.karmicLessons.length > 0
      ? `Angka ${numerology.karmicLessons.join(' & ')} absen di huruf nama lo. Ini titik latihan jangka panjang: lo perlu menyalakan kualitas angka tersebut secara sadar tanpa menunggu krisis memaksa.`
      : 'Seluruh angka 1 sampai 9 hadir lengkap di susunan huruf nama lo, sehingga modal adaptasinya merata selama fokus lo tidak terpecah.';

  const karmicDebtText =
    numerology.karmicDebtSources.length > 0
      ? ` Catatan Karmic Debt ${numerology.karmicDebtSources.map((k) => `${k.number} (${k.source})`).join(', ')} meminta disiplin ekstra di kejujuran batas serta kemandirian.`
      : '';

  const introVariant = hash % 3;
  const introParagraphs =
    introVariant === 0
      ? [
          `${firstName}, jujur aja ya, orang luar gampang keliru membaca gerak-gerik lo di pertemuan pertama. Kesan **Personality ${numerology.personality.display}** (${persInfo.title}) berpadu dengan shio **${zodiac.chinese.display}** membuat lo tampak ${chineseTrait.socialStyle}, ==padahal di balik kepala lo sedang berjalan perhitungan cepat soal siapa yang bisa dipercaya dan ke mana arah ruangan ini bergerak.==`,
          `Di sisi Barat lo membawa karakter **${zodiac.western.sign}**${cuspClause} yang ${westTrait.mask}, sementara nama **${profile.name}** mengunci mesin kerja di **${numerology.expression.display}** (${expInfo.title}) dengan tarikan batin **${numerology.soulUrge.display}**. Inti Bazi **${dm.metaphorId}** (${stemTrait.coreNature}) bikin lo jarang gegabah membuka semua kartu sebelum waktu yang pas.`,
        ]
      : introVariant === 1
        ? [
            `${firstName}, dari luar ritme lo sering kelihatan lebih santai daripada isi kepala lo yang sebenarnya. Gabungan **${zodiac.western.sign}** dan **${zodiac.chinese.display}** memberi selubung sosial yang ${chineseTrait.socialStyle}, ==sementara mesin **Life Path ${numerology.lifePath.display}** terus memantau celah dan peluang yang terlewat oleh orang berisik.==`,
            `Nama **${profile.name}** memusatkan daya eksekusi pada **${numerology.expression.display}** (${expInfo.title}), berhadap-hadapan dengan keinginan batin **${numerology.soulUrge.display}** (${soulInfo.title}). Ditambah sifat dasar **${dm.metaphorId}** yang ${stemTrait.coreNature}, kontradiksi antara wajah tenang dan standar tinggi inilah yang membuat langkah lo susah ditebak.`,
          ]
        : [
            `${firstName}, kekuatan sekaligus beban terbesar lo ada di jarak antara apa yang terlihat di permukaan dan apa yang lo hitung di dalam hati. Shio **${zodiac.chinese.display}** dan kesan pertama **${numerology.personality.display}** menampilkan sikap yang terkendali, ==namun di balik itu radar **${zodiac.western.sign}** dan **${dm.metaphorId}** sedang menyusun skenario cadangan.==`,
            `Saat nama **${profile.name}** menarik lo ke jalur **${numerology.expression.display}** (${expInfo.title}) sementara batin lo menuntut kepuasan **${numerology.soulUrge.display}**, lo kerap berdiri di tengah: terlalu sadar untuk ikut arus sembarangan, tapi juga ${stemTrait.pressureHabit}.`,
          ];

  const pullquoteOptions = [
    `Kepekaan membaca situasi dan ketajaman ${dm.elementId} itu kompas buat melangkah jauh, ${firstName}, supaya lo berhenti mengorbankan tenaga sendiri demi rasa sungkan yang tidak dibalas setara.`,
    `Standar tinggi lo di ${expInfo.title} adalah senjata utama, ${firstName}, selama lo berani menaruh draf nyata ke meja lebih cepat daripada rasa takut terlihat belum sempurna.`,
    `Di fase Pinnacle ${currentCycle.pinnacle} usia ${profile.age} tahun ini, ${firstName}, ketenangan paling mahal lahir saat lo berani menutup pintu pada kebisingan yang menguras fokus.`,
  ];

  return {
    headline,
    deck: `Bedah jujur cetak biru energi lahir ==${profile.formattedBirthDate}== dan vibrasi nama **${profile.name}**: dari Law of Vibration ${numerology.lifePath.display}, Bazi ${bazi.dayPillar.display}, sisi gelap yang jarang diucap, sampai cerita pendek bertema ${theme.label}.`,
    emblemCaption: `Simbolisme 16:9 ${profile.formattedBirthDate}: ${dm.metaphorId} bertemu shio ${zodiac.chinese.display} dan konstelasi ${zodiac.western.sign}.`,
    introParagraphs,
    lawOfVibration: {
      heading: `Law of Vibration: Frekuensi ${numerology.lifePath.display} berpadu dengan mesin ${numerology.expression.display}`,
      paragraphs: [
        `Secara hukum vibrasi, tanggal lahir **${profile.birthDate}** memancarkan frekuensi dasar **${numerology.lifePath.display}** (${lpInfo.title}) yang berpasangan dengan vibrasi nama **${numerology.expression.display}** (${expInfo.title}).`,
        `Ketika frekuensi lo lagi bersih dan istirahat cukup, ${lpInfo.vibrationClean}. Di titik ini orang gampang menaruh kepercayaan karena sikap lo ${dm.polarity === 'Yang' ? 'terang dan tegas' : 'tenang dan membaca kedalaman'}.`,
        `**Sisi brutalnya:** saat vibrasi lo keruh oleh kurang tidur atau batas pribadi yang jebol, ==${lpInfo.vibrationMuddy}.==`,
      ],
    },
    lifePathAndBirthday: {
      heading: `Life Path ${numerology.lifePath.display} & Tanggal ${numerology.birthday.raw}: Bakat alami dan jebakannya`,
      paragraphs: [
        `Penjumlahan penuh tanggal lahir lo (${numerology.lifePath.steps.join(' -> ')}) mengunci **Life Path ${numerology.lifePath.display}**, lalu **Birthday Number ${numerology.birthday.display}** memberi warna tambahan tentang cara lo membuka pintu rezeki dan koneksi sehari-hari.`,
        `Di kondisi terbaiknya, lo ${lpInfo.gift}. ==Titik rawannya muncul saat lo lupa menjaga batas: ${lpInfo.trap}.==`,
      ],
    },
    numerologyTable: {
      heading: `Numerology lengkap nama ${profile.name}`,
      intro: `Nama **${profile.name}** memadatkan vibrasi identitas lewat ${numerology.letterBreakdown.length} huruf dengan total nilai **${numerology.expression.raw} -> ${numerology.expression.display}**.`,
      insights: {
        expression: `Takdir kerja lo ada di ${expInfo.title} (${numerology.expression.display}): lo ${expInfo.gift}. ==Kepercayaan finansial datang ketika hasil nyata lo bisa dipakai orang, bukan dari presentasi kosong.==`,
        soulUrge: `Di balik sikap luar lo, dorongan batin ditarik oleh ${soulInfo.title} (${numerology.soulUrge.display}): lo butuh otonomi menjaga standar sendiri.${karmicDebtText}`,
        personality: `Kesan pertama orang ke lo adalah ${persInfo.title} (${numerology.personality.display}): ${persInfo.gift}.`,
        maturity: `Seiring bertambahnya usia menuju fase matang, pusat gravitasi hidup lo mengarah ke angka **${numerology.maturity.display}** (${matInfo.title}): ${matInfo.gift}.`,
        karmicLessons: karmicLessonText,
      },
    },
    baziAnalysis: {
      heading: `Bazi: ${dm.metaphorId} (${bazi.dayPillar.display}) dengan dominasi ${dominantLabel}`,
      intro: `Menurut kalender solar Tiongkok untuk ${profile.formattedBirthDate}, tiga pilar utama lo adalah **${bazi.yearPillar.display} (${bazi.yearPillar.hanzi})** di Tahun, **${bazi.monthPillar.display} (${bazi.monthPillar.hanzi})** di Bulan, dan **${bazi.dayPillar.display} (${bazi.dayPillar.hanzi})** di Hari. (Catatan: tanpa jam lahir, Pilar Jam belum dihitung.)`,
      pillarInsights: {
        dayPillar: `Inti diri lo adalah **${dm.metaphorId}** di atas ${bazi.dayPillar.branchAnimalId} ${bazi.dayPillar.branchElement}: ${stemTrait.coreNature}.`,
        monthPillar: `Pilar Bulan **${bazi.monthPillar.fullLabel}** mengatur ritme karier dan pergaulan kerja. Pertemuan ${bazi.monthPillar.stemElement} dan ${bazi.monthPillar.branchElement} membentuk cara lo bersaing dan menjaga mutu hasil.`,
        yearPillar: `Pilar Tahun **${bazi.yearPillar.fullLabel}** merekam akar pola asuh dan citra publik pertama sebelum orang benar-benar masuk ke lingkaran dekat lo.`,
      },
      elementChartTitle: `Elemen ${dominantLabel} mendominasi chart, sementara ${weakLabel} butuh penguatan sadar`,
      elementSummary: [
        `Distribusi lima elemen lo berat di sisi **${dominantLabel}**, sedangkan sisi **${weakLabel}** tipis atau absen di tiga pilar utama. ==Artinya kekuatan alami lo mengalir deras lewat karakter ${dominantLabel}, tetapi rawan macet saat situasi menuntut ketegasan ${weakLabel}.==`,
        `Penyeimbang paling praktisnya adalah membangun kebiasaan elemen **${weakLabel}** lewat tindakan harian: ${fixGuide.deficitFix}, jadwal tutup kerja yang tegas, dan lingkungan yang menambal titik lemah energi ${dm.elementId}.`,
      ],
    },
    zodiacAnalysis: {
      heading: `${zodiac.western.sign} + ${zodiac.chinese.display}: Dua lapisan strategi dalam satu kepala`,
      paragraphs: [
        `Di astrologi Barat, ${profile.formattedBirthDate} menempatkan lo di **${zodiac.western.sign}** (${zodiac.western.element}, ${zodiac.western.modality})${cuspClause}, yang membuat lo ${westTrait.mask}. Di kalender solar Tionghoa, shio **${zodiac.chinese.display}** memberi warna ${chineseTrait.socialStyle}.`,
        `Perpaduan ini membuat reaksi lo jarang terbaca lurus dari permukaan. ==${chineseTrait.defense}, sementara naluri ${zodiac.western.sign} lo sudah mengunci kesimpulan jauh lebih awal sebelum diskusi selesai.==`,
      ],
    },
    darkSide: {
      heading: 'Dark Side & Weakness: Titik buta yang harus lo akui',
      bullets: [
        {
          title: `Jebakan ${lpInfo.title} (Life Path ${numerology.lifePath.display})`,
          detail: `Saat tenaga mental menipis, lo cenderung ${lpInfo.trap}.`,
        },
        {
          title: `Sisi bayangan ${zodiac.western.sign} & ${dm.stem}`,
          detail: `${westTrait.shadow}. Di sisi elemen, ${stemTrait.pressureHabit}.`,
        },
        {
          title: `Overload elemen ${dominantLabel}`,
          detail: `Terlalu banyak energi ${dominantLabel} tanpa rem dari ${weakLabel} membuat ${bodyGuide.excessRisk}.`,
        },
        {
          title: `Ujian Tantangan ${currentCycle.challenge} di usia ${profile.age} tahun`,
          detail: `==${challengeGuide}; bila dibiarkan, energi lo habis di keraguan atau pelarian singkat yang tidak membangun aset jangka panjang.==`,
        },
      ],
    },
    pinnacleAnalysis: {
      heading: `Pinnacle Cycles: Peta 4 fase hidup (posisi aktif usia ${profile.age} tahun)`,
      intro: `Dengan Life Path ${numerology.lifePath.display}, empat siklus Pinnacle lo bergerak lewat angka **${pinnacles.cycles.map((c) => c.pinnacle).join(' - ')}** dengan tantangan **${pinnacles.cycles.map((c) => c.challenge).join(' - ')}**. Saat ini di usia ${profile.age} tahun, lo berdiri di **Pinnacle ${currentCycle.cycleNumber} (Angka ${currentCycle.pinnacle}, Tantangan ${currentCycle.challenge})**.`,
      timelineTitle: `Usia ${currentCycle.ageRangeLabel} adalah Pinnacle ${currentCycle.cycleNumber} (${currentArch.title}): fokus utama periode ${currentCycle.yearRangeLabel}`,
      cycleInsights: pinnacles.cycles.map((cycle) => {
        const arch = getArchetype(cycle.pinnacle);
        const nowTag = cycle.isCurrent ? ' (Fase lo sekarang)' : '';
        const chText = CHALLENGE_GUIDES[cycle.challenge] ?? `Tantangan ${cycle.challenge}`;
        return `**Pinnacle ${cycle.cycleNumber} (${cycle.ageRangeLabel} | Angka ${cycle.pinnacle}, Tantangan ${cycle.challenge}${nowTag}):** Periode ${arch.title} yang menuntut lo ${arch.pinnacleLesson}. ${chText}.`;
      }),
    },
    vocationalCognitiveCreative: {
      vocationalHeading: 'Vocational Leadership Archetype',
      vocationalParagraphs: [
        `Arketipe kepemimpinan lo adalah **${expInfo.role}**. Kekuatan utamanya lahir saat insting ${lpInfo.title} bertemu disiplin eksekusi ${expInfo.title}.`,
        `==Kejujuran pahitnya:== jika lo sungkan memasang standar tegas ke tim atau rekan, masalah berantakan ujung-ujungnya kembali mampir ke meja lo sendiri pada larut malam.`,
      ],
      cognitiveHeading: 'Cognitive',
      cognitiveParagraphs: [
        `Cara otak lo bekerja ${stemTrait.cognitiveStyle} (${dm.metaphorId} + ${zodiac.western.sign}). Lo jarang puas oleh jawaban cepat yang tidak punya dasar kuat.`,
        `Risikonya adalah kelelahan analisis sebelum langkah pertama benar-benar dicoba. Pisahkan keputusan strategis yang butuh riset dalam dengan keputusan harian yang cukup diputuskan dalam lima belas menit.`,
      ],
      creativeHeading: 'Creative Blueprint',
      creativeParagraphs: [
        `Dalam berkarya, ${stemTrait.creativeSpark}. Suasana hening tanpa interupsi membuat dua potongan ide jauh lebih mudah tersambung utuh.`,
        `Cetak biru terbaik lo: lepas versi 70 persen yang sudah bisa diuji, lalu sempurnakan berdasarkan umpan balik nyata di lapangan.`,
      ],
    },
    healthSportsEats: {
      heading: `Healthiness, Sports & Eats: Menyeimbangkan ${dm.elementId} dengan ${bazi.elementDetails[fixEl].labelId}`,
      intro: `Dominasi ${dominantLabel} dengan elemen ${weakLabel} yang tipis memberi sinyal jelas pada sistem tubuh mana yang paling cepat bereaksi saat beban pikiran menumpuk.`,
      healthiness: {
        risk: `Perhatikan ${bodyGuide.organ}; saat stres memanjang, ${bodyGuide.excessRisk}.`,
        recommendation: `Biasakan ${bodyGuide.deficitFix} serta ${fixGuide.deficitFix} secara konsisten.`,
      },
      sports: {
        risk: `Olahraga penuh benturan keras atau kompetisi bising saat kepala lagi penuh justru memperkeruh pemulihan saraf.`,
        recommendation: `==Pilih ritme terukur yang mengembalikan fokus: ${bodyGuide.sport} atau ${fixGuide.sport}.==`,
      },
      eats: {
        risk: `Jadwal makan yang telat gara-gara tenggelam dalam pekerjaan gampang mengacaukan energi sore dan lambung.`,
        recommendation: `Perbanyak ${bodyGuide.food}, imbangi dengan ${fixGuide.food}, dan kunci jam makan utama.`,
      },
    },
    senseFeelingLove: {
      heading: 'Sense, Feeling, Love & Relationship',
      senseFeelingHeading: 'Sense & Feeling: Radar yang jarang meleset',
      senseText: `Gabungan Life Path ${numerology.lifePath.display} dan ${zodiac.western.sign} membuat radar lo cepat menangkap perubahan nada bicara atau ketidakkonsistenan sikap jauh sebelum bukti tertulis datang.`,
      feelingText: `Secara batin, ${stemTrait.relationalPulse}. ==Lo bisa terlihat tenang jauh lebih lama dari kebanyakan orang, tetapi saat batas kepercayaan berulang kali dilanggar, pintu hati lo menutup rapat tanpa drama panjang.==`,
      loveHeading: 'Love & Relationship: Loyalitas nyata dan kebutuhan ruang',
      loveParagraphs: [
        `Dalam hubungan dekat, ${westTrait.loveHabit}.`,
        `==Jebakan klasik lo:== berharap pasangan otomatis menebak isi kepala lo tanpa diucapkan langsung. Mengomunikasikan kebutuhan secara terang jauh lebih sehat daripada menguji kepekaan dalam diam.`,
      ],
    },
    pullquote: pullquoteOptions[hash % pullquoteOptions.length],
    novelStory: buildNovelStoryForTheme(profile, theme),
  };
}

function renderElementsChartSvg(profile: PersonaProfile, palette: ElementThemePalette): string {
  const ordered: FiveElement[] = ['water', 'metal', 'wood', 'fire', 'earth'];
  const maxScore = Math.max(2.5, ...ordered.map((el) => profile.bazi.elements[el]));

  const rows = ordered
    .map((el, idx) => {
      const detail = profile.bazi.elementDetails[el];
      const yText = 65 + idx * 55;
      const yRect = 45 + idx * 55;
      const width = detail.score <= 0 ? 8 : Math.max(44, Math.round((detail.score / maxScore) * 370));
      const color = detail.score <= 0 ? '#94A3B8' : ELEMENT_COLORS[el].fill;
      const textColor = detail.score <= 0 ? palette.accent2Text : ELEMENT_COLORS[el].text;
      const statusText = STATUS_LABELS_ID[detail.status] ?? detail.status;
      const sourceSummary =
        detail.sources.length > 0
          ? `${statusText} (${detail.score.toFixed(1)}: ${detail.sources.slice(0, 3).join(', ')})`
          : `0 (Absen di 3 pilar utama)`;

      return `
          <text x="168" y="${yText}" text-anchor="end" font-size="13.5" font-weight="700" fill="${palette.ink}">${escapeHtml(ELEMENT_ROLE_LABELS[el])}</text>
          <rect x="180" y="${yRect}" width="${width}" height="28" rx="2" fill="${color}"/>
          <text x="${180 + width + 10}" y="${yText - 1}" font-size="13.5" font-weight="700" fill="${textColor}">${escapeHtml(sourceSummary)}</text>`;
    })
    .join('\n');

  return `<svg viewBox="0 0 760 340" width="100%" role="img" aria-label="Grafik keseimbangan lima elemen Bazi ${escapeHtml(profile.formattedBirthDate)}">
          <line x1="180" y1="30" x2="180" y2="295" stroke="${palette.hair}" stroke-width="1"/>
          <line x1="290" y1="30" x2="290" y2="295" stroke="#E2E8F0" stroke-width="1"/>
          <line x1="400" y1="30" x2="400" y2="295" stroke="#E2E8F0" stroke-width="1"/>
          <line x1="510" y1="30" x2="510" y2="295" stroke="#E2E8F0" stroke-width="1"/>
          <line x1="620" y1="30" x2="620" y2="295" stroke="#E2E8F0" stroke-width="1"/>
          ${rows}
        </svg>`;
}

function renderPinnacleTimelineSvg(profile: PersonaProfile, palette: ElementThemePalette): string {
  const xs = [100, 270, 440, 590];
  const nodes = profile.pinnacles.cycles
    .map((cycle: PinnacleCycle, idx: number) => {
      const cx = xs[idx] ?? 100 + idx * 160;
      const isLast = idx === 3;
      const r = cycle.isCurrent ? 28 : 22;
      const fill = cycle.isCurrent ? palette.accent : isLast ? palette.accent2 : '#CBD5E1';
      const labelColor = cycle.isCurrent || isLast ? '#FFFFFF' : palette.ink;
      const ageFill = cycle.isCurrent ? palette.ink : palette.ink2;

      const currentCallout = cycle.isCurrent
        ? `<text x="${cx}" y="54" text-anchor="middle" font-size="13" font-weight="700" fill="${palette.accentText}">Posisi sekarang (${profile.age} th)</text>`
        : '';

      const arch = getArchetype(cycle.pinnacle);

      return `
          <circle cx="${cx}" cy="130" r="${r}" fill="${fill}"/>
          <text x="${cx}" y="136" text-anchor="middle" font-size="${cycle.isCurrent ? 17 : 16}" font-weight="700" fill="${labelColor}">P${cycle.cycleNumber}: ${cycle.pinnacle}</text>
          ${currentCallout}
          <text x="${cx}" y="84" text-anchor="middle" font-size="13" font-weight="700" fill="${ageFill}">${escapeHtml(cycle.ageRangeLabel)}</text>
          <text x="${cx}" y="180" text-anchor="middle" font-size="12.5" font-weight="${cycle.isCurrent ? '700' : '400'}" fill="${cycle.isCurrent ? palette.ink : palette.mute}">${escapeHtml(arch.title)}</text>
          <text x="${cx}" y="200" text-anchor="middle" font-size="13" font-weight="${cycle.isCurrent ? '700' : '400'}" fill="${palette.accent2Text}">Tantangan: ${cycle.challenge}${cycle.isCurrent ? ' (Fokus)' : ''}</text>
          <text x="${cx}" y="220" text-anchor="middle" font-size="11.5" fill="${palette.mute}">${escapeHtml(cycle.yearRangeLabel)}</text>`;
    })
    .join('\n');

  return `<svg viewBox="0 0 680 265" width="100%" role="img" aria-label="Timeline Pinnacle Cycles ${escapeHtml(profile.name)}">
          <line x1="40" y1="130" x2="640" y2="130" stroke="${palette.hair}" stroke-width="3"/>
          ${nodes}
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

export function renderReportHtml(
  profile: PersonaProfile,
  narrative: GeneratedNarrative | null,
  options: RenderReportOptions = { modeUsed: 'offline' },
): string {
  const modeUsed: ReportModeUsed = narrative ? options.modeUsed : 'offline';
  const tier: ReportTier = options.tier ?? (narrative ? 'full' : 'offline');
  const personaKey = normalizePersonaKey(profile.name, profile.birthDate);
  const theme = options.illustrations?.theme ?? selectNovelTheme(profile);

  const rawNarrative = narrative ?? buildOfflineNarrative(profile, theme);
  const data = humanizeReportData(rawNarrative);

  const heroDataUri =
    options.illustrations?.heroDataUri?.trim() || renderHeroIllustrationDataUri(profile);
  const novelDataUri =
    options.illustrations?.novelDataUri?.trim() || renderNovelIllustrationDataUri(profile, theme);

  const palette = DAY_MASTER_PALETTES[profile.bazi.dayMaster.element] ?? DAY_MASTER_PALETTES.water;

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

  const heroAlt = `Ilustrasi editorial ${bazi.dayMaster.metaphorId} dan ${zodiac.chinese.display} untuk ${profile.name}`;
  const novelAlt = `Ilustrasi cerita pendek ${data.novelStory.title} untuk ${profile.name}`;

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="deep-persona-key" content="${escapeHtml(personaKey)}">
<meta name="deep-persona-tier" content="${escapeHtml(tier)}">
<meta name="deep-persona-mode" content="${escapeHtml(modeUsed)}">
<title>Bedah Total ${escapeHtml(profile.name)}: ${escapeHtml(profile.formattedBirthDate)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Carlito:ital,wght@0,400;0,700;1,400;1,700&display=swap" rel="stylesheet">
<style>
:root {
  --paper: ${palette.paper};
  --ink: ${palette.ink};
  --ink2: ${palette.ink2};
  --mute: ${palette.mute};
  --hair: ${palette.hair};
  --accent: ${palette.accent};
  --accent-text: ${palette.accentText};
  --accent-2: ${palette.accent2};
  --accent-2-text: ${palette.accent2Text};
  --hl: ${palette.hl};
  --hl-blue: ${palette.hlBlue};
  --hl-blue-text: ${palette.hlBlueText};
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
  border-radius: 3px;
  font-weight: 700;
}

.hl-blue {
  background: var(--hl-blue);
  color: var(--hl-blue-text);
  padding: 1px 5px;
  border-radius: 3px;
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

.img-wrap img {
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

  <!-- Hero Image ABOVE Headline -->
  <div class="col-full hero-wrap">
    <figure style="margin: 0;">
      <div class="img-wrap">
        <img src="${escapeHtml(heroDataUri)}" alt="${escapeHtml(heroAlt)}" width="1200" height="675" fetchpriority="high" />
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
        ${renderElementsChartSvg(profile, palette)}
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
        ${renderPinnacleTimelineSvg(profile, palette)}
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
            <img src="${escapeHtml(novelDataUri)}" alt="${escapeHtml(novelAlt)}" width="1200" height="675" />
          </div>
          <figcaption>${formatEditorialInline(data.novelStory.sceneCaption)}</figcaption>
        </figure>
      </div>

      <div class="col-main measure">
        ${renderNovelBlocks(data.novelStory.blocks)}
      </div>
    </div>
  </section>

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
</body>
</html>`;
}
