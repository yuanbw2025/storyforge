---
title: Publishing and maintaining plugins
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="publish-and-maintain-plugins" class="project-doc-anchor" aria-hidden="true"></span><span id="publishing-and-maintaining-plugins" class="project-doc-anchor" aria-hidden="true"></span>Publishing and maintaining plugins {#发布与维护插件}

The Workshop currently has no sign-in upload, payment, rating, or automated review services. You can share installation files, maintain your own static directory, or apply for an official listing. The source repository, installation package, and Workshop directory are three distinct things: source code is for maintenance, `.sfplugin` is for installation, and the directory JSON is for discovery and downloads.

## <span id="prepare-a-release" class="project-doc-anchor" aria-hidden="true"></span><span id="preparing-to-publish" class="project-doc-anchor" aria-hidden="true"></span>Preparing to publish {#发布前准备}

Please prepare the installation package and its SHA-256 checksum, the plugin ID and version, the supported APIs and SDKs and the host commit used for testing, the author and license, an exact list of dependencies, usage instructions and screenshots, the source code location, update notes, and a way to report issues. Explain whether a model, network access, a key, or a local program is required, where data is stored, and what remains after uninstalling.

Verify standalone installation, refresh, isolation between works, deactivation and reactivation, uninstallation and reinstallation, backup and restore, upgrades, and recovery from failures. Where dependencies, replacement, AI, or external services are involved, verify each separately. Release materials must not contain manuscripts, API keys, local absolute paths, or private test backups.

## <span id="route-one-share-the-package" class="project-doc-anchor" aria-hidden="true"></span><span id="option-1-share-the-installation-file" class="project-doc-anchor" aria-hidden="true"></span>Option 1: Share the installation file {#路径一-分享安装文件}

1. Follow the [development tutorial](/en/workshop/develop) to generate a `.sfplugin` and keep the digest output by `pack`.
2. Host the installation package at your own download location or send it to users through a channel of your choice, along with instructions and the digest.
3. Users download the original file, choose **Install from file** in the Workshop, select a work or world, and enable the plugin. If there are dependencies, provide the exact versions as well.

This method does not rely on a directory server. You may also attach a source code ZIP, but it must be labeled “For development; cannot be installed directly.” SHA-256 is used to verify file integrity; it is not a signature that verifies the author's identity or proof of a security review.

## <span id="route-two-maintain-a-community-catalog" class="project-doc-anchor" aria-hidden="true"></span><span id="option-2-maintain-the-community-directory" class="project-doc-anchor" aria-hidden="true"></span>Option 2: Maintain the community directory {#路径二-维护社区目录}

Place `catalog.json` and the package files at a static HTTPS address you control, for example:

```text
catalog.json
packages/yourname.chapter-checklist-0.1.0.sfplugin
```

Below is the catalog template. Replace the ID, version, and other values with the actual values from the installation package manifest, and replace `digest` with the 64-digit lowercase hexadecimal digest from the packaging output. Placeholder strings cannot be used for installation.

```json
{
  "format": 1,
  "name": "My plugin catalog",
  "entries": [{
    "id": "yourname.chapter-checklist",
    "version": "0.1.0",
    "name": "Chapter checklist note",
    "description": "Save a checklist of chapter revisions for the current work",
    "author": "Your byline",
    "kind": "feature",
    "owner": "work",
    "url": "packages/yourname.chapter-checklist-0.1.0.sfplugin",
    "digest": "Replace with the actual 64-character SHA256 hash",
    "dependencies": {}
  }]
}
```

All dependencies at their exact versions should appear in the same catalog. Package URLs may be relative to the catalog URL. They must return the file bytes directly, not a sign-in page or a redirect to the download. Both the catalog and the installation package servers must allow cross-origin reads from the StoryForge site (CORS). A catalog on the same origin as the local app can use the current HTTP address; external catalogs require HTTPS.

In your browser, open “Add community catalog” in the Workshop, enter the full URL of the catalog JSON, and click **Read catalog**. Complete the download, install the dependencies, and verify activation. Being able to open the page in a new tab does not mean cross-origin reads are working. The entire catalog must not exceed 1 MB or 1,000 entries. See the development guidelines for package size limits.

## <span id="route-three-request-official-listing" class="project-doc-anchor" aria-hidden="true"></span><span id="path-3-apply-for-official-inclusion" class="project-doc-anchor" aria-hidden="true"></span>Path 3: Apply for Official Inclusion {#路径三-申请官方收录}

Open a PR in the [StoryForge repository](https://github.com/yuanbw2025/storyforge) targeting `main`. First confirm that the host includes [PR #113](https://github.com/yuanbw2025/storyforge/pull/113), and specify the host commit and API and SDK versions actually tested.

Append accurate metadata to `entries` in `public/workshop/catalog.json` without changing existing entries. We recommend linking to an immutable HTTPS file you control and including the source code, license, screenshots, version tested, dependencies, network capabilities, and migration and acceptance records. A PR is only an application. The maintainers decide whether to include it after checking the author’s permission, functionality, data and distribution terms. There is no promise of automatic publication.

Rebuilding the official examples preserves community catalog entries. Maintainers still need to review catalog differences, dependency availability, and immutable package addresses. The generator cannot replace trust or content reviews.

If you don’t know how to submit a PR, start by using [Feature suggestions](/en/feedback/feature) to explain what the plugin does and share its source code and download link, then ask the maintainers for help. Do not submit keys or private drafts in public feedback.

## <span id="release-an-update" class="project-doc-anchor" aria-hidden="true"></span><span id="publish-a-new-version" class="project-doc-anchor" aria-hidden="true"></span>Publish a new version {#发布新版本}

Keep the ID stable and increment the `x.y.z` version. Once a version has been published, the bytes of its files must stay unchanged. Even if only the copy changes, publish a new version with a new digest and keep the old package so older works can be restored.

Changes to the data structure require a schema version increment and a data-only migration. Provide records of success, failure, and recovery when migrating from old data to new data. The definition must not change silently under the same schema version. When updating dependencies, pin exact versions and verify that the bundled packages run together. The Workshop does not automatically update in the background, run migrations, or enable new versions.

Explain the sequence: disable the consumer, switch provider versions, then reinstall the matching consumer. Do not ask users to delete the browser database to upgrade. If a release is faulty, announce the affected versions and recovery steps, preserve authors’ data, and do not hide the issue by replacing files under the same version number.
