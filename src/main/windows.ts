// Main window (hides to tray on close) and always-on-top reminder popups.
import { app, BrowserWindow, nativeImage, screen } from 'electron';
import path from 'node:path';
import type { AppData } from '../shared/types';

const preload = path.join(__dirname, '../preload/preload.js');
export const iconPath = path.join(app.getAppPath(), 'assets/icon.png');

function load(win: BrowserWindow, route: string) {
  const dev = process.env.VITE_DEV_SERVER_URL;
  if (dev) void win.loadURL(`${dev}#${route}`);
  else void win.loadFile(path.join(__dirname, '../renderer/index.html'), { hash: route });
}

const secureWebPrefs = { preload, contextIsolation: true, sandbox: true, nodeIntegration: false } as const;

export class MainWindow {
  win: BrowserWindow | null = null;
  quitting = false;

  constructor(private onFirstHide: () => void) {}

  create(show: boolean) {
    const mac = process.platform === 'darwin';
    const win = new BrowserWindow({
      width: 1180,
      height: 720,
      minWidth: 760,
      minHeight: 480,
      show: false,
      title: 'Asia Desk Reminder',
      backgroundColor: '#0b0f14',
      icon: nativeImage.createFromPath(iconPath),
      autoHideMenuBar: true,
      titleBarStyle: mac ? 'hiddenInset' : process.platform === 'win32' ? 'hidden' : 'default',
      titleBarOverlay: process.platform === 'win32' ? { color: '#0b0f14', symbolColor: '#8b98a9', height: 40 } : undefined,
      webPreferences: secureWebPrefs,
    });
    win.removeMenu();
    load(win, '/main');
    win.once('ready-to-show', () => show && win.show());
    win.on('close', (e) => {
      if (this.quitting) return;
      e.preventDefault();
      win.hide();
      this.onFirstHide();
    });
    // Links in notes open in the browser, never inside the app.
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    this.win = win;
  }

  show() {
    if (!this.win || this.win.isDestroyed()) this.create(true);
    const w = this.win!;
    if (w.isMinimized()) w.restore();
    w.show();
    w.focus();
  }

  send(channel: string, ...args: unknown[]) {
    if (this.win && !this.win.isDestroyed()) this.win.webContents.send(channel, ...args);
  }
}

const POPUP_W = 500;
const POPUP_H = 340;

export class PopupManager {
  private windows = new Map<string, BrowserWindow>();
  private closingAllowed = new Set<string>();
  private keepOnTop: NodeJS.Timeout;

  constructor() {
    // Some full-screen apps grab the top-most layer; re-assert ours periodically.
    this.keepOnTop = setInterval(() => {
      for (const w of this.windows.values()) {
        if (!w.isDestroyed()) {
          w.setAlwaysOnTop(true, 'screen-saver');
          w.moveTop();
        }
      }
    }, 15_000);
  }

  /** Open a popup for every pending occurrence in state "showing"; close any that are no longer showing. */
  sync(data: AppData) {
    const showing = data.pending.filter((p) => p.state === 'showing');
    const keys = new Set(showing.map((p) => p.key));
    for (const [key, w] of this.windows) {
      if (!keys.has(key)) this.close(key, w);
    }
    for (const p of showing) {
      if (!this.windows.has(p.key)) {
        const urgency = data.reminders.find((r) => r.id === p.reminderId)?.urgency ?? 'medium';
        this.open(p.key, urgency === 'high');
      }
    }
  }

  private open(key: string, critical: boolean) {
    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const { x, y, width, height } = display.workArea;
    const offset = (this.windows.size % 6) * 28;
    const win = new BrowserWindow({
      width: POPUP_W,
      height: POPUP_H,
      x: Math.round(x + (width - POPUP_W) / 2 + offset),
      y: Math.round(y + (height - POPUP_H) / 3 + offset),
      frame: false,
      resizable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      alwaysOnTop: true,
      skipTaskbar: false,
      show: false,
      title: 'Reminder – Asia Desk',
      backgroundColor: '#0d1117',
      icon: nativeImage.createFromPath(iconPath),
      webPreferences: { ...secureWebPrefs, backgroundThrottling: false },
    });
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    load(win, `/popup/${encodeURIComponent(key)}`);
    win.once('ready-to-show', () => {
      win.show();
      win.moveTop();
      win.focus();
      if (!win.isFocused()) win.flashFrame(true);
      if (critical && process.platform === 'darwin') app.dock?.bounce('critical');
    });
    // No auto-dismiss: Alt+F4 / Cmd+W are ignored – only Done / Snooze close a popup.
    win.on('close', (e) => {
      if (!this.closingAllowed.has(key)) e.preventDefault();
    });
    win.on('closed', () => {
      this.windows.delete(key);
      this.closingAllowed.delete(key);
    });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    this.windows.set(key, win);
  }

  private close(key: string, w: BrowserWindow) {
    this.closingAllowed.add(key);
    if (!w.isDestroyed()) w.close();
  }

  closeAll() {
    clearInterval(this.keepOnTop);
    for (const [key, w] of this.windows) this.close(key, w);
  }
}
