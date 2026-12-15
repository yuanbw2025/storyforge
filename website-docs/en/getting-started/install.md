# Install and launch

## Connect a local Agent after source startup

Current mainline includes StoryForge MCP. After starting the app, open General settings → StoryForge MCP, choose a scope and copy client configuration. Keep that authorization window online. Connection does not itself start a model task. Follow [the MCP walkthrough](/en/guides/local-agent-mcp); fixed-package availability remains in [compatibility](/en/updates/compatibility).

## Choose a run method before downloading

- **Use it directly:** choose an installer or portable ZIP for your device. Extract the complete portable folder and run its launcher; do not run source-install commands.
- **Update with Git or develop:** use the source route below with Node.js 24. A Source code ZIP is not a portable package with a bundled runtime.
- **Explore the interface:** use the experience page below, checking capability and data-location limits before real writing.

Compare the exact downloaded filename and digest against release `SHA256SUMS.txt`. Windows: `Get-FileHash "downloaded-file" -Algorithm SHA256`; macOS: `shasum -a 256 "downloaded-file"`; Linux: `sha256sum "downloaded-file"`. Investigate mismatches before installing.

## Update an existing Git checkout

Save work and export a complete backup, then run `git status --short --branch` in the source folder. Preserve local edits/custom branches and inspect differences with your Agent before updating. For a clean checkout tracking the intended remote branch, run `git fetch --all --prune`, then `git pull --ff-only`. If fast-forward is refused, inspect divergence rather than resetting or force-pushing. Run `npm ci` after dependency changes and restart at the original address.

Package upgrades must retain application data. Moving from browser to client requires explicit export/import; the same account does not migrate manuscripts automatically.


## Email login in new clients

Source and packaged versions containing this feature require email verification on first use. Existing community accounts work; verifying a new email creates an account. Downloads and Git clones remain public, and older packages are unchanged.

1. Open the app, enter your email and select **Send code**.
2. Enter the latest emailed code on the same screen and select **Verify and continue**. Check spam if it is missing, and wait for the countdown before resending.
3. This device remembers your login. You can write offline afterward. A long period without connecting, signing out, or session revocation requires verification again.

Use **StoryForge account** in settings to switch accounts or sign out. Accounts do not automatically sync, separate or erase local work. Use separate operating-system accounts on shared devices. If login is unavailable, **Open existing local work** gives access to saved projects for continued saving and export. Do not clear app data to troubleshoot login.


## Shared local login across source ports and desktop runtimes

Source servers, portable packages and desktop local runtimes containing these mainline changes can share the **current OS user's** account cache. Existing login is restored after a normal server restart; changing branches or ports need not require another code. Hosted sites and Android keep their original login storage.

- Shared identity does not share works: work databases and model settings remain separate between browser origins/ports. Export before migration rather than changing ports to recover work.
- Logout saves a signed-out state that stale windows cannot revive. Other windows refresh identity on returning to the foreground. Use separate OS users on shared computers.
- The send-code button shows sending, cooldown and server-provided expiry. Reloading the same tab retains the pending request without storing the OTP. Mail arrival still depends on the actual mail service.
- Cache-write failures remain visible. Inspect local storage before retrying; do not delete works or repeatedly request codes for diagnosis.

