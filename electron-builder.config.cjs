const { localTtsResourceFiles } = require('./scripts/distribution/local-tts-files.cjs')
const { prepareNativeNsis } = require('./scripts/distribution/native-nsis.cjs')
const { preserveDesktopNotices } = require('./scripts/distribution/electron-runtime-notices.cjs')

module.exports = {
  appId: 'com.storyforge.client', productName: 'StoryForge',
  toolsets: { nsis: '1.2.1' },
  directories: { output: 'release/windows', buildResources: 'public' },
  extraMetadata: { main: 'scripts/desktop/main.mjs' },
  files: ['dist/**', '!dist/storyforge-mcp-runtime/**', 'scripts/desktop/**', 'src/i18n/message-contract.mjs', 'scripts/distribution/server.mjs', 'scripts/distribution/project-copy.mjs', 'scripts/distribution/project-copy.json', 'scripts/distribution/proxies.mjs', 'scripts/distribution/diagnostics.mjs', 'scripts/local-codex/**', 'scripts/local-account/**', 'scripts/storyforge-mcp/{broker,catalog,community-gallery,http,local-client,remote-http,serve-remote,server,stdio,workshop-tools}.mjs', 'package.json', 'LICENSE'],
  extraResources: localTtsResourceFiles().map(file => ({ from: file, to: `local-tts/${file}` })),
  asar: true,
  beforeBuild: prepareNativeNsis,
  afterExtract: preserveDesktopNotices,
  win: { target: [{ target: 'nsis', arch: ['x64'] }], artifactName: 'StoryForge-${version}-windows-x64-setup.${ext}', icon: 'public/icon-512.png' },
  mac: { target: ['dmg'], category: 'public.app-category.productivity', identity: '-', notarize: false, artifactName: 'StoryForge-${version}-macos-${arch}.${ext}', icon: 'public/icon-512.png' },
  linux: { target: ['dir'], executableName: 'storyforge', category: 'Office', icon: 'public/icon-512.png' },
  nsis: { oneClick: false, perMachine: false, allowToChangeInstallationDirectory: true, deleteAppDataOnUninstall: false },
  publish: [{ provider: 'github', owner: 'yuanbw2025', repo: 'storyforge', releaseType: 'release' }],
}
