---
title: Installing and using plugins
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="install-and-use-plugins" class="project-doc-anchor" aria-hidden="true"></span><span id="installing-and-using-plugins" class="project-doc-anchor" aria-hidden="true"></span>Installing and using plugins {#安装与使用插件}

Applies to: plugin 1.0 developer preview. First, make sure you’re running a version that includes the Workshop. See the [Workshop home page](/en/workshop/) for the current status. For your first use, we recommend working with a separate test work and exporting a [full backup](/en/guides/backup-restore) of important works beforehand.

## <span id="open-workshop-and-try-the-examples" class="project-doc-anchor" aria-hidden="true"></span><span id="open-the-workshop-and-try-it-out" class="project-doc-anchor" aria-hidden="true"></span>Open the Workshop and try it out {#打开工坊并体验}

1. Open `workshop` after the app path in your current StoryForge address. For example, if your local app is at `http://localhost:5173/storyforge/`, the Workshop is at `http://localhost:5173/storyforge/workshop`. Keep your own domain, port and app path rather than copying someone else’s address.
2. Click **Enable Workshop Developer Preview**. After that, you can open the Workshop from the home page.
3. Under **Discover Plugins**, select **Create a Sample Work** or **Create a Sample World**, read the confirmation and proceed. This creates separate test content and installs a reference plugin without calling AI.
4. In the work, try “Writing Notes”; in the world, try “World History Workbench”. Save one entry, refresh to check that it’s still there, then try disabling the plugin.

**Expected result**: The note is saved with the current work. The history workspace shows the timeline, and the calendar service provides its date format. After the history plugin is disabled, content already entered into the official history can still be viewed in the official panel.

## <span id="install-a-plugin" class="project-doc-anchor" aria-hidden="true"></span>Install a plugin {#安装一个插件}

### <span id="download-from-a-catalog" class="project-doc-anchor" aria-hidden="true"></span><span id="download-from-the-catalog" class="project-doc-anchor" aria-hidden="true"></span>Download from the catalog {#从目录下载}

1. In **Discover Plugins**, search by name and review the author, purpose, scope, and dependencies.
2. Click **Download and Install**. The dependencies will be downloaded too, in the exact versions listed in the catalog. The code is not enabled yet.
3. Go to **Installed**. At the top, select the workspace and either **Current Work** or **Current World**, according to the plugin’s scope.
4. Click **Enable**, read the trust prompt, then click **Trust and Enable**.
5. Open the **Plugin Workbench**, or go to the **World History** or **Story Progress** page that the plugin replaces.

### <span id="install-a-shared-file" class="project-doc-anchor" aria-hidden="true"></span><span id="install-from-a-file-someone-sent-you" class="project-doc-anchor" aria-hidden="true"></span>Install from a file someone sent you {#从别人发来的文件安装}

Download the original `.sfplugin` file provided by the author and click **Install from file** in the Workshop. Do not unzip it and then drag it in, and do not use a source code ZIP or a developer resources bundle as a plugin package. If there are dependencies, first obtain and install the exact versions listed by the author, then follow the steps above to enable the plugin.

### <span id="read-a-community-catalog" class="project-doc-anchor" aria-hidden="true"></span><span id="add-a-community-directory" class="project-doc-anchor" aria-hidden="true"></span>Add a community directory {#添加社区目录}

In **Discover plugins**, enter the HTTPS address for the JSON file provided by the author in the community catalog address field, then click **Load catalog**. This is the address of the catalog file, not the project homepage, a GitHub file view, or a download page. Loading the catalog does not install anything, let alone mark anything as trusted or enable it.

## <span id="update-disable-and-uninstall" class="project-doc-anchor" aria-hidden="true"></span><span id="updates-and-deactivation" class="project-doc-anchor" aria-hidden="true"></span>Updates and Deactivation {#更新与停用}

- **Disable**: In “Installed,” disable the plugin for the current work or world. This does not delete any records or automatically affect other works.
- **Upgrade**: Make a backup first, disable the plugins that depend on this one, then disable this plugin. After installing the new package, click **Switch to this version**. Once the migration succeeds, re-enable the plugins in dependency order. Do not overwrite files previously released by the author for the same version.
- **Uninstall**: Remove the installed package from the browser while keeping your creative data. If the package is still enabled in other works, disable it in the respective scopes, then try uninstalling again.
- **Restore**: Use “Data Recovery and Activity Log” to view earlier generations of data. If you need an older package, install the corresponding version. Restoring keeps the newer edits made before the restore. For details, see [Troubleshooting and Recovery](/en/workshop/troubleshooting).

## <span id="saving-and-moving-devices" class="project-doc-anchor" aria-hidden="true"></span><span id="saving-and-switching-devices" class="project-doc-anchor" aria-hidden="true"></span>Saving and switching devices {#保存和换设备}

Plugin packages are stored in the local database associated with the current address in your browser. Each work or world stores its own activation settings and records. Switching browsers, ports, or site addresses does not migrate this data automatically.

A full work backup keeps plugin data and version contracts, but **does not include executable plugin packages**. When switching devices, keep both the backup and the original installation packages. Plugins are disabled by default after import; reinstall matching versions and confirm that you trust them. Past AI candidates and tool results are kept in read-only form, and old external tasks do not resume automatically.

## <span id="ai-and-external-tools" class="project-doc-anchor" aria-hidden="true"></span><span id="using-ai-or-external-tools" class="project-doc-anchor" aria-hidden="true"></span>Using AI or external tools {#使用-ai-或外部工具}

Regular notes and timelines do not require a model. To use an AI plugin, configure a model, explicitly start the plugin in the host panel, then review and edit the candidates before confirming the save. Unconfirmed candidates are not official content. Costs depend on the model service.

MCP tools display the target, parameters, and confirmation screen. External services may need to be started or authenticated separately. Do not put host tokens in plugin manifests or backups. Features declared as network queries send requests to the corresponding websites, so read the author’s notes first. If an error occurs, do not keep clicking Retry without checking the cause; see [Troubleshooting steps](/en/workshop/troubleshooting).
