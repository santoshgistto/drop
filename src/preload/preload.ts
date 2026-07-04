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
  vault: {
    status: () =>
      ipcRenderer.invoke("vault:status") as Promise<{
        configured: boolean
        path: string | null
        hasVault: boolean
      }>,
    choose: (mode: "create" | "open", name?: string) =>
      ipcRenderer.invoke("vault:choose", mode, name) as Promise<{
        path: string
        hasVault: boolean
        name?: string
        error?: string
      } | null>,
    rename: (name: string) =>
      ipcRenderer.invoke("vault:rename", name) as Promise<{ path: string; name: string }>,
    load: () => ipcRenderer.invoke("vault:load"),
    save: (snapshot: unknown) => ipcRenderer.invoke("vault:save", snapshot),
    path: () => ipcRenderer.invoke("vault:path") as Promise<string | null>,
  },
})
