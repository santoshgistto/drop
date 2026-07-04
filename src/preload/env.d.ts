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
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI
  }
}
