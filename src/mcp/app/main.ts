import {
  App,
  applyHostFonts,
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
  reused?: boolean;
  warning?: string;
  error?: string;
}

interface OpenToolStructuredContent {
  profile?: PersonaProfile | null;
  promptText?: string | null;
  modeUsed?: 'gemini' | 'offline' | 'inline';
  saved?: boolean;
  reused?: boolean;
  filename?: string;
  fileUri?: string;
  warning?: string;
  workspaceRoot?: string;
  hasGeminiKey?: boolean;
}

interface ParsedExcelRow {
  name: string;
  birthDate: string;
  tone?: string;
}

interface ParsedExcelError {
  row: number;
  message: string;
}

type StateTone = 'info' | 'loading' | 'ok' | 'error' | 'warn';

const ToggleAuxPaneSchema = z
  .object({
    isError: z.boolean().optional(),
  })
  .passthrough();

const EXAMPLE_SUBJECT = {
  name: 'Solahudin',
  birthDate: '1987-11-20',
};

let nextRowId = 1;
const state = {
  connected: false,
  hasExplicitInput: false,
  rows: [{ id: nextRowId++, name: '', birthDate: '' }] as SubjectRow[],
  caps: undefined as McpUiHostCapabilities | undefined,
  busy: false,
};

// DOM References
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
const btnGenerate = requireEl<HTMLButtonElement>('btn-generate');

const resultCard = requireEl('result-card');
const runStatus = requireEl('run-status');
const summaryContainer = requireEl('summary-container');
const runResults = requireEl('run-results');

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

function showResultCard(): void {
  resultCard.hidden = false;
}

