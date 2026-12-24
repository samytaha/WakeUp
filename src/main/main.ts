// Electron entry: single instance, tray, global shortcut, IPC wiring, sleep/wake handling.
import { app, globalShortcut, ipcMain, Menu, nativeImage, Notification, powerMonitor, shell, Tray } from 'electron';
import type { AppState, PopupAction, Reminder, Settings, Tag } from '../shared/types';
import { nextUp, Scheduler } from './scheduler';
import { sanitizeReminder, Store } from './store';
import * as sys from './system';
import { Updater } from './updater';
import { iconPath, MainWindow, PopupManager } from './windows';

// Popups must be able to play sound without a click first.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// en-GB UI locale gives 24-hour time pickers regardless of the OS region setting.
app.commandLine.appendSwitch('lang', 'en-GB');
// Optional portable / test data folder.
if (process.env.ADR_DATA_DIR) app.setPath('userData', process.env.ADR_DATA_DIR);
if (process.platform === 'win32') app.setAppUserModelId('com.wakeup.app');

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.whenReady().then(boot);
}

let shortcutError: string | null = null;

function boot() {
  const store = new Store();
  const popups = new PopupManager();
  const mainWindow = new MainWindow(() => {
    if (store.data.settings.trayHintShown) return;
    store.update((d) => void (d.settings.trayHintShown = true));
    if (Notification.isSupported()) {
      new Notification({ title: 'WakeUp is still running', body: 'Reminders keep firing. Open it again from the tray icon.' }).show();
    }
  });
  const scheduler = new Scheduler(store, () => popups.sync(store.data));

  const state = (): AppState => ({
    ...store.data,
    dataPath: store.file,
    backupDir: store.backupDir,
    loadNote: store.loadNote,
    currentVersion: app.getVersion(),
    update: updater.status,
    shortcutError,
    platform: process.platform,
  });
  const broadcast = () => mainWindow.send('state', state());
  const updater = new Updater(() => {
    broadcast();
    refreshTray();
  });

  // ---- Tray -------------------------------------------------------------
  const tray = new Tray(nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 }));
  const openNew = () => {
    mainWindow.show();
    mainWindow.send('new-reminder');
  };
  const refreshTray = () => {
    const d = store.data;
    const now = Date.now();
    const up = nextUp(d, now);
    const fmt = (t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const muted = d.mutedUntil && d.mutedUntil > now;
    const nextLabel = up ? `Next: ${fmt(up.at)}  ${up.reminder.title}` : 'No upcoming reminders';
    tray.setToolTip(`WakeUp${muted ? ` – muted until ${fmt(d.mutedUntil!)}` : ''}\n${nextLabel}`.slice(0, 127));
    const showing = d.pending.filter((p) => p.state === 'showing').length;
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: nextLabel.slice(0, 70), enabled: false },
        { type: 'separator' },
        { label: 'Open WakeUp', click: () => mainWindow.show() },
        { label: 'New reminder…', accelerator: process.platform === 'linux' ? undefined : d.settings.globalShortcut, click: openNew },
        { type: 'separator' },
        muted
          ? { label: `Unmute (muted until ${fmt(d.mutedUntil!)})`, click: () => scheduler.setMute(null) }
          : { label: 'Mute for…', submenu: [15, 30, 60, 120].map((m) => ({ label: `${m} minutes`, click: () => scheduler.setMute(m) })) },
        {
          label: `Snooze all open (${showing})`,
          enabled: showing > 0,
          submenu: [5, 10, 15, 30].map((m) => ({ label: `${m} minutes`, click: () => scheduler.snoozeAll(m) })),
        },
        { type: 'separator' },
        ...(updater.status.state === 'ready'
          ? [{ label: `Restart to update to v${updater.status.version}`, click: () => updater.install() }, { type: 'separator' as const }]
          : []),
        { label: 'Quit', click: () => app.quit() },
      ]),
    );
  };
  tray.on('click', () => mainWindow.show());

  // ---- Global shortcut --------------------------------------------------
  const registerShortcut = () => {
    globalShortcut.unregisterAll();
    shortcutError = null;
    const accel = store.data.settings.globalShortcut;
    if (!accel) return;
    try {
      if (!globalShortcut.register(accel, openNew)) shortcutError = `“${accel}” is in use by another app.`;
    } catch {
      shortcutError = `“${accel}” is not a valid shortcut.`;
    }
  };

  store.onChange(() => {
    broadcast();
    refreshTray();
  });

  // ---- IPC --------------------------------------------------------------
  const handle = (ch: string, fn: (...a: any[]) => unknown) => ipcMain.handle(ch, (_e, ...a) => fn(...a));
  handle('state:get', state);
  handle('reminder:save', (r: Reminder) => {
    const clean = sanitizeReminder(r);
    if (!clean) return;
    store.update((d) => {
      const i = d.reminders.findIndex((x) => x.id === clean.id);
      if (i >= 0) d.reminders[i] = clean;
      else d.reminders.push(clean);
    });
    scheduler.tick();
  });
  handle('reminder:delete', (id: string) => {
    store.update((d) => void (d.reminders = d.reminders.filter((r) => r.id !== id)));
    scheduler.tick();
  });
  handle('reminder:enabled', (id: string, enabled: boolean) => {
    store.update((d) => {
      const r = d.reminders.find((x) => x.id === id);
      if (r) r.enabled = enabled;
    });
  });
  handle('reminder:test', (id: string) => {
    const r = store.data.reminders.find((x) => x.id === id);
    if (r) scheduler.test(r);
  });
  handle('tag:save', (t: Tag) => {
    store.update((d) => {
      const i = d.tags.findIndex((x) => x.id === t.id);
      if (i >= 0 && !d.tags[i].builtin) d.tags[i] = { ...t, builtin: false };
      else if (i < 0) d.tags.push({ ...t, builtin: false });
    });
  });
  handle('tag:delete', (id: string) => {
    store.update((d) => {
      if (d.tags.find((t) => t.id === id)?.builtin) return;
      d.tags = d.tags.filter((t) => t.id !== id);
      for (const r of d.reminders) if (r.tagId === id) r.tagId = 'asia';
    });
  });
  handle('settings:update', (s: Partial<Settings>) => {
    const prev = store.data.settings;
    store.update((d) => void (d.settings = { ...d.settings, ...s }));
    if (s.autoStart !== undefined && s.autoStart !== prev.autoStart) sys.setAutoStart(s.autoStart);
    if (s.globalShortcut !== undefined) {
      registerShortcut();
      broadcast();
    }
  });
  handle('mute', (minutes: number | null) => scheduler.setMute(minutes));
  handle('snooze-all', (minutes: number) => scheduler.snoozeAll(minutes));
  handle('pending:dismiss', (key: string) => scheduler.dismiss(key));
  handle('history:clear', () => store.update((d) => void (d.history = [])));
  handle('data:export', () => sys.exportData(store.data));
  handle('data:import', async (mode: 'merge' | 'replace') => {
    const imported = await sys.readImport();
    if (!imported) return null;
    store.update((d) => {
      const custom = new Map(d.tags.filter((t) => !t.builtin).map((t) => [t.id, t]));
      if (mode === 'replace') custom.clear();
      for (const t of imported.tags) if (!d.tags.find((x) => x.builtin && x.id === t.id)) custom.set(t.id, t);
      d.tags = [...d.tags.filter((t) => t.builtin), ...custom.values()];
      const tagIds = new Set(d.tags.map((t) => t.id));
      const incoming = imported.reminders.map((r) => (tagIds.has(r.tagId) ? r : { ...r, tagId: 'asia' }));
      if (mode === 'replace') d.reminders = incoming;
      else {
        const byId = new Map(d.reminders.map((r) => [r.id, r]));
        for (const r of incoming) byId.set(r.id, r);
        d.reminders = [...byId.values()];
      }
    });
    scheduler.tick();
    return `Imported ${imported.reminders.length} reminders (${mode}).`;
  });
  handle('sound:choose', () => sys.chooseSoundFile());
  handle('sound:system', () => sys.listSystemSounds());
  handle('sound:load', (p: string, volume: number) => sys.loadSound(p, volume));
  handle('popup:get', (key: string) => {
    const pending = store.data.pending.find((p) => p.key === key);
    const reminder = pending && store.data.reminders.find((r) => r.id === pending.reminderId);
    if (!pending || !reminder) return null;
    return { pending, reminder, tag: store.data.tags.find((t) => t.id === reminder.tagId), settings: store.data.settings };
  });
  handle('popup:act', (key: string, action: PopupAction) => scheduler.act(key, action));
  handle('update:check', () => updater.check());
  handle('update:install', () => updater.install());
  handle('backups:open', () => {
    store.backup('manual');
    void shell.openPath(store.backupDir);
  });

  // ---- Lifecycle --------------------------------------------------------
  const startHidden =
    process.argv.includes('--hidden') ||
    store.data.settings.startHidden ||
    (process.platform === 'darwin' && app.getLoginItemSettings().wasOpenedAtLogin);
  mainWindow.create(!startHidden);
  registerShortcut();
  refreshTray();
  scheduler.start();
  updater.start();
  popups.sync(store.data); // restore popups that were open when the app last quit
  setInterval(refreshTray, 30_000);

  // Wake from sleep / unlock: catch up immediately rather than waiting for the next tick.
  for (const ev of ['resume', 'unlock-screen', 'user-did-become-active'] as const) {
    powerMonitor.on(ev as any, () => scheduler.tick());
  }

  app.on('second-instance', () => mainWindow.show());
  app.on('activate', () => mainWindow.show());
  app.on('window-all-closed', () => { /* keep running in tray */ });
  app.on('before-quit', () => {
    mainWindow.quitting = true;
    scheduler.stop();
    popups.closeAll();
    store.flush();
  });
  app.on('will-quit', () => globalShortcut.unregisterAll());
}
