import type { APIRoute } from 'astro';
import fs from 'node:fs/promises';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { computePersonaProfile, type PersonaProfile } from '../../lib/persona-engine.ts';
import { resolveIllustrationPair } from '../../lib/illustrations.ts';
import {
  findPersistedReport,
  makeSafeFilename,
  savePersistedEntry,
  shouldReusePersisted,
  type ReportModeUsed,
  type ReportTier,
} from '../../lib/persistence.ts';
import {
  buildGeminiRequestSpec,
  buildImprovedPrompt,
  type GeneratedNarrative,
} from '../../lib/prompt-builder.ts';
import { renderReportHtml } from '../../lib/report-html.ts';

export const prerender = false;

const DEFAULT_MODEL = 'gemini-4-hydrogen';

function extractInteractionText(interaction: unknown): string {
  if (!interaction || typeof interaction !== 'object') return '';
  const record = interaction as {
    output_text?: unknown;
    outputs?: Array<{ type?: string; text?: string }>;
  };

  if (typeof record.output_text === 'string' && record.output_text.trim()) {
    return record.output_text.trim();
  }

  if (Array.isArray(record.outputs)) {
    const parts = record.outputs
      .filter((item) => item && typeof item.text === 'string')
      .map((item) => item.text as string);
    if (parts.length > 0) {
      return parts.join('\n').trim();
    }
  }

  return '';
}

function parseNarrativeJson(rawText: string): GeneratedNarrative {
  const stripped = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const parsed = JSON.parse(stripped) as Partial<GeneratedNarrative>;
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    typeof parsed.headline !== 'string' ||
    !Array.isArray(parsed.introParagraphs) ||
    !parsed.novelStory ||
    !Array.isArray(parsed.novelStory.blocks)
  ) {
    throw new Error('Struktur JSON respons Gemini tidak lengkap.');
  }

  return parsed as GeneratedNarrative;
}

export const POST: APIRoute = async ({ request }) => {
  let body: {
    name?: unknown;
    birthDate?: unknown;
    mode?: unknown;
    model?: unknown;
    apiKey?: unknown;
    tone?: unknown;
    customPrompt?: unknown;
  };

  try {
    body = await request.json();
  } catch {
    return new Response(
      JSON.stringify({ ok: false, error: 'Body JSON tidak valid.' }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      },
    );
  }

  const name = typeof body?.name === 'string' ? body.name : '';
  const birthDate = typeof body?.birthDate === 'string' ? body.birthDate : '';
  const rawMode = typeof body?.mode === 'string' ? body.mode.toLowerCase() : 'auto';
  const mode = rawMode === 'offline' || rawMode === 'gemini' ? rawMode : 'auto';
  const model =
    typeof body?.model === 'string' && body.model.trim()
      ? body.model.trim()
      : DEFAULT_MODEL;
  const userApiKey = typeof body?.apiKey === 'string' ? body.apiKey.trim() : '';
  const tone = typeof body?.tone === 'string' ? body.tone : undefined;
  const customPrompt =
    typeof body?.customPrompt === 'string' ? body.customPrompt : undefined;

  let profile: PersonaProfile;
  try {
    profile = computePersonaProfile(name, birthDate);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Input nama atau tanggal lahir tidak valid.';
    return new Response(JSON.stringify({ ok: false, error: message }), {
      status: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  const promptText = buildImprovedPrompt(profile, {
    tone,
    customInstructions: customPrompt,
  });

  const outputDir = path.resolve(process.cwd(), 'output');
  const existing = await findPersistedReport(outputDir, profile);

  if (existing?.tier === 'full' || (mode === 'offline' && existing)) {
    const encoded = encodeURIComponent(existing.filename);
    return new Response(
      JSON.stringify({
        ok: true,
        reused: true,
        modeUsed: existing.modeUsed,
        tier: existing.tier,
        filename: existing.filename,
        previewUrl: `/api/outputs/${encoded}`,
        downloadUrl: `/api/outputs/${encoded}?download=1`,
        promptText,
        profile,
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      },
    );
  }

  const envKey = (process.env.GEMINI_API_KEY ?? '').trim();
  const effectiveKey = envKey || userApiKey;

  let modeUsed: ReportModeUsed = 'offline';
  let tier: ReportTier = 'offline';
  let narrative: GeneratedNarrative | null = null;
  let warning: string | undefined;

  if (mode !== 'offline' && effectiveKey) {
    try {
      const ai = new GoogleGenAI({ apiKey: effectiveKey });
      const spec = buildGeminiRequestSpec(profile, {
        tone,
        customInstructions: customPrompt,
      });

      const interaction = await ai.interactions.create({
        model,
        system_instruction: spec.systemInstruction,
        input: spec.input,
        response_format: spec.responseFormat,
      });

      const rawText = extractInteractionText(interaction);
      if (!rawText) {
        throw new Error('Gemini Interactions API mengembalikan output kosong.');
      }

      narrative = parseNarrativeJson(rawText);
      modeUsed = 'gemini';
      tier = 'full';
    } catch (error) {
      const errMsg =
        error instanceof Error ? error.message : 'Gagal memanggil Gemini API.';
      if (mode === 'gemini') {
        return new Response(
          JSON.stringify({
            ok: false,
            error: `Gemini API gagal: ${errMsg}`,
          }),
          {
            status: 502,
            headers: { 'Content-Type': 'application/json; charset=utf-8' },
          },
        );
      }
      warning = `Fallback ke mode offline karena Gemini API gagal: ${errMsg}`;
      modeUsed = 'offline';
      tier = 'offline';
      narrative = null;
    }
  }

  if (shouldReusePersisted(existing, tier) && existing) {
    const encoded = encodeURIComponent(existing.filename);
    return new Response(
      JSON.stringify({
        ok: true,
        reused: true,
        modeUsed: existing.modeUsed,
        tier: existing.tier,
        filename: existing.filename,
        previewUrl: `/api/outputs/${encoded}`,
        downloadUrl: `/api/outputs/${encoded}?download=1`,
        promptText,
        profile,
        ...(warning ? { warning } : {}),
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      },
    );
  }

  try {
    const illustrations = await resolveIllustrationPair(profile, {
      apiKey: modeUsed === 'gemini' ? effectiveKey : undefined,
      enableGeminiImages: modeUsed === 'gemini',
    });

    const html = renderReportHtml(profile, narrative, {
      promptText,
      modeUsed,
      tier,
      illustrations,
    });

    const safeFilename = makeSafeFilename(profile);
    await fs.mkdir(outputDir, { recursive: true });
    const targetPath = path.resolve(outputDir, safeFilename);

    if (!targetPath.startsWith(outputDir + path.sep)) {
      throw new Error('Path output tidak valid.');
    }

    await fs.writeFile(targetPath, html, 'utf8');
    await savePersistedEntry(outputDir, {
      name: profile.name,
      birthDate: profile.birthDate,
      filename: safeFilename,
      tier,
      modeUsed,
    });

    const encoded = encodeURIComponent(safeFilename);
    return new Response(
      JSON.stringify({
        ok: true,
        reused: false,
        modeUsed,
        tier,
        filename: safeFilename,
        previewUrl: `/api/outputs/${encoded}`,
        downloadUrl: `/api/outputs/${encoded}?download=1`,
        promptText,
        profile,
        ...(warning ? { warning } : {}),
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Gagal menyimpan laporan HTML.';
    return new Response(JSON.stringify({ ok: false, error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
};
