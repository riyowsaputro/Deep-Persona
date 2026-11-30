import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import {
  RESOURCE_MIME_TYPE,
  registerAppResource,
  registerAppTool,
} from '@modelcontextprotocol/ext-apps/server';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { buildExcelTemplateBuffer, parseExcelBuffer } from '../lib/excel.ts';
import { humanizeReportData } from '../lib/humanizer-filter.ts';
import { resolveIllustrationPair } from '../lib/illustrations.ts';
import {
  findPersistedReport,
  makeSafeFilename,
  savePersistedEntry,
  shouldReusePersisted,
  type PersistedMatch,
  type ReportModeUsed,
  type ReportTier,
} from '../lib/persistence.ts';
import { computePersonaProfile, type PersonaProfile } from '../lib/persona-engine.ts';
import {
  buildGeminiRequestSpec,
  buildImprovedPrompt,
  type GeneratedNarrative,
} from '../lib/prompt-builder.ts';
import { renderReportHtml } from '../lib/report-html.ts';

const __mcpFilename = fileURLToPath(import.meta.url);
const __mcpDirname = path.dirname(__mcpFilename);

const APP_RESOURCE_URI = 'ui://deep-persona/app.html';
const DEFAULT_MODEL = 'gemini-4-hydrogen';
const DEFAULT_SAMPLE_NAME = 'Solahudin';
const DEFAULT_SAMPLE_BIRTHDATE = '1987-11-20';
const MAX_EXCERPT_CHARS = 12000;

function resolveWorkspaceRoot(argv: string[]): string {
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--workspace=')) {
      const val = arg.slice('--workspace='.length).trim();
      if (val) return path.resolve(val);
    } else if (arg === '--workspace' && i + 1 < argv.length) {
      const val = argv[i + 1].trim();
      if (val) return path.resolve(val);
    }
  }

  const envWorkspace = (process.env.DEEP_PERSONA_WORKSPACE ?? '').trim();
  if (envWorkspace) {
    return path.resolve(envWorkspace);
  }

  return path.resolve(process.cwd());
}

const WORKSPACE_ROOT = resolveWorkspaceRoot(process.argv.slice(2));
const OUTPUT_DIR = path.resolve(WORKSPACE_ROOT, 'output');

function resolveAppHtmlPath(): string {
  const envPath = (process.env.DEEP_PERSONA_APP_HTML ?? '').trim();
  if (envPath) return path.resolve(envPath);
  return path.resolve(__mcpDirname, '../dist/app.html');
}

function toFileUri(filePath: string): string {
  return pathToFileURL(filePath).href;
}

function formatPersistedMatchPayload(match: PersistedMatch) {
  return {
    reused: true as const,
    tier: match.tier,
    modeUsed: match.modeUsed,
    filename: match.filename,
    path: match.path,
    fileUri: toFileUri(match.path),
  };
}

function resolveSafeOutputPath(rawFilename: string): { filePath: string; filename: string } | null {
  const trimmed = rawFilename.trim();
  if (!trimmed || trimmed.includes('\0')) return null;
  if (trimmed.includes('/') || trimmed.includes('\\') || trimmed.includes('..')) {
    return null;
  }

  const base = trimmed.replace(/\.html$/i, '');
  if (!/^[a-zA-Z0-9._-]+$/.test(base)) {
    return null;
  }

  const filename = `${base}.html`;
  const resolved = path.resolve(OUTPUT_DIR, filename);

  if (
    resolved !== path.join(OUTPUT_DIR, filename) ||
    !resolved.startsWith(OUTPUT_DIR + path.sep)
  ) {
    return null;
  }

  return { filePath: resolved, filename };
}

async function writeOutputHtml(filename: string, html: string): Promise<{ filename: string; path: string; fileUri: string }> {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  const target = resolveSafeOutputPath(filename);
  if (!target) {
    throw new Error('Nama file output tidak valid.');
  }
  await fs.writeFile(target.filePath, html, 'utf8');
  return {
    filename: target.filename,
    path: target.filePath,
    fileUri: toFileUri(target.filePath),
  };
}

