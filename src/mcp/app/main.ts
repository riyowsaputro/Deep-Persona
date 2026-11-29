import {
  App,
  applyDocumentTheme,
  applyHostFonts,
  applyHostStyleVariables,
  type McpUiHostCapabilities,
  type McpUiHostContext,
} from '@modelcontextprotocol/ext-apps';
import { z } from 'zod';
import type { PersonaProfile } from '../../lib/persona-engine.ts';

interface SubjectRow {
  id: number;
  name: string;
  birthDate: string;
  tone?: string;
  notes?: string;
}

interface OutputFileItem {
  filename: string;
  size: number;
  modifiedAt: string;
  fileUri: string;
}

interface ComputeResult {
  ok: boolean;
  profile: PersonaProfile;
  promptText: string;
  error?: string;
}

interface GenerateResult {
  ok: boolean;
  modeUsed?: 'gemini' | 'offline';
  filename?: string;
  path?: string;
  fileUri?: string;
  promptText?: string;
  profile?: PersonaProfile;
  warning?: string;
  error?: string;
}

interface OpenToolStructuredContent {
  profile?: PersonaProfile | null;
  promptText?: string | null;
  outputs?: OutputFileItem[];
  hasGeminiKey?: boolean;
  workspaceRoot?: string;
  modeUsed?: 'gemini' | 'offline';
  filename?: string;
  fileUri?: string;
  warning?: string;
}

interface ParsedExcelRow {
  name: string;
  birthDate: string;
  tone?: string;
  notes?: string;
}

interface ParsedExcelError {
  row: number;
  message: string;
}

type GenMode = 'antigravity' | 'offline' | 'gemini';
type StateTone = 'info' | 'loading' | 'ok' | 'error' | 'warn';
type TabId = 'input' | 'prompt' | 'arsip';

const ToggleAuxPaneSchema = z
  .object({
    isError: z.boolean().optional(),
  })
  .passthrough();

const SAMPLE_SOLAHUDIN = {
  name: 'Solahudin',
  birthDate: '1987-11-20',
};

let nextRowId = 1;
const state = {
  connected: false,
  activeTab: 'input' as TabId,
  rows: [{ id: nextRowId++, name: '', birthDate: '' }] as SubjectRow[],
  caps: undefined as McpUiHostCapabilities | undefined,
  hasGeminiKey: false,
  activeProfile: null as PersonaProfile | null,
  activePromptText: '',
  outputs: [] as OutputFileItem[],
  outputsLoaded: false,
  selectedOutput: null as OutputFileItem | null,
  busy: false,
};

// DOM References
const tabButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
const tabPanels: Record<TabId, HTMLElement> = {
  input: requireEl('panel-input'),
  prompt: requireEl('panel-prompt'),
  arsip: requireEl('panel-arsip'),
};

const btnAddRow = requireEl<HTMLButtonElement>('btn-add-row');
const btnFillSample = requireEl<HTMLButtonElement>('btn-fill-sample');
const btnDownloadTemplate = requireEl<HTMLButtonElement>('btn-download-template');
const btnImportExcel = requireEl<HTMLButtonElement>('btn-import-excel');
const excelFileInput = requireEl<HTMLInputElement>('excel-file-input');
const rowsEmptyState = requireEl('rows-empty-state');
const btnEmptyAdd = requireEl<HTMLButtonElement>('btn-empty-add');
const btnEmptySample = requireEl<HTMLButtonElement>('btn-empty-sample');
const subjectRowsContainer = requireEl('subject-rows');
const excelFeedback = requireEl('excel-feedback');

const serverKeyNote = requireEl('server-key-note');
const genModeSelect = requireEl<HTMLSelectElement>('gen-mode');
const genToneSelect = requireEl<HTMLSelectElement>('gen-tone');
const geminiFields = requireEl('gemini-fields');
const geminiModelSelect = requireEl<HTMLSelectElement>('gemini-model');
const geminiApiKeyInput = requireEl<HTMLInputElement>('gemini-api-key');
const btnRunGenerate = requireEl<HTMLButtonElement>('btn-run-generate');
const btnSendAntigravity = requireEl<HTMLButtonElement>('btn-send-antigravity');
const runStatus = requireEl('run-status');
const runResults = requireEl('run-results');

const btnRefreshPrompt = requireEl<HTMLButtonElement>('btn-refresh-prompt');
const btnCopyPrompt = requireEl<HTMLButtonElement>('btn-copy-prompt');
const btnAttachContext = requireEl<HTMLButtonElement>('btn-attach-context');
const promptStateBox = requireEl('prompt-state-box');
const metricsGrid = requireEl('metrics-grid');
const metricLifepath = requireEl('metric-lifepath');
const metricDestiny = requireEl('metric-destiny');
const metricDaymaster = requireEl('metric-daymaster');
const metricPinnacle = requireEl('metric-pinnacle');
const customPromptInput = requireEl<HTMLTextAreaElement>('custom-prompt-input');
const promptPreviewText = requireEl<HTMLTextAreaElement>('prompt-preview-text');

const archiveCount = requireEl('archive-count');
const btnRefreshArchive = requireEl<HTMLButtonElement>('btn-refresh-archive');
const archiveStateBox = requireEl('archive-state-box');
const archiveLayout = requireEl('archive-layout');
const archiveList = requireEl('archive-list');
const readerTitle = requireEl('reader-title');
const readerSubtitle = requireEl('reader-subtitle');
const btnOpenIdePane = requireEl<HTMLButtonElement>('btn-open-ide-pane');
const readerStateBox = requireEl('reader-state-box');
const readerExcerpt = requireEl('reader-excerpt');

