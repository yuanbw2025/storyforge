// Exact project diagnostic identities. Translations are read only from the sole master projection.
import type { LangCode } from './catalog'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'
import { ProjectCopyFragment, readPreparedProjectCopy } from './project-copy-value'

type Render = (locale: LangCode, original: string) => string
const messages = new Map<string, Render>([
  ["ce7bf3a9b790cec319709b4ec43398a5c954346a9b6e05ca8c2d1d3d25a47127", locale => readPreparedProjectCopy(locale).text("/source_7c918602cc3beef9dee6be72")],
  ["8753c1538a65b2d98f6e86a42769749e16f30102ea03fddddd3d1d8a8cac7466", locale => readPreparedProjectCopy(locale).text("/source_8bb146339f8463d3d7de5782")],
  ["5190dee576e2de9be5ae6f067dfd80c8b6b0aa1b52dd4d960bcb36481db9cf6e", locale => readPreparedProjectCopy(locale).text("/source_b82c52ac0afe60b359b6532b")],
  ["9c8eeb3eb0e799b4cd656bd06a8cf1a142ac361f3c0f58cc2a757cf5d9cddd4d", locale => readPreparedProjectCopy(locale).text("/source_b4e567d142df414ce72981e0")],
  ["e8cd894f7addf740359bf582a5243554dcf2812298fd7616f1462ca645b0934a", locale => readPreparedProjectCopy(locale).text("/source_2c7fe2a355b00ef8c9a1ed3a")],
  ["a2188707e6a2f1279a9a6c298d185b5490a15a6e85b5f3f8722eb91a51b62d0e", locale => readPreparedProjectCopy(locale).text("/source_b88302bdb5d9c35ca411e898")],
  ["6e8e5482ab21cf5060e2b113cd3ae97fbf921aa5ed37e29eedbd5ba6efbc5732", locale => readPreparedProjectCopy(locale).text("/source_9a72ab45b14fd650e3316d35")],
  ["71281e6ee2ac8e3e3eabdedcd6658d1971d891ac4a0a97bee9c0516e3daf85a9", locale => readPreparedProjectCopy(locale).text("/source_63c12d29b8a3ca361019828e")],
  ["05539ebc8d2d6ddc66322a5495ccfaa3dddadf0b7da319a36d9e78432a5d9ec6", locale => readPreparedProjectCopy(locale).text("/source_6287116892ce4d4b0632b97d")],
  ["74e12fe0e588193a37102a72f17137b14416a985335cfe4ff8002bec0fd80c01", locale => readPreparedProjectCopy(locale).text("/source_b24a3e84d925b750c28c552f")],
  ["5cf3fc24ed251edfde2aa3d707d2d7e139878a5accad347737f68c2564d357e4", locale => readPreparedProjectCopy(locale).text("/source_17e4f19863f9ce37af8c67f9")],
  ["8b4ea538ef9049761533292e054ed1e3acfe528016fd0c1693940ec11cb6aab7", locale => readPreparedProjectCopy(locale).text("/source_8b69a934e0f419013213c21c")],
  ["059841873c395b615f5fd5da19efab15d1dc3a0a91c4a66b6b1bf27db5de1886", locale => readPreparedProjectCopy(locale).text("/source_f375fe57b792e98ce159d167")],
  ["1f62ec8d1eedb799927ba95893004a6f531a4e86c785c0b393af47a2b9e056e2", locale => readPreparedProjectCopy(locale).text("/source_6ff4bfb0b4344419b6f69c73")],
  ["ecb07f673db28afb31344403c39a4c68c694c29e530ba6a77d41464319c86bab", locale => readPreparedProjectCopy(locale).text("/source_5dac95503561aa9739c1aa40")],
  ["b15cd353760284f9192ea7aee51293739be712f0cf7956053dcfc22292eaf927", locale => readPreparedProjectCopy(locale).text("/source_25f7c43c1366e3ef995c6dbd")],
  ["24ecfe7505096cd6d7f6a0a16bdf7fc39b1dd585659e1601c49e28feeac8defa", locale => readPreparedProjectCopy(locale).text("/source_c4771499c54519f6fc3afe40")],
  ["3f85c620a2dde51a7faada02c163e0935f4fa290bc5604483eb0d1c642736d40", locale => readPreparedProjectCopy(locale).text("/source_f5d9c219b89ba663862ded5c")],
  ["13b61661162b88c65599f0387f88d5704f2875c7feef77acfd8dd1be36e603ba", (locale, original) => original.slice(0, 22) + readPreparedProjectCopy(locale).text("/source_e853fb217dbaa013783d21af")],
  ["523b98af7e8467b721d20072a0c4276dd49fbeb79522ad14507b6caf8d9106d1", (locale, original) => original.slice(0, 22) + readPreparedProjectCopy(locale).text("/source_a955f2f193fd549c0b4ee1d0")],
  ["c7dc29bfe0223a6911ecb92ee55456a36588f0b6a675c3179f67b59d91d1419a", (locale, original) => original.slice(0, 22) + readPreparedProjectCopy(locale).text("/source_4f57d1cfcd8952a0ca33923f")],
  ["b3fbc445b063ac71a911dfe7b15de0142b3c81937aab7bf530a97d1645047b95", (locale, original) => original.slice(0, 22) + readPreparedProjectCopy(locale).text("/source_c572ff3e328f06711f9faf26")],
  ["14c2663bb54af67e8c7ba4226ce9f7ae5195a4662a6afa48e9699920cb8b66d0", (locale, original) => original.slice(0, 22) + readPreparedProjectCopy(locale).text("/source_9718a6f3d48e35cd8fbfc8b4")],
  ["e4e21d950cc2007502e3cc70699e0d28ca5bdf21a4b061f98ae79fd6d98e8f76", (locale, original) => original.slice(0, 22) + readPreparedProjectCopy(locale).text("/source_8f103de59b29961103f88b66")],
  ["6c3460ef053b3f2fb4f43de1c33883ea74c36cc9ba2c8e2d720d8b4a550929f9", locale => readPreparedProjectCopy(locale).text("/source_ce21de05f9d283a78a4619e7", {p0: readPreparedProjectCopy(locale).text("/source_7c918602cc3beef9dee6be72")})],
  ["d5caf6cca89e9dc0a8b7022fcdc0f2d977a71fd37c56feb1b2a032dd41c7769a", locale => readPreparedProjectCopy(locale).text("/source_ce21de05f9d283a78a4619e7", {p0: readPreparedProjectCopy(locale).text("/source_8bb146339f8463d3d7de5782")})],
  ["42bfb84f828428926cb0cd27c33120e4bc0f1288e2a56912ae56f22eb9fe07dd", locale => readPreparedProjectCopy(locale).text("/source_ce21de05f9d283a78a4619e7", {p0: readPreparedProjectCopy(locale).text("/source_b82c52ac0afe60b359b6532b")})],
])
class CapabilityIssueCopy extends ProjectCopyFragment {
  constructor(original: string, private readonly render: Render) { super(original) }
  formatNative(locale: LangCode): string { return this.render(locale, this.original) }
}

/** Only project-owned readiness/authorization diagnostics enter this presenter. */
export function projectCapabilityIssueCopyV1(original: string): string | ProjectCopyFragment {
  const render = messages.get(messageCatalogSourceHash(original))
  return render ? new CapabilityIssueCopy(original, render) : original
}
export function projectCapabilityIssueTextV1(locale: LangCode, original: string): string {
  const copy = projectCapabilityIssueCopyV1(original)
  return typeof copy === 'string' ? copy : copy.formatNative(locale)
}
