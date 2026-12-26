// The only thing the page may use from the Windows app: asking for an update, and hearing how it goes. Nothing else of Electron or Node is exposed.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('vesalioUpdater', {
  info: () => ipcRenderer.invoke('vesalio:update:info'),
  start: () => ipcRenderer.invoke('vesalio:update:start'),
  install: () => ipcRenderer.invoke('vesalio:update:install'),
  onState: (cb) => {
    const handler = (_event, state) => { try { cb(state); } catch { /* the page's own error */ } };
    ipcRenderer.on('vesalio:update', handler);
    return () => ipcRenderer.removeListener('vesalio:update', handler);
  },
});
