---
name: deep-persona
description: >-
  Open the Deep Persona single-view Input to Result MCP workbench, compute
  Pythagorean Numerology, Solar Bazi, Zodiac, and Pinnacle Cycles, handle inline
  persona generation requests from the UI (with the prompt kept hidden from the
  user), and save standalone Calibri HTML reports into output/. Use when the
  user asks to open Deep Persona, analyze someone's name and birth date,
  process a batch Excel list, or sends an inline generation message from the
  Deep Persona MCP App.
---

# Deep Persona

Deep Persona is a cross-disciplinary character analysis studio combining Pythagorean Numerology, Solar Bazi (3-Pillar Year/Month/Day without birth hour), Western & Chinese Zodiac (Lichun solar boundary), and Pinnacle Cycles & Challenges, rendered into standalone editorial Calibri HTML reports in `output/`.

## 1. Opening the Single-View Workbench

Choose the right MCP tool based on what the user asked:

- **Open the interactive studio** (single-view Input -> Result workbench):
  Call `open_deep_persona` (pass `{}` if the user did not specify a name or birth date, or pass `{ name, birthDate, tone }` when provided).
  This opens a clean single-view Input -> Result light-theme MCP App with the prompt kept completely hidden from the UI:
  - **Input card**: manual multi-row `Nama` + `Tanggal Lahir` (`+ Tambah baris`, row `Hapus`, and `Isi Contoh`), compact Excel `.xlsx` controls (`Template .xlsx` download and `Impor .xlsx` upload), plus one primary `Generate` button.
  - **Result card**: appears directly below Input after clicking `Generate`, displaying live status, computed profile summary chips (`Life Path`, `Destiny`, `Day Master`, `Fase Pinnacle`), saved `output/<filename>.html` results, and `Buka di IDE Pane`.
  - Under the hood, when running inline in chat (`caps.message`), the UI computes facts via `app_compute_persona` and sends the hidden prompt + facts via `app.sendMessage(...)` for Antigravity to write the full narrative and call `save_persona_report`. Outside chat (`aux_pane` or `global` sidebar), it automatically runs `app_generate_persona` (`mode: 'auto'`).
- **Direct inline analysis for a named subject**:
  Call `generate_persona_inline` with `{ name, birthDate, tone?, mode? }` (where `birthDate` is `YYYY-MM-DD`).
  - Checks `output/` persistence first: if a `'full'` report already exists for `(name, birthDate)` (and `mode` is not forcing regeneration), or an `'offline'` report exists when `mode === 'offline'`, it returns the persisted match metadata (`reused: true`, `filename`, `path`, `fileUri`, `tier`, `modeUsed`).
  - If `mode` is omitted or `'inline'` and no `'full'` report is reused, it computes the full `PersonaProfile` and hidden prompt ready for you to author the narrative and call `save_persona_report`.
  - If `mode` is `'offline'` or `'gemini'` and no matching report is reused, it generates and saves the HTML directly into `output/` with bespoke 16:9 illustrations (`reused: false`).

## 2. Handling Inline Generation Messages (`app.sendMessage`)

When a user clicks **Generate** inside the Deep Persona chat UI, the app sends a hidden-prompt message into the conversation containing the subject's pre-computed facts and prompt instructions (for one or more subjects).

Follow this exact workflow:

1. **Trust the pre-computed facts strictly.**
   Never recalculate, round differently, or alter any Life Path, Birthday, Expression/Destiny, Soul Urge, Personality, Maturity, Karmic Lessons/Debts, Pinnacle Cycles & Challenges (including the active phase), Western/Chinese Zodiac, Bazi Year/Month/Day pillars, Day Master, or Five Element scores supplied by the engine.

2. **Write in casual, brutally honest Indonesian ("terasa seperti teman").**
   - Speak like a smart, candid close friend: as detailed as possible, direct, warm, humanized, easy to read, and unafraid to expose blind spots, contradictions, and self-sabotage patterns.
   - **Zero em dashes (U+2014) or en dashes (U+2013)** anywhere in prose. Use commas, colons, periods, or a plain hyphen (`-`) strictly for numeric ranges like `35-43`.
   - **Sentence wording / sentence case** for headings and prose (capitalize only the first word and proper nouns; never write multi-word headings or sentences in ALL CAPS).
   - **No AI wrapper fluff**: never open with `"Tentu, berikut..."` or `"Sebagai AI..."`, and never close with `"Semoga bermanfaat!"`.
   - **Selective editorial highlights**: wrap important words or punchline sentences in `==teks==` (rendered as yellow `<mark>` highlights in Calibri HTML) and use `**teks**` for `<strong>` emphasis (core frequency callouts also receive `.hl-blue` styling in the exported HTML). Do not put raw HTML tags inside JSON strings.

