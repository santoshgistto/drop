# Releasing duju

Architecture: **private code repo, public `duju-releases` repo holding only
release artifacts.** DMG is the first-install path; Squirrel.Mac auto-updates
from the ZIP via Electron's free `update.electronjs.org`, which reads the
public releases repo. No servers.

## One-time setup

1. **Apple Developer account** ($99/yr, developer.apple.com).

2. **Developer ID Application certificate**
   - Xcode → Settings → Accounts → Manage Certificates → “+” →
     Developer ID Application. (Or via developer.apple.com/account/resources.)
   - Keychain Access → export the cert **with private key** as `.p12`
     with a password.
   - `base64 -i cert.p12 | pbcopy` → repo secret `MACOS_CERT_P12`;
     password → `MACOS_CERT_PASSWORD`.

3. **App Store Connect API key** (notarization auth, CI-friendly)
   - appstoreconnect.apple.com → Users and Access → Integrations →
     App Store Connect API → generate a **Team key**, role Developer.
   - Download the `.p8` (one chance!). `base64 -i AuthKey_XXXX.p8 | pbcopy`
     → secret `APPLE_API_KEY_B64`; key ID → `APPLE_API_KEY_ID`;
     issuer UUID (shown on the same page) → `APPLE_API_ISSUER`.

4. **Public releases repo**
   - Create public repo `duju-releases` (README only is fine).
   - Fine-grained PAT scoped to it with **Contents: read/write** →
     secret `RELEASES_TOKEN` in the private repo.

5. **Fill in the owner** — replace `CHANGEME` in:
   - `forge.config.ts` (`GITHUB_OWNER`)
   - `src/main/updater.ts` (`GITHUB_OWNER`)

## Per release

```sh
# 1. bump version
npm version 0.1.0 --no-git-tag-version   # or edit package.json
git commit -am "release: v0.1.0"

# 2. tag (must match package.json — CI enforces this) and push
git tag v0.1.0
git push && git push origin v0.1.0
```

CI builds arm64 + x64, signs, notarizes, and creates a **draft** release on
`duju-releases` with DMG + ZIP per arch.

```
# 3. sanity-check the draft's artifacts, then click Publish on GitHub.
```

Publishing the draft is the ship moment — `update.electronjs.org` only serves
published releases. Running apps check hourly (and 30s after launch), download
in the background, and show a “Restart to update” toast.

## Local signed build (once the cert is on your Mac)

```sh
APPLE_API_KEY=~/keys/AuthKey_XXXX.p8 \
APPLE_API_KEY_ID=XXXX APPLE_API_ISSUER=<uuid> \
pnpm make
```

Without those env vars, `pnpm make`/`pnpm package` build **unsigned** —
fine for local testing, but Gatekeeper will complain on other machines and
auto-update stays disabled (`app.isPackaged` + Squirrel signature checks).

## Gotchas

- **Never remove the darwin ZIP maker.** The DMG cannot serve updates;
  a release without the ZIP strands existing users on that version.
- The updater is a no-op in dev and in unsigned builds by design.
- First notarization can take ~10–30 min on Apple's side; later ones are
  usually 1–3 min.
- If a release must be pulled, delete/unpublish it — updaters ask the feed
  for “newer than my version”, so pulling it simply stops the rollout.
