import type { ForgeConfig } from "@electron-forge/shared-types"
import { MakerSquirrel } from "@electron-forge/maker-squirrel"
import { MakerZIP } from "@electron-forge/maker-zip"
import { MakerDeb } from "@electron-forge/maker-deb"
import { MakerDMG } from "@electron-forge/maker-dmg"
import { VitePlugin } from "@electron-forge/plugin-vite"
import { AutoUnpackNativesPlugin } from "@electron-forge/plugin-auto-unpack-natives"

const config: ForgeConfig = {
  packagerConfig: {
    asar: true,
    name: "duju",
    executableName: "duju",
    icon: "./assets/icon", // .icns / .ico appended per-platform
    appBundleId: "directory.duju.app",
    appCategoryType: "public.app-category.productivity",
    // Code signing (run on your Mac with a Developer ID in the env):
    //   osxSign: {},
    //   osxNotarize: { appleId, appleIdPassword, teamId } via env vars
  },
  rebuildConfig: {},
  makers: [
    new MakerDMG({ format: "ULFO", icon: "./assets/icon.icns" }),
    new MakerZIP({}, ["darwin"]),
    new MakerSquirrel({}),
    new MakerDeb({}),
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
