const { contextBridge, ipcRenderer } = require("electron");
if (process.isMainFrame)
  contextBridge.exposeInMainWorld("pixelportDesktop", {
    version: () => ipcRenderer.invoke("arcade:version"),
    mute: (value) => ipcRenderer.send("arcade:mute", Boolean(value)),
    fullscreen: (value) => ipcRenderer.invoke("arcade:fullscreen", value),
    onFullscreen: (callback) =>
      ipcRenderer.on("arcade:fullscreen", (_event, state) => callback(state === true)),
    onWindowBlur: (callback) => ipcRenderer.on("arcade:blur", () => callback()),
  });
