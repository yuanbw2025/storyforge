---
title: Plugins and Workshop
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="plugins-and-workshop" class="project-doc-anchor" aria-hidden="true"></span>Plugins and Workshop {#插件与创意工坊}

**Add the features you want to your own forge.** A plugin can be a new historical timeline, a writing board, a set of content cards, or a full-fledged tool with an interface, data, and AI capabilities. Different works can use different plugins.

::: warning Developer preview
This document covers the plugin 1.0 preview, API 1, and SDK 0.1. [PR #113](https://github.com/yuanbw2025/storyforge/pull/113) was merged on 2026-10-09. Access still requires explicitly enabling the Workshop developer preview in the app. Catalog listing and code activation are confirmed separately. Long-term compatibility across versions is still not guaranteed for the API or SDK.
:::

## <span id="start-here" class="project-doc-anchor" aria-hidden="true"></span>Start here {#从这里开始}

| Your goal | Next step | What you’ll get |
| --- | --- | --- |
| Try a feature someone else built | [Install and use](/en/workshop/install) | Use a plugin in a test work or world |
| You have an idea but don’t know how to code | [Have your own AI develop it](/en/workshop/ai) | Instructions, a resource pack, and a Skill you can give to a coding AI |
| Write the code yourself | [Develop your first plugin](/en/workshop/develop) | A standalone feature that can save data and be packaged and installed |
| Share your plugin with others | [Publish and maintain](/en/workshop/publish) | File sharing or a listing in the community directory |
| Something goes wrong, data is missing, or an upgrade fails | [Troubleshooting and recovery](/en/workshop/troubleshooting) | Steps to preserve your data and pinpoint the problem |

## <span id="what-can-you-build-today" class="project-doc-anchor" aria-hidden="true"></span><span id="what-you-can-do-now" class="project-doc-anchor" aria-hidden="true"></span>What you can do now {#现在能做什么}

The examples below illustrate what plugins can do; they do not limit the topics plugins can cover. Whether a particular requirement can be implemented depends on the public interfaces it needs.

| What you want to do | How to do it now | Example plugin source directories |
| --- | --- | --- |
| Add standalone notes, character inspiration cards, or a task board | Build a custom interface and plugin-owned records, and integrate them into the author’s workspace | `writing-notes`, `idea-cards` |
| Make timelines and story progression more flexible | Add or replace panels for world history and the work’s story progression, reusing the established history data | `world-timeline`, `story-board` |
| Use another plugin’s calendar for a timeline | Expose a service, declare an exact-version dependency, and combine the plugins | `calendar`, `world-timeline` |
| Share setting cards or a complete set of writing tools | Use a no-code content pack or a bundle with pinned dependencies | `prompt-cards`, `writer-bundle` |
| Customize AI brainstorming and structured results | Declare the task, context, and result format; the author starts the task, edits the results, and confirms them | `idea-cards` |
| Share an editable plot generation workflow | Copy the declared workflow into the Long fiction node workspace so the author can run it there | `plot-flow` |
| Use festival lore from a plugin in a world and its derivative products | Explicitly preview the lore and confirm its addition to world entries, then use it through the existing world archival workflow | `world-festivals` |
| Customize tabletop role-playing resolution rules | Use the existing RulePack format and freeze the rules when the product is released | `harbor-rules` |
| Connect research sources or external tools | Declare network sources or use a host-approved MCP tool connection | `research-desk`, `tool-desk` |

The source code is in the repository at `examples/plugins/` and is also included in the [AI development kit](/en/workshop/ai). Even if you don’t know how to code, you can describe the effects in the table above to your own AI.

## <span id="choose-a-package-type" class="project-doc-anchor" aria-hidden="true"></span><span id="how-to-choose-among-the-three-packages" class="project-doc-anchor" aria-hidden="true"></span>How to choose among the three packages {#三种包怎么选}

- **Feature plugins**: Contain code and can provide interactive interfaces, data processing, AI, or access to external tools.
- **Content packs**: Have no execution entry point and provide structured content records. Do not expect any arbitrary content pack to automatically become a dedicated interface or write directly to official canon.
- **Bundles**: Have no execution entry point and pin the versions of a set of plugins. Dependencies must be available for download at the same time, and data ownership must be consistent.

## <span id="set-realistic-expectations" class="project-doc-anchor" aria-hidden="true"></span><span id="which-expectations-need-to-be-adjusted" class="project-doc-anchor" aria-hidden="true"></span>Which expectations need to be adjusted? {#哪些预期需要调整}

Plugins are not patches for making arbitrary changes to StoryForge’s source code. The dedicated replacement interfaces currently cover world history and story progression. Other products offer a general-purpose authoring workspace, but that does not mean every editor, button, generation algorithm, or part of the game's runtime logic can be replaced. You can propose new interfaces via [Feature suggestions](/en/feedback/feature).

Standard plugins do not require Node or Python to run. Developing plugins requires a development environment. Plugins that call local programs may require you to start a separate bridge service. AI and external services may incur charges. Installing a plugin does not automatically start making model calls.

Native UI plugins run on the same origin as StoryForge. Only use plugins whose authors and code sources you trust. Capability declarations help explain what a plugin is for, but do not sandbox malicious code. Disabling or uninstalling a plugin leaves its data intact. Without the plugin, you can view the raw records, but plugin-specific interactions require reinstalling the corresponding version.
