export interface ElectronAPI {
  clipboard: {
    read: () => Promise<string>
    write: (text: string) => Promise<void>
  }
  dialog: {
    selectFolder: () => Promise<string | null>
  }
  fs: {
    readDirectory: (dirPath: string) => Promise<{ name: string; isDirectory: boolean }[]>
  }
  vault: {
    status: () => Promise<{ configured: boolean; path: string | null; hasVault: boolean }>
    choose: (
      mode: "create" | "open",
      name?: string,
    ) => Promise<{ path: string; hasVault: boolean; name?: string; error?: string } | null>
    rename: (name: string) => Promise<{ path: string; name: string }>
    load: () => Promise<import("@/lib/board/schema").VaultSnapshot | null>
    save: (snapshot: import("@/lib/board/schema").VaultSnapshot) => Promise<boolean>
    path: () => Promise<string | null>
  }
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI
  }
}