function applyHostContext(ctx: McpUiHostContext | undefined): void {
  if (!ctx) return;
  if (ctx.styles?.css?.fonts) {
    applyHostFonts(ctx.styles.css.fonts);
  }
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

function renderRows(): void {
  subjectRowsContainer.replaceChildren();
  const hasRows = state.rows.length > 0;
  rowsEmptyState.hidden = hasRows;
  subjectRowsContainer.hidden = !hasRows;

  state.rows.forEach((row, index) => {
    const rowEl = document.createElement('div');
    rowEl.className = 'subject-row';
    rowEl.dataset.rowId = String(row.id);

    const rowBadge = document.createElement('span');
    rowBadge.className = 'row-index-badge';
    rowBadge.setAttribute('aria-hidden', 'true');
    rowBadge.textContent = String(index + 1).padStart(2, '0');

    const nameField = document.createElement('div');
    nameField.className = 'field';
    const nameId = `row-name-${row.id}`;
    const nameLabel = document.createElement('label');
    nameLabel.className = 'field-label';
    nameLabel.setAttribute('for', nameId);
    nameLabel.textContent = state.rows.length > 1 ? `Nama subjek #${index + 1}` : 'Nama';
    const nameInput = document.createElement('input');
    nameInput.id = nameId;
    nameInput.type = 'text';
    nameInput.className = 'input';
    nameInput.placeholder = 'Masukkan nama lengkap';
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
    dateLabel.textContent = 'Tanggal Lahir';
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

    const btnRemove = document.createElement('button');
    btnRemove.type = 'button';
    btnRemove.className = 'btn btn-danger';
    btnRemove.textContent = 'Hapus';
    btnRemove.setAttribute('aria-label', `Hapus baris subjek ${index + 1}`);
    btnRemove.addEventListener('click', () => {
      state.rows = state.rows.filter((item) => item.id !== row.id);
      renderRows();
    });

    actions.append(btnRemove);
    rowEl.append(rowBadge, nameField, dateField, actions);
    subjectRowsContainer.appendChild(rowEl);
  });
}

function addSubjectRow(name = '', birthDate = ''): void {
  state.rows.push({ id: nextRowId++, name, birthDate });
  renderRows();
}

function fillExampleRow(): void {
  if (
    state.rows.length === 1 &&
    !state.rows[0].name.trim() &&
    !state.rows[0].birthDate.trim()
  ) {
    state.rows[0].name = EXAMPLE_SUBJECT.name;
    state.rows[0].birthDate = EXAMPLE_SUBJECT.birthDate;
  } else if (
    !state.rows.some(
      (r) =>
        r.name.trim().toLowerCase() === EXAMPLE_SUBJECT.name.toLowerCase() &&
        r.birthDate.trim() === EXAMPLE_SUBJECT.birthDate,
    )
  ) {
    state.rows.push({
      id: nextRowId++,
      name: EXAMPLE_SUBJECT.name,
      birthDate: EXAMPLE_SUBJECT.birthDate,
    });
  }
  renderRows();
  setStateBox(
    excelFeedback,
    'ok',
    'Data contoh telah diisikan ke antrean. Tekan Generate untuk memproses.',
  );
}

function parseToolJson<T>(result: {
  isError?: boolean;
  content?: Array<{ type: string; text?: string }>;
  structuredContent?: unknown;
}): T {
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
  const res = await app.callServerTool({
    name: 'app_compute_persona',
    arguments: {
      name: row.name.trim(),
      birthDate: row.birthDate.trim(),
      ...(row.tone ? { tone: row.tone } : {}),
    },
  });
  const data = parseToolJson<ComputeResult>(res);
  if (!data.ok || !data.profile) {
    throw new Error(data.error || 'Gagal menghitung profil persona.');
  }
  return data;
}

function createSummaryPill(label: string, value: string): HTMLElement {
  const pill = document.createElement('div');
  pill.className = 'summary-pill';

  const labelEl = document.createElement('span');
  labelEl.className = 'summary-label';
  labelEl.textContent = label;

  const valueEl = document.createElement('strong');
  valueEl.className = 'summary-value';
  valueEl.textContent = value;

  pill.append(labelEl, valueEl);
  return pill;
}

function renderSummaryProfiles(profiles: PersonaProfile[]): void {
  summaryContainer.replaceChildren();
  if (profiles.length === 0) {
    summaryContainer.hidden = true;
    return;
  }

  for (const profile of profiles) {
    const block = document.createElement('div');
    block.className = 'summary-subject';

    if (profiles.length > 1) {
      const heading = document.createElement('h3');
      heading.className = 'summary-subject-title';
      heading.textContent = `${profile.name} (${profile.formattedBirthDate})`;
      block.appendChild(heading);
    }

    const grid = document.createElement('div');
    grid.className = 'summary-grid';

    const activeCycle =
      profile.pinnacles.cycles.find((c) => c.isCurrent) ??
      profile.pinnacles.cycles[profile.pinnacles.currentCycleIndex] ??
      profile.pinnacles.cycles[0];

    const pinnacleText = activeCycle
      ? `Siklus ${activeCycle.cycleNumber}: P${activeCycle.pinnacle} / C${activeCycle.challenge} (${activeCycle.ageRangeLabel})`
      : '-';

    grid.append(
      createSummaryPill('Life Path', profile.numerology.lifePath.display),
      createSummaryPill('Destiny', profile.numerology.expression.display),
      createSummaryPill(
        'Day Master',
        `${profile.bazi.dayMaster.stem} (${profile.bazi.dayMaster.metaphorId})`,
      ),
      createSummaryPill('Fase Aktif', pinnacleText),
    );

    block.appendChild(grid);
    summaryContainer.appendChild(block);
  }

  summaryContainer.hidden = false;
}

function appendOutputSuccessItem(
  filename: string,
  fileUri: string | undefined,
  detailText: string,
  reused = false,
): void {
  runResults.hidden = false;
  const li = document.createElement('li');
  li.className = 'result-item result-item--ok';

  const meta = document.createElement('div');
  meta.className = 'result-meta';

  const titleRow = document.createElement('div');
  titleRow.className = 'result-title-row';

  const strong = document.createElement('span');
  strong.className = 'result-name';
  strong.textContent = filename;
  titleRow.appendChild(strong);

  if (reused) {
    const reusedBadge = document.createElement('span');
    reusedBadge.className = 'reused-badge';
    reusedBadge.textContent = 'Tersimpan (konsisten)';
    titleRow.appendChild(reusedBadge);
  }

  const detail = document.createElement('span');
  detail.className = 'result-detail';
  detail.textContent = detailText;

  meta.append(titleRow, detail);
  li.appendChild(meta);

  if (fileUri) {
    const btnPane = document.createElement('button');
    btnPane.type = 'button';
    btnPane.className = 'btn btn-soft';
    btnPane.textContent = 'Buka di IDE Pane';
    btnPane.addEventListener('click', () => {
      void openInIdePane(filename, fileUri);
    });
    li.appendChild(btnPane);
  }

  runResults.appendChild(li);
}

function appendOutputErrorItem(label: string, message: string): void {
  runResults.hidden = false;
  const li = document.createElement('li');
  li.className = 'result-item result-item--err';

  const meta = document.createElement('div');
  meta.className = 'result-meta';

  const strong = document.createElement('span');
  strong.className = 'result-name';
  strong.textContent = label;

  const detail = document.createElement('span');
  detail.className = 'result-detail';
  detail.textContent = `Gagal: ${message}`;

  meta.append(strong, detail);
  li.appendChild(meta);
  runResults.appendChild(li);
}

async function openInIdePane(filename: string, fileUri: string): Promise<void> {
  showResultCard();
  setStateBox(runStatus, 'loading', `Membuka ${filename} di IDE side pane...`);
  try {
    const res = await app.request(
      {
        method: 'com.google.antigravity/toggle-aux-pane',
        params: {
          tabType: 'fileView',
          uri: fileUri,
        },
      },
      ToggleAuxPaneSchema,
    );

    if (res?.isError) {
      setStateBox(
        runStatus,
        'warn',
        `Side pane IDE tidak tersedia pada tampilan ini. File tersimpan di output/${filename}.`,
      );
      return;
    }

    setStateBox(runStatus, 'ok', `${filename} dibuka pada tab IDE side pane.`);
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    const code = (err as { code?: number } | null)?.code;
    if (code === -32601 || rawMsg.includes('-32601') || /method not found/i.test(rawMsg)) {
      setStateBox(
        runStatus,
        'warn',
        `Host MCP ini belum mendukung pembukaan file di IDE side pane (-32601). File laporan tetap tersimpan di output/${filename}.`,
      );
      return;
    }
    setStateBox(runStatus, 'error', `Gagal membuka IDE pane: ${rawMsg}`);
  }
}

function buildAntigravityMessage(
  items: Array<{ profile: PersonaProfile; promptText: string; tone?: string }>,
): string {
  const header =
    'Tolong tuliskan laporan Deep Persona lengkap (13 bagian analisis plus cerita novel interaktif di bagian akhir) dengan nada santai seperti teman, blak-blakan, tanpa em dash, dan simpan setiap hasilnya ke folder output/ menggunakan tool save_persona_report.';

  const sections = items.map(({ profile, promptText, tone }, idx) => {
    const n = profile.numerology;
    const b = profile.bazi;
    const p = profile.pinnacles;
    const activeCycle = p.cycles.find((c) => c.isCurrent) ?? p.cycles[0];
    const pinnacleSummary = p.cycles
      .map((c) => `S${c.cycleNumber}(${c.ageRangeLabel}): P${c.pinnacle}/C${c.challenge}`)
      .join(', ');
    const elSummary = `Air=${b.elements.water}, Logam=${b.elements.metal}, Kayu=${b.elements.wood}, Api=${b.elements.fire}, Tanah=${b.elements.earth}`;
    const toneNote = tone ? `, nada: ${tone}` : '';

    return [
      `=== SUBJEK ${idx + 1}: ${profile.name} (${profile.birthDate}, usia ${profile.age} th${toneNote}) ===`,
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
  btnGenerate.disabled = busy;
  btnAddRow.disabled = busy;
  btnFillSample.disabled = busy;
  btnDownloadTemplate.disabled = busy;
  btnImportExcel.disabled = busy;
  btnEmptyAdd.disabled = busy;
  btnEmptySample.disabled = busy;
}

async function runGeneration(): Promise<void> {
  if (state.busy) return;

  showResultCard();

  if (state.rows.length === 0) {
    summaryContainer.hidden = true;
    runResults.hidden = true;
    setStateBox(
      runStatus,
      'error',
      'Daftar subjek masih kosong. Tambahkan minimal satu baris nama dan tanggal lahir sebelum menjalankan Generate.',
    );
    return;
  }

  const invalidIndex = state.rows.findIndex(
    (r) => !r.name.trim() || !isValidIsoDate(r.birthDate.trim()),
  );
  if (invalidIndex !== -1) {
    summaryContainer.hidden = true;
    runResults.hidden = true;
    setStateBox(
      runStatus,
      'error',
      `Baris #${invalidIndex + 1} belum lengkap atau tanggal lahir tidak valid. Lengkapi nama dan tanggal lahir lalu coba lagi.`,
    );
    return;
  }

  const targetRows = [...state.rows];
  const canMessage = Boolean(state.caps?.message);

  setBusy(true);
  hideBox(excelFeedback);
  summaryContainer.hidden = true;
  summaryContainer.replaceChildren();
  runResults.hidden = true;
  runResults.replaceChildren();

  try {
    if (canMessage) {
      const computedItems: Array<{ profile: PersonaProfile; promptText: string; tone?: string }> = [];
      for (let i = 0; i < targetRows.length; i++) {
        const row = targetRows[i];
        setStateBox(
          runStatus,
          'loading',
          `Menghitung metrik karakter (${i + 1}/${targetRows.length}): ${row.name.trim()}...`,
        );
        const computed = await computePersona(row);
        computedItems.push({
          profile: computed.profile,
          promptText: computed.promptText,
          tone: row.tone,
        });
      }

      renderSummaryProfiles(computedItems.map((item) => item.profile));

      setStateBox(runStatus, 'loading', 'Mengirim data terhitung ke percakapan Antigravity...');
      const text = buildAntigravityMessage(computedItems);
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
        `Data terhitung untuk ${computedItems.length} subjek telah dikirim ke chat Antigravity. Laporan HTML akan disimpan ke folder output/.`,
      );
      return;
    }

    const completedProfiles: PersonaProfile[] = [];
    let okCount = 0;
    let errCount = 0;

    for (let i = 0; i < targetRows.length; i++) {
      const row = targetRows[i];
      setStateBox(
        runStatus,
        'loading',
        `Membuat laporan (${i + 1}/${targetRows.length}): ${row.name.trim()}...`,
      );

      try {
        const res = await app.callServerTool({
          name: 'app_generate_persona',
          arguments: {
            name: row.name.trim(),
            birthDate: row.birthDate.trim(),
            mode: 'auto',
            ...(row.tone ? { tone: row.tone } : {}),
          },
        });
        const data = parseToolJson<GenerateResult>(res);
        if (!data.ok || !data.filename) {
          throw new Error(data.error || 'Gagal membuat laporan.');
        }

        okCount++;
        if (data.profile) {
          completedProfiles.push(data.profile);
          renderSummaryProfiles(completedProfiles);
        }

        const detailText = data.warning
          ? `Mode ${data.modeUsed ?? 'offline'} (${data.warning})`
          : `Tersimpan di output/${data.filename}`;
        appendOutputSuccessItem(data.filename, data.fileUri, detailText, data.reused === true);
      } catch (rowErr) {
        errCount++;
        const msg = rowErr instanceof Error ? rowErr.message : 'Error tidak diketahui.';
        appendOutputErrorItem(`${row.name.trim()} (${row.birthDate.trim()})`, msg);
      }
    }

    if (errCount === 0) {
      setStateBox(
        runStatus,
        'ok',
        `Selesai: ${okCount} laporan berhasil dibuat dan disimpan ke folder output/.`,
      );
    } else if (okCount > 0) {
      setStateBox(
        runStatus,
        'warn',
        `Selesai sebagian: ${okCount} berhasil, ${errCount} gagal. Periksa detail per subjek di bawah.`,
      );
    } else {
      setStateBox(
        runStatus,
        'error',
        `Semua ${errCount} subjek gagal diproses. Periksa pesan error di bawah sebelum mencoba lagi.`,
      );
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses laporan.';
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
      `Template ${anchor.download} berhasil diunduh. Isi kolom Name dan BirthDate lalu impor kembali.`,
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

// Wire DOM interactions
btnAddRow.addEventListener('click', () => addSubjectRow());
btnEmptyAdd.addEventListener('click', () => addSubjectRow());
btnFillSample.addEventListener('click', fillExampleRow);
btnEmptySample.addEventListener('click', fillExampleRow);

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

btnGenerate.addEventListener('click', () => {
  void runGeneration();
});

// Initialize MCP App BEFORE calling app.connect()
const app = new App({ name: 'Deep Persona', version: '1.0.0' }, {});

app.ontoolinput = ({ arguments: args }) => {
  const record = (args ?? {}) as { name?: unknown; birthDate?: unknown; tone?: unknown };
  const inName = typeof record.name === 'string' ? record.name.trim() : '';
  const inDate = typeof record.birthDate === 'string' ? record.birthDate.trim() : '';
  const inTone = typeof record.tone === 'string' ? record.tone.trim() : '';

  state.hasExplicitInput = Boolean(inName || inDate);

  if (state.hasExplicitInput) {
    if (
      state.rows.length === 1 &&
      !state.rows[0].name.trim() &&
      !state.rows[0].birthDate.trim()
    ) {
      state.rows[0].name = inName;
      state.rows[0].birthDate = inDate;
      if (inTone) state.rows[0].tone = inTone;
    } else if (
      !state.rows.some((r) => r.name.trim() === inName && r.birthDate.trim() === inDate)
    ) {
      state.rows.unshift({
        id: nextRowId++,
        name: inName,
        birthDate: inDate,
        ...(inTone ? { tone: inTone } : {}),
      });
    }
    renderRows();
    showResultCard();
    setStateBox(runStatus, 'loading', `Memuat data awal untuk ${inName || 'subjek'}...`);
  }
};

app.ontoolresult = (result) => {
  if (result.isError) {
    const errText = result.content?.find((c) => c.type === 'text' && 'text' in c)?.text;
    showResultCard();
    setStateBox(runStatus, 'error', errText || 'Tool gagal dijalankan.');
    return;
  }

  const sc = (result.structuredContent ?? {}) as OpenToolStructuredContent;
  const isGeneratedResult = Boolean(sc.filename || sc.modeUsed);

  if (isGeneratedResult && sc.profile) {
    if (
      state.rows.length === 1 &&
      !state.rows[0].name.trim() &&
      !state.rows[0].birthDate.trim()
    ) {
      state.rows[0].name = sc.profile.name;
      state.rows[0].birthDate = sc.profile.birthDate;
      renderRows();
    }
    showResultCard();
    renderSummaryProfiles([sc.profile]);
  }

  if (sc.filename) {
    showResultCard();
    runResults.replaceChildren();
    appendOutputSuccessItem(
      sc.filename,
      sc.fileUri,
      sc.warning
        ? `Mode ${sc.modeUsed ?? 'offline'} (${sc.warning})`
        : `Tersimpan di output/${sc.filename}`,
      sc.reused === true,
    );
    setStateBox(
      runStatus,
      sc.warning ? 'warn' : 'ok',
      `Laporan ${sc.filename} selesai dibuat (${sc.modeUsed ?? 'offline'}).${sc.warning ? ` ${sc.warning}` : ''}`,
    );
  } else if (sc.modeUsed === 'inline' && sc.profile) {
    showResultCard();
    setStateBox(
      runStatus,
      'ok',
      `Data terhitung untuk ${sc.profile.name} siap untuk penulisan laporan lengkap.`,
    );
  } else if (runStatus.getAttribute('data-tone') === 'loading') {
    hideBox(runStatus);
    if (summaryContainer.hidden && runResults.hidden) {
      resultCard.hidden = true;
    }
  }
};

app.ontoolcancelled = (params) => {
  const reason = params?.reason ? ` (${params.reason})` : '';
  showResultCard();
  setStateBox(runStatus, 'warn', `Eksekusi dibatalkan oleh host${reason}.`);
};

app.onhostcontextchanged = (ctx) => {
  applyHostContext(ctx);
};

// Initial render while connecting
renderRows();

try {
  await app.connect();
  state.connected = true;
  state.caps = app.getHostCapabilities();
  applyHostContext(app.getHostContext());
} catch (err) {
  const msg = err instanceof Error ? err.message : 'Koneksi ke host MCP gagal.';
  state.caps = undefined;
  showResultCard();
  setStateBox(
    runStatus,
    'error',
    `Tidak terhubung ke host MCP: ${msg}. Jalankan tampilan ini melalui tool Antigravity MCP.`,
  );
}
