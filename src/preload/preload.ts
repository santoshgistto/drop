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
    captureFile: (vaultRelPath: string, cardId: string) =>
      ipcRenderer.invoke("clips:captureFile", vaultRelPath, cardId) as Promise<string | null>,
  },
  mcpAdmin: {
    getStatus: () =>
      ipcRenderer.invoke("mcp:getStatus") as Promise<{
        enabled: boolean
        running: boolean
        url: string | null
      }>,
    setEnabled: (enabled: boolean) =>
      ipcRenderer.invoke("mcp:setEnabled", enabled) as Promise<{
        enabled: boolean
        running: boolean
        url: string | null
      }>,
  },
  mcp: {
    onRequest: (cb: (req: { id: string; op: string; args: unknown }) => void) => {
      const listener = (_e: unknown, req: { id: string; op: string; args: unknown }) => cb(req)
      ipcRenderer.on("mcp:request", listener)
      return () => ipcRenderer.removeListener("mcp:request", listener)
    },
    respond: (payload: { id: string; ok: boolean; data?: unknown; error?: string }) =>
      ipcRenderer.send("mcp:response", payload),
  },
  updates: {
    onDownloaded: (cb: (info: { version?: string }) => void) => {
      const listener = (_e: unknown, info: { version?: string }) => cb(info)
      ipcRenderer.on("update:downloaded", listener)
      return () => ipcRenderer.removeListener("update:downloaded", listener)
    },
    install: () => ipcRenderer.invoke("update:install") as Promise<void>,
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
