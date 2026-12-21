# Asia Desk Reminder

A lightweight, always-on desktop reminder app for a sales trader covering Asian markets. It lives in the system tray, and when a reminder is due it shows an **always-on-top popup in front of every other application**. The popup stays until you press **Done** or **Snooze**.

- **Reminders**: action text, optional notes, several times a day, weekday selection, enable/disable toggle, test-fire.
- **Market time zones**: a reminder can be pinned to the market's own clock (e.g. *09:00 Tokyo*), so it stays correct wherever you sit and through Sydney's daylight-saving changes.
- **Urgency**: Low (teal), Medium (amber), Critical (red). A Critical popup pulses and replays its sound until you act on it.
- **Market tags with flags**: Japan, Korea, China, Hong Kong, Taiwan, Singapore, Australia, India and Asia/Multi. You can add your own tags (code badge, colour or emoji, optional time zone). Flags are drawn as SVG because Windows doesn't render flag emoji.
- **Sound**: four built-in tones, any OS system sound, or your own short `.wav`/`.mp3`. There is a master volume setting.
- **Snooze**: 5/10/15/30 min per reminder, plus custom snooze (5–60 min or any number). The global default is set in Settings.
- **Today view**: next-up card, remaining reminders, snoozed/held items, and what happened earlier today.
- **Tray**: shows the next reminder, Open, New reminder, Mute for 15/30/60/120 min, Snooze all open popups, and Quit. Closing the window only hides it.
- **Mute**: holds reminders during the mute (none are lost). They pop up when the mute ends.
- **History**: Done / Snoozed / Missed for the last 7 days.
- **Export / import** of reminders and custom tags as JSON, in merge or replace mode.
- **Shortcuts**: `Ctrl/Cmd+Alt+R` (global, configurable) opens a new reminder from anywhere. In the app, `Ctrl/Cmd+N` makes a new reminder and `Ctrl/Cmd+Enter` saves it. In a popup, `Enter`/`D` means Done and `S` snoozes.
- **Launch at login** (optional) and **start hidden**.

## Requirements

- Node.js 20+ (22 recommended) and npm
- Windows 10/11 (primary), macOS 12+, or Linux

## Setup & run

```bash
npm install
npm run dev        # Vite hot reload for the UI + auto-restarting Electron
# or
npm start          # production build, then launch
```

Other scripts:

| Command | What it does |
| --- | --- |
| `npm test` | Unit tests for scheduling (time zones, DST, sleep catch-up, mute, snooze) |
| `npm run typecheck` | TypeScript check |
| `npm run build` | Build into `dist/` |
| `npm run dist:win` | Windows installer (NSIS) + portable `.exe` → `release/` |
| `npm run dist:mac` | macOS `.dmg` (build on a Mac) |
| `npm run dist:linux` | Linux AppImage |
| `npm run icons` | Regenerate `assets/icon.png` |

> Build Windows installers on Windows (or in CI on `windows-latest`). Building them from Linux/macOS needs Wine. Packages are unsigned, so Windows SmartScreen and macOS Gatekeeper will warn on first launch until you sign them with your firm's certificate.

## Architecture

```
src/
  shared/            pure TypeScript, no Electron (unit-tested)
    types.ts         domain model + the typed preload API contract
    schedule.ts      time-zone/DST-safe occurrence maths
    defaults.ts      market tags, settings, sample desk reminders
  main/              Electron main process
    main.ts          lifecycle, single instance, tray, global shortcut, IPC, sleep/wake hooks
    scheduler.ts     wall-clock scheduler: fire / catch-up / mute / snooze / history
    store.ts         JSON persistence (atomic write, corruption backup, validation)
    windows.ts       main window (hide-to-tray) + always-on-top popup manager
    system.ts        sound files, auto-start, export/import dialogs
  preload/preload.ts contextBridge → window.api (sandboxed, contextIsolation on)
  renderer/          React UI (one bundle; #/popup/<key> renders a popup)
    components/      MainApp, TodayView, ReminderList, ReminderEditor, HistoryView,
                     SettingsView, PopupView, MarketClocks, Flag, ui
    lib/             formatting, hooks, sound synthesis/playback
tests/               vitest
```

