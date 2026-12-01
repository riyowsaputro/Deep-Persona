# Deep Persona

Deep Persona is a character blueprint studio combining Pythagorean Numerology, Solar Bazi (3-pillar Year/Month/Day without birth hour), Western Zodiac, Chinese Zodiac (Lichun solar boundary), and 4-phase Pinnacle Cycles & Challenges. It runs both as an Astro SSR web app and as an Antigravity MCP App plugin, exporting standalone Calibri HTML reports to `output/`.

## Features

- **Exact calculation engine ([src/lib/persona-engine.ts](src/lib/persona-engine.ts)):** Computes Life Path, Birthday, Expression/Destiny, Soul Urge, Personality, Maturity, Karmic Lessons & Debts, Bazi Year/Month/Day pillars, Day Master, Five Elements scores, Western & Chinese Zodiac, and Pinnacle Cycles & Challenges.
- **Single-view `Input -> Result` studio:** Clean light interface with hidden internal prompt, multi-row manual input (`+ Tambah Baris`, `Isi Contoh`), and Excel `.xlsx` template download & batch import.
- **Editorial Calibri HTML export ([src/lib/report-html.ts](src/lib/report-html.ts)):** Generates print-ready standalone HTML reports in `output/` containing 13 Indonesian analysis sections, a fun-theme novel short story, `<mark>` highlights, inline SVG charts (Five Elements & Pinnacle Timeline), and `16:9` Hero & Novel illustrations ([src/lib/illustrations.ts](src/lib/illustrations.ts)).
- **Consistent persistence ([src/lib/persistence.ts](src/lib/persistence.ts)):** Tracks generated reports in `output/.persona-index.json` (and detects legacy `.html` files in `output/`) so repeated submissions of the same Name and Birth Date return the persisted report (`reused: true`) instead of overwriting it.
- **Three generation modes:**
  - **Antigravity inline (`/deep-persona`):** AI authors the full Indonesian narrative directly in conversation and calls `save_persona_report` (with optional bespoke `16:9` `image-generator` artwork).
  - **Gemini API:** Uses `@google/genai` when `GEMINI_API_KEY` is configured (narrative + `gemini-nano-banana-2.1` `16:9` image fallback to SVG).
  - **Offline template engine:** Deterministic Indonesian narrative and multi-layered `16:9` SVG artwork requiring no external API key.

## Prerequisites

- **Node.js `>= 22.23.4`** and `npm`
- *(Optional)* `GEMINI_API_KEY` environment variable for Gemini API narrative and image generation
- *(Optional)* Antigravity IDE for the inline `/deep-persona` MCP App plugin

## Installation

1. **Clone the repository and install dependencies:**

   ```bash
   git clone <your-repo-url>
   cd "Deep Persona"
   npm install
   ```

2. **Configure environment variables *(optional)*:**

   Create a `.env` file in the project root if you want the web app or MCP server to call the Gemini API automatically:

   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```

   Without `GEMINI_API_KEY`, the web app runs cleanly in offline mode and Antigravity can generate full reports inline via `/deep-persona`.

3. **Build and sync the Antigravity MCP plugin:**

   First update `--workspace` in [plugin/mcp_config.json](plugin/mcp_config.json) if your repository path differs from the default workspace path, then run:

   ```bash
   npm run build:mcp
   npm run sync:plugin
   ```

   `npm run build:mcp` bundles [src/mcp/app/](src/mcp/app/) into [plugin/dist/app.html](plugin/dist/app.html) and [src/mcp/server.ts](src/mcp/server.ts) into [plugin/bin/deep-persona-mcp.mjs](plugin/bin/deep-persona-mcp.mjs). `npm run sync:plugin` copies `plugin/` into `~/.gemini/config/plugins/deep-persona`.

   If Antigravity IDE is already open when you re-sync, close and reopen the **Deep Persona** panel (or restart the `deep-persona` MCP server in Plugins Manager) so the refreshed `dist/app.html` loads.

## Usage

### 1. Astro Web Studio

Start the development server (recommended background workflow per [AGENTS.md](AGENTS.md)):

```bash
npx astro dev --background
```

Manage the background server with:

```bash
npx astro dev status
npx astro dev logs
npx astro dev stop
```

Or build and run the standalone Node SSR production server:

```bash
npm run build
node dist/server/entry.mjs
```

Open `http://localhost:4321/` in your browser:

