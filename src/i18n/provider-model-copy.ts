import { getProjectCopy } from './project-copy-browser'
import { PROVIDER_MODELS } from '../lib/types/ai'

interface ProviderModelCopy { label: string; desc?: string }
type ModelCopyReader = (canonicalLabel: string) => ProviderModelCopy

// Generated fixed presentation; edit only the master table and canonical model metadata.
const modelCopy: Record<string, readonly ModelCopyReader[]> = {
  "deepseek": [
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_4c0c9e7d1dbda7e7fbaedf84") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_b07a5863ac5cc9fa87dea358"), desc: copy.text("/source_40b8c892e3dc1eca9a1fe16a") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_feeb112480fc78962862fecd") }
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
      return { label: copy.text("/source_947c93ec19c0e4020c283043") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_4b8754e073f0d9dcdc1ec978"), desc: copy.text("/source_041c202adb88bd903831b041") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_26c8128c156d878d8054b46d"), desc: copy.text("/source_2ec558103f9b5ecb902c18fb") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_9ab28ff1fbf72ff85050aaea"), desc: copy.text("/source_98f8c7acd06fe3abf9e4c706") }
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
      return { label: copy.text("/source_e17a35949d39f60176f8638c") }
    },
  ],
  "nvidia": [
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_2248f2c5f67b8f706bc82339") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_959f1e70b3e6758817a355fd") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_18497a0597f64215937333ac") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_6284f1a92c1b33901d0433ed") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_97362e7471de3be424fbcadc") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_0d8724178b098d01df9c71a1") }
    },
  ],
  "modelscope": [
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_9a321acccb2fa47514a4eed8") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_41f6b6f71902948ebc819fd6") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_7e9fc44e70f0afe4b1e4f6d6") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_5ebe788a44d4938a17963ead") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_f7cfe2ddaebb7e40694c3b2f") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_d9be016a0671b4df8089bbc8") }
    },
  ],
  "agnes": [
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_18ef20f7610999f8a46872fe"), desc: copy.text("/source_9c5277e679c0f10c17e31a26") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_8c085ac66135fce0467454f8") }
    },
  ],
  "longcat": [
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_7a7ea6d3fba3f9feff8844ad"), desc: copy.text("/source_9efd69cb6eb5b96390eea825") }
    },
  ],
  "xindu": [
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_00fe3633a3b5916d9b083808") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_a67871918165cf320d7e0482") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_fedcf0678c6ce4486fc33bd7") }
    },
  ],
  "opencode": [
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_9691a990ed008a6a0ce0bc6f") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_80a8bf700c991501c5d0115a") }
    },
    () => {
      const copy = getProjectCopy()
      return { label: copy.text("/source_052e4fc0bc88e2a5376eb746") }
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
