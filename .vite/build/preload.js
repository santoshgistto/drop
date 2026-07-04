let electron = require("electron");
//#region src/preload/preload.ts
electron.contextBridge.exposeInMainWorld("electronAPI", {
	clipboard: {
		read: () => electron.ipcRenderer.invoke("clipboard:read"),
		write: (text) => electron.ipcRenderer.invoke("clipboard:write", text)
	},
	dialog: { selectFolder: () => electron.ipcRenderer.invoke("dialog:selectFolder") },
	fs: { readDirectory: (dirPath) => electron.ipcRenderer.invoke("fs:readDirectory", dirPath) },
	vault: {
		status: () => electron.ipcRenderer.invoke("vault:status"),
		choose: (mode, name) => electron.ipcRenderer.invoke("vault:choose", mode, name),
		rename: (name) => electron.ipcRenderer.invoke("vault:rename", name),
		load: () => electron.ipcRenderer.invoke("vault:load"),
		save: (snapshot) => electron.ipcRenderer.invoke("vault:save", snapshot),
		path: () => electron.ipcRenderer.invoke("vault:path")
	}
});
//#endregion
