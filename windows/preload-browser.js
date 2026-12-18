'use strict';
const { contextBridge, ipcRenderer } = require('electron');

// Legatura dintre bara browserului si procesul principal. Nimic altceva.
contextBridge.exposeInMainWorld('xbrowser', {
  ready: () => ipcRenderer.send('browser:ready'),
  nav: (action, value) => ipcRenderer.send('browser:nav', action, value),
  input: ev => ipcRenderer.send('browser:input', ev),
  key: key => ipcRenderer.send('browser:key', key),
  text: text => ipcRenderer.send('browser:text', text),
  onState: cb => ipcRenderer.on('browser:state', (_e, s) => cb(s))
});
