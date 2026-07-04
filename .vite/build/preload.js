let electron = require("electron");
//#region src/preload/preload.ts
electron.contextBridge.exposeInMainWorld("electronAPI", {
	clipboard: {
		read: () => electron.ipcRenderer.invoke("clipboard:read"),
		write: (text) => electron.ipcRenderer.invoke("clipboard:write", text)
	},
	dialog: { selectFolder: () => electron.ipcRenderer.invoke("dialog:selectFolder") },
	fs: { readDirectory: (dirPath) => electron.ipcRenderer.invoke("fs:readDirectory", dirPath) }
});
//#endregion
