import { app, autoUpdater, ipcMain } from "electron"
import type { BrowserWindow } from "electron"

/**
 * Auto-updates via Squirrel.Mac against Electron's free update service,
 * which reads GitHub Releases from the PUBLIC releases repo (code stays
 * private — the two-repo pattern). Updates install from the ZIP artifact;
 * the DMG is only ever the first-install path.
 *
 * Hard requirements, both enforced by Squirrel itself:
 *  - the app must be signed (unsigned builds: this module no-ops via the
 *    isPackaged guard, and Squirrel would reject the download anyway)
 *  - every release must include the darwin ZIP for each arch
 *
 * UX: no native dialogs. When an update has downloaded we tell the renderer,
 * which shows a sonner toast with a Restart action -> update:install.
 */

// ---- fill in once the public releases repo exists ----
const GITHUB_OWNER = "CHANGEME" // your GitHub username/org
const RELEASES_REPO = "drop-releases" // public repo holding only releases

const FEED = `https://update.electronjs.org/${GITHUB_OWNER}/${RELEASES_REPO}/${process.platform}-${process.arch}/${app.getVersion()}`

const CHECK_INTERVAL_MS = 60 * 60 * 1000 // hourly is plenty for a shoebox

export function initUpdater(getWindow: () => BrowserWindow | null) {
  // Dev builds aren't signed and have no Squirrel framework — never arm.
  if (!app.isPackaged) return
  if (process.platform !== "darwin") return // win32 later, with Squirrel.Windows events
  if (GITHUB_OWNER === "CHANGEME") {
    console.warn("updater: GITHUB_OWNER not configured — auto-update disabled")
    return
  }

  try {
    autoUpdater.setFeedURL({ url: FEED })
  } catch (err) {
    console.error("updater: setFeedURL failed", err)
    return
  }

  autoUpdater.on("update-downloaded", (_e, releaseNotes, releaseName) => {
    getWindow()?.webContents.send("update:downloaded", {
      version: releaseName,
      notes: releaseNotes,
    })
  })

  // Never surface update errors to the user — offline is not an event.
  autoUpdater.on("error", (err) => console.warn("updater:", err.message))

  ipcMain.handle("update:install", () => autoUpdater.quitAndInstall())

  const check = () => {
    try {
      autoUpdater.checkForUpdates()
    } catch (err) {
      console.warn("updater: check failed", err)
    }
  }

  // First check shortly after launch (don't compete with hydration),
  // then hourly.
  setTimeout(check, 30_000)
  setInterval(check, CHECK_INTERVAL_MS)
}
