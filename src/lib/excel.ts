import ExcelJS from 'exceljs';

export interface ParsedExcelRow {
  name: string;
  birthDate: string;
  tone?: string;
  notes?: string;
}

export interface ParsedExcelError {
  row: number;
  message: string;
}

export interface ParsedExcelResult {
  rows: ParsedExcelRow[];
  errors: ParsedExcelError[];
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

function formatYmd(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function unwrapCellValue(val: ExcelJS.CellValue): unknown {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) return val;
  if (typeof val === 'object') {
    if ('result' in val && val.result !== undefined) {
      return val.result;
    }
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map((part) => part.text ?? '').join('');
    }
    if ('text' in val && typeof val.text === 'string') {
      return val.text;
    }
    if ('hyperlink' in val && typeof val.text === 'string') {
      return val.text;
    }
  }
  return val;
}

function normalizeBirthDate(raw: unknown): string | null {
  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) return null;
    const year = raw.getUTCFullYear();
    const month = raw.getUTCMonth() + 1;
    const day = raw.getUTCDate();
    return isValidCalendarDate(year, month, day) ? formatYmd(year, month, day) : null;
  }

  if (typeof raw === 'number' && Number.isFinite(raw)) {
    // Excel 1900 serial date (serial 61 = 1900-03-01; epoch 1899-12-30 UTC handles >= 61 accurately)
    const wholeDays = Math.floor(raw);
    if (wholeDays <= 0 || wholeDays === 60) return null;
    const adjustedDays = wholeDays < 60 ? wholeDays + 1 : wholeDays;
    const utcMs = Date.UTC(1899, 11, 30) + adjustedDays * 86400000;
    const d = new Date(utcMs);
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth() + 1;
    const day = d.getUTCDate();
    return isValidCalendarDate(year, month, day) ? formatYmd(year, month, day) : null;
  }

  const text = String(raw ?? '').trim();
  if (!text) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(text);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    return isValidCalendarDate(year, month, day) ? formatYmd(year, month, day) : null;
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(text);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    return isValidCalendarDate(year, month, day) ? formatYmd(year, month, day) : null;
  }

  // Pure numeric string as Excel serial
  if (/^\d{4,6}$/.test(text)) {
    return normalizeBirthDate(Number(text));
  }

  return null;
}

export async function buildExcelTemplateBuffer(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Deep Persona Studio';
  workbook.created = new Date();

  const inputsSheet = workbook.addWorksheet('Inputs', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  inputsSheet.columns = [
    { header: 'Name', key: 'name', width: 28 },
    { header: 'BirthDate', key: 'birthDate', width: 18 },
    { header: 'Tone', key: 'tone', width: 22 },
    { header: 'FocusNotes', key: 'notes', width: 46 },
  ];

  const headerRow = inputsSheet.getRow(1);
  headerRow.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0F172A' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' };
  headerRow.height = 24;

  inputsSheet.addRow({
    name: 'Solahudin',
    birthDate: '1987-11-20',
    tone: 'Santai Teman',
    notes: 'Fokus strategi karier, sisi gelap, dan cerita pendek malam hujan',
  });
  inputsSheet.addRow({
    name: 'Nadia Kusuma',
    birthDate: '1993-04-14',
    tone: 'Ekstra Blak-blakan',
    notes: 'Cek pola komunikasi tim dan manajemen energi',
  });

  inputsSheet.eachRow((row, rowNumber) => {
    if (rowNumber > 1) {
      row.font = { name: 'Calibri', size: 11, color: { argb: 'FF0F172A' } };
      row.alignment = { vertical: 'middle', wrapText: true };
    }
    row.eachCell((cell) => {
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      };
    });
  });

  const guideSheet = workbook.addWorksheet('Guide');
  guideSheet.columns = [
    { header: 'Kolom', key: 'col', width: 18 },
    { header: 'Wajib', key: 'req', width: 12 },
    { header: 'Format & Keterangan', key: 'desc', width: 68 },
  ];

  const guideHeader = guideSheet.getRow(1);
  guideHeader.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
  guideHeader.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0284C7' },
  };
  guideHeader.height = 24;

  guideSheet.addRow({
    col: 'Name',
    req: 'Ya',
    desc: 'Nama lengkap subjek untuk kalkulasi Numerologi Pythagoras (A-Z).',
  });
  guideSheet.addRow({
    col: 'BirthDate',
    req: 'Ya',
    desc: 'Tanggal lahir format YYYY-MM-DD (disarankan), DD/MM/YYYY, DD-MM-YYYY, atau sel Date Excel.',
  });
  guideSheet.addRow({
    col: 'Tone',
    req: 'Opsional',
    desc: 'Pilih "Santai Teman" (default) atau "Ekstra Blak-blakan".',
  });
  guideSheet.addRow({
    col: 'FocusNotes',
    req: 'Opsional',
    desc: 'Catatan fokus tambahan untuk prompt atau konteks cerita pendek.',
  });

  const out = await workbook.xlsx.writeBuffer();
  return Buffer.isBuffer(out) ? out : Buffer.from(out);
}

