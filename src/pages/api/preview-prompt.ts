import type { APIRoute } from 'astro';
import { computePersonaProfile } from '../../lib/persona-engine.ts';
import { buildImprovedPrompt } from '../../lib/prompt-builder.ts';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as {
      name?: unknown;
      birthDate?: unknown;
      tone?: unknown;
      customPrompt?: unknown;
    };

    const name = typeof body?.name === 'string' ? body.name : '';
    const birthDate = typeof body?.birthDate === 'string' ? body.birthDate : '';
    const tone = typeof body?.tone === 'string' ? body.tone : undefined;
    const customPrompt =
      typeof body?.customPrompt === 'string' ? body.customPrompt : undefined;

    const profile = computePersonaProfile(name, birthDate);
    const promptText = buildImprovedPrompt(profile, {
      tone,
      customInstructions: customPrompt,
    });

    return new Response(
      JSON.stringify({
        ok: true,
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
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Input tidak valid.';
    return new Response(JSON.stringify({ ok: false, error: message }), {
      status: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
};