3. **Cover all 13 pillars plus the fun-theme novel short story.**
   Construct a complete `narrative` object matching `GeneratedNarrative`:
   - `headline`: sharp sentence-case title (`"<Nama>: <frasa punchy>"`).
   - `deck`: 1-2 sentence summary of the core energy blueprint.
   - `emblemCaption`: short caption referencing the Day Master element and Chinese zodiac.
   - `introParagraphs`: array of 2 opening paragraphs confronting the subject's primary contradiction.
   - `lawOfVibration`: `{ heading, paragraphs }` comparing clean vs. turbulent states of `Life Path x Expression`.
   - `lifePathAndBirthday`: `{ heading, paragraphs }` covering natural gifts and everyday traps.
   - `numerologyTable`: `{ heading, intro, insights: { expression, soulUrge, personality, maturity, karmicLessons } }`.
   - `baziAnalysis`: `{ heading, intro, pillarInsights: { dayPillar, monthPillar, yearPillar }, elementChartTitle, elementSummary }`.
   - `zodiacAnalysis`: `{ heading, paragraphs }` weaving Western Zodiac + Solar Chinese Zodiac together.
   - `darkSide`: `{ heading, bullets }` with 4-5 candid, brutally honest `{ title, detail }` weaknesses.
   - `pinnacleAnalysis`: `{ heading, intro, timelineTitle, cycleInsights }` where `cycleInsights` has **exact length 4** (one insight per Pinnacle cycle 1..4, highlighting the active cycle).
   - `vocationalCognitiveCreative`: `{ vocationalHeading, vocationalParagraphs, cognitiveHeading, cognitiveParagraphs, creativeHeading, creativeParagraphs }`.
   - `healthSportsEats`: `{ heading, intro, healthiness: { risk, recommendation }, sports: { risk, recommendation }, eats: { risk, recommendation } }`.
   - `senseFeelingLove`: `{ heading, senseFeelingHeading, senseText, feelingText, loveHeading, loveParagraphs }`.
   - `pullquote`: one memorable reminder directed straight at the subject.
   - `novelStory`: `{ title, subtitle, sceneCaption, blocks }` with 8-12 `{ kind: 'narration' | 'dialogue' | 'highlight', text }` blocks telling a fun-theme novel-style short story based on the explanation above.

4. **Optional bespoke illustrations via `image-generator` subagent (16:9).**
   Before calling `save_persona_report` for a new or upgraded report (unless a `'full'` report already exists in `output/` and `forceOverwrite` is not requested), you may invoke the `image-generator` subagent to create two local 16:9 image files (for example in your scratch directory):
   - `heroImagePath`: 16:9 editorial visual metaphor reflecting the subject's Day Master element, Chinese zodiac animal, and Western zodiac atmosphere.
   - `novelImagePath`: 16:9 storybook illustration matching `novelStory.title` and `novelStory.sceneCaption`.
   If `image-generator` is unavailable or `heroImagePath` / `novelImagePath` are omitted, `save_persona_report` automatically generates and embeds bespoke 16:9 SVG illustrations tailored to the subject's profile and novel theme.

5. **Save the report with `save_persona_report` (with persistence check).**
   Call `save_persona_report({ name, birthDate, narrative, heroImagePath?, novelImagePath?, forceOverwrite? })` for each subject in the request.
   - **Persistence & consistency (`reused: true`)**: If `output/` already contains a `'full'` tier report for `(name, birthDate)` (for example `Solahudin.html` or an indexed `<Slug>-<YYYY-MM-DD>.html`) and `forceOverwrite` is not `true`, `save_persona_report` preserves the existing HTML file byte-for-byte without overwriting and returns `{ ok: true, reused: true, filename, path, fileUri, tier, modeUsed }`.
   - **New or upgraded report (`reused: false`)**: Otherwise it runs the humanizer filter, embeds the pre-computed profile, Hero & Novel 16:9 illustrations, SVG Five Elements chart, SVG Pinnacle timeline, and dark Novel Story band into a standalone export-ready Calibri HTML file inside `output/`, records `tier: 'full'` and `modeUsed: 'antigravity-inline'` in `output/.persona-index.json`, and returns `{ ok: true, reused: false, filename, path, fileUri, tier: 'full', modeUsed: 'antigravity-inline' }`.

6. **Reply concisely.**
   Share clickable `file://` links to the saved HTML report(s), note when an existing report was reused (`Tersimpan (konsisten)` / `reused: true`), and highlight a short takeaway of the core insight so the user can open the standalone editorial blueprint right away.