**Why Electron.** A popup has to sit above everything on Windows, including full-screen apps. Electron's `setAlwaysOnTop(true, 'screen-saver')`, `setVisibleOnAllWorkspaces` and `moveTop()` do this the same way on Windows and macOS. The app also re-asserts the popup's top-most position every 15 s while it is open. Popups are frameless, ignore Alt+F4 / Cmd+W, flash the taskbar if focus-stealing prevention blocks them, and bounce the Dock for Critical reminders on macOS.

**Reliable scheduling.** The scheduler doesn't set a timer per reminder. Every 5 s, and immediately on OS `resume` / `unlock-screen`, it fires every occurrence between the last checked time and now. As a result:
- Sleep, hibernate and timer drift cannot drop a reminder. One missed within the **catch-up window** (default 60 min) still pops up, marked "late by …". Older ones are logged as **Missed** in History.
- Each occurrence has a stable key (`reminderId|epoch`), so nothing fires twice, even if the system clock is moved backwards.
- Open popups and snoozes are saved to disk, so they come back after a crash or restart.

**Data** is stored in one JSON file under the OS app-data folder (the exact path is shown in Settings → Data):
- Windows: `%APPDATA%\Asia Desk Reminder\asia-desk-data.json`
- macOS: `~/Library/Application Support/Asia Desk Reminder/`
- Linux: `~/.config/Asia Desk Reminder/`

Custom sound files are copied into a `sounds/` folder next to it. Set `ADR_DATA_DIR=/some/folder` to use a portable or test data folder.

## Sample reminders

On first run the app loads a typical Asia desk routine. Each one is pinned to its market's own clock and runs Mon–Fri unless noted:

| Market | Time | Reminder | Urgency |
| --- | --- | --- | --- |
| 🇯🇵 | 08:40 Tokyo | Check Nikkei futures levels vs overnight | Medium |
| 🇰🇷 | 08:55 Seoul | KOSPI open – Samsung / SK Hynix foreign flows | Low |
| 🇹🇼 | 08:55 Taipei | TAIEX open – TSMC color for US clients | Low |
| 🇨🇳 | 09:15 Shanghai | PBOC USD/CNY fixing – send to clients | Critical |
| 🇭🇰 | 09:25 Hong Kong | HK open – HSI / HSCEI, southbound color | Medium |
| 🇦🇺 | 09:55 Sydney | ASX open – check AUD/USD, BHP / RIO flows | Medium |
| 🇮🇳 | 09:05 Mumbai | India pre-open – Nifty / GIFT Nifty gap | Medium |
| 🇦🇺 | 10:30 local, Mon/Wed/Fri | Call client XYZ – offer AUD/USD | Critical |
| 🇭🇰 | 11:00 & 15:00 Hong Kong | Check southbound Stock Connect flows | Low |
| 🇯🇵 | 12:25 Tokyo | Tokyo afternoon session – re-check JP block interest | Low |
| 🇸🇬 | 10:00 Singapore *(disabled)* | SGX – STI movers & DBS/OCBC flows | Low |
| 🌏 | 16:15 Hong Kong | Asia close wrap – send EOD color to clients | Critical |

Edit or delete them freely. Market holidays are not modelled: switch a reminder off for a holiday, or use Mute.

## Platform notes

- **Windows:** the tray icon may start in the overflow (^) area. Drag it onto the taskbar so it is always visible. Launch at login uses the standard Run registry entry and starts hidden.
- **macOS:** listed system sounds are the `/System/Library/Sounds` set, played via `afplay`. Launch at login uses Login Items.
- **Linux:** launch at login writes `~/.config/autostart/asia-desk-reminder.desktop`. Tray support depends on the desktop environment (GNOME needs the AppIndicator extension).