function requireEl<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Elemen #${id} tidak ditemukan di DOM.`);
  }
  return el as T;
}

function setStateBox(el: HTMLElement, tone: StateTone, message: string, title?: string): void {
  el.hidden = false;
  el.setAttribute('data-tone', tone);
  el.replaceChildren();
  if (title) {
    const pTitle = document.createElement('p');
    pTitle.className = 'state-title';
    pTitle.textContent = title;
    el.appendChild(pTitle);
  }
  const pBody = document.createElement('p');
  pBody.className = 'state-body';
  pBody.textContent = message;
  el.appendChild(pBody);
}

function hideBox(el: HTMLElement): void {
  el.hidden = true;
}

function applyHostContext(ctx: McpUiHostContext | undefined): void {
  if (!ctx) return;
  if (ctx.theme) {
    applyDocumentTheme(ctx.theme);
  }
  if (ctx.styles?.variables) {
    applyHostStyleVariables(ctx.styles.variables);
  }
  if (ctx.styles?.css?.fonts) {
    applyHostFonts(ctx.styles.css.fonts);
  }
}

function applyCapabilities(caps: McpUiHostCapabilities | undefined): void {
  state.caps = caps;
  const canMessage = Boolean(caps?.message);
  const canContext = Boolean(caps?.updateModelContext);

  const antigravityOpt = genModeSelect.querySelector<HTMLOptionElement>('option[value="antigravity"]');
  if (antigravityOpt) {
    antigravityOpt.hidden = !canMessage;
    antigravityOpt.disabled = !canMessage;
  }

  if (!canMessage && genModeSelect.value === 'antigravity') {
    genModeSelect.value = 'offline';
  }

  btnSendAntigravity.hidden = !canMessage;
  btnSendAntigravity.classList.toggle('is-hidden', !canMessage);

  btnAttachContext.hidden = !canContext;
  btnAttachContext.classList.toggle('is-hidden', !canContext);

  syncModeControls();
}

function syncModeControls(): void {
  const mode = genModeSelect.value as GenMode;
  const isGemini = mode === 'gemini';
  const isAntigravity = mode === 'antigravity';
  const canMessage = Boolean(state.caps?.message);

  geminiFields.hidden = !isGemini;

  if (isAntigravity && canMessage) {
    btnRunGenerate.textContent = 'Generate via Antigravity';
    btnSendAntigravity.hidden = true;
    btnSendAntigravity.classList.add('is-hidden');
  } else if (isGemini) {
    btnRunGenerate.textContent = 'Generate via Gemini API';
    btnSendAntigravity.hidden = !canMessage;
    btnSendAntigravity.classList.toggle('is-hidden', !canMessage);
  } else {
    btnRunGenerate.textContent = 'Generate Blueprint Offline';
    btnSendAntigravity.hidden = !canMessage;
    btnSendAntigravity.classList.toggle('is-hidden', !canMessage);
  }
}

