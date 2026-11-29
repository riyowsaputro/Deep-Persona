import type { APIRoute } from 'astro';
import { parseExcelBuffer } from '../../lib/excel.ts';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    const contentType = request.headers.get('content-type') ?? '';
    if (!contentType.includes('multipart/form-data')) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: 'Request harus menggunakan multipart/form-data dengan field file.',
        }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        },
      );
    }

    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: 'File Excel (.xlsx) tidak ditemukan pada field "file".',
        }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        },
      );
    }

    if (file.size === 0) {
      return new Response(
        JSON.stringify({ ok: false, error: 'File Excel kosong.' }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        },
      );
    }

    if (file.size > 5 * 1024 * 1024) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: 'Ukuran file maksimal 5 MB.',
        }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        },
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const result = await parseExcelBuffer(arrayBuffer);

    return new Response(
      JSON.stringify({
        ok: true,
        rows: result.rows,
        errors: result.errors,
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Gagal membaca file Excel.';
    return new Response(JSON.stringify({ ok: false, error: message }), {
      status: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
};
