import type { APIRoute } from 'astro';
import fs from 'node:fs/promises';
import path from 'node:path';

export const prerender = false;

function resolveSafeOutputPath(rawSlug: string): { filePath: string; filename: string } | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(rawSlug).trim();
  } catch {
    return null;
  }

  if (!decoded || decoded.includes('\0')) return null;

  // Reject any path separators or traversal segments
  if (decoded.includes('/') || decoded.includes('\\') || decoded.includes('..')) {
    return null;
  }

  const base = decoded.replace(/\.html$/i, '');
  if (!/^[a-zA-Z0-9._-]+$/.test(base)) {
    return null;
  }

  const filename = `${base}.html`;
  const outputDir = path.resolve(process.cwd(), 'output');
  const resolved = path.resolve(outputDir, filename);

  // Strict boundary check inside outputDir
  if (
    resolved !== path.join(outputDir, filename) ||
    !resolved.startsWith(outputDir + path.sep)
  ) {
    return null;
  }

  return { filePath: resolved, filename };
}

export const GET: APIRoute = async ({ params, url }) => {
  const slug = params.slug ?? '';
  const target = resolveSafeOutputPath(slug);

  if (!target) {
    return new Response(
      JSON.stringify({ ok: false, error: 'Nama file output tidak valid.' }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      },
    );
  }

  try {
    const html = await fs.readFile(target.filePath, 'utf8');
    const isDownload = url.searchParams.get('download') === '1';

    const headers: Record<string, string> = {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    };

    if (isDownload) {
      headers['Content-Disposition'] = `attachment; filename="${target.filename}"`;
    }

    return new Response(html, { status: 200, headers });
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') {
      return new Response(
        JSON.stringify({ ok: false, error: 'File laporan tidak ditemukan.' }),
        {
          status: 404,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        },
      );
    }
    return new Response(
      JSON.stringify({ ok: false, error: 'Gagal membaca file laporan.' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      },
    );
  }
};
