import type { APIRoute } from 'astro';
import fs from 'node:fs/promises';
import path from 'node:path';

export const prerender = false;

export interface OutputFileInfo {
  filename: string;
  slug: string;
  size: number;
  updatedAt: string;
  previewUrl: string;
  downloadUrl: string;
}

export const GET: APIRoute = async () => {
  try {
    const outputDir = path.resolve(process.cwd(), 'output');
    await fs.mkdir(outputDir, { recursive: true });
    const entries = await fs.readdir(outputDir, { withFileTypes: true });

    const htmlEntries = entries.filter(
      (entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.html'),
    );

    const filesWithTime = await Promise.all(
      htmlEntries.map(async (entry) => {
        const fullPath = path.join(outputDir, entry.name);
        const stat = await fs.stat(fullPath);
        const encoded = encodeURIComponent(entry.name);
        return {
          mtimeMs: stat.mtimeMs,
          info: {
            filename: entry.name,
            slug: entry.name.replace(/\.html$/i, ''),
            size: stat.size,
            updatedAt: stat.mtime.toISOString(),
            previewUrl: `/api/outputs/${encoded}`,
            downloadUrl: `/api/outputs/${encoded}?download=1`,
          } satisfies OutputFileInfo,
        };
      }),
    );

    filesWithTime.sort((a, b) => b.mtimeMs - a.mtimeMs);
    const files = filesWithTime.map((item) => item.info);

    return new Response(JSON.stringify({ ok: true, files }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Gagal membaca folder output.';
    return new Response(JSON.stringify({ ok: false, error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
};
