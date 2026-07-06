import type { ForgeConfig } from "@electron-forge/shared-types"
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { MakerSquirrel } from "@electron-forge/maker-squirrel"
import { MakerZIP } from "@electron-forge/maker-zip"
import { MakerDeb } from "@electron-forge/maker-deb"
import { PublisherGithub } from "@electron-forge/publisher-github"
import { VitePlugin } from "@electron-forge/plugin-vite"
import { AutoUnpackNativesPlugin } from "@electron-forge/plugin-auto-unpack-natives"

// ---- release plumbing (two-repo pattern: private code, public releases) ----
const GITHUB_OWNER = "CHANGEME" // must match src/main/updater.ts
const RELEASES_REPO = "duju-releases"

// Signing is env-gated so `pnpm package` keeps working on any machine
// without a Developer ID. CI (and your Mac, once the cert exists) sets:
//   APPLE_API_KEY        path to the App Store Connect .p8 key file
//   APPLE_API_KEY_ID     the key's ID
//   APPLE_API_ISSUER     issuer UUID
// and has a "Developer ID Application" identity in the keychain.
const shouldSign = process.platform === "darwin" && !!process.env.APPLE_API_KEY

const config: ForgeConfig = {
  packagerConfig: {
    asar: true,
    name: "duju directory",
    executableName: "duju-directory",
    icon: "./assets/icon", // .icns / .ico appended per-platform
    appBundleId: "sh.santosh.shoebox",
    appCategoryType: "public.app-category.productivity",
    ...(shouldSign
      ? {
          osxSign: {
            // identity auto-discovered from the keychain; hardened runtime
            // is on by default in @electron/osx-sign
            optionsForFile: () => ({
              entitlements: "./assets/entitlements.plist",
            }),
          },
          osxNotarize: {
            appleApiKey: process.env.APPLE_API_KEY!,
            appleApiKeyId: process.env.APPLE_API_KEY_ID!,
            appleApiIssuer: process.env.APPLE_API_ISSUER!,
          },
        }
      : {}),
  },
  rebuildConfig: {},
  makers: [
    // ZIP = what Squirrel.Mac actually updates from — never remove it.
    // The DMG (first-install artifact) is built by the postMake hook below
    // with plain hdiutil: @electron-forge/maker-dmg drags in appdmg's
    // unmaintained native deps (macos-alias/volume.node) which no longer
    // build reliably under pnpm's script blocking / modern Node.
    new MakerZIP({}, ["darwin"]),
    new MakerSquirrel({}),
    new MakerDeb({}),
  ],
 hooks: {
  // Build duju-<version>-<arch>.dmg from the packaged .app using hdiutil
  // (first-party, zero native deps) and append it to makeResults so the
  // GitHub publisher uploads it alongside the ZIP.
  postMake: async (forgeConfig, makeResults) => {
    const appName = (forgeConfig.packagerConfig.name as string) ?? "duju"

    for (const result of makeResults) {
      if (result.platform !== "darwin") continue

      const version = result.packageJSON.version as string
      const appDir = path.resolve(`out/${appName}-darwin-${result.arch}`)
      const appPath = path.join(appDir, `${appName}.app`)
      if (!fs.existsSync(appPath)) {
        console.warn(`postMake dmg: ${appPath} not found — skipping`)
        continue
      }

      // Staging folder: app + /Applications symlink = drag-to-install window
      const staging = path.join(appDir, "dmg-staging")
      fs.rmSync(staging, { recursive: true, force: true })
      fs.mkdirSync(staging, { recursive: true })
      // ditto, not cp -R: preserves the .app's internal symlinks so the
      // signature/notarization survive the copy
      execFileSync("ditto", [appPath, path.join(staging, `${appName}.app`)])
      fs.symlinkSync("/Applications", path.join(staging, "Applications"))

      const dmgDir = path.resolve(`out/make/dmg/${result.arch}`)
      fs.mkdirSync(dmgDir, { recursive: true })
      const dmgPath = path.join(dmgDir, `duju-${version}-${result.arch}.dmg`)
      fs.rmSync(dmgPath, { force: true })

      execFileSync("hdiutil", [
        "create",
        "-volname", "duju directory",
        "-srcfolder", staging,
        "-ov",
        "-format", "ULFO",
        dmgPath,
      ], { stdio: "inherit" })

      fs.rmSync(staging, { recursive: true, force: true })

      // Sign the DMG itself when signing is enabled (app inside is
      // already signed + notarized by Forge at this point)
      if (shouldSign) {
        execFileSync("codesign", ["--sign", "Developer ID Application", dmgPath])
      }

      result.artifacts.push(dmgPath)
      console.log(`postMake dmg: built ${dmgPath}`)
    }
    return makeResults
  },
},
  publishers: [
    new PublisherGithub({
      repository: { owner: GITHUB_OWNER, name: RELEASES_REPO },
      // Draft lets you sanity-check artifacts before users' updaters see it;
      // publishing the draft is the actual "release" act.
      draft: true,
      generateReleaseNotes: true,
    }),
  ],
  plugins: [
    new AutoUnpackNativesPlugin({}),
    new VitePlugin({
      build: [
        {
          entry: "src/main/main.ts",
          config: "vite.main.config.ts",
          target: "main",
        },
        {
          entry: "src/preload/preload.ts",
          config: "vite.preload.config.ts",
          target: "preload",
        },
      ],
      renderer: [
        {
          name: "main_window",
          config: "vite.config.ts",
        },
      ],
    }),
  ],
}

export default config
