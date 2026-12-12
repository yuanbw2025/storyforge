import { getProjectCopy } from './project-copy-browser'
import { PROVIDER_MODELS } from '../lib/types/ai'

interface ProviderModelCopy { label: string; desc?: string }
type ModelCopyReader = (canonicalLabel: string) => ProviderModelCopy

// Generated fixed presentation; edit only the master table and canonical model metadata.
const modelCopy: Record<string, readonly ModelCopyReader[]> = {
  "deepseek": [
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_b07a5863ac5cc9fa87dea358"), desc: copy.text("/source_40b8c892e3dc1eca9a1fe16a") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_feeb112480fc78962862fecd"), desc: copy.text("/source_503384f91431a22e7264734f") }
    },
  ],
  "doubao": [
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_8ebb5c17fb9188dd23f9d07d"), desc: copy.text("/source_4415e8f5efe3a022f909f383") }
    },
    canonicalLabel => {
      const copy = getProjectCopy()
      return { label: canonicalLabel, desc: copy.text("/source_4192e33d1a1db6b47c930c9b") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_cacedb6f990e8f20d1377568"), desc: copy.text("/source_9f2113ff6fada6da9bb0db0c") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_feeb112480fc78962862fecd"), desc: copy.text("/source_eee704e1f17e6de29b969ed2") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_b07a5863ac5cc9fa87dea358"), desc: copy.text("/source_8bcda010e0cc63be1f259c96") }
    },
  ],
  "gemini": [
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_371dab1ad2a41cfe3c92bae2"), desc: copy.text("/source_f2d37649016bc6d6e811af3d") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_c48adb0bec4f98ad8371ed3b"), desc: copy.text("/source_29eb782778927bd8f91e95ec") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_aa9268f76b4a438dfd32950a"), desc: copy.text("/source_d46721fb358d49c37e3532e9") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_947c93ec19c0e4020c283043"), desc: copy.text("/source_8642dbfd54b92ba212a82aec") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_4b8754e073f0d9dcdc1ec978"), desc: copy.text("/source_5bac7a71194fe3ab131bd57c") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_26c8128c156d878d8054b46d"), desc: copy.text("/source_2ec558103f9b5ecb902c18fb") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_9ab28ff1fbf72ff85050aaea"), desc: copy.text("/source_b585af43be0c81323a61796e") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_8e58bd1600019abdb8a9b98d"), desc: copy.text("/source_07be4769bedc0c3dbbf43e46") }
    },
    canonicalLabel => {
      const copy = getProjectCopy()
      return { label: canonicalLabel, desc: copy.text("/source_129e8babb7503aab34bf3950") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_a0089ee0749ba5639d0b56b4"), desc: copy.text("/source_c12ff451db96c83cf2de5fba") }
    },
  ],
  "poe": [
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_9b816f4a6295f2b55dd9bbaf") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_11bf1657f662888b53925107") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_b575622cfba6f284e5b357ab") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_18a24eab73044b5ae2a323b9") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_bc29172dffc618fcade929cf") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_35aa7bf59cdcee431bac15e0") }
    },
  ],
  "nvidia": [
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_b8798327cdd9170a5392a534"), desc: copy.text("/source_3ec746dbb86ea68c4b6ac8d0") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_b4455040c95ff13b286e14cb"), desc: copy.text("/source_cda4193af09a2336854e7738") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_b615c1e4921f7fead843a7a4"), desc: copy.text("/source_70fb3983c17ceb388e435d1c") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_ae09fbf0fd131567d537a89c"), desc: copy.text("/source_851567780d37b85f37634011") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_baf2fc4d8a416cb5b6e10a55"), desc: copy.text("/source_20146d6152a1d6c7fd67487a") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_0b329c244b451dc8c43c3022"), desc: copy.text("/source_4fbe6bf6f691659fbd79ec4e") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_b456fccadbea7cd86904aaee"), desc: copy.text("/source_818cb39cb83201733baeca79") }
    },
  ],
  "modelscope": [
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_d8e91506f9942fd84f1f77d9"), desc: copy.text("/source_4827cb692acd91eda5000b3f") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_8dc73efe5e31710baf48f0a9"), desc: copy.text("/source_40b4cdd98a50500eeb49513f") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_04ad07b8937832de59a374ac"), desc: copy.text("/source_ab5bf57a8ab3d8b599d88a0f") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_4b70e8ae8ae11a2230576194"), desc: copy.text("/source_e3aad731b7999aed810ce11a") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_a39cb19609aba42143b80375"), desc: copy.text("/source_fc56afc8d1e0be3325bc0cb7") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_983c43fa3ed6f9cdaefc9dbd"), desc: copy.text("/source_b5576a07f44cf8d7afa5ddf2") }
    },
  ],
  "agnes": [
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_18ef20f7610999f8a46872fe"), desc: copy.text("/source_9c5277e679c0f10c17e31a26") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_09a7beeb49bcfbb620e4c376"), desc: copy.text("/source_e56ec82367a167127b13c24e") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_8c085ac66135fce0467454f8"), desc: copy.text("/source_2f31efb720affad85e6b72e7") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_e503c5019b664531a0a2f488"), desc: copy.text("/source_c4bf6893b7e848195b61b617") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_32ead59caaf32a1608542ec2"), desc: copy.text("/source_8083d9343a4f514fb2e92236") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_4616b3127ddef583fed70efe"), desc: copy.text("/source_8083d9343a4f514fb2e92236") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_18ef20f7610999f8a46872fe"), desc: copy.text("/source_8083d9343a4f514fb2e92236") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_09a7beeb49bcfbb620e4c376"), desc: copy.text("/source_ac6c98ce21215131de05ff10") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_11707c4cbcf717db91950f8c"), desc: copy.text("/source_79813c6f7e3a91c66569474c") }
    },
  ],
  "longcat": [
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_7a7ea6d3fba3f9feff8844ad"), desc: copy.text("/source_9efd69cb6eb5b96390eea825") }
    },
  ],
  "opencode": [
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_ea53fba6906cd294da111dd1"), desc: copy.text("/source_df921fa82049e45e655f79a4") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_2a36290594fff2daa3364c36"), desc: copy.text("/source_df921fa82049e45e655f79a4") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_8efd4aa5f78ad9b51f7f26da"), desc: copy.text("/source_df921fa82049e45e655f79a4") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_539e801876c705582368be27"), desc: copy.text("/source_df921fa82049e45e655f79a4") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_feeb112480fc78962862fecd"), desc: copy.text("/source_df921fa82049e45e655f79a4") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_b07a5863ac5cc9fa87dea358"), desc: copy.text("/source_df921fa82049e45e655f79a4") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_7ab59d1c8f6045d7abd80ceb"), desc: copy.text("/source_df921fa82049e45e655f79a4") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_9b3ca6679013b938f65e09ff"), desc: copy.text("/source_df921fa82049e45e655f79a4") }
    },
  ],
}

/** Custom names and stored configurations are never rewritten. An omitted
 * option index keeps the original first-match selection for duplicate IDs. */
export function getProviderModelCopy(provider: string, model: string, optionIndex?: number): ProviderModelCopy | undefined {
  const options = Object.prototype.hasOwnProperty.call(PROVIDER_MODELS, provider) ? PROVIDER_MODELS[provider] : undefined
  const index = optionIndex ?? options?.findIndex(option => option.value === model) ?? -1
  const canonical = options?.[index]
  if (!canonical || canonical.value !== model) return undefined
  const read = Object.prototype.hasOwnProperty.call(modelCopy, provider) ? modelCopy[provider][index] : undefined
  if (!read) throw new Error('I18N_PROVIDER_MODEL_COPY_MISSING')
  return read(canonical.label)
}
