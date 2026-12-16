import { defineConfig, type DefaultTheme } from 'vitepress'
import type { ProjectCopyKey } from '../../src/i18n/project-copy-core.mjs'
import { readFileSync } from 'node:fs'
import catalog from '../../src/i18n/catalog.json' with { type: 'json' }
import { projectDocLocale, projectDocText, type ProjectDocBundle } from './project-doc-copy.mjs'
import { installProjectDocMarkdown } from './project-doc-markdown.mjs'
import { projectDocThemeLabels } from './project-doc-theme.mjs'
import anchorCompatibility from './i18n-legacy-anchors.json' with { type: 'json' }

type LangCode = keyof typeof catalog
const githubUrl = 'https://github.com/yuanbw2025/storyforge'
const zhNav: DefaultTheme.NavItem[] = [
  { text: "/source_650738feecf7947858861b74", link: 'https://storyforge-lab.com/', target: '_self' },
  { text: "/source_f56819a30de2c139f521cf58", link: '/' },
  { text: "/source_0baf29ea55a64d86a0784f57", link: '/prompts/' },
  { text: "/source_de6811e73d40317272b87eab", link: '/updates/changelog' },
  { text: "/source_8b2106ca13719cb2d606feab", link: '/feedback/' },
  { text: 'GitHub', link: githubUrl },
]
const zhSidebar: DefaultTheme.SidebarItem[] = [
  {
    text: "/source_715ee9dc842f34e48f267f0b",
    collapsed: false,
    items: [
      { text: "/source_fea405f9b01d14166e102eba", link: '/getting-started/' },
      { text: "/source_6cc775a748451f04e72154bb", link: '/getting-started/what-is-storyforge' },
      { text: "/source_b8a2d0e01c50b8afe634d936", link: '/getting-started/choose-product' },
      { text: "/source_73bd4b69f5f808bf1480c997", link: '/getting-started/quick-start' },
      { text: "/source_c4b256ec54c67a996f32bc0f", link: '/getting-started/install' },
      { text: "/source_02b4e5fdaa449067eded06c5", link: '/getting-started/model-config' },
      { text: "/source_9bcecf190937d868412d8de3", link: '/getting-started/basics/site-overview' },
    ],
  },
  {
    text: "/source_dd6b4dcc7d9d46d302a72c3f",
    collapsed: false,
    items: [
      { text: "/source_1c9d815195919ff6e7d0d004", link: '/features/' },
      { text: "/source_42624217dbecd731eaff480b", link: '/features/current-capabilities' },
      {
        text: "/source_ef141bee11f841b283924079", collapsed: true, items: [
          { text: "/source_0af6c346e455af289b21718b", link: '/features/longform/' },
          { text: "/source_7cf08ac09525564550b8d38c", link: '/features/longform/planning' },
          { text: "/source_11dee9ce035acb8ddbefe698", link: '/features/longform/writing' },
          { text: "/source_aa6fb2a4c2c9d897a82c7d3e", link: '/features/longform/continuity' },
          { text: "/source_5a7ec045b4d4eac557bd1db8", link: '/features/longform/style-learning' },
          { text: "/source_fa29f8200904c4c8ebcebfe5", link: '/features/longform/references' },
          { text: "/source_2f6c8ee744730b2d31c10fe7", link: '/features/longform/character-driven' },
          { text: "/source_2fa884ef51b11e4ddfd61399", link: '/features/longform/facts-foreshadowing' },
          { text: "/source_5973b8426da3ac8640d2fdf9", link: '/features/longform/worlds-maps' },
        ],
      },
      { text: "/source_d18020c1a735614b0584b0d4", link: '/features/shortform' },
      { text: "/source_881480be1980b2d218ecbf1e", link: '/features/screenplay' },
      { text: "/source_7d5a83c331a59cca1f7c580b", link: '/features/comic' },
      { text: "/source_1bf8d9fd3dfeb3749b3bcdd6", link: '/features/motion-drama' },
      { text: "/source_dc56e026267bb90e51406c01", link: '/features/world-engine' },
      { text: "/source_87aa8481fb75dada5b3ea963", link: '/features/nodes' },
      {
        text: "/source_99176518932f23fa86d90aef", collapsed: true, items: [
          { text: "/source_24e725dbe8e361f6881d3958", link: '/features/interactive/' },
          { text: "/source_c6637f8a1f9b59724168b279", link: '/features/interactive/ttrpg' },
          { text: "/source_22b735e5c74bb1573b885323", link: '/features/interactive/character-chat' },
          { text: "/source_4e29953d0fcc6c7b69d144ab", link: '/features/interactive/ai-town' },
          { text: "/source_26695cf7afe0b01721a7e798", link: '/features/interactive/avg' },
          { text: "/source_c9234fa3aa882f821f21c504", link: '/features/interactive/text-adventure' },
          { text: "/source_5a35febd057c94bb153bc9b0", link: '/features/interactive/open-world' },
        ],
      },
      { text: "/source_0a57aea40b3de5ff1fe645f5", link: '/features/memory-workspace' },
    ],
  },
  {
    text: "/source_6e2bd39c6b5c284a31b8511a", collapsed: false, items: [
      { text: "/source_c4936bc094d62ae90b8cb337", link: '/workshop/' },
      { text: "/source_a4b766c85762e8a35f924059", link: '/workshop/install' },
      { text: "/source_e8b1d0519ec275b650eeb770", link: '/workshop/ai' },
      { text: "/source_9070c91f62458f011e442c4e", link: '/workshop/develop' },
      { text: "/source_3096627f4ad656ed81f71af9", link: '/workshop/publish' },
      { text: "/source_2b56ac1fba6a79232c5f9921", link: '/workshop/troubleshooting' },
    ],
  },
  {
    text: "/source_011b22ad82036fe134aecc84", collapsed: true, items: [
      { text: "/source_a770b69913a1b783ee51ef1e", link: '/concepts/' },
      { text: "/source_a650fa9189a868363abda6ed", link: '/concepts/work-world' },
      { text: "/source_c8be876fbc65266ea5d93a06", link: '/concepts/versions' },
    ],
  },
  {
    text: "/source_b6e77060db53ade40c9cd7eb",
    collapsed: false,
    items: [
      { text: "/source_8ad7c92aaf921be307ba9558", link: '/guides/' },
      { text: "/source_65eb0278d4dda8d79bc34430", link: '/guides/tutorials' },
      { text: "/source_ccead46dcd339a632fb46d98", link: '/guides/local-agent-mcp' },
      { text: "/source_ec3e482ff4944565d69d6baf", link: '/guides/workspace' },
      { text: "/source_5560a4d42989c584d77e71a5", link: '/guides/assistant' },
      { text: "/source_ba76c3dc147e45e6eaa4205d", link: '/guides/longform-tools' },
      { text: "/source_2a014b7abd540fde90608daa", link: '/guides/avg-first-game' },
      { text: "/source_e46e54273230da04ac1fed5c", link: '/guides/avg-ai-media' },
      { text: "/source_7a0d62ff28ac7e6cb3559156", link: '/guides/ttrpg-first-campaign' },
      { text: "/source_84aa73e225b8c00ca03c8d44", link: '/guides/text-adventure-first-game' },
      { text: "/source_206c4b2195d9d36d815e99bb", link: '/guides/open-world-first-game' },
      { text: "/source_64c935ed7b304480374ac680", link: '/guides/qqbot' },
      { text: "/source_10448ed4c4ccfb296fd00348", link: '/guides/examples' },
      { text: "/source_53af26d08afd13f5cffda894", link: '/guides/import' },
      { text: "/source_9dfdf1985083f0fa627939c3", link: '/guides/ai-workflow' },
      { text: "/source_aa08520a95dc07c788d47e99", link: '/guides/backup-restore' },
      { text: "/source_c9f9936b9503b9f63e2db29b", link: '/guides/export' },
      { text: "/source_bbc399bd50689f5a2af90ba3", link: '/guides/token-cost' },
      { text: "/source_07eb1f1405e4b604d120f29c", link: '/guides/privacy' },
      { text: "/source_c956e59797b7b8999c4a3bda", link: '/guides/using-prompts' },
      { text: "/source_1b6ce97224ee4f954f3f505a", link: '/guides/troubleshooting' },
      { text: "/source_45a6d115fdfb29bf65d7fd24", link: '/guides/faq' },
    ],
  },
  {
    text: "/source_9535bf333df198cbcb3398b7",
    collapsed: true,
    items: [
      { text: "/source_9ddf4d0206a14044df502a58", link: '/prompts/' },
      {
        text: "/source_f74ebfa92f36301382b8cbd1",
        collapsed: true,
        items: [
          { text: "/source_867fe6f440757c2d3c7c51f9", link: '/prompts/a/a-index' },
          { text: "/source_3dbc77e2b196fb4dc6468a27", link: '/prompts/a/a-1' },
          { text: "/source_1ef68417547c2a6db9da8b6a", link: '/prompts/a/a-2' },
        ],
      },
      {
        text: "/source_889cfb2d3cc9ee780e27dba3",
        collapsed: true,
        items: [
          { text: "/source_86cab3ad954092467798f242", link: '/prompts/b/b-foundation' },
          { text: "/source_3b591586677ec32415ed5e59", link: '/prompts/b/b-1' },
          { text: "/source_fc66a1cf49c8062cbafddf9b", link: '/prompts/b/b-2' },
          { text: "/source_24d773624f2a8f7b0b2cf2aa", link: '/prompts/b/b-3' },
          { text: "/source_5ea8d3bcf17f0679b15a51d2", link: '/prompts/b/b-4' },
          { text: "/source_cab6b1a3858478cc6efeeb79", link: '/prompts/b/b-5' },
          { text: "/source_2c1e4f63e65a16d8f1bf6f56", link: '/prompts/b/b-6' },
          { text: "/source_6fb89f62c565ef382a86e36d", link: '/prompts/b/b-7' },
          { text: "/source_05abcff620f2418aa169cd1b", link: '/prompts/b/b-8' },
          { text: "/source_c0ce6ef4f70e651865bf3749", link: '/prompts/b/b-9' },
          { text: "/source_46514f7696157aba9904f0a0", link: '/prompts/b/b-10' },
        ],
      },
      {
        text: "/source_5d62158147d1042e9259196b",
        collapsed: true,
        items: [
          { text: "/source_566df4563b7071cde6c7aa74", link: '/prompts/c/c-guide' },
          { text: "/source_17a2a3379bd0a2d81a551df6", link: '/prompts/c/c-01' },
          { text: "/source_b094e15cbbbce2f8326255b1", link: '/prompts/c/c-02' },
          { text: "/source_86cf893f3fa6b552cfe329fd", link: '/prompts/c/c-03' },
          { text: "/source_fa4bd61b28c650b0fee51607", link: '/prompts/c/c-04' },
          { text: "/source_20d9ea1717f0a283a1aae79a", link: '/prompts/c/c-05' },
          { text: "/source_b72d161b4ab33a4181f9a3ae", link: '/prompts/c/c-06' },
          { text: "/source_01945cc6217d534877e68a60", link: '/prompts/c/c-07' },
          { text: "/source_7b0a1271293102e972ce78ce", link: '/prompts/c/c-08' },
          { text: "/source_2d51655626d4d07f89317515", link: '/prompts/c/c-09' },
          { text: "/source_b4f6ddb3cdcbacb40027926a", link: '/prompts/c/c-10' },
          { text: "/source_661af6ed5b88a4945ebee2f3", link: '/prompts/c/c-11' },
          { text: "/source_e1ec13e44bf372df3e78b609", link: '/prompts/c/c-12' },
          { text: "/source_fa46053b2ceef8db7ae06eba", link: '/prompts/c/c-13' },
          { text: "/source_21446aa9283729745f01364d", link: '/prompts/c/c-14' },
          { text: "/source_49700eace8ab11a512412072", link: '/prompts/c/c-15' },
          { text: "/source_df0b768040afbd4d97fe6118", link: '/prompts/c/c-16' },
          { text: "/source_bdc0a49f740f8edf83b9891a", link: '/prompts/c/c-17' },
          { text: "/source_2c503d82ace43e5f2cdfcd71", link: '/prompts/c/c-18' },
          { text: "/source_dfaf58fc5d6ee24c18e6c23b", link: '/prompts/c/c-19' },
          { text: "/source_f5adec7ed658aeea7b51da64", link: '/prompts/c/c-20' },
        ],
      },
      {
        text: "/source_caceb202746441fba912dae2",
        collapsed: true,
        items: [
          { text: "/source_5c5890d717109c5660d7c59d", link: '/prompts/c/c-21' },
          { text: "/source_94d46ce1f5293eb0f37f7011", link: '/prompts/c/c-22' },
          { text: "/source_0b81ef3003bb20a2a773f651", link: '/prompts/c/c-23' },
          { text: "/source_ce9798e8cc08800d7a4d67c9", link: '/prompts/c/c-24' },
          { text: "/source_3eb9fae0312d7bdb8aab490f", link: '/prompts/c/c-25' },
          { text: "/source_1c8c51bda46059d75399ede0", link: '/prompts/c/c-26' },
          { text: "/source_78531e91bf5bf89461eecd6f", link: '/prompts/c/c-27' },
          { text: "/source_b2b4013c8431b5f9000e2bd2", link: '/prompts/c/c-28' },
          { text: "/source_3cdbb07fbe00214d58c0b089", link: '/prompts/c/c-29' },
          { text: "/source_362aea69d4d77131852ad39a", link: '/prompts/c/c-30' },
        ],
      },
      {
        text: "/source_aeea779285eda7c04fc57df9",
        collapsed: true,
        items: [
          { text: "/source_1cf9d09db0d51aa340a19b96", link: '/prompts/d/d-rules' },
          { text: "/source_6169438addf3324fc671e5fe", link: '/prompts/d/d-01' },
          { text: "/source_0e16da6009a4bff1579ed366", link: '/prompts/d/d-02' },
          { text: "/source_2bb3fa1f267b12143668c125", link: '/prompts/d/d-03' },
          { text: "/source_35ce326c61fb2a774f9db5e2", link: '/prompts/d/d-04' },
          { text: "/source_7e8fd4c1b5707b3c869574a1", link: '/prompts/d/d-05' },
          { text: "/source_79df32dc969926708d09aeb6", link: '/prompts/d/d-06' },
          { text: "/source_9ff4653955662a2971ab220e", link: '/prompts/d/d-07' },
          { text: "/source_b892af77419435941953002c", link: '/prompts/d/d-08' },
          { text: "/source_1086eb35f1c377245c5559bf", link: '/prompts/d/d-09' },
          { text: "/source_9f9d32abd91198d63fe53883", link: '/prompts/d/d-10' },
        ],
      },
    ],
  },
  {
    text: "/source_bccb9ee7cdf816412d083dc2",
    collapsed: false,
    items: [
      { text: "/source_4acfb357fc1852f6e25ce19c", link: '/updates/' },
      { text: "/source_de6811e73d40317272b87eab", link: '/updates/changelog' },
      { text: "/source_e8ab5cf2c9ae0366772f2974", link: '/updates/development-status' },
      { text: "/source_64544857e08e6642423a0d2b", link: '/updates/plugin-workshop-v1' },
      { text: "/source_b1aaeb97f6e923eeba8acfac", link: '/updates/compatibility' },
    ],
  },
  {
    text: "/source_576b3e02aaff4e8d1a0a2f4d",
    collapsed: false,
    items: [
      { text: "/source_2f2fee6399a4cf9fd8232147", link: '/feedback/' },
      { text: "/source_1592b614a4093c3bb4d0d201", link: '/feedback/bug' },
      { text: "/source_84d5b86f3bfe250eca1ac219", link: '/feedback/feature' },
      { text: "/source_b6ed8c197eb5e35419385a18", link: '/feedback/documentation' },
    ],
  },
  {
    text: "/source_8b9e3f6df1d4c1d95f6f29b7",
    collapsed: true,
    items: [
      { text: "/source_e9ac8caac870e6432bbe8eb4", link: '/archive/' },
      { text: "/source_29100f97f61d87b507f34f53", link: '/archive/panorama-2026-05-28' },
      { text: "/source_b88fa96425baae128993eb95", link: '/updates/historical-feature-updates' },
      { text: "/source_42e6ab82ed9a8d0504f53204", link: '/archive/token-cost-2026-07-06' },
      { text: "/source_cd18eb7a3d30a6da35cbe760", link: '/archive/legacy-bugs' },
      { text: "/source_37627eec76d5c87b90bd9fd2", link: '/archive/legacy-feature-ideas' },
    ],
  },
]