See [#939](https://github.com/yuanbw2025/storyforge/pull/939), [#940](https://github.com/yuanbw2025/storyforge/pull/940) and recovery fixes in [#956](https://github.com/yuanbw2025/storyforge/pull/956).

## Current stable version: v4.0.12

Download [v4.0.12](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.12) and verify `SHA256SUMS.txt`. Arch x86_64 uses `sudo pacman -U StoryForge-4.0.12-arch-x64.pkg.tar.zst`; other Linux systems can use the portable ZIP. Save edits, export a complete backup, and retain the existing user directory when replacing the app. See [version compatibility](/en/updates/compatibility).

<details>
<summary>Earlier installation notes (historical)</summary>

## November 21: released v4.0.8 and Arch desktop package

[v4.0.8](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.8) adds the Arch Linux x86_64 desktop package `StoryForge-4.0.8-arch-x64.pkg.tar.zst`. Download and verify `SHA256SUMS.txt`, then run `sudo pacman -U StoryForge-4.0.8-arch-x64.pkg.tar.zst` on Arch and confirm installation. Other Linux systems retain portable ZIPs. Launcher/icons/in-app update downloads use existing entries. The first Arch release has no older Arch upgrade conclusion and does not establish support for every Wayland/GPU setup.

Windows, both Macs, Android and four portable targets are on the same release page. Save and export a complete backup before replacing the app while retaining its user directory. v4.0.9 remains a draft; later client features such as feedback follow-up await formal publication. See [compatibility](/en/updates/compatibility) for dates and fixed source.

## November 19: mainline startup and Arch preparation

Mainline places the offline-readable agreement in a collapsed settings footer instead of a mandatory first-launch checkbox. Viewing it does not enable reporting. Theme cards and headings are more compact. Released v4.0.7 retains its own startup flow. Based on #467/#468.

Arch Linux x86_64 `.pkg.tar.zst` desktop packages and pacman installation/update validation are in v4.0.8 preparation, not a formal release. Linux users of v4.0.7 still choose the portable ZIP. Do not infer a downloadable package from a draft version; see [compatibility](/en/updates/compatibility). Based on #476.


</details>

Choose an installer or portable ZIP from the [latest release page](https://github.com/yuanbw2025/storyforge/releases/latest). Windows and Mac have desktop installers, Android uses an APK, and Arch x86_64 has a desktop package. Other Linux systems use the portable ZIP. Portable packages include the runtime and built-in media without requiring a development environment.

## Windows / macOS / Android clients {#windows-android-clients-in-development}

[v4.0.12](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.12) provides desktop installers, an Arch desktop package, an Android APK, and four portable ZIP targets. iOS is deferred. Before upgrading, save edits and export a complete backup; see [version compatibility](/en/updates/compatibility).

| Device | File | Installation |
|---|---|---|
| Windows x64 | `StoryForge-4.0.12-windows-x64-setup.exe` | Run the installer |
| Apple Silicon Mac | `StoryForge-4.0.12-macos-arm64.dmg` | Drag StoryForge into Applications |
| Intel Mac | `StoryForge-4.0.12-macos-x64.dmg` | Drag StoryForge into Applications |
| Android | `StoryForge-4.0.12-android.apk` | Allow installation from the download source and confirm |

The Windows installer has no publisher certificate; macOS uses an ad-hoc signature without Apple notarization. The operating system may ask you to explicitly allow opening. Obtain the package from the official release and verify its checksum first; do not disable system-wide protections.

The User Agreement is available offline in the settings footer; viewing it does not enable reporting. Submit a problem or suggestion from General settings → Problems and suggestions.

The clients check for updates after startup. Settings also provides Check for updates, Download update, and Install update. Save edits and finish generation first. Windows runs its installer; Android requires system confirmation; macOS opens the downloaded, verified DMG so you can replace the app in Applications. Failed checks or downloads leave the existing app available.

Export a complete JSON backup from your original browser before switching to a client, then import it explicitly. Browsers and clients have separate storage; devices do not automatically sync. Keep a backup and replace the app without uninstalling or clearing its data. Android requires HTTPS model services, cannot use a desktop's local Codex login or folder backups, and should remain in the foreground during long generation. Mobile layouts and specialized exports retain their current limitations.

## Portable packages: no Node.js installation

| Computer | ZIP to download | Launcher after extraction |
|---|---|---|
| Windows 64-bit | `StoryForge-vX.Y.Z-windows-x64.zip` | Double-click `Start-StoryForge.cmd` |
| Mac with an M-series chip | `StoryForge-vX.Y.Z-macos-arm64.zip` | Double-click `Start-StoryForge.command` |
| Intel Mac | `StoryForge-vX.Y.Z-macos-x64.zip` | Double-click `Start-StoryForge.command` |
| Linux x64 | `StoryForge-vX.Y.Z-linux-x64.zip` | Run `bash Start-StoryForge.sh` in the extracted folder |

1. Download the ZIP matching your computer and **extract the entire folder** before launching. Do not launch from inside the ZIP.
2. Open the launcher. Node.js and the built interface are included; there is no need to run `npm install`.
3. Your browser opens `http://localhost:1111/storyforge/`. Open that address manually if necessary.
4. Keep the launcher window running; press `Ctrl+C` to stop. If the port is occupied, close the old service first. The launcher will not silently change ports.

If macOS blocks double-click launching, run `bash Start-StoryForge.command` in a terminal in the extracted folder. If a macOS/Linux extraction tool did not preserve executable permissions, run `chmod +x runtime/node` first. These portable packages are not signed system installers.

Start with built-in works such as Mist Harbor: The Lost Tide Bell, which need no model API. AI creation requires [your own model service](/en/getting-started/model-config); the local package provides same-origin provider proxies. The Codex subscription connection still requires a separately installed, logged-in Codex CLI. Packaging does not change product maturity: preview features retain their labels.

The release attachment `SHA256SUMS.txt` lets you verify ZIP integrity. The included `release.json` records the version, source commit, platform and Node.js checksum.

## Developers or other architectures: run the source

Current mainline uses **Node.js 24.15.0 or a later 24.x patch** and npm. Check `node --version` first: an older Node 24 patch may not satisfy build dependencies. Reopen your terminal after updating Node, then run `npm ci` in the source directory:

```bash
git clone -c core.longpaths=true https://github.com/yuanbw2025/storyforge.git
cd storyforge
npm ci
npm run dev
```

On Windows, use Git for Windows and a short folder path. The clone command enables long paths in this repository before checkout. If Git reports `Filename too long` or a fatal checkout error, stop before running npm. Keep the incomplete folder and any local edits; clone into a new folder instead of overwriting files. `npm run dev` now stops before Vite when essential source/configuration files are missing. This check does not certify every file in the checkout. See [Git clone configuration](https://git-scm.com/docs/git-clone#Documentation/git-clone.txt--ckeyvalue).

Without Git, download the [latest main source ZIP](https://github.com/yuanbw2025/storyforge/archive/refs/heads/main.zip), extract it and run the same `npm ci` and `npm run dev` commands. To get a fixed source version, use `Source code (zip)` on a release page.

The default address is also `http://localhost:1111/storyforge/`. Source ZIPs require an internet connection to install dependencies; they are different from the portable ZIPs above.

## Online use and work data

The [online app](https://yuanbw.vercel.app/storyforge/) currently retains a legacy copy. See [compatibility](/en/updates/compatibility) for its checked build and unresolved data-transfer boundary before upgrading it. The [official website experience](https://storyforge-lab.com/storyforge/) disables AI and external services. It previews the interface and does not replace the full local app.

Before upgrading, export a [full JSON backup](/en/guides/backup-restore) from the old version. Works remain in the current browser. Existing data at the same `http://localhost:1111` address in the same browser remains available; online deployments, different addresses, ports and browsers do not transfer data automatically. Do not clear site data to upgrade. Plain-text exports do not replace full backups.

Browser support for the File System Access API affects some local-folder workflows. Next: [Quick start](/en/getting-started/quick-start).
