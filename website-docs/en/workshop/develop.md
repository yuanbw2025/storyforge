---
title: Develop your first plugin
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="build-your-first-plugin" class="project-doc-anchor" aria-hidden="true"></span><span id="develop-your-first-plugin" class="project-doc-anchor" aria-hidden="true"></span>Develop your first plugin {#开发第一个插件}

Goal: Create a standalone “Chapter Review Note” that saves the revision checklist for the current work so it can still be read after a refresh or reinstallation. Use this example to learn the full delivery process, then replace it with any supported requirement of your own.

Current versions: API 1 and SDK 0.1. Read the [capability overview](/en/workshop/) first. For the full field definitions and lifecycle, consult the authoritative [technical contract](https://github.com/yuanbw2025/storyforge/blob/main/docs/guides/PLUGIN-DEVELOPMENT.md) and the local `tools/plugin-sdk/index.d.ts`. The SDK has not yet been published to npm; do not run `npm install @storyforge/plugin-sdk` expecting to find an official release.

## <span id="_1-prepare-the-environment" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-set-up-the-development-environment" class="project-doc-anchor" aria-hidden="true"></span>1 Set up the development environment {#_1-准备开发环境}

You need Git, Node.js 24, and npm, as well as a code editor or coding AI that can edit files. An AI that can only chat and cannot run commands can help write code, but it cannot package the product or verify the installation for you.

Get the current main branch in a new directory. In an existing repository, do not overwrite unsaved changes or force a branch switch that would discard them:

```sh
git clone --branch main --single-branch https://github.com/yuanbw2025/storyforge.git storyforge-plugin-dev
cd storyforge-plugin-dev
npm ci
```

This clones the main branch. Workshop features are still in developer preview. After fetching the code, record the output of `git rev-parse HEAD` to keep the host, SDK, and documentation package aligned. Do not mix types and implementations from different versions.

## <span id="_2-create-independent-source" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-create-your-own-source-code-directory" class="project-doc-anchor" aria-hidden="true"></span>2 Create your own source code directory {#_2-创建自己的源码目录}

Run from the root of the StoryForge repository:

```sh
node tools/plugin-sdk/cli.mjs create ../chapter-checklist
```

The new directory must not already exist. It contains `manifest.json`, `src/index.tsx`, and `package.json` for development. The CLI will use the types and build tools already installed in the StoryForge repository; the minimal example does not require reinstalling dependencies in the plugin directory. The plugin source is kept separately from the host repository and can have its own Git repository.

## <span id="_3-change-identity-and-ui" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-edit-identity-and-interface" class="project-doc-anchor" aria-hidden="true"></span>3 Edit identity and interface {#_3-修改身份和界面}

Open the new plugin’s `manifest.json`, **leave the other fields in the template unchanged**, and edit these values:

```json
{
  "id": "yourname.chapter-checklist",
  "version": "0.1.0",
  "name": "Chapter Checklist Note",
  "description": "Save a chapter revision checklist for the current work",
  "author": "Your byline",
  "license": "MIT"
}
```

The snippet above shows the fields to change, not the full manifest. Replace `yourname` with your own lowercase English namespace. For `license`, choose a license you have the right to use and are willing to publish under. After the initial release, keep the plugin ID stable and change the version number for upgrades.

Change `views[0].title` to “Chapter Review Note”. In `src/index.tsx`, update the panel title, description, and placeholder text. Keep the template’s read, save, and error handling, as well as its handling of `expectedRevision`, and finish an installable version first. The field to save is still `text` in the `note` schema; there’s no need to change the data structure just to update the copy.

**Effect**: The user sees your title and a checklist input field in the plugin workspace and saves the checklist to the current work. The plugin does not automatically scan or modify chapter text. If you want to read more finalized content, first check whether the SDK provides an interface for it. Do not access the internal database without authorization.

## <span id="_4-check-and-package" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-checks-and-packaging" class="project-doc-anchor" aria-hidden="true"></span>4 Checks and packaging {#_4-检查与打包}

Return to the root of the StoryForge repository:

```sh
node tools/plugin-sdk/cli.mjs check ../chapter-checklist
node tools/plugin-sdk/cli.mjs pack ../chapter-checklist ../yourname.chapter-checklist-0.1.0.sfplugin
```

`check` validates the manifest, strict typing, and the final package; `pack` reruns the checks and outputs the installation package and its SHA-256 checksum. Success means the static checks passed; interactions and data correctness still need to be verified in the next step. Do not manually zip the TypeScript files and then change the archive’s extension.

The package contains a standalone JavaScript factory and resources, and shares the host’s React instance. Import only types from `@storyforge/plugin-sdk`; do not directly import host components, stores, the database, or internal AI. Runtime CDN imports are prohibited. Place resources in `assets/` and access them through `ctx.resources.url()`. If you need a pure JavaScript third-party library, install and lock the dependency in the plugin directory and verify that it can be bundled and run in the browser. Neither npm nor Python runs when the user installs the plugin.

## <span id="_5-verify-in-an-isolated-work" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-installation-and-acceptance-testing-in-a-standalone-work" class="project-doc-anchor" aria-hidden="true"></span>5 Installation and acceptance testing in a standalone work {#_5-在独立作品安装验收}

Run `npm run dev -- --host 127.0.0.1` in the repository and open the Workshop using the address shown in the terminal. Create a test work in a new browser test profile instead of using the author’s current real project.

Follow the [installation guide](/en/workshop/install) to import the generated `.sfplugin`, select the current work, and enable it. Verify at least the following:

- Enter “Flesh out the motivation in Chapter 3,” save, and refresh. The content is still there, and the entry is not visible in another work.
- Disable and re-enable it. The content is still there. Uninstall it, reinstall it from the original file, and enable it. The content is readable.
- Export a full backup and import it into a separate test environment. Confirm that it is disabled by default and that the content is readable after reinstallation.
- When editing in two tabs at once, saving an outdated version should report a conflict rather than silently overwriting the content.
- It can be used on a narrow screen; errors are visible; safe startup can bypass loading.

After changing the code, bump the package version and rebuild the package, then test by explicitly switching versions. If you change the schema, you must implement and verify a migration; do not clear browser data to work around an upgrade failure. Record what actually passed, what failed, and what was not verified, then [publish](/en/workshop/publish).

## <span id="_6-extend-the-feature" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-extend-your-functionality" class="project-doc-anchor" aria-hidden="true"></span>6 Extend your functionality {#_6-扩展你的功能}

| Requirement | Interfaces and rules |
| --- | --- |
| Own data and complex interfaces | `ui` + `data`: the manifest declares views and schemas; updates include the revision that was read |
| World chronology or story progression | `domain.history`, `history` or `story-timeline` slots; only one replacement per target |
| Structured AI candidates | `aiTasks` + `ai.propose`: registered context only; the author initiates and confirms |
| Reuse capabilities across plugins | `provides` or `consumes` + `services`: exact dependency versions and the same owning record |
| World entries and tabletop role-playing rules | `worldSemantics` or `rulePacks`: explicit adoption for the former and freezing at publication for the latter |
| External services | `network` or `connectors`: declare origins and tools, and explain network use, costs, and the runtime environment |

The manifest format version, SDK version, plugin version, and record schema version each serve a different purpose and must not be confused. Packages are limited to 16 MiB compressed, 32 MiB unpacked, and 256 files; structured data uses a bounded subset of the schema. Consult the technical conventions and type files as needed for exact rules and interface signatures. Don’t let AI guess at methods that don’t exist.