// This structure contains identities and navigation only; all wording is generated from the master.
const rootLocaleSource = {link: '/',
title: "/source_83474e4c7c92a597a3b45e2d",
description: "/source_147bb35db26138a2ff835a74",
themeConfig: {
        logo: '/brand/storyforge-mark.svg', siteTitle: "/source_7f9f135e11f75c58f453f2ae", nav: zhNav, sidebar: zhSidebar,
        outline: { level: [2, 4] as [number, number], label: "/source_a610e0c62b3e1e39e09d7f9d" },
        docFooter: { prev: "/source_e2b31088013cf2294824ecfa", next: "/source_9b6cb8c0cf1e185ebc7dc1c0" },
        lastUpdated: { text: "/source_c3746a6696c4db960166b485", formatOptions: { dateStyle: 'medium', timeStyle: 'short' } },
        darkModeSwitchLabel: "/source_699c751b451adcae1c440b5a", lightModeSwitchTitle: "/source_a2122435e95c3be2a5de0376", darkModeSwitchTitle: "/source_abf62b7d33d3af3225a2bfd0", sidebarMenuLabel: "/source_08dea40a54448a38774aa75c", returnToTopLabel: "/source_071b374af1b861ac7a435ee9", langMenuLabel: "/source_1d3a69cc0b1afe40ff63c6a0", skipToContentLabel: "/source_bf95a4da167f8a5493d162a6",
        socialLinks: [{ icon: 'github', link: githubUrl }],
        footer: { message: "/source_eac7dcd22c9788bdda5778fb", copyright: "/source_5f8e07fc811fc16d2f08b636" },
      }} satisfies {link:string;title:string;description:string;themeConfig:DefaultTheme.Config}
