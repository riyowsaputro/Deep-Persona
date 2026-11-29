import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const SOURCE_PLUGIN_DIR = path.join(ROOT_DIR, 'plugin');
const TARGET_PLUGIN_DIR = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'deep-persona');

const ENTRIES_TO_SYNC = [
  'plugin.json',
  'mcp_config.json',
  'assets',
  'skills',
  'bin',
  'dist',
];

async function pathExists(target) {
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}

async function syncPlugin() {
  if (!(await pathExists(SOURCE_PLUGIN_DIR))) {
    throw new Error(`Source plugin directory not found: ${SOURCE_PLUGIN_DIR}`);
  }

  await fs.mkdir(TARGET_PLUGIN_DIR, { recursive: true });

  const synced = [];
  for (const entry of ENTRIES_TO_SYNC) {
    const src = path.join(SOURCE_PLUGIN_DIR, entry);
    const dest = path.join(TARGET_PLUGIN_DIR, entry);

    if (!(await pathExists(src))) {
      throw new Error(`Required plugin artifact missing: ${src}`);
    }

    const stat = await fs.stat(src);
    if (stat.isDirectory()) {
      await fs.rm(dest, { recursive: true, force: true });
      await fs.cp(src, dest, { recursive: true, force: true });
    } else {
      await fs.copyFile(src, dest);
    }
    synced.push(entry);
  }

  console.log(`[sync-plugin] Synced (${synced.join(', ')}) -> ${TARGET_PLUGIN_DIR}`);
}

syncPlugin().catch((error) => {
  console.error('[sync-plugin] Failed:', error);
  process.exit(1);
});