1. Enter one or more subjects (**Nama** and **Tanggal Lahir**), click **`+ Tambah Baris`** / **`Isi Contoh`**, or download **`Unduh Template .xlsx`** and upload a spreadsheet with **`Impor .xlsx`**.
2. Click **`Generate`** to compute metrics and create (or reuse) standalone HTML reports in `output/`.
3. Preview the report directly in the result panel, print/save to PDF (`Cetak / PDF`), or download the standalone `.html` file (`Unduh HTML`). Repeated identical inputs display a **`Tersimpan (konsisten)`** badge.

### 2. Antigravity Plugin (`/deep-persona`)

Once synced into `~/.gemini/config/plugins/deep-persona`, you can use Deep Persona directly inside Antigravity:

- **Direct inline analysis in chat:**
  Ask for `/deep-persona` with a name and birth date, for example:
  `Use /deep-persona to analyze Wiwid Nurcahyo Krisnadi 10 Aug 1991`
- **Interactive workbench panel (`open_deep_persona`):**
  Ask to open the Deep Persona studio or open the **Deep Persona** panel from the side pane / sidebar.

#### Exposed MCP Tools ([src/mcp/server.ts](src/mcp/server.ts))

- `open_deep_persona`: Opens the single-view `ui://deep-persona/app.html` MCP App (`aux_pane` and `global` entrypoints).
- `generate_persona_inline`: Checks `output/` persistence (`reused: true` if already saved) and returns computed metrics plus hidden prompt instructions (or saves directly in `offline`/`gemini` mode).
- `save_persona_report`: Validates and humanizes the full `GeneratedNarrative`, embeds optional `heroImagePath` and `novelImagePath` `16:9` artwork, renders standalone Calibri HTML into `output/`, and updates `output/.persona-index.json`.
- App-only tools used by the embedded MCP App UI: `app_compute_persona`, `app_generate_persona`, `app_export_excel_template`, `app_parse_excel`, `app_list_outputs`, `app_read_output`.

## Testing & Verification

Run the unit and MCP integration test suite (uses Node's built-in test runner with TypeScript type stripping):

```bash
node --experimental-strip-types --test tests/*.test.mjs
```

Build checks:

```bash
npm run build
npm run build:mcp
```

## Project Structure

```text
Deep Persona/
├── AGENTS.md                   # Local Astro dev server workflow
├── astro.config.mjs            # Astro SSR (@astrojs/node standalone)
├── output/                     # Saved HTML reports and .persona-index.json
├── plugin/                     # Antigravity plugin manifest, MCP config, skill, built bundle
│   ├── bin/deep-persona-mcp.mjs
│   ├── dist/app.html
│   ├── mcp_config.json
│   ├── plugin.json
│   └── skills/deep-persona/SKILL.md
├── scripts/
│   ├── build-mcp.mjs           # esbuild bundler for MCP server and inline app HTML
│   └── sync-plugin.mjs         # Copies plugin/ to ~/.gemini/config/plugins/deep-persona
├── src/
│   ├── components/             # TopBar.astro, InputWorkbench.astro
│   ├── layouts/Layout.astro
│   ├── lib/                    # Engine, prompt builder, humanizer, illustrations, persistence, HTML renderer
│   ├── mcp/                    # MCP stdio server and single-file inline app UI
│   ├── pages/                  # Astro index page and REST API endpoints (/api/*)
│   └── styles/app.css
└── tests/                      # persona-engine.test.mjs & mcp-app.test.mjs
```