const searchSource = {
          button: { buttonText: "/source_74c43e2e98f59e1c961c3786", buttonAriaLabel: "/source_74c43e2e98f59e1c961c3786" },
          modal: {
            displayDetails: "/source_0a070dbe846ef8c97872b047", resetButtonTitle: "/source_ada5e42a5effe3952ea490d3", backButtonTitle: "/source_ab008ef18dac8f830cfd4c58", noResultsText: "/source_ccb0650b97aa857ba7daddab",
            footer: { selectText: "/source_83d2dd4b164e661254c3c108", selectKeyAriaLabel: "/source_fa6686e96460ad32b34556a3", navigateText: "/source_eff514b8b83f29ff45208a90", navigateUpKeyAriaLabel: "/source_0ad9fc2dfddab37f7e15fafc", navigateDownKeyAriaLabel: "/source_967a206e3aa79adab548a294", closeText: "/source_49d87c0ac9f440b68c6d14f1", closeKeyAriaLabel: "/source_52f878edb34fa14fa5597bf7" },
          },
        }
const languages = Object.keys(catalog) as LangCode[]
const bundles = Object.fromEntries(languages.map(locale => [locale, JSON.parse(readFileSync(new URL('./i18n/' + locale + '.json', import.meta.url), 'utf8'))])) as Record<LangCode,ProjectDocBundle>

