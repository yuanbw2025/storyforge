import type { LangCode } from '../../../i18n/catalog'
import { readPreparedProjectCopy } from '../../../i18n/project-copy-value'
import { ACCEPT_ATTR } from '../../../lib/doc-parser'

export const CREATE_PRODUCT_NAMES: Record<string, (locale: LangCode) => string> = {
  longform: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_0108b5a3de078bdd104a98f9'),
  'short-novel': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_16538a4e468ca31b54422139'),
  'world-engine': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_97f4a29f404287bbf4a44025'),
  'character-interaction': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_22b735e5c74bb1573b885323'),
  'ai-town': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_4e29953d0fcc6c7b69d144ab'),
  avg: () => 'AVG',
  ttrpg: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_0f6269e3d60e6a02069ccd86'),
}

export const VIEW_NAMES: Record<string, (locale: LangCode) => string> = {
  workbench: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_f9e02d3c13aaa72c56da7e17'),
  settings: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_b2eff15c5c4bb3cfe731be39'),
  versions: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_d929451f21796c6e070c05db'),
  backups: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_11e17ed647028b149cd1409e'),
  map: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_41ab2e0ecbec6674679cf06c'),
  geography: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_1cc1c0e15a2014c3c0b2a794'),
}

export const SEARCH_NAMES: Record<string, (locale: LangCode) => string> = {
  all: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_d1be592b3d51d16781c3dee9'),
  works: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_dcaac95cc3eda978b812277b'),
  worlds: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_259051106072d7d9b8269197'),
  chapters: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_8ae21d45574370d0f90ee476'),
  characters: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_666fafff5315f505178076b1'),
  settings: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_d9b0425b985b71f443eaef59'),
}

export const PRODUCTION_ACTIONS: Record<string, (locale: LangCode) => string> = {
  pause: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_61bda4d3799d091b6c3d4903'),
  stop: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_77ea6ed7612aeb5885e2b21c'),
  archive: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_2052e770b3d9f5e993160759'),
  restore: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_eb9fe121bc66d11adb8de7ed'),
  'delete-adventure-draft': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_7242f5edf30be95ba4ae47bb'),
  'revalidate-import': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_794d6e2d48117f70d4f88335'),
}

export const SHORT_NOVEL_STAGES = {
  brief: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_b12047f539ddd8ea7168a722'),
  'story-design': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_a4b297949d88da35cc5df7a5'),
  'scene-plan': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_2f5d8988a80f67e54204b14b'),
  'chapter-draft': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_9ee5668515486982f6711dc3'),
  'continuity-review': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_1dae533e287e75a7d2a205c7'),
  'targeted-rewrite': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_d375e15a3b1114503ae64423'),
}

export const ADAPTATION_PRODUCTS = {
  screenplay: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_bcae06aed64e106a3210d048'),
  comic: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_b32111c33ba6c0a2331b2021'),
  'motion-drama': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_fb775683a6e1b50ed9fd05b8'),
}

export const EXTENSION_CHANGE_BUTTONS = {
  enable: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_ae3e9f542587ce805ed4752f'),
  disable: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_35fb79f04813ac0660e44d13'),
  upgrade: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_d06ef83a1319956f9724ad97'),
  restore: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_2c6c493d33ea574ec3e85816'),
}

export const PROMPT_ASSET_ACTIONS = {
  read: locale => readPreparedProjectCopy(locale).text("/source_72ea14952d402f5344113f3d"),
  create: locale => readPreparedProjectCopy(locale).text("/source_c8ff874dcd6b22567f4e9d9a"),
  replace: locale => readPreparedProjectCopy(locale).text("/source_11ecf6e75d17d60bb3577cf8"),
  clone: locale => readPreparedProjectCopy(locale).text("/source_75549b057e81a30c2deac9ee"),
  activate: locale => readPreparedProjectCopy(locale).text("/source_98e1c5749a09695a7187ac1b"),
  'restore-default': locale => readPreparedProjectCopy(locale).text("/source_59270deff70d846243037e1e"),
  delete: locale => readPreparedProjectCopy(locale).text("/source_6fad80386593d205fcaffab8"),
} satisfies Record<string, (locale: LangCode) => string>

export const PROMPT_WORKFLOW_ACTIONS = {
  read: locale => readPreparedProjectCopy(locale).text("/source_de000861956bfd320c81853e"),
  create: locale => readPreparedProjectCopy(locale).text("/source_ed8c866d026a8cdb2bfc70dc"),
  replace: locale => readPreparedProjectCopy(locale).text("/source_793825424e8ead433fc40447"),
  clone: locale => readPreparedProjectCopy(locale).text("/source_92e8131c28452ad3377d448b"),
  delete: locale => readPreparedProjectCopy(locale).text("/source_1cf5e6696bd4b9ddc1bc9393"),
} satisfies Record<string, (locale: LangCode) => string>