export interface OutputEntry {
  filename: string;
  size: number;
  modifiedAt: string;
  fileUri: string;
}

async function listOutputFiles(): Promise<OutputEntry[]> {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  const entries = await fs.readdir(OUTPUT_DIR, { withFileTypes: true });
  const htmlEntries = entries.filter(
    (entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.html'),
  );

  const items = await Promise.all(
    htmlEntries.map(async (entry) => {
      const fullPath = path.join(OUTPUT_DIR, entry.name);
      const stat = await fs.stat(fullPath);
      return {
        mtimeMs: stat.mtimeMs,
        entry: {
          filename: entry.name,
          size: stat.size,
          modifiedAt: stat.mtime.toISOString(),
          fileUri: toFileUri(fullPath),
        } satisfies OutputEntry,
      };
    }),
  );

  items.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return items.map((item) => item.entry);
}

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

async function generateViaGemini(
  profile: PersonaProfile,
  options: { apiKey: string; model: string; tone?: string; customPrompt?: string },
): Promise<GeneratedNarrative> {
  const ai = new GoogleGenAI({ apiKey: options.apiKey });
  const spec = buildGeminiRequestSpec(profile, {
    tone: options.tone,
    customInstructions: options.customPrompt,
  });

  const interaction = await ai.interactions.create({
    model: options.model,
    system_instruction: spec.systemInstruction,
    input: spec.input,
    response_format: spec.responseFormat,
  });

  const rawText = extractInteractionText(interaction);
  if (!rawText) {
    throw new Error('Gemini Interactions API mengembalikan output kosong.');
  }

  return parseNarrativeJson(rawText);
}

function extractTitleAndExcerpt(html: string): { title: string; textExcerpt: string } {
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  const title = (titleMatch?.[1] ?? 'Deep Persona Report').replace(/\s+/g, ' ').trim();

  const withoutHeavyBlocks = html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/data:[^"'\s)]+;base64,[A-Za-z0-9+/=]+/gi, '[embedded-media]');

  const bodyMatch = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(withoutHeavyBlocks);
  const bodySource = bodyMatch ? bodyMatch[1] : withoutHeavyBlocks;

  const plainText = bodySource
    .replace(/<\/(p|div|h1|h2|h3|h4|li|tr|blockquote|figcaption|section|header)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();

  const textExcerpt =
    plainText.length > MAX_EXCERPT_CHARS
      ? `${plainText.slice(0, MAX_EXCERPT_CHARS).trimEnd()}\n\n[Ringkasan dipotong agar sesuai batas ukuran respons.]`
      : plainText;

  return { title, textExcerpt };
}

function toolError(message: string) {
  return {
    isError: true as const,
    content: [{ type: 'text' as const, text: message }],
    structuredContent: { ok: false, error: message },
  };
}

const PhysicalAspectRowSchema = z.object({
  risk: z.string(),
  recommendation: z.string(),
});

const GeneratedNarrativeSchema: z.ZodType<GeneratedNarrative> = z.object({
  headline: z.string(),
  deck: z.string(),
  emblemCaption: z.string(),
  introParagraphs: z.array(z.string()),
  lawOfVibration: z.object({
    heading: z.string(),
    paragraphs: z.array(z.string()),
  }),
  lifePathAndBirthday: z.object({
    heading: z.string(),
    paragraphs: z.array(z.string()),
  }),
  numerologyTable: z.object({
    heading: z.string(),
    intro: z.string(),
    insights: z.object({
      expression: z.string(),
      soulUrge: z.string(),
      personality: z.string(),
      maturity: z.string(),
      karmicLessons: z.string(),
    }),
  }),
  baziAnalysis: z.object({
    heading: z.string(),
    intro: z.string(),
    pillarInsights: z.object({
      dayPillar: z.string(),
      monthPillar: z.string(),
      yearPillar: z.string(),
    }),
    elementChartTitle: z.string(),
    elementSummary: z.array(z.string()),
  }),
  zodiacAnalysis: z.object({
    heading: z.string(),
    paragraphs: z.array(z.string()),
  }),
  darkSide: z.object({
    heading: z.string(),
    bullets: z.array(
      z.object({
        title: z.string(),
        detail: z.string(),
      }),
    ),
  }),
  pinnacleAnalysis: z.object({
    heading: z.string(),
    intro: z.string(),
    timelineTitle: z.string(),
    cycleInsights: z.array(z.string()),
  }),
  vocationalCognitiveCreative: z.object({
    vocationalHeading: z.string(),
    vocationalParagraphs: z.array(z.string()),
    cognitiveHeading: z.string(),
    cognitiveParagraphs: z.array(z.string()),
    creativeHeading: z.string(),
    creativeParagraphs: z.array(z.string()),
  }),
  healthSportsEats: z.object({
    heading: z.string(),
    intro: z.string(),
    healthiness: PhysicalAspectRowSchema,
    sports: PhysicalAspectRowSchema,
    eats: PhysicalAspectRowSchema,
  }),
  senseFeelingLove: z.object({
    heading: z.string(),
    senseFeelingHeading: z.string(),
    senseText: z.string(),
    feelingText: z.string(),
    loveHeading: z.string(),
    loveParagraphs: z.array(z.string()),
  }),
  pullquote: z.string(),
  novelStory: z.object({
    title: z.string(),
    subtitle: z.string(),
    sceneCaption: z.string(),
    blocks: z.array(
      z.object({
        kind: z.enum(['narration', 'dialogue', 'highlight']),
        text: z.string(),
      }),
    ),
  }),
});

export function createDeepPersonaServer(): McpServer {
  const server = new McpServer(
    {
      name: 'deep-persona-studio',
      version: '1.0.0',
    },
    {
      capabilities: {
        resources: {},
        tools: {},
      },
    },
  );

  registerAppResource(
    server,
    'Deep Persona App',
    APP_RESOURCE_URI,
    {
      description:
        'Simplified single-view Input to Result Numerology, Bazi, Zodiac, and Novel Blueprint Studio with hidden prompt',
      _meta: {
        ui: {
          prefersBorder: false,
        },
      },
    },
    async () => {
      const htmlPath = resolveAppHtmlPath();
      const html = await fs.readFile(htmlPath, 'utf8');
      return {
        contents: [
          {
            uri: APP_RESOURCE_URI,
            mimeType: RESOURCE_MIME_TYPE,
            text: html,
            _meta: {
              ui: {
                prefersBorder: false,
              },
            },
          },
        ],
      };
    },
  );

  // Model + UI tool: open_deep_persona (aux_pane & global entrypoints always work on {})
  registerAppTool(
    server,
    'open_deep_persona',
    {
      title: 'Deep Persona',
      description:
        'Open the simplified single-view Deep Persona Input to Result workbench inline, in the side pane, or in the sidebar (prompt stays hidden from the UI). Optionally prefill name, birthDate (YYYY-MM-DD), and tone.',
      inputSchema: z.object({
        name: z.string().optional().describe('Full name for Pythagorean Numerology (optional).'),
        birthDate: z
          .string()
          .optional()
          .describe('Birth date in YYYY-MM-DD format (optional).'),
        tone: z
          .string()
          .optional()
          .describe('Optional internal narrative tone ("Santai Teman" or "Ekstra Blak-blakan").'),
      }),
      _meta: {
        ui: {
          resourceUri: APP_RESOURCE_URI,
        },
        'com.google.antigravity/ui': {
          entrypoints: [
            { type: 'aux_pane', title: 'Deep Persona' },
            { type: 'global', title: 'Deep Persona' },
          ],
        },
      },
    },
    async (args) => {
      try {
        const rawName = typeof args?.name === 'string' && args.name.trim() ? args.name.trim() : DEFAULT_SAMPLE_NAME;
        const rawBirthDate =
          typeof args?.birthDate === 'string' && args.birthDate.trim()
            ? args.birthDate.trim()
            : DEFAULT_SAMPLE_BIRTHDATE;
        const tone = typeof args?.tone === 'string' && args.tone.trim() ? args.tone.trim() : undefined;

        const profile = computePersonaProfile(rawName, rawBirthDate);
        const promptText = buildImprovedPrompt(profile, { tone });
        const outputs = await listOutputFiles();
        const hasGeminiKey = Boolean((process.env.GEMINI_API_KEY ?? '').trim());

        const summary = [
          `Deep Persona Studio dibuka untuk ${profile.name} (${profile.formattedBirthDate}).`,
          `Life Path ${profile.numerology.lifePath.display}, Destiny ${profile.numerology.expression.display}, Day Master ${profile.bazi.dayPillar.display} (${profile.bazi.dayMaster.metaphorId}), Shio ${profile.zodiac.chinese.display}, Zodiak ${profile.zodiac.western.sign}.`,
          `Arsip output: ${outputs.length} file HTML di ${OUTPUT_DIR}.`,
        ].join(' ');

        return {
          content: [{ type: 'text', text: summary }],
          structuredContent: {
            profile,
            promptText,
            outputs,
            hasGeminiKey,
            workspaceRoot: WORKSPACE_ROOT,
          },
        };
      } catch (error) {
        return toolError(
          error instanceof Error ? error.message : 'Gagal membuka Deep Persona Studio.',
        );
      }
    },
  );

  // Model + UI tool: generate_persona_inline
  registerAppTool(
    server,
    'generate_persona_inline',
    {
      title: 'Generate Deep Persona Inline',
      description:
        'Compute exact Numerology, Bazi, Zodiac, and Pinnacle metrics plus hidden internal prompt for a subject. In offline mode (or gemini mode when GEMINI_API_KEY is set), generates and saves the standalone Calibri HTML report to output/. Otherwise returns computed profile and hidden prompt ready for inline generation + save_persona_report.',
      inputSchema: z.object({
        name: z.string().min(1).describe('Subject full name.'),
        birthDate: z.string().min(1).describe('Birth date in YYYY-MM-DD format.'),
        tone: z.string().optional().describe('Optional tone ("Santai Teman" or "Ekstra Blak-blakan").'),
        mode: z
          .enum(['auto', 'gemini', 'offline', 'inline'])
          .optional()
          .describe('Generation mode: offline, gemini, inline, or auto.'),
      }),
      _meta: {
        ui: {
          resourceUri: APP_RESOURCE_URI,
        },
      },
    },
    async (args) => {
      try {
        const profile = computePersonaProfile(args.name, args.birthDate);
        const promptText = buildImprovedPrompt(profile, { tone: args.tone });
        const requestedMode = args.mode ?? 'auto';
        const envKey = (process.env.GEMINI_API_KEY ?? '').trim();
        const existing = await findPersistedReport(OUTPUT_DIR, profile);

        if (requestedMode === 'offline') {
          if (shouldReusePersisted(existing, 'offline') && existing) {
            const persisted = formatPersistedMatchPayload(existing);
            return {
              content: [
                {
                  type: 'text',
                  text: `Laporan tersimpan (konsisten) untuk ${profile.name} (${profile.birthDate}) sudah ada di ${persisted.filename} (${persisted.fileUri}).`,
                },
              ],
              structuredContent: {
                ok: true,
                saved: true,
                ...persisted,
                profile,
                promptText,
              },
            };
          }

          const illustrations = await resolveIllustrationPair(profile);
          const html = renderReportHtml(profile, null, {
            promptText,
            modeUsed: 'offline',
            tier: 'offline',
            illustrations,
          });
          const saved = await writeOutputHtml(makeSafeFilename(profile), html);
          await savePersistedEntry(OUTPUT_DIR, {
            name: profile.name,
            birthDate: profile.birthDate,
            filename: saved.filename,
            tier: 'offline',
            modeUsed: 'offline',
          });
          return {
            content: [
              {
                type: 'text',
                text: `Laporan offline untuk ${profile.name} (${profile.birthDate}) selesai dibuat dan disimpan ke ${saved.filename} (${saved.fileUri}).`,
              },
            ],
            structuredContent: {
              ok: true,
              reused: false,
              tier: 'offline',
              modeUsed: 'offline',
              saved: true,
              ...saved,
              profile,
              promptText,
            },
          };
        }

        if (requestedMode === 'gemini' && envKey) {
          if (shouldReusePersisted(existing, 'full') && existing) {
            const persisted = formatPersistedMatchPayload(existing);
            return {
              content: [
                {
                  type: 'text',
                  text: `Laporan lengkap (konsisten) untuk ${profile.name} (${profile.birthDate}) sudah tersedia di ${persisted.filename} (${persisted.fileUri}).`,
                },
              ],
              structuredContent: {
                ok: true,
                saved: true,
                ...persisted,
                profile,
                promptText,
              },
            };
          }

          const narrative = await generateViaGemini(profile, {
            apiKey: envKey,
            model: DEFAULT_MODEL,
            tone: args.tone,
          });
          const sanitized = humanizeReportData(narrative);
          const illustrations = await resolveIllustrationPair(profile, {
            apiKey: envKey,
            enableGeminiImages: true,
          });
          const html = renderReportHtml(profile, sanitized, {
            promptText,
            modeUsed: 'gemini',
            tier: 'full',
            illustrations,
          });
          const saved = await writeOutputHtml(makeSafeFilename(profile), html);
          await savePersistedEntry(OUTPUT_DIR, {
            name: profile.name,
            birthDate: profile.birthDate,
            filename: saved.filename,
            tier: 'full',
            modeUsed: 'gemini',
          });
          return {
            content: [
              {
                type: 'text',
                text: `Laporan Gemini untuk ${profile.name} (${profile.birthDate}) selesai dibuat dan disimpan ke ${saved.filename} (${saved.fileUri}).`,
              },
            ],
            structuredContent: {
              ok: true,
              reused: false,
              tier: 'full',
              modeUsed: 'gemini',
              saved: true,
              ...saved,
              profile,
              promptText,
            },
          };
        }

        if (requestedMode === 'auto' && existing?.tier === 'full') {
          const persisted = formatPersistedMatchPayload(existing);
          return {
            content: [
              {
                type: 'text',
                text: `Laporan lengkap (konsisten) untuk ${profile.name} (${profile.birthDate}) sudah tersimpan di ${persisted.filename} (${persisted.fileUri}).`,
              },
            ],
            structuredContent: {
              ok: true,
              saved: true,
              ...persisted,
              profile,
              promptText,
            },
          };
        }

        const persistedStatus = existing
          ? {
              exists: true,
              tier: existing.tier,
              modeUsed: existing.modeUsed,
              filename: existing.filename,
              path: existing.path,
              fileUri: toFileUri(existing.path),
            }
          : { exists: false };

        const persistedNote = existing
          ? `Catatan persistensi: laporan tier '${existing.tier}' sudah ada di ${existing.filename} (${existing.path}).`
          : null;

        return {
          content: [
            {
              type: 'text',
              text: [
                `Data terhitung siap untuk penulisan inline Deep Persona (${profile.name}, ${profile.formattedBirthDate}).`,
                ...(persistedNote ? [persistedNote] : []),
                `Gunakan fakta terhitung dan prompt di bawah untuk menyusun GeneratedNarrative lengkap (13 bagian + novel pendek, bahasa Indonesia non-formal, tanpa em dash), lalu panggil tool save_persona_report.`,
                '',
                promptText,
              ].join('\n'),
            },
          ],
          structuredContent: {
            ok: true,
            modeUsed: 'inline',
            saved: false,
            reused: false,
            persisted: persistedStatus,
            profile,
            promptText,
          },
        };
      } catch (error) {
        return toolError(
          error instanceof Error ? error.message : 'Gagal memproses generate_persona_inline.',
        );
      }
    },
  );

  // Model-callable tool: save_persona_report
  server.registerTool(
    'save_persona_report',
    {
      title: 'Save Persona Report HTML',
      description:
        'Render and save a complete standalone Calibri HTML Deep Persona report (sentence case, highlighted key phrases, zero em dashes, plus Hero and Novel 16:9 illustrations) into output/ from a structured GeneratedNarrative written by the model.',
      inputSchema: z.object({
        name: z.string().min(1).describe('Subject full name.'),
        birthDate: z.string().min(1).describe('Birth date in YYYY-MM-DD format.'),
        narrative: GeneratedNarrativeSchema.describe('Full structured Indonesian narrative matching GeneratedNarrative.'),
        heroImagePath: z
          .string()
          .optional()
          .describe('Optional local file path to a 16:9 Hero illustration image.'),
        novelImagePath: z
          .string()
          .optional()
          .describe('Optional local file path to a 16:9 Novel Story illustration image.'),
        forceOverwrite: z
          .boolean()
          .optional()
          .describe('Set true to overwrite an existing full-tier persisted report.'),
      }),
    },
    async (args) => {
      try {
        const profile = computePersonaProfile(args.name, args.birthDate);
        const existing = await findPersistedReport(OUTPUT_DIR, profile);

        if (existing?.tier === 'full' && !args.forceOverwrite) {
          const persisted = formatPersistedMatchPayload(existing);
          return {
            content: [
              {
                type: 'text',
                text: `Laporan lengkap sudah tersedia dan dipertahankan (konsisten): ${persisted.filename} (${persisted.path}).`,
              },
            ],
            structuredContent: {
              ok: true,
              ...persisted,
            },
          };
        }

        const sanitizedNarrative = humanizeReportData(args.narrative);
        const illustrations = await resolveIllustrationPair(profile, {
          heroImagePath: args.heroImagePath,
          novelImagePath: args.novelImagePath,
        });
        const html = renderReportHtml(profile, sanitizedNarrative, {
          modeUsed: 'antigravity-inline',
          tier: 'full',
          illustrations,
        });
        const saved = await writeOutputHtml(makeSafeFilename(profile), html);
        await savePersistedEntry(OUTPUT_DIR, {
          name: profile.name,
          birthDate: profile.birthDate,
          filename: saved.filename,
          tier: 'full',
          modeUsed: 'antigravity-inline',
        });

        return {
          content: [
            {
              type: 'text',
              text: `Laporan HTML berhasil disimpan: ${saved.filename} (${saved.path}).`,
            },
          ],
          structuredContent: {
            ok: true,
            reused: false,
            tier: 'full',
            modeUsed: 'antigravity-inline',
            filename: saved.filename,
            path: saved.path,
            fileUri: saved.fileUri,
          },
        };
      } catch (error) {
        return toolError(
          error instanceof Error ? error.message : 'Gagal menyimpan laporan HTML.',
        );
      }
    },
  );

  // App-Only tool: app_compute_persona
  registerAppTool(
    server,
    'app_compute_persona',
    {
      title: 'Compute Persona Profile',
      description:
        'Compute deterministic Numerology, Bazi, Zodiac, Pinnacle profile and hidden prompt payload for the single-view Input to Result workbench.',
      inputSchema: z.object({
        name: z.string().min(1),
        birthDate: z.string().min(1),
        tone: z.string().optional(),
        customPrompt: z.string().optional(),
      }),
      _meta: {
        ui: {
          visibility: ['app'],
        },
      },
    },
    async (args) => {
      try {
        const profile = computePersonaProfile(args.name, args.birthDate);
        const promptText = buildImprovedPrompt(profile, {
          tone: args.tone,
          customInstructions: args.customPrompt,
        });
        const payload = { ok: true, profile, promptText };
        return {
          content: [{ type: 'text', text: JSON.stringify(payload) }],
          structuredContent: payload,
        };
      } catch (error) {
        return toolError(
          error instanceof Error ? error.message : 'Gagal menghitung profil persona.',
        );
      }
    },
  );

  // App-Only tool: app_generate_persona
  registerAppTool(
    server,
    'app_generate_persona',
    {
      title: 'Generate Persona Report',
      description:
        'Generate standalone Calibri HTML report (auto, gemini, or offline) from the single-view Input to Result workbench and save into output/.',
      inputSchema: z.object({
        name: z.string().min(1),
        birthDate: z.string().min(1),
        mode: z.enum(['auto', 'gemini', 'offline']).optional(),
        model: z.string().optional(),
        apiKey: z.string().optional(),
        tone: z.string().optional(),
        customPrompt: z.string().optional(),
      }),
      _meta: {
        ui: {
          visibility: ['app'],
        },
      },
    },
    async (args) => {
      let profile: PersonaProfile;
      try {
        profile = computePersonaProfile(args.name, args.birthDate);
      } catch (error) {
        return toolError(
          error instanceof Error ? error.message : 'Input nama atau tanggal lahir tidak valid.',
        );
      }

      const mode = args.mode ?? 'auto';
      const model = args.model?.trim() || DEFAULT_MODEL;
      const envKey = (process.env.GEMINI_API_KEY ?? '').trim();
      const userKey = (args.apiKey ?? '').trim();
      const effectiveKey = envKey || userKey;
      const promptText = buildImprovedPrompt(profile, {
        tone: args.tone,
        customInstructions: args.customPrompt,
      });

      const existing = await findPersistedReport(OUTPUT_DIR, profile);
      if (existing?.tier === 'full' || (mode === 'offline' && existing)) {
        const payload = {
          ok: true,
          ...formatPersistedMatchPayload(existing),
          promptText,
          profile,
        };
        return {
          content: [{ type: 'text', text: JSON.stringify(payload) }],
          structuredContent: payload,
        };
      }

      let modeUsed: ReportModeUsed = 'offline';
      let tier: ReportTier = 'offline';
      let narrative: GeneratedNarrative | null = null;
      let warning: string | undefined;

      if (mode !== 'offline' && effectiveKey) {
        try {
          narrative = await generateViaGemini(profile, {
            apiKey: effectiveKey,
            model,
            tone: args.tone,
            customPrompt: args.customPrompt,
          });
          modeUsed = 'gemini';
          tier = 'full';
        } catch (error) {
          const errMsg = error instanceof Error ? error.message : 'Gagal memanggil Gemini API.';
          if (mode === 'gemini') {
            return toolError(`Gemini API gagal: ${errMsg}`);
          }
          warning = `Fallback ke mode offline karena Gemini API gagal: ${errMsg}`;
          modeUsed = 'offline';
          tier = 'offline';
          narrative = null;
        }
      } else if (mode === 'gemini' && !effectiveKey) {
        return toolError('Gemini API key tidak tersedia di environment maupun input sesi.');
      }

      if (shouldReusePersisted(existing, tier) && existing) {
        const payload = {
          ok: true,
          ...formatPersistedMatchPayload(existing),
          promptText,
          profile,
          ...(warning ? { warning } : {}),
        };
        return {
          content: [{ type: 'text', text: JSON.stringify(payload) }],
          structuredContent: payload,
        };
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
        const saved = await writeOutputHtml(makeSafeFilename(profile), html);
        await savePersistedEntry(OUTPUT_DIR, {
          name: profile.name,
          birthDate: profile.birthDate,
          filename: saved.filename,
          tier,
          modeUsed,
        });
        const payload = {
          ok: true,
          reused: false,
          tier,
          modeUsed,
          filename: saved.filename,
          path: saved.path,
          fileUri: saved.fileUri,
          promptText,
          profile,
          ...(warning ? { warning } : {}),
        };
        return {
          content: [{ type: 'text', text: JSON.stringify(payload) }],
          structuredContent: payload,
        };
      } catch (error) {
        return toolError(
          error instanceof Error ? error.message : 'Gagal menyimpan laporan HTML.',
        );
      }
    },
  );

  // App-Only tool: app_export_excel_template
  registerAppTool(
    server,
    'app_export_excel_template',
    {
      title: 'Export Excel Template',
      description: 'Generate the Deep Persona Excel (.xlsx) input template as base64.',
      inputSchema: z.object({}),
      _meta: {
        ui: {
          visibility: ['app'],
        },
      },
    },
    async () => {
      try {
        const buffer = await buildExcelTemplateBuffer();
        const payload = {
          ok: true,
          filename: 'deep-persona-template.xlsx',
          base64: buffer.toString('base64'),
        };
        return {
          content: [{ type: 'text', text: JSON.stringify(payload) }],
          structuredContent: payload,
        };
      } catch (error) {
        return toolError(
          error instanceof Error ? error.message : 'Gagal membuat template Excel.',
        );
      }
    },
  );

  // App-Only tool: app_parse_excel
  registerAppTool(
    server,
    'app_parse_excel',
    {
      title: 'Parse Excel Upload',
      description: 'Parse a base64-encoded .xlsx workbook into Deep Persona input rows and validation errors.',
      inputSchema: z.object({
        base64: z.string().min(1),
      }),
      _meta: {
        ui: {
          visibility: ['app'],
        },
      },
    },
    async (args) => {
      try {
        const buffer = Buffer.from(args.base64, 'base64');
        const parsed = await parseExcelBuffer(buffer);
        const payload = {
          ok: true,
          rows: parsed.rows,
          errors: parsed.errors,
        };
        return {
          content: [{ type: 'text', text: JSON.stringify(payload) }],
          structuredContent: payload,
        };
      } catch (error) {
        return toolError(
          error instanceof Error ? error.message : 'Gagal membaca file Excel.',
        );
      }
    },
  );

  // App-Only tool: app_list_outputs
  registerAppTool(
    server,
    'app_list_outputs',
    {
      title: 'List Output Reports',
      description: 'List generated HTML reports in output/ sorted newest first.',
      inputSchema: z.object({}),
      _meta: {
        ui: {
          visibility: ['app'],
        },
      },
    },
    async () => {
      try {
        const files = await listOutputFiles();
        const payload = { ok: true, files };
        return {
          content: [{ type: 'text', text: JSON.stringify(payload) }],
          structuredContent: payload,
        };
      } catch (error) {
        return toolError(
          error instanceof Error ? error.message : 'Gagal membaca daftar file output.',
        );
      }
    },
  );

  // App-Only tool: app_read_output
  registerAppTool(
    server,
    'app_read_output',
    {
      title: 'Read Output Report Excerpt',
      description: 'Read a safe text excerpt (< 50 KB) of an HTML report in output/.',
      inputSchema: z.object({
        filename: z.string().min(1),
      }),
      _meta: {
        ui: {
          visibility: ['app'],
        },
      },
    },
    async (args) => {
      const target = resolveSafeOutputPath(args.filename);
      if (!target) {
        return toolError('Nama file output tidak valid.');
      }

      try {
        const [html, stat] = await Promise.all([
          fs.readFile(target.filePath, 'utf8'),
          fs.stat(target.filePath),
        ]);
        const { title, textExcerpt: rawExcerpt } = extractTitleAndExcerpt(html);
        let textExcerpt = rawExcerpt;
        let payload = {
          ok: true,
          filename: target.filename,
          fileUri: toFileUri(target.filePath),
          title,
          textExcerpt,
          size: stat.size,
        };
        while (Buffer.byteLength(JSON.stringify(payload), 'utf8') >= 48 * 1024 && textExcerpt.length > 500) {
          textExcerpt = textExcerpt.slice(0, Math.floor(textExcerpt.length * 0.75)).trimEnd();
          payload = { ...payload, textExcerpt };
        }
        return {
          content: [{ type: 'text', text: JSON.stringify(payload) }],
          structuredContent: payload,
        };
      } catch (error) {
        const code = (error as NodeJS.ErrnoException)?.code;
        if (code === 'ENOENT') {
          return toolError(`File laporan "${target.filename}" tidak ditemukan.`);
        }
        return toolError(
          error instanceof Error ? error.message : 'Gagal membaca file laporan.',
        );
      }
    },
  );

  return server;
}

async function main() {
  const server = createDeepPersonaServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

const resolvedArgv1 = process.argv[1] ? path.resolve(process.argv[1]) : '';
const resolvedSelf = path.resolve(__mcpFilename);
const isEntrypoint =
  Boolean(resolvedArgv1) &&
  (process.platform === 'win32'
    ? resolvedArgv1.toLowerCase() === resolvedSelf.toLowerCase()
    : resolvedArgv1 === resolvedSelf);

if (isEntrypoint) {
  main().catch((error) => {
    console.error('[deep-persona-mcp] Fatal error:', error);
    process.exit(1);
  });
}
