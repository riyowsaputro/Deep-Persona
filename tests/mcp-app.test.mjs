import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const APP_HTML_PATH = path.join(ROOT_DIR, 'plugin', 'dist', 'app.html');
const SERVER_BIN_PATH = path.join(ROOT_DIR, 'plugin', 'bin', 'deep-persona-mcp.mjs');
const MAX_APP_HTML_BYTES = 10 * 1024 * 1024;

function buildSampleNarrative() {
  return {
    headline: 'Solahudin: radar tajam yang sering kebanyakan mikir sebelum melangkah',
    deck: 'Kombinasi Life Path 11/2 dan Day Master Gui You bikin lo peka baca pola, tapi kadang terlalu keras nahan langkah sendiri.',
    emblemCaption: 'Emblem Air Yin di atas Logam Yin, simbol kejernihan strategi.',
    introParagraphs: [
      'Lo punya antena intuisi yang cepat menangkap motif orang lain sebelum rapat selesai.',
      'Masalahnya, standar perfeksionisme Destiny 40/4 bikin ide bagus sering tertahan di draf.',
    ],
    lawOfVibration: {
      heading: 'Hukum getaran dan frekuensi inti',
      paragraphs: [
        'Saat tenang, kombinasi 11/2 dan 40/4 membuat analisis lo rapi, membumi, dan bisa langsung dipakai tim.',
        'Saat keruh, overthinking bikin energi bocor ke skenario terburuk yang belum tentu kejadian.',
      ],
    },
    lifePathAndBirthday: {
      heading: 'Life Path 11/2 dan Birthday 20/2',
      paragraphs: [
        'Angka 11/2 memberi kepekaan diplomatis sekaligus ketajaman membaca situasi.',
        'Birthday 20/2 mengingatkan lo agar tidak terus mengalah sampai lupa batas diri sendiri.',
      ],
    },
    numerologyTable: {
      heading: 'Bedah lengkap numerologi Pythagoras',
      intro: 'Rangkuman angka inti berdasarkan nama dan tanggal lahir 20 November 1987.',
      insights: {
        expression: 'Destiny 40/4 menuntut sistem kerja yang rapi dan konsisten.',
        soulUrge: 'Soul Urge 19/1 mendorong lo berdiri mandiri tanpa bergantung validasi luar.',
        personality: 'Personality 21/3 membuat pembawaan lo terasa luwes dan enak diajak diskusi.',
        maturity: 'Maturity 6 membawa fokus jangka panjang pada tanggung jawab dan kualitas karya.',
        karmicLessons: 'Absennya angka 2 dan 7 melatih kesabaran kolaborasi dan riset yang tuntas.',
      },
    },
    baziAnalysis: {
      heading: 'Peta Bazi 3 pilar dan keseimbangan elemen',
      intro: 'Struktur kelahiran didominasi Air dan Kayu dengan Tanah yang sangat tipis.',
      pillarInsights: {
        dayPillar: 'Gui You memberi ketajaman air embun di atas logam presisi.',
        monthPillar: 'Xin Hai memperkuat ketelitian analitis dan jejaring sosial.',
        yearPillar: 'Ding Mao memicu kreativitas cepat yang butuh wadah konkret.',
      },
      elementChartTitle: 'Distribusi Lima Elemen (3 Pilar)',
      elementSummary: [
        'Elemen Air dominan sehingga pikiran mengalir cepat dan adaptif.',
        'Elemen Tanah yang minim perlu diimbangi lewat rutinitas tidur dan batas jadwal yang tegas.',
      ],
    },
    zodiacAnalysis: {
      heading: 'Scorpio bertemu Kelinci Api',
      paragraphs: [
        'Scorpio memberi kedalaman observasi, sementara Kelinci Api menjaga keluwesan diplomasi.',
        'Kombinasi ini membuat lo tenang di permukaan tetapi sangat strategis di balik layar.',
      ],
    },
    darkSide: {
      heading: 'Sisi gelap yang perlu lo akui',
      bullets: [
        { title: 'Menahan kritik sampai meledak', detail: 'Terlalu sering memilih diam demi menjaga suasana.' },
        { title: 'Analysis paralysis', detail: 'Menunggu semua variabel terasa sempurna sebelum mulai mengeksekusi.' },
        { title: 'Standar ganda ke diri sendiri', detail: 'Sangat sabar ke tim, tetapi kejam saat mengevaluasi hasil sendiri.' },
        { title: 'Lupa isi ulang energi fisik', detail: 'Terlalu lama di depan layar sampai ritme tubuh berantakan.' },
      ],
    },
    pinnacleAnalysis: {
      heading: 'Empat fase Pinnacle dan tantangan hidup',
      intro: 'Peta siklus hidup menempatkan lo pada fase eksekusi aktif di usia sekarang.',
      timelineTitle: 'Linimasa Pinnacle Cycles (4 Fase)',
      cycleInsights: [
        'Pinnacle 1 (4, Tantangan 0): belajar membangun fondasi disiplin sejak awal.',
        'Pinnacle 2 (9, Tantangan 5): fase aktif sekarang menuntut visi luas di tengah perubahan cepat.',
        'Pinnacle 3 (4, Tantangan 5): menata ulang sistem kerja agar tahan banting.',
        'Pinnacle 4 (9, Tantangan 5): membagikan kebijaksanaan dan dampak jangka panjang.',
      ],
    },
    vocationalCognitiveCreative: {
      vocationalHeading: 'Arketipe kepemimpinan kerja',
      vocationalParagraphs: [
        'Lo paling kuat sebagai arsitek strategi di balik layar yang merapikan kekacauan tim.',
      ],
      cognitiveHeading: 'Pola pikir dan pengambilan keputusan',
      cognitiveParagraphs: [
        'Otak lo memetakan pola secara cepat, lalu mengujinya lewat detail kecil yang sering terlewat orang lain.',
      ],
      creativeHeading: 'Cetak biru kreativitas',
      creativeParagraphs: [
        'Ide terbaik muncul saat jalan kaki santai atau jauh dari notifikasi rapat.',
      ],
    },
    healthSportsEats: {
      heading: 'Kesehatan, olahraga, dan pola makan',
      intro: 'Air dominan dan Tanah minim menuntut perhatian ekstra pada ginjal, kualitas tidur, dan pencernaan.',
      healthiness: {
        risk: 'Mudah lelah mental akibat beban pikiran malam hari.',
        recommendation: 'Pasang jam berhenti layar 60 menit sebelum tidur.',
      },
      sports: {
        risk: 'Otot bahu dan punggung kaku karena duduk terlalu lama.',
        recommendation: 'Latihan kekuatan terstruktur 3 kali seminggu dan jalan cepat pagi.',
      },
      eats: {
        risk: 'Telat makan saat fokus kerja dan terlalu banyak kafein.',
        recommendation: 'Perbanyak makanan hangat berserat dan air putih hangat di pagi hari.',
      },
    },
    senseFeelingLove: {
      heading: 'Insting, perasaan, dan relasi',
      senseFeelingHeading: 'Cara insting dan emosi bekerja',
      senseText: 'Insting lo cepat menangkap ketidakkonsistenan nada bicara.',
      feelingText: 'Perasaan cenderung disimpan rapat dan baru keluar ke lingkaran paling tepercaya.',
      loveHeading: 'Pola dalam hubungan dekat',
      loveParagraphs: [
        'Lo setia dan protektif, tetapi pasangan butuh kata-kata yang jelas, bukan cuma kode diam.',
      ],
    },
    pullquote: 'Berhenti menunggu semua sempurna, mulai eksekusi dari draf paling jujur hari ini.',
    novelStory: {
      title: 'Kopi dingin di meja sudut',
      subtitle: 'Cerita pendek tentang strategi, hujan, dan keberanian menekan tombol kirim',
      sceneCaption: 'Meja kerja larut malam dengan lampu meja hangat dan catatan strategi.',
      blocks: [
        { kind: 'narration', text: 'Hujan turun pelan di luar jendela saat Solahudin menatap dokumen rencana kuartal ketiga.' },
        { kind: 'dialogue', text: '"Masih kurang satu tabel lagi, baru gue kirim besok pagi," gumamnya pelan.' },
        { kind: 'narration', text: 'Ponselnya bergetar. Pesan singkat dari rekannya masuk: "Draf kemarin udah cukup kuat, tinggal jalan."' },
        { kind: 'highlight', text: 'Kadang keberanian terbesar bukan menambah detail, melainkan berhenti menunda hal yang sudah matang.' },
        { kind: 'narration', text: 'Ia menarik napas, menutup tab riset kesepuluh, dan menekan tombol kirim sebelum tengah malam.' },
      ],
    },
  };
}