export const STYLE_LEARNING_ACTIONS = {
  start: locale => readPreparedProjectCopy(locale).text("/source_aba23c374bc3664642faaa8d"),
  candidate: locale => readPreparedProjectCopy(locale).text("/source_3f6e77ea81a22abc89951dc2"),
  original: locale => readPreparedProjectCopy(locale).text("/source_9cf4692a4c5798cd0e973c24"),
  adopt: locale => readPreparedProjectCopy(locale).text("/source_28d52ffee7e59ff6f6ad6119"),
  reject: locale => readPreparedProjectCopy(locale).text("/source_6cdad7fff6d6486fe19f532f"),
  abandon: locale => readPreparedProjectCopy(locale).text("/source_155d07508cd2f5a84a2f3ef3"),
} satisfies Record<string, (locale: LangCode) => string>

export const STYLE_PROFILE_ACTIONS = {
  read: locale => readPreparedProjectCopy(locale).text("/source_1986a8f871be83534a286e7d"),
  text: locale => readPreparedProjectCopy(locale).text("/source_71ce83ade1096a99e2cb059e"),
  enabled: locale => readPreparedProjectCopy(locale).text("/source_27e06a267d78d9801c73f5f8"),
  note: locale => readPreparedProjectCopy(locale).text("/source_16bf07f1e7f2270456a2e037"),
  'remove-pair': locale => readPreparedProjectCopy(locale).text("/source_6daefde1d697c106af813354"),
  clear: locale => readPreparedProjectCopy(locale).text("/source_01856d6ec3c0e726c07e0b90"),
} satisfies Record<string, (locale: LangCode) => string>

export const STYLE_CALIBRATION_ACTIONS = {
  start: locale => readPreparedProjectCopy(locale).text("/source_d241ff81197a35c73534e0d7"),
  draft: locale => readPreparedProjectCopy(locale).text("/source_6fb31632cd8dc435ce571f86"),
  original: locale => readPreparedProjectCopy(locale).text("/source_028229da3caff02d7da2198b"),
  feedback: locale => readPreparedProjectCopy(locale).text("/source_8dc66e991c875a193b739627"),
  pair: locale => readPreparedProjectCopy(locale).text("/source_711f4467a12a10d8491e03b3"),
} satisfies Record<string, (locale: LangCode) => string>

export const MODEL_SETTING_NAMES = {
  'preset-create': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_386d9ee4d026a2680cafa68c'),
  'preset-apply': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_ecdb443aaf06d11ac71ef39f'),
  'preset-update': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_fb3aa03d1a5229fdb763e042'),
  'preset-rename': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_1a9d953472f0167c399b0777'),
  'preset-delete': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_302cb6fe49dede6598449ced'),
  'task-route': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_66e6141b2a01bf0a17cf2442'),
  'atlas-image': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_c98942b0a4ca7c1cde9ddf29'),
  'cover-preset': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_83b6b9e2eee8ec37f690835f'),
  temperature: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_f4dd3afa2255a90b988db491'),
  'team-budget': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_d94da5d9971e50a286f9bfca'),
  'embedding-enabled': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_0adf2e004f705db11cafa43d'),
  'connection-test': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_2432c94eedd569730fbf2d5d'),
  'metadata-refresh': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_be689bf70f4939b3798304e1'),
  'connection-edit': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_f9619d1df52e9162f038ef19'),
  'remember-credential': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_d84bc90c4681b453e29ad10d'),
  'usage-rate': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_e75eebcb4764c2d6f75d2f33'),
  'codex-control': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_85078a503c0c4d90ea386a5f'),
}

export const APPEARANCE_NAMES = {
  language: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_7b4c02e56cafab79d0ec147b'),
  theme: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_68100dcb71170d5bb46e3f22'),
  workspaceOpacity: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_d29e336e2ead9cb603e74449'),
  inputArea: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_7c60610cf5350c03106e982e'),
  memoryWorkspace: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_e725f9c81a23a1fbe7547a6c'),
  openTablePreview: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_82009ae66ea98552c3c0f063'),
  narratorVoice: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_680511846fe89f79baaaa338'),
  narrationRate: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_06f7b12ea814be3b0ca17caf'),
  avgReader: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_6c1cd15d9caf4e56cf7a54a8'),
  editorTypography: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_d8ea1dd74a51b7ba2d2b9c27'),
  fontFamily: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_ee420c20bffb371653a96571'),
  fontSize: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_4129ed2b1dce835d76a4c29c'),
  lineHeight: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_04dcc64b3a950e30bbd33bf8'),
  paragraphSpacing: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_8573a24c2f5fa88ed3d72482'),
}

