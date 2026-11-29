import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const APP_DIR = path.join(ROOT_DIR, 'src', 'mcp', 'app');
const PLUGIN_DIR = path.join(ROOT_DIR, 'plugin');
const DIST_APP_HTML = path.join(PLUGIN_DIR, 'dist', 'app.html');
const BIN_SERVER_MJS = path.join(PLUGIN_DIR, 'bin', 'deep-persona-mcp.mjs');

const MAX_APP_HTML_BYTES = 10 * 1024 * 1024;

function escapeStyleClose(css) {
  return css.replace(/<\/style>/gi, '<\\/style>');
}

function escapeScriptClose(js) {
  return js.replace(/<\/script>/gi, '<\\/script>');
}

async function buildAppHtml() {
  const htmlPath = path.join(APP_DIR, 'index.html');
  const cssPath = path.join(APP_DIR, 'styles.css');
  const tsPath = path.join(APP_DIR, 'main.ts');

  const [templateHtml, cssResult, jsResult] = await Promise.all([
    fs.readFile(htmlPath, 'utf8'),
    esbuild.build({
      entryPoints: [cssPath],
      outfile: 'styles.css',
      bundle: true,
      minify: true,
      write: false,
      loader: { '.css': 'css' },
    }),
    esbuild.build({
      entryPoints: [tsPath],
      outfile: 'main.js',
      bundle: true,
      minify: true,
      format: 'esm',
      platform: 'browser',
      target: ['es2022'],
      write: false,
      define: {
        'process.env.NODE_ENV': '"production"',
      },
    }),
  ]);

  const bundledCssParts = cssResult.outputFiles
    .filter((f) => f.path.endsWith('.css'))
    .map((f) => f.text);

  const jsExtraCssParts = jsResult.outputFiles
    .filter((f) => f.path.endsWith('.css'))
    .map((f) => f.text);

  const bundledJsParts = jsResult.outputFiles
    .filter((f) => f.path.endsWith('.js') || f.path.endsWith('.mjs'))
    .map((f) => f.text);

  const combinedCss = escapeStyleClose([...bundledCssParts, ...jsExtraCssParts].join('\n').trim());
  const combinedJs = escapeScriptClose(bundledJsParts.join('\n').trim());

  if (!combinedCss) {
    throw new Error('Bundled CSS output is empty.');
  }
  if (!combinedJs) {
    throw new Error('Bundled JS output is empty.');
  }

  let finalHtml = templateHtml;

  // Replace either marker-based inline style or <link rel="stylesheet" href="./styles.css">
  if (/<style>\s*\/\*__INLINE_CSS__\*\/\s*<\/style>/i.test(finalHtml)) {
    finalHtml = finalHtml.replace(
      /<style>\s*\/\*__INLINE_CSS__\*\/\s*<\/style>/i,
      () => `<style>\n${combinedCss}\n</style>`,
    );
  } else if (finalHtml.includes('/*__INLINE_CSS__*/')) {
    finalHtml = finalHtml.replace(/\/\*__INLINE_CSS__\*\//g, () => combinedCss);
  } else if (/<link[^>]+rel=["']stylesheet["'][^>]*>/i.test(finalHtml)) {
    finalHtml = finalHtml.replace(
      /<link[^>]+rel=["']stylesheet["'][^>]*>/i,
      () => `<style>\n${combinedCss}\n</style>`,
    );
  } else {
    finalHtml = finalHtml.replace(/<\/head>/i, () => `<style>\n${combinedCss}\n</style>\n</head>`);
  }

  // Replace either marker-based inline script or <script type="module" src="./main.ts"></script>
  if (/<script[^>]*>\s*\/\*__INLINE_JS__\*\/\s*<\/script>/i.test(finalHtml)) {
    finalHtml = finalHtml.replace(
      /<script[^>]*>\s*\/\*__INLINE_JS__\*\/\s*<\/script>/i,
      () => `<script type="module">\n${combinedJs}\n</script>`,
    );
  } else if (finalHtml.includes('/*__INLINE_JS__*/')) {
    finalHtml = finalHtml.replace(/\/\*__INLINE_JS__\*\//g, () => combinedJs);
  } else if (/<script[^>]+src=["'][^"']*main\.ts["'][^>]*>\s*<\/script>/i.test(finalHtml)) {
    finalHtml = finalHtml.replace(
      /<script[^>]+src=["'][^"']*main\.ts["'][^>]*>\s*<\/script>/i,
      () => `<script type="module">\n${combinedJs}\n</script>`,
    );
  } else {
    finalHtml = finalHtml.replace(
      /<\/body>/i,
      () => `<script type="module">\n${combinedJs}\n</script>\n</body>`,
    );
  }

  if (/<link\b/i.test(finalHtml)) {
    throw new Error('Built plugin/dist/app.html still contains external <link> tags.');
  }
  if (/<script\b[^>]*\bsrc=/i.test(finalHtml)) {
    throw new Error('Built plugin/dist/app.html still contains external <script src> tags.');
  }

  const sizeBytes = Buffer.byteLength(finalHtml, 'utf8');
  if (sizeBytes >= MAX_APP_HTML_BYTES) {
    throw new Error(`Built plugin/dist/app.html exceeds 10 MiB (${sizeBytes} bytes).`);
  }

  await fs.mkdir(path.dirname(DIST_APP_HTML), { recursive: true });
  await fs.writeFile(DIST_APP_HTML, finalHtml, 'utf8');
  return sizeBytes;
}

async function buildMcpServer() {
  const entryPoint = path.join(ROOT_DIR, 'src', 'mcp', 'server.ts');
  await fs.mkdir(path.dirname(BIN_SERVER_MJS), { recursive: true });

  await esbuild.build({
    entryPoints: [entryPoint],
    outfile: BIN_SERVER_MJS,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: ['node22'],
    sourcemap: false,
    minify: false,
    banner: {
      js: [
        '#!/usr/bin/env node',
        "import { createRequire as __dpCreateRequire } from 'node:module';",
        'const require = __dpCreateRequire(import.meta.url);',
      ].join('\n'),
    },
  });

  const stat = await fs.stat(BIN_SERVER_MJS);
  return stat.size;
}

async function main() {
  const [appHtmlBytes, serverBytes] = await Promise.all([
    buildAppHtml(),
    buildMcpServer(),
  ]);

  console.log(
    `[build-mcp] Built plugin/dist/app.html (${(appHtmlBytes / 1024).toFixed(1)} KiB) and plugin/bin/deep-persona-mcp.mjs (${(serverBytes / 1024).toFixed(1)} KiB).`,
  );
}

main().catch((error) => {
  console.error('[build-mcp] Failed:', error);
  process.exit(1);
});