function updateServerKeyLabel(): void {
  serverKeyNote.textContent = state.hasGeminiKey
    ? 'Kunci Gemini server: aktif'
    : 'Kunci Gemini server: belum terpasang (gunakan Offline, Antigravity, atau kunci sesi)';
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function getValidRows(): SubjectRow[] {
  return state.rows.filter(
    (r) => r.name.trim().length > 0 && isValidIsoDate(r.birthDate.trim()),
  );
}

function getFirstTargetRow(): SubjectRow | null {
  const valid = getValidRows();
  if (valid.length > 0) return valid[0];
  return null;
}

function renderRows(): void {
  subjectRowsContainer.replaceChildren();
  const hasRows = state.rows.length > 0;
  rowsEmptyState.hidden = hasRows;
  subjectRowsContainer.hidden = !hasRows;

  state.rows.forEach((row, index) => {
    const rowEl = document.createElement('div');
    rowEl.className = 'subject-row';
    rowEl.dataset.rowId = String(row.id);

    const nameField = document.createElement('div');
    nameField.className = 'field';
    const nameId = `row-name-${row.id}`;
    const nameLabel = document.createElement('label');
    nameLabel.className = 'field-label';
    nameLabel.setAttribute('for', nameId);
    nameLabel.textContent = `Nama subjek #${index + 1}`;
    const nameInput = document.createElement('input');
    nameInput.id = nameId;
    nameInput.type = 'text';
    nameInput.className = 'input';
    nameInput.placeholder = 'Nama lengkap subjek';
    nameInput.value = row.name;
    nameInput.addEventListener('input', () => {
      row.name = nameInput.value;
    });
    nameField.append(nameLabel, nameInput);

    const dateField = document.createElement('div');
    dateField.className = 'field';
    const dateId = `row-date-${row.id}`;
    const dateLabel = document.createElement('label');
    dateLabel.className = 'field-label';
    dateLabel.setAttribute('for', dateId);
    dateLabel.textContent = 'Tanggal lahir (YYYY-MM-DD)';
    const dateInput = document.createElement('input');
    dateInput.id = dateId;
    dateInput.type = 'date';
    dateInput.className = 'input';
    dateInput.min = '1900-01-01';
    dateInput.max = '2100-12-31';
    dateInput.value = row.birthDate;
    dateInput.addEventListener('input', () => {
      row.birthDate = dateInput.value;
    });
    dateField.append(dateLabel, dateInput);

    const actions = document.createElement('div');
    actions.className = 'row-actions';

    const btnPreview = document.createElement('button');
    btnPreview.type = 'button';
    btnPreview.className = 'btn btn-sm';
    btnPreview.textContent = 'Pratinjau';
    btnPreview.setAttribute('aria-label', `Hitung dan lihat prompt untuk baris ${index + 1}`);
    btnPreview.addEventListener('click', () => {
      void previewSubjectRow(row);
    });

    const btnRemove = document.createElement('button');
    btnRemove.type = 'button';
    btnRemove.className = 'btn btn-sm btn-danger';
    btnRemove.textContent = 'Hapus';
    btnRemove.setAttribute('aria-label', `Hapus baris subjek ${index + 1}`);
    btnRemove.addEventListener('click', () => {
      state.rows = state.rows.filter((item) => item.id !== row.id);
      renderRows();
    });

    actions.append(btnPreview, btnRemove);
    rowEl.append(nameField, dateField, actions);
    subjectRowsContainer.appendChild(rowEl);
  });
}

function addSubjectRow(name = '', birthDate = ''): void {
  state.rows.push({ id: nextRowId++, name, birthDate });
  renderRows();
}

function fillSolahudinSample(): void {
  if (
    state.rows.length === 1 &&
    !state.rows[0].name.trim() &&
    !state.rows[0].birthDate.trim()
  ) {
    state.rows[0].name = SAMPLE_SOLAHUDIN.name;
    state.rows[0].birthDate = SAMPLE_SOLAHUDIN.birthDate;
  } else if (
    !state.rows.some(
      (r) =>
        r.name.trim().toLowerCase() === 'solahudin' &&
        r.birthDate.trim() === SAMPLE_SOLAHUDIN.birthDate,
    )
  ) {
    state.rows.push({
      id: nextRowId++,
      name: SAMPLE_SOLAHUDIN.name,
      birthDate: SAMPLE_SOLAHUDIN.birthDate,
    });
  }
  renderRows();
  setStateBox(
    excelFeedback,
    'ok',
    'Contoh Solahudin (1987-11-20) siap di antrean. Pilih mode generasi atau tekan Pratinjau.',
  );
}

function switchTab(target: TabId, focusTab = false): void {
  state.activeTab = target;
  for (const btn of tabButtons) {
    const id = btn.id.replace('tab-', '') as TabId;
    const isActive = id === target;
    btn.setAttribute('aria-selected', String(isActive));
    btn.tabIndex = isActive ? 0 : -1;
    tabPanels[id].hidden = !isActive;
    if (isActive && focusTab) {
      btn.focus();
    }
  }

  if (target === 'prompt' && !state.activeProfile) {
    const firstValid = getFirstTargetRow();
    if (firstValid) {
      void previewSubjectRow(firstValid, false);
    }
  }

  if (target === 'arsip' && !state.outputsLoaded) {
    void loadOutputsList();
  }
}

function parseToolJson<T>(result: { isError?: boolean; content?: Array<{ type: string; text?: string }>; structuredContent?: unknown }): T {
  if (result.isError) {
    const textPart = result.content?.find((c) => c.type === 'text' && typeof c.text === 'string')?.text;
    throw new Error(textPart || 'Server MCP mengembalikan error.');
  }
  if (result.structuredContent !== undefined) {
    return result.structuredContent as T;
  }
  const textPart = result.content?.find((c) => c.type === 'text' && typeof c.text === 'string')?.text;
  if (textPart) {
    return JSON.parse(textPart) as T;
  }
  throw new Error('Respons server MCP kosong.');
}

async function computePersona(row: SubjectRow): Promise<ComputeResult> {
  const tone = row.tone || genToneSelect.value;
  const customPrompt = customPromptInput.value.trim();
  const res = await app.callServerTool({
    name: 'app_compute_persona',
    arguments: {
      name: row.name.trim(),
      birthDate: row.birthDate.trim(),
      tone,
      ...(customPrompt ? { customPrompt } : {}),
    },
  });
  const data = parseToolJson<ComputeResult>(res);
  if (!data.ok || !data.profile) {
    throw new Error(data.error || 'Gagal menghitung profil persona.');
  }
  return data;
}

function renderPromptMetrics(profile: PersonaProfile, promptText: string): void {
  state.activeProfile = profile;
  state.activePromptText = promptText;

  metricLifepath.textContent = profile.numerology.lifePath.display;
  metricDestiny.textContent = profile.numerology.expression.display;
  metricDaymaster.textContent = `${profile.bazi.dayMaster.stem} (${profile.bazi.dayMaster.metaphorId})`;

  const activeCycle =
    profile.pinnacles.cycles.find((c) => c.isCurrent) ??
    profile.pinnacles.cycles[profile.pinnacles.currentCycleIndex] ??
    profile.pinnacles.cycles[0];

  metricPinnacle.textContent = activeCycle
    ? `Siklus ${activeCycle.cycleNumber}: P${activeCycle.pinnacle} / C${activeCycle.challenge} (${activeCycle.ageRangeLabel})`
    : '-';

  metricsGrid.hidden = false;
  promptPreviewText.value = promptText;
  btnCopyPrompt.disabled = !promptText;
  btnAttachContext.disabled = !promptText;

  setStateBox(
    promptStateBox,
    'ok',
    `Profil aktif: ${profile.name} (${profile.formattedBirthDate}, usia ${profile.age} tahun). Zodiak ${profile.zodiac.western.sign} & Shio ${profile.zodiac.chinese.display}.`,
  );
}

async function previewSubjectRow(row: SubjectRow, shouldSwitchTab = true): Promise<void> {
  const name = row.name.trim();
  const birthDate = row.birthDate.trim();
  if (!name || !isValidIsoDate(birthDate)) {
    if (shouldSwitchTab) switchTab('prompt');
    setStateBox(
      promptStateBox,
      'error',
      'Nama dan tanggal lahir format YYYY-MM-DD wajib diisi valid sebelum menghitung prompt.',
    );
    return;
  }

  if (shouldSwitchTab) switchTab('prompt');
  setStateBox(promptStateBox, 'loading', `Menghitung Numerologi, Bazi Surya, dan Pinnacle untuk ${name}...`);

  try {
    const computed = await computePersona(row);
    renderPromptMetrics(computed.profile, computed.promptText);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal menghitung profil.';
    setStateBox(promptStateBox, 'error', `${msg} Periksa kembali input lalu coba lagi.`);
  }
}

function buildAntigravityMessage(
  items: Array<{ profile: PersonaProfile; promptText: string; tone: string }>,
  customPrompt: string,
): string {
  const header = [
    'Tolong tuliskan laporan Deep Persona lengkap (13 bagian analisis plus cerita novel interaktif di bagian akhir) dengan nada santai seperti teman, blak-blakan, tanpa em dash, dan simpan setiap hasilnya ke folder output/ menggunakan tool save_persona_report.',
    customPrompt ? `Instruksi tambahan pengguna: ${customPrompt}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const sections = items.map(({ profile, promptText, tone }, idx) => {
    const n = profile.numerology;
    const b = profile.bazi;
    const p = profile.pinnacles;
    const activeCycle = p.cycles.find((c) => c.isCurrent) ?? p.cycles[0];
    const pinnacleSummary = p.cycles
      .map((c) => `S${c.cycleNumber}(${c.ageRangeLabel}): P${c.pinnacle}/C${c.challenge}`)
      .join(', ');
    const elSummary = `Air=${b.elements.water}, Logam=${b.elements.metal}, Kayu=${b.elements.wood}, Api=${b.elements.fire}, Tanah=${b.elements.earth}`;

    return [
      `=== SUBJEK ${idx + 1}: ${profile.name} (${profile.birthDate}, usia ${profile.age} th, nada: ${tone}) ===`,
      `Numerologi: Life Path ${n.lifePath.display}, Birthday ${n.birthday.display}, Destiny ${n.expression.display}, Soul Urge ${n.soulUrge.display}, Personality ${n.personality.display}, Maturity ${n.maturity.display}, Karmic Lessons [${n.karmicLessons.join(', ') || 'nihil'}], Karmic Debts [${n.karmicDebts.join(', ') || 'nihil'}].`,
      `Zodiak: Barat ${profile.zodiac.western.sign} (${profile.zodiac.western.element}), Shio Surya ${profile.zodiac.chinese.display}.`,
      `Bazi 3 Pilar: Year ${b.yearPillar.display}, Month ${b.monthPillar.display}, Day ${b.dayPillar.display}; Day Master ${b.dayMaster.stem} ${b.dayMaster.metaphorId}; Skor Elemen: ${elSummary}.`,
      `Pinnacle & Challenge: ${pinnacleSummary}. Fase aktif: Siklus ${activeCycle.cycleNumber} (${activeCycle.ageRangeLabel}).`,
      `Prompt terstruktur:\n${promptText}`,
    ].join('\n');
  });

  return `${header}\n\n${sections.join('\n\n')}`;
}

function setBusy(busy: boolean): void {
  state.busy = busy;
  btnRunGenerate.disabled = busy;
  btnSendAntigravity.disabled = busy;
  btnAddRow.disabled = busy;
  btnFillSample.disabled = busy;
  btnDownloadTemplate.disabled = busy;
  btnImportExcel.disabled = busy;
}

async function runGeneration(forceAntigravity = false): Promise<void> {
  if (state.busy) return;

  const mode: GenMode = forceAntigravity
    ? 'antigravity'
    : (genModeSelect.value as GenMode);

  if (mode === 'antigravity' && !state.caps?.message) {
    setStateBox(
      runStatus,
      'error',
      'Mode Antigravity Inline (Chat) tidak tersedia pada tampilan sidebar ini. Gunakan Offline Blueprint atau Gemini API.',
    );
    return;
  }

  if (state.rows.length === 0) {
    setStateBox(
      runStatus,
      'error',
      'Antrean masih kosong. Tambahkan minimal satu baris subjek sebelum menjalankan generasi.',
    );
    return;
  }

  const invalidIndex = state.rows.findIndex(
    (r) => !r.name.trim() || !isValidIsoDate(r.birthDate.trim()),
  );
  if (invalidIndex !== -1) {
    setStateBox(
      runStatus,
      'error',
      `Baris #${invalidIndex + 1} belum lengkap atau tanggal lahir bukan format YYYY-MM-DD yang valid. Perbaiki dulu lalu coba lagi.`,
    );
    return;
  }

  const targetRows = [...state.rows];
  const tone = genToneSelect.value;
  const customPrompt = customPromptInput.value.trim();
  const model = geminiModelSelect.value;
  const apiKey = geminiApiKeyInput.value.trim();

  setBusy(true);
  runResults.hidden = true;
  runResults.replaceChildren();

  try {
    if (mode === 'antigravity') {
      const computedItems: Array<{ profile: PersonaProfile; promptText: string; tone: string }> = [];
      for (let i = 0; i < targetRows.length; i++) {
        const row = targetRows[i];
        setStateBox(
          runStatus,
          'loading',
          `Menghitung profil & menyusun fakta (${i + 1}/${targetRows.length}): ${row.name.trim()}...`,
        );
        const computed = await computePersona(row);
        computedItems.push({
          profile: computed.profile,
          promptText: computed.promptText,
          tone: row.tone || tone,
        });
      }

      if (computedItems.length > 0) {
        renderPromptMetrics(computedItems[0].profile, computedItems[0].promptText);
      }

      setStateBox(runStatus, 'loading', 'Mengirim instruksi dan fakta terhitung ke chat Antigravity...');
      const text = buildAntigravityMessage(computedItems, customPrompt);
      const sendRes = await app.sendMessage({
        role: 'user',
        content: [{ type: 'text', text }],
      });

      if (sendRes?.isError) {
        throw new Error('Host menolak pengiriman pesan ke percakapan.');
      }

      setStateBox(
        runStatus,
        'ok',
        `Instruksi untuk ${computedItems.length} subjek telah dikirim ke chat Antigravity. Setelah laporan disimpan via save_persona_report, cek tab Arsip.`,
      );
      return;
    }

    let okCount = 0;
    let errCount = 0;
    runResults.hidden = false;

    for (let i = 0; i < targetRows.length; i++) {
      const row = targetRows[i];
      setStateBox(
        runStatus,
        'loading',
        `Membuat laporan ${mode === 'gemini' ? 'Gemini API' : 'Offline Blueprint'} (${i + 1}/${targetRows.length}): ${row.name.trim()}...`,
      );

      try {
        const res = await app.callServerTool({
          name: 'app_generate_persona',
          arguments: {
            name: row.name.trim(),
            birthDate: row.birthDate.trim(),
            mode,
            model,
            tone: row.tone || tone,
            ...(apiKey ? { apiKey } : {}),
            ...(customPrompt ? { customPrompt } : {}),
          },
        });
        const data = parseToolJson<GenerateResult>(res);
        if (!data.ok || !data.filename) {
          throw new Error(data.error || 'Gagal membuat laporan.');
        }

        okCount++;
        if (data.profile && data.promptText) {
          renderPromptMetrics(data.profile, data.promptText);
        }

        const li = document.createElement('li');
        li.className = 'result-item result-item--ok';
        const meta = document.createElement('div');
        meta.className = 'result-meta';
        const strong = document.createElement('span');
        strong.className = 'result-name';
        strong.textContent = data.filename;
        const detail = document.createElement('span');
        detail.className = 'result-detail';
        detail.textContent = data.warning
          ? `Mode: ${data.modeUsed ?? mode} (${data.warning})`
          : `Berhasil disimpan ke output/ (mode: ${data.modeUsed ?? mode})`;
        meta.append(strong, detail);

        const btnView = document.createElement('button');
        btnView.type = 'button';
        btnView.className = 'btn btn-sm';
        btnView.textContent = 'Lihat di Arsip';
        btnView.addEventListener('click', () => {
          switchTab('arsip');
          void loadOutputsList(data.filename);
        });

        li.append(meta, btnView);
        runResults.appendChild(li);
      } catch (rowErr) {
        errCount++;
        const msg = rowErr instanceof Error ? rowErr.message : 'Error tidak diketahui.';
        const li = document.createElement('li');
        li.className = 'result-item result-item--err';
        const meta = document.createElement('div');
        meta.className = 'result-meta';
        const strong = document.createElement('span');
        strong.className = 'result-name';
        strong.textContent = `${row.name.trim()} (${row.birthDate.trim()})`;
        const detail = document.createElement('span');
        detail.className = 'result-detail';
        detail.textContent = `Gagal: ${msg}`;
        meta.append(strong, detail);
        li.appendChild(meta);
        runResults.appendChild(li);
      }
    }

    if (okCount > 0) {
      state.outputsLoaded = false;
      void loadOutputsList();
    }

    if (errCount === 0) {
      setStateBox(runStatus, 'ok', `Selesai: ${okCount} laporan berhasil dibuat dan disimpan ke output/.`);
    } else if (okCount > 0) {
      setStateBox(
        runStatus,
        'warn',
        `Selesai sebagian: ${okCount} berhasil, ${errCount} gagal. Periksa detail per baris di bawah.`,
      );
    } else {
      setStateBox(
        runStatus,
        'error',
        `Semua ${errCount} baris gagal diproses. Periksa pesan error di bawah sebelum mencoba lagi.`,
      );
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat eksekusi.';
    setStateBox(runStatus, 'error', `${msg} Periksa input atau koneksi server MCP lalu coba lagi.`);
  } finally {
    setBusy(false);
  }
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function handleDownloadTemplate(): Promise<void> {
  setStateBox(excelFeedback, 'loading', 'Menyiapkan template Excel (.xlsx)...');
  try {
    const res = await app.callServerTool({
      name: 'app_export_excel_template',
      arguments: {},
    });
    const data = parseToolJson<{ ok: boolean; filename: string; base64: string; error?: string }>(res);
    if (!data.ok || !data.base64) {
      throw new Error(data.error || 'Template Excel kosong.');
    }

    const bytes = base64ToUint8Array(data.base64);
    const blob = new Blob([bytes.buffer as ArrayBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = data.filename || 'deep-persona-template.xlsx';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    setStateBox(
      excelFeedback,
      'ok',
      `Template ${anchor.download} berhasil dibuat dan diunduh. Isi kolom Name & BirthDate lalu impor kembali.`,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal mengunduh template Excel.';
    setStateBox(excelFeedback, 'error', msg);
  }
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIndex = result.indexOf(',');
      if (commaIndex === -1) {
        reject(new Error('Format data file tidak dapat dibaca sebagai base64.'));
        return;
      }
      resolve(result.slice(commaIndex + 1));
    };
    reader.onerror = () => {
      reject(new Error('Gagal membaca file dari disk.'));
    };
    reader.readAsDataURL(file);
  });
}

async function handleImportExcelFile(file: File): Promise<void> {
  setStateBox(excelFeedback, 'loading', `Membaca dan memvalidasi ${file.name}...`);
  try {
    const base64 = await readFileAsBase64(file);
    const res = await app.callServerTool({
      name: 'app_parse_excel',
      arguments: { base64 },
    });
    const data = parseToolJson<{
      ok: boolean;
      rows: ParsedExcelRow[];
      errors: ParsedExcelError[];
      error?: string;
    }>(res);

    if (!data.ok) {
      throw new Error(data.error || 'Gagal memproses file Excel.');
    }

    if (data.rows.length === 0) {
      const firstErr = data.errors[0]?.message ?? 'Tidak ditemukan baris valid pada sheet Inputs.';
      setStateBox(excelFeedback, 'error', `Impor kosong: ${firstErr}`);
      return;
    }

    state.rows = data.rows.map((r) => ({
      id: nextRowId++,
      name: r.name,
      birthDate: r.birthDate,
      tone: r.tone,
      notes: r.notes,
    }));
    renderRows();

    const errSummary =
      data.errors.length > 0
        ? ` (${data.errors.length} baris dilewati karena tidak valid, misalnya baris ${data.errors[0].row}: ${data.errors[0].message})`
        : '';
    setStateBox(
      excelFeedback,
      data.errors.length > 0 ? 'warn' : 'ok',
      `Berhasil memuat ${data.rows.length} subjek dari ${file.name}${errSummary}.`,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal mengimpor file Excel.';
    setStateBox(excelFeedback, 'error', msg);
  } finally {
    excelFileInput.value = '';
  }
}

async function copyPromptToClipboard(): Promise<void> {
  const text = promptPreviewText.value.trim();
  if (!text) return;

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      throw new Error('Clipboard API unavailable');
    }
    setStateBox(promptStateBox, 'ok', 'Prompt terstruktur disalin ke clipboard.');
  } catch {
    promptPreviewText.focus();
    promptPreviewText.select();
    const copied = document.execCommand('copy');
    if (copied) {
      setStateBox(promptStateBox, 'ok', 'Prompt terstruktur disalin ke clipboard.');
    } else {
      setStateBox(
        promptStateBox,
        'warn',
        'Clipboard dibatasi browser frame. Teks sudah diseleksi, tekan Ctrl+C untuk menyalin.',
      );
    }
  }
}

async function attachPromptToContext(): Promise<void> {
  if (!state.caps?.updateModelContext || !state.activeProfile || !state.activePromptText) return;
  const p = state.activeProfile;
  const custom = customPromptInput.value.trim();
  const contextText = [
    `Subjek Deep Persona aktif: ${p.name} (${p.birthDate}, usia ${p.age} tahun)`,
    `Numerologi: Life Path ${p.numerology.lifePath.display}, Destiny ${p.numerology.expression.display}, Soul Urge ${p.numerology.soulUrge.display}, Maturity ${p.numerology.maturity.display}`,
    `Bazi: Year ${p.bazi.yearPillar.display}, Month ${p.bazi.monthPillar.display}, Day ${p.bazi.dayPillar.display}, Day Master ${p.bazi.dayMaster.stem} (${p.bazi.dayMaster.metaphorId})`,
    `Zodiak: ${p.zodiac.western.sign} & Shio ${p.zodiac.chinese.display}`,
    custom ? `Instruksi tambahan: ${custom}` : '',
    '',
    state.activePromptText,
  ]
    .filter(Boolean)
    .join('\n');

  try {
    await app.updateModelContext({
      content: [{ type: 'text', text: contextText }],
    });
    setStateBox(
      promptStateBox,
      'ok',
      `Konteks ${p.name} dilampirkan ke chat. Kirim pesan berikutnya agar agen langsung memakainya.`,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal melampirkan konteks ke chat.';
    setStateBox(promptStateBox, 'error', msg);
  }
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function formatDateLabel(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('id-ID', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function renderOutputsList(selectFilename?: string): void {
  archiveList.replaceChildren();
  archiveCount.textContent = state.outputs.length > 0 ? `${state.outputs.length} file` : '';

  if (state.outputs.length === 0) {
    archiveLayout.hidden = true;
    setStateBox(
      archiveStateBox,
      'info',
      'Belum ada file laporan .html di folder output/. Buat laporan terlebih dahulu lewat tab Input.',
    );
    return;
  }

  hideBox(archiveStateBox);
  archiveLayout.hidden = false;

  for (const item of state.outputs) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'archive-item-btn';
    const isSelected = state.selectedOutput?.filename === item.filename;
    btn.setAttribute('aria-current', String(isSelected));

    const nameSpan = document.createElement('span');
    nameSpan.className = 'archive-item-name';
    nameSpan.textContent = item.filename;

    const metaSpan = document.createElement('span');
    metaSpan.className = 'archive-item-meta';
    metaSpan.textContent = `${formatBytes(item.size)} - ${formatDateLabel(item.modifiedAt)}`;

    btn.append(nameSpan, metaSpan);
    btn.addEventListener('click', () => {
      void loadOutputExcerpt(item);
    });
    li.appendChild(btn);
    archiveList.appendChild(li);
  }

  if (selectFilename) {
    const match = state.outputs.find((f) => f.filename === selectFilename);
    if (match) {
      void loadOutputExcerpt(match);
    }
  } else if (!state.selectedOutput && state.outputs.length > 0) {
    void loadOutputExcerpt(state.outputs[0]);
  }
}

async function loadOutputsList(selectFilename?: string): Promise<void> {
  setStateBox(archiveStateBox, 'loading', 'Memuat daftar file di output/...');
  try {
    const res = await app.callServerTool({
      name: 'app_list_outputs',
      arguments: {},
    });
    const data = parseToolJson<{ ok: boolean; files: OutputFileItem[]; error?: string }>(res);
    if (!data.ok || !Array.isArray(data.files)) {
      throw new Error(data.error || 'Gagal membaca daftar output.');
    }
    state.outputs = data.files;
    state.outputsLoaded = true;
    renderOutputsList(selectFilename);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal memuat daftar output.';
    archiveLayout.hidden = true;
    setStateBox(archiveStateBox, 'error', `${msg} Tekan Muat ulang untuk mencoba lagi.`);
  }
}

async function loadOutputExcerpt(item: OutputFileItem): Promise<void> {
  state.selectedOutput = item;
  for (const btn of archiveList.querySelectorAll<HTMLButtonElement>('.archive-item-btn')) {
    const nameEl = btn.querySelector('.archive-item-name');
    btn.setAttribute('aria-current', String(nameEl?.textContent === item.filename));
  }

  readerTitle.textContent = item.filename;
  readerSubtitle.textContent = `${formatBytes(item.size)} - memuat ringkasan...`;
  btnOpenIdePane.disabled = false;
  readerExcerpt.hidden = true;
  setStateBox(readerStateBox, 'loading', `Membaca ringkasan ${item.filename}...`);

  try {
    const res = await app.callServerTool({
      name: 'app_read_output',
      arguments: { filename: item.filename },
    });
    const data = parseToolJson<{
      ok: boolean;
      filename: string;
      fileUri: string;
      title: string;
      textExcerpt: string;
      size: number;
      error?: string;
    }>(res);

    if (!data.ok) {
      throw new Error(data.error || 'Gagal membaca isi laporan.');
    }

    state.selectedOutput = { ...item, fileUri: data.fileUri || item.fileUri };
    readerTitle.textContent = data.title || data.filename;
    readerSubtitle.textContent = `${data.filename} (${formatBytes(data.size)})`;
    readerExcerpt.textContent = data.textExcerpt || 'Ringkasan teks tidak tersedia.';
    readerExcerpt.hidden = false;
    hideBox(readerStateBox);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal membaca file laporan.';
    setStateBox(readerStateBox, 'error', msg);
  }
}

async function openSelectedInIdePane(): Promise<void> {
  const item = state.selectedOutput;
  if (!item?.fileUri) return;

  setStateBox(readerStateBox, 'loading', `Membuka ${item.filename} di IDE side pane...`);
  try {
    const res = await app.request(
      {
        method: 'com.google.antigravity/toggle-aux-pane',
        params: {
          tabType: 'fileView',
          uri: item.fileUri,
        },
      },
      ToggleAuxPaneSchema,
    );

    if (res?.isError) {
      setStateBox(
        readerStateBox,
        'warn',
        `Side pane IDE tidak tersedia pada tampilan ini (misalnya sidebar global). File tersimpan di output/${item.filename}.`,
      );
      return;
    }

    setStateBox(readerStateBox, 'ok', `${item.filename} dibuka pada tab IDE side pane.`);
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    const code = (err as { code?: number } | null)?.code;
    if (code === -32601 || rawMsg.includes('-32601') || /method not found/i.test(rawMsg)) {
      setStateBox(
        readerStateBox,
        'warn',
        `Host MCP ini belum mendukung pembukaan file di IDE side pane (-32601). File laporan tetap tersimpan di output/${item.filename}.`,
      );
      return;
    }
    setStateBox(readerStateBox, 'error', `Gagal membuka IDE pane: ${rawMsg}`);
  }
}

// Wire DOM interactions
for (const btn of tabButtons) {
  btn.addEventListener('click', () => {
    const id = btn.id.replace('tab-', '') as TabId;
    switchTab(id);
  });

  btn.addEventListener('keydown', (ev) => {
    const currentIndex = tabButtons.indexOf(btn);
    if (currentIndex === -1) return;
    let nextIndex: number | null = null;
    if (ev.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabButtons.length;
    if (ev.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabButtons.length) % tabButtons.length;
    if (ev.key === 'Home') nextIndex = 0;
    if (ev.key === 'End') nextIndex = tabButtons.length - 1;
    if (nextIndex !== null) {
      ev.preventDefault();
      const targetId = tabButtons[nextIndex].id.replace('tab-', '') as TabId;
      switchTab(targetId, true);
    }
  });
}

btnAddRow.addEventListener('click', () => addSubjectRow());
btnEmptyAdd.addEventListener('click', () => addSubjectRow());
btnFillSample.addEventListener('click', fillSolahudinSample);
btnEmptySample.addEventListener('click', fillSolahudinSample);

btnDownloadTemplate.addEventListener('click', () => {
  void handleDownloadTemplate();
});
btnImportExcel.addEventListener('click', () => {
  excelFileInput.click();
});
excelFileInput.addEventListener('change', () => {
  const file = excelFileInput.files?.[0];
  if (file) {
    void handleImportExcelFile(file);
  }
});

genModeSelect.addEventListener('change', syncModeControls);
btnRunGenerate.addEventListener('click', () => {
  void runGeneration(false);
});
btnSendAntigravity.addEventListener('click', () => {
  void runGeneration(true);
});

btnRefreshPrompt.addEventListener('click', () => {
  const target = getFirstTargetRow();
  if (target) {
    void previewSubjectRow(target, false);
  } else {
    setStateBox(
      promptStateBox,
      'error',
      'Belum ada baris subjek dengan nama dan tanggal lahir YYYY-MM-DD yang valid di tab Input.',
    );
  }
});
btnCopyPrompt.addEventListener('click', () => {
  void copyPromptToClipboard();
});
btnAttachContext.addEventListener('click', () => {
  void attachPromptToContext();
});

btnRefreshArchive.addEventListener('click', () => {
  void loadOutputsList();
});
btnOpenIdePane.addEventListener('click', () => {
  void openSelectedInIdePane();
});

// Initialize MCP App BEFORE calling app.connect()
const app = new App({ name: 'Deep Persona', version: '1.0.0' }, {});

app.ontoolinput = ({ arguments: args }) => {
  const record = (args ?? {}) as { name?: unknown; birthDate?: unknown; tone?: unknown };
  const inName = typeof record.name === 'string' ? record.name.trim() : '';
  const inDate = typeof record.birthDate === 'string' ? record.birthDate.trim() : '';
  const inTone = typeof record.tone === 'string' ? record.tone.trim() : '';

  if (inTone === 'santai' || inTone === 'blak-blakan') {
    genToneSelect.value = inTone;
  }

  if (inName || inDate) {
    if (
      state.rows.length === 1 &&
      !state.rows[0].name.trim() &&
      !state.rows[0].birthDate.trim()
    ) {
      state.rows[0].name = inName;
      state.rows[0].birthDate = inDate;
    } else if (
      !state.rows.some((r) => r.name.trim() === inName && r.birthDate.trim() === inDate)
    ) {
      state.rows.unshift({ id: nextRowId++, name: inName, birthDate: inDate });
    }
    renderRows();
    setStateBox(runStatus, 'loading', `Memuat profil awal untuk ${inName || 'subjek'}...`);
  }
};

app.ontoolresult = (result) => {
  if (result.isError) {
    const errText = result.content?.find((c) => c.type === 'text' && 'text' in c)?.text;
    setStateBox(runStatus, 'error', errText || 'Tool gagal dijalankan.');
    return;
  }

  const sc = (result.structuredContent ?? {}) as OpenToolStructuredContent;

  if (typeof sc.hasGeminiKey === 'boolean') {
    state.hasGeminiKey = sc.hasGeminiKey;
    updateServerKeyLabel();
  }

  if (Array.isArray(sc.outputs)) {
    state.outputs = sc.outputs;
    state.outputsLoaded = true;
    renderOutputsList(sc.filename);
  }

  if (sc.profile) {
    if (
      state.rows.length === 1 &&
      !state.rows[0].name.trim() &&
      !state.rows[0].birthDate.trim()
    ) {
      state.rows[0].name = sc.profile.name;
      state.rows[0].birthDate = sc.profile.birthDate;
      renderRows();
    }
    renderPromptMetrics(sc.profile, sc.promptText ?? '');
  }

  if (sc.filename) {
    setStateBox(
      runStatus,
      sc.warning ? 'warn' : 'ok',
      `Laporan ${sc.filename} dibuat (${sc.modeUsed ?? 'offline'}).${sc.warning ? ` ${sc.warning}` : ''}`,
    );
  } else if (runStatus.getAttribute('data-tone') === 'loading') {
    hideBox(runStatus);
  }
};

app.ontoolcancelled = (params) => {
  const reason = params?.reason ? ` (${params.reason})` : '';
  setStateBox(runStatus, 'warn', `Eksekusi tool dibatalkan oleh host${reason}.`);
};

app.onhostcontextchanged = (ctx) => {
  applyHostContext(ctx);
};

// Initial render while connecting
renderRows();
updateServerKeyLabel();

try {
  await app.connect();
  state.connected = true;
  applyHostContext(app.getHostContext());
  applyCapabilities(app.getHostCapabilities());
} catch (err) {
  const msg = err instanceof Error ? err.message : 'Koneksi ke host MCP gagal.';
  applyCapabilities(undefined);
  setStateBox(
    runStatus,
    'error',
    `Tidak terhubung ke host MCP: ${msg}. Jalankan tampilan ini melalui tool Antigravity MCP.`,
  );
}
