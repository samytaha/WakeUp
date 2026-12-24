// Narrow, typed bridge between the sandboxed renderer and the main process.
import { contextBridge, ipcRenderer } from 'electron';
import type { AppState, DeskApi } from '../shared/types';

const invoke = (ch: string) => (...args: unknown[]) => ipcRenderer.invoke(ch, ...args);
const subscribe = <T>(ch: string) => (cb: (v: T) => void) => {
  const fn = (_e: unknown, v: T) => cb(v);
  ipcRenderer.on(ch, fn);
  return () => void ipcRenderer.removeListener(ch, fn);
};

const api: DeskApi = {
  getState: invoke('state:get') as DeskApi['getState'],
  onState: subscribe<AppState>('state'),
  onNewReminder: subscribe<void>('new-reminder') as DeskApi['onNewReminder'],
  saveReminder: invoke('reminder:save') as DeskApi['saveReminder'],
  deleteReminder: invoke('reminder:delete') as DeskApi['deleteReminder'],
  setEnabled: invoke('reminder:enabled') as DeskApi['setEnabled'],
  testReminder: invoke('reminder:test') as DeskApi['testReminder'],
  saveTag: invoke('tag:save') as DeskApi['saveTag'],
  deleteTag: invoke('tag:delete') as DeskApi['deleteTag'],
  updateSettings: invoke('settings:update') as DeskApi['updateSettings'],
  muteFor: invoke('mute') as DeskApi['muteFor'],
  snoozeAll: invoke('snooze-all') as DeskApi['snoozeAll'],
  dismissPending: invoke('pending:dismiss') as DeskApi['dismissPending'],
  clearHistory: invoke('history:clear') as DeskApi['clearHistory'],
  exportData: invoke('data:export') as DeskApi['exportData'],
  importData: invoke('data:import') as DeskApi['importData'],
  chooseSoundFile: invoke('sound:choose') as DeskApi['chooseSoundFile'],
  listSystemSounds: invoke('sound:system') as DeskApi['listSystemSounds'],
  loadSound: invoke('sound:load') as DeskApi['loadSound'],
  popupGet: invoke('popup:get') as DeskApi['popupGet'],
  popupAct: invoke('popup:act') as DeskApi['popupAct'],
  checkForUpdates: invoke('update:check') as DeskApi['checkForUpdates'],
  installUpdate: invoke('update:install') as DeskApi['installUpdate'],
  openBackups: invoke('backups:open') as DeskApi['openBackups'],
};

contextBridge.exposeInMainWorld('api', api);
