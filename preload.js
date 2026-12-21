const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("da", {
  state: () => ipcRenderer.invoke("state"),
  start: (link) => ipcRenderer.invoke("start", link),
  change: () => ipcRenderer.invoke("change"),
  test: () => ipcRenderer.invoke("test"),
  site: () => ipcRenderer.invoke("site"),
  onStatus: (fn) => ipcRenderer.on("status", (_e, v) => fn(v)),
});
