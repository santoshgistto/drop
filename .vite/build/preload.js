let electron = require("electron");
//#region src/preload/preload.ts
electron.contextBridge.exposeInMainWorld("electronAPI", {
	clipboard: {
		read: () => electron.ipcRenderer.invoke("clipboard:read"),
		write: (text) => electron.ipcRenderer.invoke("clipboard:write", text)
	},
	dialog: { selectFolder: () => electron.ipcRenderer.invoke("dialog:selectFolder") },
	fs: { readDirectory: (dirPath) => electron.ipcRenderer.invoke("fs:readDirectory", dirPath) },
	/** The only supported way to get a filesystem path from a dropped File (Electron >=32). */
	pathForFile: (file) => electron.webUtils.getPathForFile(file),
	shell: {
		reveal: (target) => electron.ipcRenderer.invoke("shell:reveal", target),
		openExternal: (url) => electron.ipcRenderer.invoke("shell:openExternal", url)
	},
	dialogs: { selectImportPaths: (kind) => electron.ipcRenderer.invoke("dialog:selectImportPaths", kind) },
	clips: { capture: (url, cardId) => electron.ipcRenderer.invoke("clips:capture", url, cardId) },
	updates: {
		onDownloaded: (cb) => {
			const listener = (_e, info) => cb(info);
			electron.ipcRenderer.on("update:downloaded", listener);
			return () => electron.ipcRenderer.removeListener("update:downloaded", listener);
		},
		install: () => electron.ipcRenderer.invoke("update:install")
	},
	meta: { fetchUrl: (url) => electron.ipcRenderer.invoke("meta:fetchUrl", url) },
	vault: {
		status: () => electron.ipcRenderer.invoke("vault:status"),
		choose: (mode, name) => electron.ipcRenderer.invoke("vault:choose", mode, name),
		rename: (name) => electron.ipcRenderer.invoke("vault:rename", name),
		importImageUrl: (url) => electron.ipcRenderer.invoke("vault:importImageUrl", url),
		importFiles: (paths) => electron.ipcRenderer.invoke("vault:importFiles", paths),
		importImageBytes: (data, mime) => electron.ipcRenderer.invoke("vault:importImageBytes", data, mime),
		load: () => electron.ipcRenderer.invoke("vault:load"),
		save: (snapshot) => electron.ipcRenderer.invoke("vault:save", snapshot),
		path: () => electron.ipcRenderer.invoke("vault:path")
	}
});
//#endregion
