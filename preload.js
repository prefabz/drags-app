const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("da", {
  state: () => ipcRenderer.invoke("state"),
  set: (kind, on) => ipcRenderer.invoke("set", kind, on),
  voice: (v) => ipcRenderer.invoke("voice", v),
  done: () => ipcRenderer.invoke("done"),
  test: () => ipcRenderer.invoke("test"),
  onState: (fn) => ipcRenderer.on("state", (_e, v) => fn(v)),
});
