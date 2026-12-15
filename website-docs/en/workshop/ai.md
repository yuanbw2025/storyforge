---
title: Have your own AI develop plugins
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="develop-with-your-ai" class="project-doc-anchor" aria-hidden="true"></span><span id="have-your-own-ai-develop-plugins" class="project-doc-anchor" aria-hidden="true"></span>Have your own AI develop plugins {#让自己的-ai-开发插件}

You describe the experience you want, and the AI turns your requirements into code, checks, and installation packages. Start by choosing a coding assistant that can read and write local files and run terminal commands. If it can only chat, ask it to provide the source code and commands explicitly. You or a collaborator will be responsible for running them and verifying the result.

## <span id="download-matching-rules" class="project-doc-anchor" aria-hidden="true"></span><span id="download-the-same-set-of-rules" class="project-doc-anchor" aria-hidden="true"></span>Download the same set of rules {#下载同一套规则}

- [Download the AI development kit and Skill](/downloads/workshop/en/storyforge-plugin-author.zip)
- [Download the general development instructions](/downloads/workshop/en/developer-prompt.txt)
- [View the kit version and file digests](/downloads/workshop/en/developer-kit.json)

The resource pack contains `SKILL.md`, technical conventions, interface types, six how-to guides, the reference plugin’s source code, and a delivery checklist. It is a development reference, not an `.sfplugin` file. Do not install it in StoryForge. It does not include the full host application or npm dependencies. You still need to complete the [steps for setting up the development environment and obtaining the code](/en/workshop/develop).

## <span id="option-one-give-the-files-to-your-ai" class="project-doc-anchor" aria-hidden="true"></span><span id="method-1-hand-it-directly-to-ai" class="project-doc-anchor" aria-hidden="true"></span>Method 1: Hand it directly to AI {#方法一-直接交给-ai}

Extract the resource package and give the AI the entire `storyforge-plugin-author` folder. Open `developer-prompt.txt`, add your requirements, and copy the resulting prompt to the AI. You can also copy the instructions directly from “Development and Publishing” in the Workshop. **If you provide only the prompt, without the resources or the matching repository, the AI may still guess the interfaces incorrectly.**

Here’s how you can describe what you need:

> I want a “Clue Cards” plugin for the current work. It should let me create, edit, and delete cards, each with a name, a description, and a resolved status. I’d like to filter cards by status and have them remain available after refreshing. For now, don’t connect it to AI or external websites, and don’t let it automatically modify the novel’s text. Please use the StoryForge development Skill and interfaces in the attachment and deliver the installation package, source code, operating instructions, and results from hands-on testing.

You don’t need to specify a database or framework. It helps to explain which work or world you’ll use it in, what you want to see, what should happen after a click, what needs to be saved, whether it needs AI or an internet connection, and what outcome counts as done. If you’re unsure about anything, ask the AI to explain the options.

## <span id="option-two-load-it-as-a-skill" class="project-doc-anchor" aria-hidden="true"></span><span id="method-2-use-as-a-skill" class="project-doc-anchor" aria-hidden="true"></span>Method 2: Use as a Skill {#方法二-用作-skill}

If your coding assistant supports `SKILL.md` in a folder, follow that tool’s own skill installation procedure to import the entire extracted folder; don’t copy just one file. Use it as **storyforge-plugin-author**. Support for invocation syntax such as `$storyforge-plugin-author` depends on the tool; don’t assume all AIs work the same way.

If Skills aren’t supported, that’s fine. Just explicitly ask the AI to read `SKILL.md` and the related materials in the directory. This Skill is for external coding assistants, not a creative Skill to install in StoryForge, and it doesn’t automatically gain access to a publishing account or get upload permissions.

## <span id="expected-assistant-workflow" class="project-doc-anchor" aria-hidden="true"></span><span id="how-ai-should-work" class="project-doc-anchor" aria-hidden="true"></span>How AI should work {#ai-应怎样工作}

1. Check the documentation package’s API and SDK against the target StoryForge version and confirm the environment. If you find a mismatch, explain it first; do not assume that “api=1” means all preview versions are compatible.
2. Map your requirements to the publicly available capabilities and explain what is feasible, what needs adjustment, and what is not yet supported. If there is no interface, propose a feature rather than modifying the host’s private source code and passing it off as a plugin.
3. Choose the closest example, read only the relevant material, and implement the plugin in its own directory.
4. Run `check` and `pack`, then install the plugin and validate its data in a separate test work. If no browser or model credentials are available, state what was not verified.
5. Deliver the installable package, source code, README, version and dependencies, network and cost information, and acceptance records. If publication is needed, prepare the materials according to the [publishing guide](/en/workshop/publish), then obtain your explicit authorization before publishing publicly.

## <span id="recognize-a-finished-result" class="project-doc-anchor" aria-hidden="true"></span><span id="how-to-tell-if-it-s-really-done" class="project-doc-anchor" aria-hidden="true"></span>How to tell if it’s really done {#怎么判断它真的做完了}

You should receive an importable `.sfplugin`, not just code snippets, screenshots, or a “build successful” message. After installing it as instructed, you should be able to use the intended feature. Saving, refreshing, disabling, and reinstalling should all be verified. Report the results of using models, a real network, and local services separately. A successful simulation does not mean the real services are available.

For example, once “Clue Cards” is complete, you should be able to create two cards, change their status, filter them, and view them after refreshing. This does not mean it can already extract clues automatically from an entire novel; that requires separately confirming the reading scope and AI interface support.
