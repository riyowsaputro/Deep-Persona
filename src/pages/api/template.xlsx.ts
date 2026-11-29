import type { APIRoute } from 'astro';
import { buildExcelTemplateBuffer } from '../../lib/excel.ts';

export const prerender = false;

export const GET: APIRoute = async () => {
  try {
    const buffer = await buildExcelTemplateBuffer();
    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition':
          'attachment; filename="deep-persona-template.xlsx"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Gagal membuat template Excel.';
    return new Response(JSON.stringify({ ok: false, error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
};
