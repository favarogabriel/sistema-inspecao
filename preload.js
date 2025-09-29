// preload.js
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('db', {
  getPartCodes: (celulaNome) => ipcRenderer.invoke('db:get-part-codes', celulaNome),
  getPartDetails: (pecaCodigo) => ipcRenderer.invoke('db:get-part-details', pecaCodigo),
  
  getDefect: (options) => ipcRenderer.invoke('db:get-defect', options),
  
  submitInspection: (data) => ipcRenderer.invoke('db:submit-inspection', data)
});