function localizeUi<T>(locale:LangCode, value:T, field=''):T {
 if(typeof value==='string') {
  if(/^\/source_[a-f0-9]{24}$/.test(value)) return projectDocText(locale,bundles[locale],value as ProjectCopyKey) as T
  if(field==='link') return ((value.startsWith('/') && locale!=='zh-CN' ? '/'+locale : '')+value) as T
  if(['logo','icon','target','dateStyle','timeStyle'].includes(field) || value==='GitHub' || value==='Esc') return value
  throw Object.assign(new Error('DOC_STATIC_TEXT_UNREGISTERED'), {field})
 }
 if(Array.isArray(value)) return value.map(item=>localizeUi(locale,item,field)) as T
 if(value && typeof value==='object') return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,localizeUi(locale,item,key)])) as T
 return value
}
const codeCopyKey: ProjectCopyKey = '/source_783560463001bd59d6919e97'
const codeCopiedKey: ProjectCopyKey = '/source_b3d68863cc36e070e42401b1'
const copiedStyles = languages.map(locale => 'html[lang="'+catalog[locale].htmlLang+'"]{--vp-code-copy-copied-text-content:'+JSON.stringify(projectDocText(locale,bundles[locale],codeCopiedKey)).replaceAll('<','\\3c ')+'}').join('\n')
const locales = Object.fromEntries(languages.map(locale=>{
 const native=localizeUi(locale,rootLocaleSource)
 return [locale==='zh-CN'?'root':locale,{...native,label:catalog[locale].name,lang:catalog[locale].htmlLang,themeConfig:{...native.themeConfig,projectDocsCopy:bundles[locale],projectDocsNative:{navigation:projectDocText(locale,bundles[locale],'/source_08dea40a54448a38774aa75c'),more:projectDocText(locale,bundles[locale],'/source_38844b135cf70dfce3b4fa55')},notFound:{title:projectDocText(locale,bundles[locale],'/source_e75737c1ab90e168e9e4364e'),quote:projectDocText(locale,bundles[locale],'/source_cffe86fed79182c4b99114fa'),linkLabel:projectDocText(locale,bundles[locale],'/source_1d9a82e5e4555947f4169d1b'),linkText:projectDocText(locale,bundles[locale],'/source_1d9a82e5e4555947f4169d1b')}}}]
}))
export default defineConfig({
vite:{plugins:[projectDocThemeLabels()]},
srcExclude: ['**/AGENTS.md'],
cleanUrls: true,
lastUpdated: true,
appearance: 'dark',
sitemap: { hostname: 'https://docs.storyforge-lab.com' },
head: [
    ['script', { defer: '', src: 'https://storyforge-lab.com/site-metrics.js' }],
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/brand/storyforge-mark.svg' }],
    ['meta', { name: 'theme-color', content: '#0b1d1a' }],
    ['style', {}, copiedStyles],
  ],
 themeConfig:{i18nRouting:true,search:{provider:'local',options:{translations:localizeUi('zh-CN',searchSource),locales:Object.fromEntries(languages.map(locale=>[locale==='zh-CN'?'root':locale,{translations:localizeUi(locale,searchSource)}]))}}},
 locales,
 markdown:{config(md){installProjectDocMarkdown(md,(locale)=>projectDocText(locale,bundles[projectDocLocale(locale)],codeCopyKey),anchorCompatibility)}},
})
