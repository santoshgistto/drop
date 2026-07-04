import { app, BrowserWindow, clipboard, dialog, ipcMain } from "electron"
import path from "node:path"
import fs from "node:fs"
import { registerVaultIpc } from "./vault"

const createWindow = () => {
  const mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    titleBarStyle: "default",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL)
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`)
    )
  }
}

// IPC handlers
registerVaultIpc()
ipcMain.handle("clipboard:read", () => clipboard.readText())
ipcMain.handle("clipboard:write", (_e, text: string) => clipboard.writeText(text))

ipcMain.handle("dialog:selectFolder", async () => {
  const result = await dialog.showOpenDialog({ properties: ["openDirectory"] })
  return result.canceled ? null : result.filePaths[0]
})

ipcMain.handle("fs:readDirectory", async (_e, dirPath: string) => {
  const entries = await fs.promises.readdir(dirPath, { withFileTypes: true })
  return entries.map((e) => ({ name: e.name, isDirectory: e.isDirectory() }))
})

app.on("ready", createWindow)

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit()
})

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})
