// OS integration: sound files, auto-start, export/import.
import { app, dialog } from 'electron';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { newId } from '../shared/defaults';
import type { AppData, Reminder, SoundFile, Tag } from '../shared/types';
import { sanitizeReminder, sanitizeTag } from './store';

const MIME: Record<string, string> = {
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.flac': 'audio/flac',
};

export const customSoundDir = () => path.join(app.getPath('userData'), 'sounds');

function systemSoundDirs(): string[] {
  if (process.platform === 'win32') return [path.join(process.env.SystemRoot ?? 'C:\\Windows', 'Media')];
  if (process.platform === 'darwin') return ['/System/Library/Sounds'];
  return ['/usr/share/sounds/freedesktop/stereo', '/usr/share/sounds'];
}

export function listSystemSounds(): SoundFile[] {
  const exts = process.platform === 'darwin' ? ['.aiff', '.aif'] : Object.keys(MIME);
  const out: SoundFile[] = [];
  for (const dir of systemSoundDirs()) {
    try {
      for (const f of fs.readdirSync(dir)) {
        if (exts.includes(path.extname(f).toLowerCase())) out.push({ path: path.join(dir, f), name: path.parse(f).name });
      }
    } catch { /* dir missing */ }
    if (out.length) break;
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

function allowedSound(p: string): boolean {
  const resolved = path.resolve(p);
  return [customSoundDir(), ...systemSoundDirs()].some((d) => resolved.startsWith(path.resolve(d) + path.sep));
}

/** Data URL for the renderer to play, or null when played natively (macOS .aiff system sounds). */
export function loadSound(p: string, volume: number): string | null {
  if (!allowedSound(p) || !fs.existsSync(p)) return null;
  const ext = path.extname(p).toLowerCase();
  if (ext === '.aiff' || ext === '.aif') {
    if (process.platform === 'darwin') spawn('afplay', ['-v', String(Math.max(0, Math.min(1, volume))), p], { stdio: 'ignore' });
    return null;
  }
  const mime = MIME[ext];
  if (!mime || fs.statSync(p).size > 8 * 1024 * 1024) return null;
  return `data:${mime};base64,${fs.readFileSync(p).toString('base64')}`;
}

export async function chooseSoundFile(): Promise<SoundFile | null> {
  const res = await dialog.showOpenDialog({
    title: 'Choose a short sound',
    properties: ['openFile'],
    filters: [{ name: 'Audio', extensions: ['wav', 'mp3', 'ogg', 'm4a'] }],
  });
  if (res.canceled || !res.filePaths[0]) return null;
  const src = res.filePaths[0];
  if (fs.statSync(src).size > 8 * 1024 * 1024) {
    dialog.showErrorBox('Sound too large', 'Please pick a short clip (under 8 MB).');
    return null;
  }
  fs.mkdirSync(customSoundDir(), { recursive: true });
  const name = path.basename(src);
  const dest = path.join(customSoundDir(), `${newId()}-${name.replace(/[^\w.\- ]/g, '_')}`);
  fs.copyFileSync(src, dest);
  return { path: dest, name: path.parse(name).name };
}

export function setAutoStart(enabled: boolean) {
  if (process.platform === 'win32' || process.platform === 'darwin') {
    app.setLoginItemSettings({ openAtLogin: enabled, args: ['--hidden'] });
    return;
  }
  // Linux: XDG autostart entry.
  const file = path.join(os.homedir(), '.config/autostart/asia-desk-reminder.desktop');
  if (!enabled) {
    fs.rmSync(file, { force: true });
    return;
  }
  const exec = process.env.APPIMAGE
    ? `"${process.env.APPIMAGE}"`
    : app.isPackaged
      ? `"${process.execPath}"`
      : `"${process.execPath}" "${app.getAppPath()}"`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `[Desktop Entry]\nType=Application\nName=Asia Desk Reminder\nExec=${exec} --hidden\nX-GNOME-Autostart-enabled=true\n`);
}

interface ExportFile {
  app: 'asia-desk-reminder';
  version: 1;
  exportedAt: string;
  reminders: Reminder[];
  tags: Tag[];
}

export async function exportData(d: AppData): Promise<string | null> {
  const res = await dialog.showSaveDialog({
    title: 'Export reminders',
    defaultPath: `asia-desk-reminders-${new Date().toISOString().slice(0, 10)}.json`,
    filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  if (res.canceled || !res.filePath) return null;
  const payload: ExportFile = {
    app: 'asia-desk-reminder',
    version: 1,
    exportedAt: new Date().toISOString(),
    reminders: d.reminders,
    tags: d.tags.filter((t) => !t.builtin),
  };
  fs.writeFileSync(res.filePath, JSON.stringify(payload, null, 2));
  return `Exported ${d.reminders.length} reminders to ${res.filePath}`;
}

/** Reads and validates an export file; returns null if cancelled. Throws on invalid input. */
export async function readImport(): Promise<{ reminders: Reminder[]; tags: Tag[] } | null> {
  const res = await dialog.showOpenDialog({
    title: 'Import reminders',
    properties: ['openFile'],
    filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  if (res.canceled || !res.filePaths[0]) return null;
  const raw = JSON.parse(fs.readFileSync(res.filePaths[0], 'utf8'));
  const list = Array.isArray(raw) ? raw : raw?.reminders;
  if (!Array.isArray(list)) throw new Error('File has no "reminders" list.');
  return {
    reminders: list.map(sanitizeReminder).filter(Boolean) as Reminder[],
    tags: (Array.isArray(raw?.tags) ? raw.tags : []).map(sanitizeTag).filter(Boolean) as Tag[],
  };
}
