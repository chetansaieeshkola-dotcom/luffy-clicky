const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('luffy', {
  isDesktop: true,
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  captureScreen: () => ipcRenderer.invoke('screen:capture'),
  showOverlay: (payload) => ipcRenderer.invoke('overlay:show', payload),
  hideOverlay: () => ipcRenderer.invoke('overlay:hide'),
  getOverlayData: () => ipcRenderer.invoke('overlay:get'),
  closeOverlay: () => ipcRenderer.invoke('overlay:close'),
  onOverlayClosed: (cb) => {
    const listener = () => cb();
    ipcRenderer.on('overlay:closed', listener);
    return () => ipcRenderer.removeListener('overlay:closed', listener);
  },
  onHotkey: (cb) => {
    const listener = () => cb();
    ipcRenderer.on('hotkey', listener);
    return () => ipcRenderer.removeListener('hotkey', listener);
  },
  openExternal: (url) => ipcRenderer.invoke('shell:open', url),
  copyText: (text) => ipcRenderer.invoke('clipboard:write', text),
  getApiKey: () => ipcRenderer.invoke('secure:get-key'),
  setApiKey: (key) => ipcRenderer.invoke('secure:set-key', key),
  transcribe: (payload) => ipcRenderer.invoke('stt:transcribe', payload),
});
