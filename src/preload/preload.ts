import { contextBridge, ipcRenderer, webUtils } from "electron"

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
  /** The only supported way to get a filesystem path from a dropped File (Electron >=32). */
  pathForFile: (file: File) => webUtils.getPathForFile(file),
  shell: {
    reveal: (target: string) => ipcRenderer.invoke("shell:reveal", target) as Promise<void>,
    openExternal: (url: string) => ipcRenderer.invoke("shell:openExternal", url) as Promise<void>,
  },
  dialogs: {
    selectImportPaths: (kind: "file" | "media" | "folder") =>
      ipcRenderer.invoke("dialog:selectImportPaths", kind) as Promise<string[]>,
  },
  clips: {
    capture: (url: string, cardId: string) =>
      ipcRenderer.invoke("clips:capture", url, cardId) as Promise<string | null>,
  },
  meta: {
    fetchUrl: (url: string) =>
      ipcRenderer.invoke("meta:fetchUrl", url) as Promise<{
        title?: string
        description?: string
        favicon?: string
      }>,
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
    importImageUrl: (url: string) =>
      ipcRenderer.invoke("vault:importImageUrl", url) as Promise<
        import("../lib/board/schema").SerializedCard | null
      >,
    importFiles: (paths: string[]) =>
      ipcRenderer.invoke("vault:importFiles", paths) as Promise<{
        cards: import("../lib/board/schema").SerializedCard[]
        skipped: string[]
        content: Record<string, string>
      }>,
    importImageBytes: (data: ArrayBuffer, mime: string) =>
      ipcRenderer.invoke("vault:importImageBytes", data, mime) as Promise<
        import("../lib/board/schema").SerializedCard | null
      >,
    load: () => ipcRenderer.invoke("vault:load"),
    save: (snapshot: unknown) => ipcRenderer.invoke("vault:save", snapshot),
    path: () => ipcRenderer.invoke("vault:path") as Promise<string | null>,
  },
})
