---
name: deep-persona
description: >-
  Open the Deep Persona inline MCP workbench, compute Pythagorean Numerology,
  Solar Bazi, Zodiac, and Pinnacle Cycles, handle inline persona generation
  requests from the UI, and save standalone Calibri HTML reports into output/.
  Use when the user asks to open Deep Persona, analyze someone's name and
  birth date, process a batch Excel list, or sends an inline generation message
  from the Deep Persona MCP App.
---

# Deep Persona

Deep Persona is a cross-disciplinary character analysis studio combining Pythagorean Numerology, Solar Bazi (3-Pillar Year/Month/Day without birth hour), Western & Chinese Zodiac (Lichun solar boundary), and Pinnacle Cycles & Challenges, rendered into standalone editorial Calibri HTML reports in `output/`.

## 1. Opening the Inline Workbench

Choose the right MCP tool based on what the user asked:

- **Open the interactive studio** (manual entry, Excel `.xlsx` template/upload, prompt preview, or output archive):
  Call `open_deep_persona` (pass `{}` if the user did not specify a name or birth date, or pass `{ name, birthDate, tone }` when provided).
  This opens the inline MCP App with three tabs:
  - `Input`: multi-row manual entry, Excel template export & `.xlsx` upload, and mode selection (`Antigravity Inline`, `Offline Blueprint`, or `Gemini API`).
  - `Prompt`: live calculated metrics summary, improved prompt preview, custom instruction field, clipboard copy, and chat context attachment.
  - `Arsip`: lists saved `output/*.html` reports, previews excerpts, and opens files in the IDE side pane.
- **Direct inline analysis for a named subject**:
  Call `generate_persona_inline` with `{ name, birthDate, tone?, mode? }` (where `birthDate` is `YYYY-MM-DD`).
  - If `mode` is omitted or `'inline'`, it computes the full `PersonaProfile` and improved prompt ready for you to author the narrative and call `save_persona_report`.
  - If `mode` is `'offline'` or `'gemini'`, it generates and saves the HTML directly into `output/`.

## 2. Handling Inline Generation Messages (`app.sendMessage`)

When a user triggers **Generate via Antigravity** inside the Deep Persona UI, the app sends a message into the conversation containing the subject's pre-computed facts and prompt instructions (for one or more subjects).

Follow this exact workflow:

1. **Trust the pre-computed facts strictly.**
   Never recalculate, round differently, or alter any Life Path, Birthday, Expression/Destiny, Soul Urge, Personality, Maturity, Karmic Lessons/Debts, Pinnacle Cycles & Challenges (including the active phase), Western/Chinese Zodiac, Bazi Year/Month/Day pillars, Day Master, or Five Element scores supplied by the engine.

2. **Write in casual, brutally honest Indonesian ("terasa seperti teman").**
   - Speak like a smart, candid close friend: direct, warm, sharp, and unafraid to expose contradictions and self-sabotage patterns.
   - **Zero em dashes (U+2014) or en dashes (U+2013)** anywhere in prose. Use commas, colons, periods, or a plain hyphen (`-`) strictly for numeric ranges like `35-43`.
   - **Sentence case headings** only (capitalize only the first word and proper nouns; never ALL CAPS multi-word headings).
   - **No AI wrapper fluff**: never open with `"Tentu, berikut..."` or `"Sebagai AI..."`, and never close with `"Semoga bermanfaat!"`.
   - **Selective editorial highlights**: wrap sharp punchlines or key frequency insights in `==teks==` (rendered as yellow `<mark>` highlights) and use `**teks**` for `<strong>` emphasis where helpful. Do not put raw HTML tags inside JSON strings.

3. **Cover all 13 sections plus the Fun Theme Short Story.**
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
   - `darkSide`: `{ heading, bullets }` with 4-5 candid `{ title, detail }` weaknesses.
   - `pinnacleAnalysis`: `{ heading, intro, timelineTitle, cycleInsights }` where `cycleInsights` has **exact length 4** (one insight per Pinnacle cycle 1..4, highlighting the active cycle).
   - `vocationalCognitiveCreative`: `{ vocationalHeading, vocationalParagraphs, cognitiveHeading, cognitiveParagraphs, creativeHeading, creativeParagraphs }`.
   - `healthSportsEats`: `{ heading, intro, healthiness: { risk, recommendation }, sports: { risk, recommendation }, eats: { risk, recommendation } }`.
   - `senseFeelingLove`: `{ heading, senseFeelingHeading, senseText, feelingText, loveHeading, loveParagraphs }`.
   - `pullquote`: one memorable reminder directed straight at the subject.
   - `novelStory`: `{ title, subtitle, sceneCaption, blocks }` with 8-12 `{ kind: 'narration' | 'dialogue' | 'highlight', text }` blocks depicting the subject in a relatable everyday scene that mirrors their entire blueprint.

4. **Save the report with `save_persona_report`.**
   Call `save_persona_report({ name, birthDate, narrative })` for each subject in the request.
   The tool runs the humanizer filter, embeds the pre-computed profile, SVG Five Elements chart, SVG Pinnacle timeline, and dark Novel Story band into a standalone Calibri HTML file inside `output/`, and returns `{ ok, filename, path, fileUri }`.

5. **Reply concisely.**
   Share clickable `file://` links to the saved HTML report(s) and a short takeaway of the core insight so the user can open the standalone editorial blueprint right away.