describe('Deep Persona MCP App bundle and stdio server', () => {
  let tempWorkspace;
  let client;
  let transport;

  before(async () => {
    tempWorkspace = await fs.mkdtemp(path.join(os.tmpdir(), 'deep-persona-mcp-test-'));

    transport = new StdioClientTransport({
      command: process.execPath,
      args: [SERVER_BIN_PATH, `--workspace=${tempWorkspace}`],
      cwd: os.tmpdir(),
      stderr: 'pipe',
    });

    client = new Client(
      { name: 'deep-persona-test-client', version: '1.0.0' },
      { capabilities: {} },
    );

    await client.connect(transport);
  });

  after(async () => {
    if (client) {
      await client.close();
    }
    if (tempWorkspace) {
      await fs.rm(tempWorkspace, { recursive: true, force: true });
    }
  });

  it('builds a valid self-contained plugin/dist/app.html (< 10 MiB, zero external tags, zero em dashes)', async () => {
    const stat = await fs.stat(APP_HTML_PATH);
    assert.ok(stat.isFile(), 'plugin/dist/app.html must exist');
    assert.ok(stat.size > 0 && stat.size < MAX_APP_HTML_BYTES, 'app.html must be non-empty and < 10 MiB');

    const html = await fs.readFile(APP_HTML_PATH, 'utf8');
    assert.equal(/<link\b/i.test(html), false, 'app.html must contain zero external <link> tags');
    assert.equal(/<script\b[^>]*\bsrc=/i.test(html), false, 'app.html must contain zero external <script src> tags');
    assert.equal(html.includes('\u2014'), false, 'app.html must contain zero em dashes (U+2014)');
  });

  it('lists all expected Model+UI, Model, and App-Only tools and registers ui://deep-persona/app.html', async () => {
    const toolsRes = await client.listTools();
    const names = new Set(toolsRes.tools.map((t) => t.name));

    for (const expected of [
      'open_deep_persona',
      'generate_persona_inline',
      'save_persona_report',
      'app_compute_persona',
      'app_generate_persona',
      'app_export_excel_template',
      'app_parse_excel',
      'app_list_outputs',
      'app_read_output',
    ]) {
      assert.ok(names.has(expected), `Missing registered tool: ${expected}`);
    }

    const openTool = toolsRes.tools.find((t) => t.name === 'open_deep_persona');
    assert.equal(openTool?._meta?.ui?.resourceUri, 'ui://deep-persona/app.html');
    assert.ok(Array.isArray(openTool?._meta?.['com.google.antigravity/ui']?.entrypoints));

    const resourcesRes = await client.listResources();
    const appRes = resourcesRes.resources.find((r) => r.uri === 'ui://deep-persona/app.html');
    assert.ok(appRes, 'ui://deep-persona/app.html must be listed in resources');
    assert.equal(appRes.mimeType, 'text/html;profile=mcp-app');

    const readRes = await client.readResource({ uri: 'ui://deep-persona/app.html' });
    assert.equal(readRes.contents.length, 1);
    assert.equal(readRes.contents[0].mimeType, 'text/html;profile=mcp-app');
    assert.ok(typeof readRes.contents[0].text === 'string' && readRes.contents[0].text.length > 500);
  });

  it('supports open_deep_persona with empty {} arguments', async () => {
    const res = await client.callTool({
      name: 'open_deep_persona',
      arguments: {},
    });
    assert.notEqual(res.isError, true);
    const sc = res.structuredContent;
    assert.ok(sc, 'open_deep_persona must return structuredContent');
    assert.equal(sc.profile.name, 'Solahudin');
    assert.equal(sc.profile.numerology.lifePath.display, '11 / 2');
    assert.equal(sc.workspaceRoot, path.resolve(tempWorkspace));
    assert.ok(typeof sc.promptText === 'string' && sc.promptText.includes('Life Path Number: 11 / 2'));
    assert.ok(Array.isArray(sc.outputs));
  });

  it('computes persona via app_compute_persona', async () => {
    const res = await client.callTool({
      name: 'app_compute_persona',
      arguments: {
        name: 'Solahudin',
        birthDate: '1987-11-20',
        tone: 'Ekstra Blak-blakan',
      },
    });
    assert.notEqual(res.isError, true);
    const sc = res.structuredContent;
    assert.equal(sc.ok, true);
    assert.equal(sc.profile.numerology.lifePath.display, '11 / 2');
    assert.equal(sc.profile.bazi.dayPillar.display, 'Gui You');
    assert.ok(sc.promptText.includes('Ekstra Blak-blakan'));
  });

  it('roundtrips Excel template export and parse via app_export_excel_template and app_parse_excel from os.tmpdir() cwd', async () => {
    const exportRes = await client.callTool({
      name: 'app_export_excel_template',
      arguments: {},
    });
    assert.notEqual(exportRes.isError, true);
    const exported = exportRes.structuredContent;
    assert.equal(exported.ok, true);
    assert.equal(exported.filename, 'deep-persona-template.xlsx');
    assert.ok(typeof exported.base64 === 'string' && exported.base64.length > 100);

    const parseRes = await client.callTool({
      name: 'app_parse_excel',
      arguments: { base64: exported.base64 },
    });
    assert.notEqual(parseRes.isError, true);
    const parsed = parseRes.structuredContent;
    assert.equal(parsed.ok, true);
    assert.equal(parsed.errors.length, 0);
    assert.equal(parsed.rows.length, 2);
    assert.equal(parsed.rows[0].name, 'Solahudin');
    assert.equal(parsed.rows[0].birthDate, '1987-11-20');
  });

  it('saves standalone HTML via save_persona_report, lists outputs, reads safe excerpt < 50 KB, and blocks path traversal', async () => {
    const saveRes = await client.callTool({
      name: 'save_persona_report',
      arguments: {
        name: 'Solahudin',
        birthDate: '1987-11-20',
        narrative: buildSampleNarrative(),
      },
    });
    assert.notEqual(saveRes.isError, true);
    const saved = saveRes.structuredContent;
    assert.equal(saved.ok, true);
    assert.equal(saved.reused, false);
    assert.equal(saved.tier, 'full');
    assert.equal(saved.modeUsed, 'antigravity-inline');
    assert.equal(saved.filename, 'Solahudin-1987-11-20.html');

    const expectedFile = path.join(tempWorkspace, 'output', 'Solahudin-1987-11-20.html');
    const htmlBytesFirst = await fs.readFile(expectedFile);
    const html = htmlBytesFirst.toString('utf8');
    assert.ok(html.includes('Solahudin: radar tajam yang sering kebanyakan mikir sebelum melangkah'));
    assert.equal(html.includes('\u2014'), false, 'Saved HTML report must contain zero em dashes');
    assert.equal(html.includes('prompt-studio-box'), false, 'Saved HTML report must not contain .prompt-studio-box');
    assert.equal((html.match(/<div class="img-wrap">\s*<img\b/g) ?? []).length, 2);

    // Second save without forceOverwrite must return reused: true with byte-identical file
    const saveRepeatRes = await client.callTool({
      name: 'save_persona_report',
      arguments: {
        name: 'Solahudin',
        birthDate: '1987-11-20',
        narrative: {
          ...buildSampleNarrative(),
          headline: 'Solahudin: judul baru yang tidak boleh menimpa laporan penuh',
        },
      },
    });
    assert.notEqual(saveRepeatRes.isError, true);
    assert.equal(saveRepeatRes.structuredContent.reused, true);
    const htmlBytesSecond = await fs.readFile(expectedFile);
    assert.equal(Buffer.compare(htmlBytesFirst, htmlBytesSecond), 0);

    const listRes = await client.callTool({
      name: 'app_list_outputs',
      arguments: {},
    });
    assert.notEqual(listRes.isError, true);
    const files = listRes.structuredContent.files;
    assert.ok(files.some((f) => f.filename === 'Solahudin-1987-11-20.html' && f.fileUri.startsWith('file://')));

    const readRes = await client.callTool({
      name: 'app_read_output',
      arguments: { filename: 'Solahudin-1987-11-20.html' },
    });
    assert.notEqual(readRes.isError, true);
    const excerptPayload = readRes.structuredContent;
    assert.equal(excerptPayload.ok, true);
    assert.ok(excerptPayload.textExcerpt.includes('Kopi dingin di meja sudut'));
    assert.ok(Buffer.byteLength(JSON.stringify(excerptPayload), 'utf8') < 50 * 1024);

    const traversalRes = await client.callTool({
      name: 'app_read_output',
      arguments: { filename: '../package.json' },
    });
    assert.equal(traversalRes.isError, true);
  });

  it('supports generate_persona_inline in offline and inline modes', async () => {
    const inlineRes = await client.callTool({
      name: 'generate_persona_inline',
      arguments: {
        name: 'Nadia Kusuma',
        birthDate: '1993-04-14',
        mode: 'inline',
      },
    });
    assert.notEqual(inlineRes.isError, true);
    assert.equal(inlineRes.structuredContent.saved, false);
    assert.equal(inlineRes.structuredContent.modeUsed, 'inline');

    const offlineRes = await client.callTool({
      name: 'generate_persona_inline',
      arguments: {
        name: 'Nadia Kusuma',
        birthDate: '1993-04-14',
        mode: 'offline',
      },
    });
    assert.notEqual(offlineRes.isError, true);
    assert.equal(offlineRes.structuredContent.saved, true);
    assert.equal(offlineRes.structuredContent.modeUsed, 'offline');
    assert.equal(offlineRes.structuredContent.filename, 'Nadia-Kusuma-1993-04-14.html');
  });

  it('generates offline report via app_generate_persona and reuses persisted file byte-identically on second call', async () => {
    const res = await client.callTool({
      name: 'app_generate_persona',
      arguments: {
        name: 'Bima Pratama',
        birthDate: '1990-06-15',
        mode: 'offline',
        tone: 'Santai Teman',
      },
    });
    assert.notEqual(res.isError, true);
    const sc = res.structuredContent;
    assert.equal(sc.ok, true);
    assert.equal(sc.reused, false);
    assert.equal(sc.tier, 'offline');
    assert.equal(sc.modeUsed, 'offline');
    assert.equal(sc.filename, 'Bima-Pratama-1990-06-15.html');
    assert.ok(sc.fileUri.startsWith('file://'));

    const savedPath = path.join(tempWorkspace, 'output', 'Bima-Pratama-1990-06-15.html');
    const firstBytes = await fs.readFile(savedPath);
    const savedHtml = firstBytes.toString('utf8');
    assert.ok(savedHtml.includes('Bima Pratama'));
    assert.equal(savedHtml.includes('\u2014'), false);
    assert.equal(savedHtml.includes('prompt-studio-box'), false);
    assert.equal((savedHtml.match(/<div class="img-wrap">\s*<img\b/g) ?? []).length, 2);

    // Second call via isolated DEEP_PERSONA_WORKSPACE env client must return reused: true with byte-identical file
    const isolatedClient = new Client(
      { name: 'deep-persona-env-test-client', version: '1.0.0' },
      { capabilities: {} },
    );
    const isolatedTransport = new StdioClientTransport({
      command: process.execPath,
      args: [SERVER_BIN_PATH],
      cwd: os.tmpdir(),
      env: {
        ...process.env,
        DEEP_PERSONA_WORKSPACE: tempWorkspace,
      },
      stderr: 'pipe',
    });

    try {
      await isolatedClient.connect(isolatedTransport);
      const secondRes = await isolatedClient.callTool({
        name: 'app_generate_persona',
        arguments: {
          name: 'Bima Pratama',
          birthDate: '1990-06-15',
          mode: 'auto',
        },
      });
      assert.notEqual(secondRes.isError, true);
      const sc2 = secondRes.structuredContent;
      assert.equal(sc2.ok, true);
      assert.equal(sc2.reused, true);
      assert.equal(sc2.filename, 'Bima-Pratama-1990-06-15.html');

      const secondBytes = await fs.readFile(savedPath);
      assert.equal(Buffer.compare(firstBytes, secondBytes), 0);

      // Differentiate two subjects generated in isolated workspace
      const subjA = await isolatedClient.callTool({
        name: 'app_generate_persona',
        arguments: { name: 'Siti Rahmawati', birthDate: '1995-03-08', mode: 'offline' },
      });
      const subjB = await isolatedClient.callTool({
        name: 'app_generate_persona',
        arguments: { name: 'Nadia Kusuma', birthDate: '1993-04-14', mode: 'offline' },
      });
      const htmlA = await fs.readFile(path.join(tempWorkspace, 'output', subjA.structuredContent.filename), 'utf8');
      const htmlB = await fs.readFile(path.join(tempWorkspace, 'output', subjB.structuredContent.filename), 'utf8');
      const imgsA = [...htmlA.matchAll(/<div class="img-wrap">\s*<img\s+src="([^"]+)"/g)].map((m) => m[1]);
      const imgsB = [...htmlB.matchAll(/<div class="img-wrap">\s*<img\s+src="([^"]+)"/g)].map((m) => m[1]);
      assert.equal(imgsA.length, 2);
      assert.equal(imgsB.length, 2);
      assert.notEqual(imgsA[0], imgsB[0]);
      assert.notEqual(imgsA[1], imgsB[1]);
    } finally {
      await isolatedClient.close();
    }
  });

  it('detects legacy Solahudin.html in an isolated DEEP_PERSONA_WORKSPACE and reuses it on repeat calls', async () => {
    const legacyWorkspace = await fs.mkdtemp(path.join(os.tmpdir(), 'dp-legacy-ws-'));
    const legacyOutputDir = path.join(legacyWorkspace, 'output');
    await fs.mkdir(legacyOutputDir, { recursive: true });
    const legacyHtml = '<!DOCTYPE html><html><head><title>Solahudin</title></head><body>Solahudin legacy full report</body></html>';
    const legacyPath = path.join(legacyOutputDir, 'Solahudin.html');
    await fs.writeFile(legacyPath, legacyHtml, 'utf8');

    const isolatedClient = new Client(
      { name: 'deep-persona-legacy-test-client', version: '1.0.0' },
      { capabilities: {} },
    );
    const isolatedTransport = new StdioClientTransport({
      command: process.execPath,
      args: [SERVER_BIN_PATH],
      cwd: os.tmpdir(),
      env: {
        ...process.env,
        DEEP_PERSONA_WORKSPACE: legacyWorkspace,
      },
      stderr: 'pipe',
    });

    try {
      await isolatedClient.connect(isolatedTransport);

      const inlineCheck = await isolatedClient.callTool({
        name: 'generate_persona_inline',
        arguments: { name: 'Solahudin', birthDate: '1987-11-20', mode: 'auto' },
      });
      assert.notEqual(inlineCheck.isError, true);
      assert.equal(inlineCheck.structuredContent.reused, true);
      assert.equal(inlineCheck.structuredContent.filename, 'Solahudin.html');
      assert.equal(inlineCheck.structuredContent.tier, 'full');

      const appGenRes = await isolatedClient.callTool({
        name: 'app_generate_persona',
        arguments: { name: 'Solahudin', birthDate: '1987-11-20', mode: 'auto' },
      });
      assert.notEqual(appGenRes.isError, true);
      assert.equal(appGenRes.structuredContent.reused, true);
      assert.equal(appGenRes.structuredContent.filename, 'Solahudin.html');
      assert.equal(appGenRes.structuredContent.tier, 'full');

      const afterContent = await fs.readFile(legacyPath, 'utf8');
      assert.equal(afterContent, legacyHtml);
    } finally {
      await isolatedClient.close();
      await fs.rm(legacyWorkspace, { recursive: true, force: true });
    }
  });
});