export const FILE_CHOOSERS = {
  'workshop-package': {
    label: locale => readPreparedProjectCopy(locale).text("/source_6178babba2921022be379c50"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_ce98bb0ad1c98f8fe50ec00f"),
    accept: '.sfplugin,.zip,application/zip',
  },
  'work-cover': {
    label: locale => readPreparedProjectCopy(locale).text("/source_d9be0927314ba54189b18699"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_cebd6cdcad784705821a863e"),
    accept: '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp',
  },
  'creator-media': {
    label: locale => readPreparedProjectCopy(locale).text("/source_14480766f7906a0554912ef7"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_f823da1f5160720606ab2fa4"),
    accept: '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp',
  },
  'avg-author-media': {
    label: locale => readPreparedProjectCopy(locale).text("/source_bf1e02e21d94f4ed14c4e67e"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_17a958817600cb2512e4c972"),
    accept: '.png,.jpg,.jpeg,.webp,.wav,.mp3,.ogg,.m4a,image/png,image/jpeg,image/webp,audio/wav,audio/mpeg,audio/ogg,audio/mp4',
  },
  'chat-card': {
    label: locale => readPreparedProjectCopy(locale).text("/source_5becefaf416ca15fe2791f6a"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_5ccf63de919d312e55fc4118"),
    accept: '.json,.png,application/json,image/png',
  },
  'chat-experience': {
    label: locale => readPreparedProjectCopy(locale).text("/source_a7ace6e313cc3e818ee3ba4b"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_2fe53e97ab28b4612619309e"),
    accept: '.json,application/json',
  },
  'adventure-package': {
    label: locale => readPreparedProjectCopy(locale).text("/source_bae6d16e90b8fe726debad99"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_8a9b6ecc456f9bb0bf63e98d"),
    accept: '.storyforge-adventure.json,application/json',
  },
  'adventure-content-revision': {
    label: locale => readPreparedProjectCopy(locale).text("/source_3466cf3a115862c0b2dde62e"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_3c4d5d4e55ea59c504d7b43d"),
    accept: '.json,application/json',
  },
  'adventure-media-replacement': {
    label: locale => readPreparedProjectCopy(locale).text("/source_c809bba9dbd7dd785e39226b"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_5fd5fcd96c2f63f5f42a39f5"),
    accept: '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp',
  },
  'comic-media': {
    label: locale => readPreparedProjectCopy(locale).text("/source_170d355747f0f095be9e445c"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_13b056f1e361cc9f8a7acd52"),
    accept: '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp',
  },
  'motion-media': {
    label: locale => readPreparedProjectCopy(locale).text("/source_f154f9a69a02083b01b0ca77"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_fd8c64bc0a34e6d17ebb8a47"),
    accept: '.png,.jpg,.jpeg,.webp,.wav,.mp3,.ogg,.m4a,image/png,image/jpeg,image/webp,audio/wav,audio/mpeg,audio/ogg,audio/mp4',
  },
  'adaptation-original': {
    label: locale => readPreparedProjectCopy(locale).text("/source_6251f9aecac7925fbf3d56c5"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_ac383bc738c0726c9ffb2a3a"),
    accept: '.txt,.md,.docx,.pdf,text/plain,text/markdown,application/pdf',
  },
  'motion-novel': {
    label: locale => readPreparedProjectCopy(locale).text("/source_8df3420dce227410cca1100e"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_475e30677b37643bd20e4373"),
    accept: '.txt,.md,.docx,.pdf,text/plain,text/markdown,application/pdf',
  },
  backup: {
    label: locale => readPreparedProjectCopy(locale).text("/source_13112bda03b661b7f1c2d43f"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_efe3f8a8efcced53b4430c56"),
    accept: '.json,application/json',
  },
  'workspace-package': {
    label: locale => readPreparedProjectCopy(locale).text("/source_bb65525f612459184484f626"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_826fea22d79fc808ec43dca1"),
    accept: '.json,application/json',
  },
  original: {
    label: locale => readPreparedProjectCopy(locale).text("/source_255699742b542a169917d7c2"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_866711aa7254a869dc0c07d8"),
    accept: '.txt,.md,text/plain,text/markdown',
  },
  document: {
    label: locale => readPreparedProjectCopy(locale).text("/source_ff301f63eb74223dd798d677"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_04e29b6ec44c3a84ea610bed"),
    accept: ACCEPT_ATTR,
  },
  'reference-source': {
    label: locale => readPreparedProjectCopy(locale).text("/source_39dca8813a499554a9c203bf"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_2a9f8debd56b7bfadd2a956e"),
    accept: '.txt,.md,text/plain,text/markdown',
  },
  'world-package': {
    label: locale => readPreparedProjectCopy(locale).text("/source_b312f95c0e62cc89cafb3ebc"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_f717f225c909ae43e7266fc8"),
    accept: '.json,application/json',
  },
  'atlas-reference': {
    label: locale => readPreparedProjectCopy(locale).text("/source_15486eaceec81cd0986573a2"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_00696676e9be18da36fb510f"),
    accept: '.json,application/json',
  },
  'atlas-paint': {
    label: locale => readPreparedProjectCopy(locale).text("/source_98c1e475831248e307c7db95"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_f9220c0059e3aa4a1e723044"),
    accept: 'image/png,image/jpeg,image/webp,.json',
  },
} satisfies Record<string, { label: (locale: LangCode) => string; ariaLabel: (locale: LangCode) => string; accept: string }>
