'use strict';
const {contextBridge,ipcRenderer}=require('electron');

contextBridge.exposeInMainWorld('pharmaPrint',{
  printers: () => ipcRenderer.invoke('pharma-label-printers'),
  output: (kind,document) => ipcRenderer.invoke('pharma-invoice-output',kind,document)
});
