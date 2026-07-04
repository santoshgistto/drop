//#region \0rolldown/runtime.js
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
	if (from && typeof from === "object" || typeof from === "function") for (var keys = __getOwnPropNames(from), i = 0, n = keys.length, key; i < n; i++) {
		key = keys[i];
		if (!__hasOwnProp.call(to, key) && key !== except) __defProp(to, key, {
			get: ((k) => from[k]).bind(null, key),
			enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
		});
	}
	return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", {
	value: mod,
	enumerable: true
}) : target, mod));
//#endregion
let electron = require("electron");
let node_path = require("node:path");
node_path = __toESM(node_path);
let node_fs = require("node:fs");
node_fs = __toESM(node_fs);
//#region src/main/main.ts
var createWindow = () => {
	new electron.BrowserWindow({
		width: 1200,
		height: 800,
		titleBarStyle: "default",
		webPreferences: {
			preload: node_path.default.join(__dirname, "../preload/preload.js"),
			contextIsolation: true,
			nodeIntegration: false
		}
	}).loadURL("http://localhost:5173");
};
electron.ipcMain.handle("clipboard:read", () => electron.clipboard.readText());
electron.ipcMain.handle("clipboard:write", (_e, text) => electron.clipboard.writeText(text));
electron.ipcMain.handle("dialog:selectFolder", async () => {
	const result = await electron.dialog.showOpenDialog({ properties: ["openDirectory"] });
	return result.canceled ? null : result.filePaths[0];
});
electron.ipcMain.handle("fs:readDirectory", async (_e, dirPath) => {
	return (await node_fs.default.promises.readdir(dirPath, { withFileTypes: true })).map((e) => ({
		name: e.name,
		isDirectory: e.isDirectory()
	}));
});
electron.app.on("ready", createWindow);
electron.app.on("window-all-closed", () => {
	if (process.platform !== "darwin") electron.app.quit();
});
electron.app.on("activate", () => {
	if (electron.BrowserWindow.getAllWindows().length === 0) createWindow();
});
//#endregion
