<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="install-and-launch" class="project-doc-anchor" aria-hidden="true"></span><span id="installation-and-launch" class="project-doc-anchor" aria-hidden="true"></span>Installation and launch {#安装与启动}

## <span id="change-the-application-language" class="project-doc-anchor" aria-hidden="true"></span>Change the application language {#切换应用语言}

The current main branch offers 简体中文, English, Français, Deutsch, Italiano and Español. Choose a language at the bottom of the home sidebar or under General settings → Language → Application language. On mobile, expand the home menu first. Check that buttons and messages update; your choice survives a refresh. The first visit follows the browser language, falling back to English when unsupported.

![Application language set to English in Settings](/images/tutorials/en/settings/language-settings.png)

Switching does not translate your manuscripts, work titles, custom templates or existing model replies. An ongoing segmented task keeps the language frozen at its start. To use a new language, handle the original task first, then explicitly start a new one. Bundled games and their dedicated pages keep their own languages. The knowledge base offers all six editions through its top language menu.

## <span id="an-incompatible-database-version-at-startup" class="project-doc-anchor" aria-hidden="true"></span>An incompatible database version at startup {#启动时提示数据库版本不兼容}

Keep the error and original environment. Do not clear the database, remove application data or repeatedly change ports. If a newer application created the data, use a compatible newer version at the original address or user directory; retain original backups. After correcting the application or environment, reload from the error page. If it still fails, report the version and diagnostics. The mainline fix only constrains database opening versions and adds no migration; see [compatibility](/en/updates/compatibility).

## <span id="connect-a-local-agent-after-source-startup" class="project-doc-anchor" aria-hidden="true"></span>Connect a local Agent after source startup {#源码启动后连接本地agent}

Current mainline includes StoryForge MCP. After starting the app, open General settings → StoryForge MCP, choose a scope and copy client configuration. Keep that authorization window online. Connection does not itself start a model task. Follow [the MCP walkthrough](/en/guides/local-agent-mcp); fixed-package availability remains in [compatibility](/en/updates/compatibility).

## <span id="choose-a-run-method-before-downloading" class="project-doc-anchor" aria-hidden="true"></span><span id="choose-how-to-run-it-before-downloading" class="project-doc-anchor" aria-hidden="true"></span>Choose how to run it before downloading {#下载前先选一种运行方式}

- **Just want to use it:** Choose the installer or portable ZIP for your device. Fully extract the portable package, then run the launcher inside it. Don’t run the source installation commands.
- **Want to keep it updated with Git or develop it:** Follow the source code route below and make sure you have Node.js 24. The `Source code` ZIP also contains source code; it’s not a portable package with a bundled runtime.
- **Just want to see the interface:** Use the demo page below. Before starting real creative work, check the available features and where your data is saved.

After downloading from the official release page, use `SHA256SUMS.txt` to verify the filename and checksum. On Windows, you can use `Get-FileHash "downloaded-file" -Algorithm SHA256`; on macOS, use `shasum -a 256 "downloaded-file"`; on Linux, use `sha256sum "downloaded-file"`. Only compare files with the same name. If the checksums don’t match, keep a record of the download and recheck the source before doing anything else. Do not proceed with installation.

**Portable startup instructions.** Extract the entire archive and open `README.en.txt` in the top folder. Packages with six guides also include `README.txt` (Chinese), `README.fr.txt`, `README.de.txt`, `README.it.txt` and `README.es.txt`. Follow the instructions for your language and keep the server window open. If the browser only shows a loading error, see [startup troubleshooting](/en/guides/troubleshooting).

## <span id="update-an-existing-git-checkout" class="project-doc-anchor" aria-hidden="true"></span><span id="how-to-update-existing-source-code-in-git" class="project-doc-anchor" aria-hidden="true"></span>How to update existing source code in Git {#已有-git-源码怎样更新}

Save your work and export a full backup first, then run `git status --short --branch` in the source directory. If you have local changes or branches you created, preserve them and have your local agent review the differences instead of overwriting them. If the working tree is clean and tracks the correct remote branch, run `git fetch --all --prune` first, then update with `git pull --ff-only`. If the fast-forward is refused, stop and review the differences between the branches; don’t use reset or a force push to clear the warning. If dependencies have changed, run `npm ci`, then start the app again at the same address.

Keep your app data when upgrading with an installer, too. When switching from the browser to the client app, export your works first and then import them. Using the same account won’t transfer them automatically.


## <span id="email-login-in-new-clients" class="project-doc-anchor" aria-hidden="true"></span><span id="email-sign-in-for-the-new-client" class="project-doc-anchor" aria-hidden="true"></span>Email sign-in for the new client {#新版客户端邮箱登录}

The first time you use the new source code or an installer that includes this feature, you must sign in with a verification code sent by email. You can use an existing community account; verifying a new email address for the first time registers it. Downloads and Git cloning remain public, and older installers are unchanged.

1. Open the app, enter your email address, and click “Send verification code”.
2. On the same page, enter the code from the latest email and click “Verify and continue”. If the email doesn’t arrive, check your spam folder and wait for the countdown to end before resending the code.
3. You’ll stay signed in on this device and can continue creating offline. You’ll need to verify again if you’ve been offline for an extended period, sign out, or have your account session revoked.

Under Settings, “StoryForge Account” lets you switch accounts and sign out. Your account does not automatically sync local works to other devices, and switching accounts does not isolate or delete works already on this device. If you share a device, use separate operating system accounts. If sign-in fails, select “Open existing local works first” to enter your existing workspace and continue saving and exporting. Do not clear app data to troubleshoot sign-in issues.


## <span id="share-local-sign-in-across-source-ports-and-desktop" class="project-doc-anchor" aria-hidden="true"></span>Share local sign-in across source ports and desktop {#源码多端口与桌面共用本机登录}

The source-code service, portable package, and desktop local service incorporating this trunk fix can share the account cache of the **current OS user**. Existing logins are restored after a normal service restart; switching branches or ports does not require re-authentication. Regular hosted web pages and Android still use the original login storage.

- Account sharing does not imply work sharing: work libraries and model settings on different browser addresses and ports remain independent. Export before migrating; do not rely on changing ports to recover works.
- Exiting saves the exit state; old windows cannot recover exited credentials; other windows refresh identity when returning to the foreground. Use separate system users for shared computers.
- The "Send code" button on the login page shows sending, cooldown, and service-provided expiration hints. After refreshing the same tab, you can continue entering the code for the original request; the code itself is not stored. Email delivery speed still depends on the actual email service.
- When account cache write fails, the error is retained. Check local storage status first; do not delete works or repeatedly request verification codes for troubleshooting.

See PRs [#939](https://github.com/yuanbw2025/storyforge/pull/939), [#940](https://github.com/yuanbw2025/storyforge/pull/940), and [#956](https://github.com/yuanbw2025/storyforge/pull/956) for implementation and subsequent recovery fixes.

## <span id="current-stable-version-v4-0-12" class="project-doc-anchor" aria-hidden="true"></span>Current stable version: v4.0.12 {#当前稳定版-v4-0-12}

Download [v4.0.12](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.12) and verify it against `SHA256SUMS.txt`. On Arch x86_64, use `sudo pacman -U StoryForge-4.0.12-arch-x64.pkg.tar.zst`; on other Linux distributions, you can use the portable ZIP. Before upgrading, save your edits and export a full backup. Keep the user directory when replacing the application. See [Version compatibility](/en/updates/compatibility) for details.

<details>
<summary>Early installation instructions (historical)</summary>

## <span id="november-21-released-v4-0-8-and-arch-desktop-package" class="project-doc-anchor" aria-hidden="true"></span><span id="november-21-stable-v4-0-8-and-arch-desktop-package" class="project-doc-anchor" aria-hidden="true"></span>November 21: Stable v4.0.8 and Arch Desktop Package {#_11月21日-正式-v4-0-8-与-arch-桌面包}

[v4.0.8](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.8) has been officially released and adds the Arch Linux x86_64 desktop package `StoryForge-4.0.8-arch-x64.pkg.tar.zst`. After downloading and checking `SHA256SUMS.txt`, run `sudo pacman -U StoryForge-4.0.8-arch-x64.pkg.tar.zst` on Arch and confirm the installation when prompted by the system. On other Linux distributions, you can continue using the portable ZIP. The packaged launcher and icon, and in-app update downloads, use the existing entry points. This is the first Arch release, so there is no conclusion yet on upgrading over an older version. Not all Wayland or GPU configurations have been validated.

Windows, both Mac versions, Android, and the portable packages for all four platforms are on the same official page. Before upgrading, save your work and export a full backup, then install over the existing version and keep the user directory. v4.0.9 is still a draft; upcoming client features such as feedback follow-up are awaiting an official release. For dates and the fixed source code, see the [compatibility notes](/en/updates/compatibility).

## <span id="november-19-mainline-startup-and-arch-preparation" class="project-doc-anchor" aria-hidden="true"></span><span id="november-19-main-branch-installation-behavior-and-arch-preparation" class="project-doc-anchor" aria-hidden="true"></span>November 19: Main branch installation behavior and Arch preparation {#_11月19日-主干安装行为与-arch-准备}

On the main branch, the user agreement is at the bottom of Settings, collapsed by default and available to read offline. Users no longer have to tick a box on first launch, and viewing the agreement does not automatically enable reporting. Theme cards and Settings headings are more compact. The first-launch flow in the released v4.0.7 remains as implemented in that version. Based on #467/#468.

The Arch Linux x86_64 desktop `.pkg.tar.zst` package and verification of installation and updates with pacman are in preparation for v4.0.8. The package has not been officially released yet; for Linux on v4.0.7, still choose the portable ZIP. Do not infer which packages are available to download from draft releases. See [Version compatibility](/en/updates/compatibility). Based on #476.


</details>

Choose a client installer or a portable ZIP from the [latest release downloads page](https://github.com/yuanbw2025/storyforge/releases/latest). On Windows and Mac, you can install the desktop client. On Android, use the APK. A desktop package is available for Arch x86_64; for other Linux distributions, use the portable ZIP. The portable package includes its own runtime and built-in media assets, so there is no need to install a development environment first.

## <span id="windows-android-clients-in-development" class="project-doc-anchor" aria-hidden="true"></span>Clients for Windows, macOS, and Android {#开发中的-windows-android-客户端}

[v4.0.12](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.12) has been officially released, with desktop installers, an Arch desktop package, an Android APK, and portable ZIPs for four platforms. The iOS release is on hold this time. Save your edits and export a full backup before upgrading. See [Version compatibility](/en/updates/compatibility) for details.

| Device | Download file | Installation |
|---|---|---|
| Windows x64 | `StoryForge-4.0.12-windows-x64-setup.exe` | Run the installer |
| Mac with an M-series chip | `StoryForge-4.0.12-macos-arm64.dmg` | Drag StoryForge into Applications |
| Mac with an Intel chip | `StoryForge-4.0.12-macos-x64.dmg` | Drag StoryForge into Applications |
| Android | `StoryForge-4.0.12-android.apk` | Allow app installation from this download source, then confirm the installation |

The Windows installer does not yet have a publisher certificate. The macOS version is signed locally and has not yet been notarized by Apple. Your system may require explicit permission to open it. First verify the official release source and the checksum. Do not disable system-wide security protections.

The User Agreement is at the bottom of Settings. Expand it to read it offline. Viewing the agreement does not automatically enable reporting. To report a bug or suggest a feature, go to General Settings → Issues and Suggestions.

The client checks for updates after startup. Settings also offers “Check for updates,” “Download update,” and “Install update.” Save your edits and finish generation tasks before installing. On Windows, run the installer. On Android, confirm the installation in the system prompt. On macOS, open the downloaded and verified DMG, then replace the old version in Applications. If the check or download fails, you can keep using the current version.

The first time you switch from the browser to the app, export the complete JSON first, then explicitly import it in the app. The browser and the app store works separately, and devices do not sync automatically. Keep a backup before upgrading and install the update over the existing version without uninstalling the app or clearing its data. On Android, model services must use HTTPS, and you cannot use a Codex sign-in local to your computer or folder backups. Keep the app in the foreground during long generations. The current compatibility limitations still apply to the mobile layout and the dedicated export entry point.

## <span id="portable-packages-no-node-js-installation" class="project-doc-anchor" aria-hidden="true"></span><span id="portable-package-no-node-js-installation-required" class="project-doc-anchor" aria-hidden="true"></span>Portable package: No Node.js installation required {#便携包-无需安装-node-js}

| Computer | ZIP to choose | Launcher after extraction |
|---|---|---|
| 64-bit Windows | `StoryForge-vX.Y.Z-windows-x64.zip` | Double-click `Start-StoryForge.cmd` |
| Mac with an M-series chip | `StoryForge-vX.Y.Z-macos-arm64.zip` | Double-click `Start-StoryForge.command` |
| Mac with an Intel chip | `StoryForge-vX.Y.Z-macos-x64.zip` | Double-click `Start-StoryForge.command` |
| Linux x64 | `StoryForge-vX.Y.Z-linux-x64.zip` | Run `bash Start-StoryForge.sh` in the extracted folder |

1. Download the ZIP for your computer and **extract the entire folder first**. Do not launch directly from the archive.
2. Open the corresponding launcher file. The package includes Node.js and the prebuilt interface; there is no need to run `npm install`.
3. Your browser will open `http://localhost:1111/storyforge/`. If it doesn’t open automatically, visit that address manually.
4. Keep the launcher window running while using the application; press `Ctrl+C` to exit. If the port is in use, stop the old service first. The program will not switch ports automatically.

If macOS prevents the app from launching when you double-click it, run `bash Start-StoryForge.command` in a terminal opened in the extracted folder. On macOS or Linux, if the extraction tool did not preserve execute permissions, run `chmod +x runtime/node` first. The portable package is not a signed system installer.

You can try built-in works such as “Fog Harbor: The Bells of the Lost Tide” from the home page without a model API. To create with AI, [configure your own model service](/en/getting-started/model-config). The local package provides a same-origin proxy for model providers. Connecting a Codex subscription still requires installing the Codex CLI separately and signing in. Packaging does not change the product’s maturity: preview features are still marked as previews.

Use `SHA256SUMS.txt` on the release page to verify that the ZIP downloaded intact. The package’s `release.json` lists the version, source commit, platform, and Node.js checksum.

## <span id="developers-or-other-architectures-run-the-source" class="project-doc-anchor" aria-hidden="true"></span><span id="for-developers-or-other-architectures-use-the-source-code" class="project-doc-anchor" aria-hidden="true"></span>For developers or other architectures: use the source code {#开发者或其他架构-使用源码}

The current trunk uses **Node.js 24.15.0 or a later 24.x patch version** and npm. First, run `node --version` to check; meeting the "24" major version with an outdated patch may still not satisfy build dependency requirements. After updating Node, reopen the terminal and run `npm ci` in the source directory:

```bash
git clone -c core.longpaths=true https://github.com/yuanbw2025/storyforge.git
cd storyforge
npm ci
npm run dev
```

On Windows, use Git for Windows and choose a shorter directory path. The clone command above enables long paths for this repository before checkout. If you see `Filename too long` or a fatal checkout error, stop and do not proceed to run npm. Keep the incomplete directory and any local changes it contains, and clone into a new directory to avoid overwriting files. `npm run dev` now refuses to start Vite if essential source files or configuration are missing; this check does not guarantee that all files are intact. See the [Git clone configuration documentation](https://git-scm.com/docs/git-clone#Documentation/git-clone.txt--ckeyvalue).

You can also download the [latest source ZIP from main](https://github.com/yuanbw2025/storyforge/archive/refs/heads/main.zip) without using Git. Extract it, then run the same `npm ci` and `npm run dev` commands. To get the source for a specific version, use `Source code (zip)` on the releases page.

The default address is also `http://localhost:1111/storyforge/`. The source code ZIP does not include dependencies; an internet connection is required to install them. It is a separate file from the portable ZIP above.

## <span id="online-use-and-work-data" class="project-doc-anchor" aria-hidden="true"></span><span id="online-version-and-work-data" class="project-doc-anchor" aria-hidden="true"></span>Online version and work data {#在线版与作品数据}

The [online app](https://yuanbw.vercel.app/storyforge/) currently retains an older copy. Before upgrading, check [version compatibility](/en/updates/compatibility) for verified builds and the data handoff boundaries still awaiting verification. The [project demo on the official site](https://storyforge-lab.com/storyforge/) has AI and external services disabled. It’s a good way to preview the interface, but it cannot replace the full local version.

Before upgrading, export a [full JSON backup](/en/guides/backup-restore) from the old version. Your works are stored in the current browser. Existing data remains available in the same browser at the same `http://localhost:1111` address. Data is not transferred automatically between the online version and the local version, or between different addresses, ports, or browsers. Do not clear site data to upgrade. Exporting the main text does not replace a full backup.

When reading from or writing to local folders, some features may work differently depending on your browser’s support for the File System Access API. Next: [Get started in five minutes](/en/getting-started/quick-start).
