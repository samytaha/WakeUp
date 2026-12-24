// In-app updates from GitHub Releases (electron-updater). Downloads in the background and installs
// only when the user restarts (or on the next normal quit) – never mid-session on its own.
import { app } from 'electron';
import { autoUpdater } from 'electron-updater';
import fs from 'node:fs';
import path from 'node:path';
import type { UpdateStatus } from '../shared/types';

const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;

export class Updater {
  status: UpdateStatus = { state: 'idle' };
  private timer: NodeJS.Timeout | null = null;

  constructor(private onChange: (s: UpdateStatus) => void) {}

  /** Installed builds only: not dev, not the portable .exe, not a Linux build outside an AppImage. */
  private supported(): string | null {
    if (!app.isPackaged) return 'Updates are disabled in development builds.';
    if (process.env.PORTABLE_EXECUTABLE_DIR) return 'The portable version does not self-update – download the new .exe or use the installer.';
    if (process.platform === 'linux' && !process.env.APPIMAGE) return 'Self-update on Linux needs the AppImage build.';
    if (!fs.existsSync(path.join(process.resourcesPath, 'app-update.yml'))) return 'This build has no update feed configured.';
    return null;
  }

  private set(s: UpdateStatus) {
    this.status = { ...s, checkedAt: s.checkedAt ?? this.status.checkedAt };
    this.onChange(this.status);
  }

  start() {
    const reason = this.supported();
    if (reason) return this.set({ state: 'unsupported', error: reason });
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.on('checking-for-update', () => this.set({ ...this.status, state: 'checking' }));
    autoUpdater.on('update-not-available', () => this.set({ state: 'none', checkedAt: Date.now() }));
    autoUpdater.on('update-available', (i) => this.set({ state: 'downloading', version: i.version, percent: 0, checkedAt: Date.now() }));
    autoUpdater.on('download-progress', (p) => this.set({ ...this.status, state: 'downloading', percent: Math.round(p.percent) }));
    autoUpdater.on('update-downloaded', (i) => this.set({ state: 'ready', version: i.version, checkedAt: Date.now() }));
    autoUpdater.on('error', (e) => {
      const msg = String(e?.message ?? e).split('\n')[0];
      // A repo with no published release yet simply means there is nothing newer.
      if (/No published versions/i.test(msg)) return this.set({ state: 'none', checkedAt: Date.now() });
      this.set({ state: 'error', error: msg, checkedAt: Date.now() });
    });
    // First check shortly after launch so start-up stays fast, then every few hours.
    setTimeout(() => this.check(), 30_000);
    this.timer = setInterval(() => this.check(), CHECK_EVERY_MS);
  }

  check() {
    if (this.status.state === 'unsupported' || this.status.state === 'downloading' || this.status.state === 'ready') return;
    autoUpdater.checkForUpdates().catch(() => { /* reported via 'error' event */ });
  }

  /** Quit and run the downloaded installer, then relaunch. Data is flushed by the before-quit handler. */
  install() {
    if (this.status.state !== 'ready') return;
    if (this.timer) clearInterval(this.timer);
    autoUpdater.quitAndInstall(true, true);
  }
}