export async function parseExcelBuffer(
  buffer: ArrayBuffer | Buffer,
): Promise<ParsedExcelResult> {
  const workbook = new ExcelJS.Workbook();
  const nodeBuf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(new Uint8Array(buffer));
  await workbook.xlsx.load(nodeBuf as unknown as Parameters<typeof workbook.xlsx.load>[0]);

  const sheet =
    workbook.worksheets.find((ws) => ws.name.trim().toLowerCase() === 'inputs') ??
    workbook.worksheets[0];

  if (!sheet) {
    return {
      rows: [],
      errors: [{ row: 0, message: 'Workbook tidak memiliki worksheet yang dapat dibaca.' }],
    };
  }

  let nameCol = 1;
  let birthCol = 2;
  let toneCol = 3;
  let notesCol = 4;
  let startRow = 2;

  const firstRow = sheet.getRow(1);
  const headerTexts: string[] = [];
  firstRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    const txt = String(unwrapCellValue(cell.value) ?? '').trim().toLowerCase();
    headerTexts[colNumber] = txt;
  });

  const hasHeaderRow = headerTexts.some((h) =>
    ['name', 'nama', 'birthdate', 'birth_date', 'tanggal lahir', 'dob'].includes(h),
  );

  if (hasHeaderRow) {
    headerTexts.forEach((h, idx) => {
      if (!h) return;
      if (['name', 'nama', 'full name', 'nama lengkap'].includes(h)) nameCol = idx;
      else if (['birthdate', 'birth_date', 'birth date', 'tanggal lahir', 'tgl lahir', 'dob'].includes(h)) birthCol = idx;
      else if (['tone', 'gaya', 'gaya bahasa'].includes(h)) toneCol = idx;
      else if (['focusnotes', 'focus_notes', 'focus notes', 'notes', 'catatan'].includes(h)) notesCol = idx;
    });
  } else {
    startRow = 1;
  }

  const rows: ParsedExcelRow[] = [];
  const errors: ParsedExcelError[] = [];

  for (let r = startRow; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    const rawName = unwrapCellValue(row.getCell(nameCol).value);
    const rawBirth = unwrapCellValue(row.getCell(birthCol).value);
    const rawTone = unwrapCellValue(row.getCell(toneCol).value);
    const rawNotes = unwrapCellValue(row.getCell(notesCol).value);

    const name = String(rawName ?? '').trim();
    const birthRawText = rawBirth instanceof Date ? rawBirth.toISOString() : String(rawBirth ?? '').trim();
    const tone = String(rawTone ?? '').trim();
    const notes = String(rawNotes ?? '').trim();

    if (!name && !birthRawText && !tone && !notes) {
      continue;
    }

    if (!name) {
      errors.push({ row: r, message: 'Kolom Name kosong.' });
      continue;
    }

    const birthDate = normalizeBirthDate(rawBirth);
    if (!birthDate) {
      errors.push({
        row: r,
        message: `Format BirthDate tidak valid ("${birthRawText || 'kosong'}"). Gunakan YYYY-MM-DD atau DD/MM/YYYY.`,
      });
      continue;
    }

    rows.push({
      name,
      birthDate,
      ...(tone ? { tone } : {}),
      ...(notes ? { notes } : {}),
    });
  }

  return { rows, errors };
}
