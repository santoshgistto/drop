import { contextBridge, ipcRenderer } from "electron"

contextBridge.exposeInMainWorld("electronAPI", {
  clipboard: {
    read: () => ipcRenderer.invoke("clipboard:read"),
    write: (text: string) => ipcRenderer.invoke("clipboard:write", text),
  },
  dialog: {
    selectFolder: () => ipcRenderer.invoke("dialog:selectFolder"),
  },
  fs: {
    readDirectory: (dirPath: string) =>
      ipcRenderer.invoke("fs:readDirectory", dirPath) as Promise<
        { name: string; isDirectory: boolean }[]
      >,
  },
})
