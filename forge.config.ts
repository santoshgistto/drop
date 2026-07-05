import type { ForgeConfig } from "@electron-forge/shared-types"
import { MakerSquirrel } from "@electron-forge/maker-squirrel"
import { MakerZIP } from "@electron-forge/maker-zip"
import { MakerDeb } from "@electron-forge/maker-deb"
import { MakerDMG } from "@electron-forge/maker-dmg"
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
    name: "duju",
    executableName: "duju",
    icon: "./assets/icon", // .icns / .ico appended per-platform
    appBundleId: "directory.duju.app",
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
    // DMG = first install; ZIP = what Squirrel.Mac actually updates from.
    // Both must be attached to every release.
    new MakerDMG({ format: "ULFO", icon: "./assets/icon.icns" }),
    new MakerZIP({}, ["darwin"]),
    new MakerSquirrel({}),
    new MakerDeb({}),
  ],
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
