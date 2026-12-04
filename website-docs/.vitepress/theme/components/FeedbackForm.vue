<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useData } from 'vitepress'
import { createProjectDocCopy } from '../../project-doc-copy.mjs'
import { FAILURE_REPORT_FRAGMENT, readFailureHandoff } from '../../../../src/lib/diagnostics/failure-summary'

const { lang, theme } = useData()
const sfDocsCopy = createProjectDocCopy(() => lang.value, () => theme.value.projectDocsCopy)

type FeedbackType = 'bug' | 'feature' | 'documentation'
type FileKind = 'image' | 'video' | 'other'

interface FeedbackFields {
  title: string
  description: string
  version: string
  os: string
  browser: string
  module: string
  model: string
  page: string
  contact: string
  problem: string
  workaround: string
  steps: string
  expected: string
  actual: string
  solution: string
  correction: string
  extra: string
}

interface Attachment {
  file: File
  kind: FileKind
}

const props = defineProps<{ type: FeedbackType }>()

const MAX_ATTACHMENTS = 3
const MAX_TOTAL_BYTES = 145 * 1024 * 1024
const MAX_IMAGE_BYTES = 10 * 1024 * 1024
const MAX_VIDEO_BYTES = 100 * 1024 * 1024
const MAX_OTHER_BYTES = 30 * 1024 * 1024

const acceptedMimeTypes = [
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'text/plain',
  'application/json',
  'application/zip',
  'application/x-zip-compressed',
]

const acceptedExtensions = [
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.mp4',
  '.webm',
  '.mov',
  '.txt',
  '.log',
  '.json',
  '.zip',
]

const acceptedTypes = [...acceptedMimeTypes, ...acceptedExtensions].join(',')

const fields = reactive<FeedbackFields>({
  title: '',
  description: '',
  version: '',
  os: '',
  browser: '',
  module: '',
  model: '',
  page: '',
  contact: '',
  problem: '',
  workaround: '',
  steps: '',
  expected: '',
  actual: '',
  solution: '',
  correction: '',
  extra: '',
})

const searchQuery = ref('')
const issueInput = ref('')
const searching = ref(false)
const searchError = ref('')
type PublicIssue = { number: number; title: string; state: string; locked?: boolean; url: string; body?: string }
const matches = ref<PublicIssue[]>([])
const selectedIssue = ref<PublicIssue | null>(null)
const commentPage = ref(1)
const moreComments = ref(false)
const commentRows = ref<{ body: string; url: string }[]>([])
let lookupGeneration = 0
async function lookup(number?: number, page = 1) {
  const generation = ++lookupGeneration
  searching.value = true; searchError.value = ''
  try {
    const url = number ? `/api/feedback/${number}?page=${page}` : '/api/feedback?' + new URLSearchParams({ search: searchQuery.value })
    const response = await fetch(url)
    const result = await response.json()
    if (generation !== lookupGeneration) return
    if (!response.ok || !result.ok) throw new Error(sfDocsCopy.text('/source_60d09d7455c421056fbb2079'))
    if (number) { const append = page > 1 && selectedIssue.value?.number === number; selectedIssue.value = result.issue; commentRows.value = append ? [...commentRows.value, ...result.comments] : result.comments; commentPage.value = page; moreComments.value = result.hasMore === true }
    else matches.value = result.issues
  } catch (error) { if (generation === lookupGeneration) searchError.value = error instanceof Error ? error.message : sfDocsCopy.text('/source_a8a25eeb73a101c62e2f3abc') }
  finally { if (generation === lookupGeneration) searching.value = false }
}
function chooseNumber() {
  if (!/^[1-9][0-9]{0,8}$/.test(issueInput.value)) { searchError.value = sfDocsCopy.text('/source_0d4939f4bce7bca4e7314156'); return }
  void lookup(Number(issueInput.value))
}
function newIssue() { lookupGeneration++; searching.value = false; selectedIssue.value = null; commentRows.value = [] }

let submissionKey: { signature: string; id: string } | null = null
const submittedNumber = ref<number | null>(null)
const importedDiagnostics = ref(false)
onMounted(() => {
  if (props.type !== 'bug' || !location.hash.startsWith(FAILURE_REPORT_FRAGMENT)) return
  const summary = readFailureHandoff(location.hash)
  // Fragments are local to the browser; remove the handoff from visible history.
  history.replaceState(history.state, '', location.pathname + location.search)
  if (!summary) return
  fields.version = summary.application
  fields.os = summary.platform
  fields.browser = summary.browser
  fields.extra = JSON.stringify(summary, null, 2)
  importedDiagnostics.value = true
})

const attachments = ref<Attachment[]>([])
const fileInput = ref<HTMLInputElement | null>(null)
const honeypot = ref('')
const isDragging = ref(false)
const submitting = ref(false)
const successMessage = ref('')
const errorMessage = ref('')

const typeMeta = computed(() => {
  const metadata: Record<FeedbackType, { label: string; intro: string }> = {
    bug: {
      label: sfDocsCopy.text('/source_c83009d48c4bca290e783b88'),
      intro: sfDocsCopy.text('/source_8ab17745733231f8ddc2b59c'),
    },
    feature: {
      label: sfDocsCopy.text('/source_23a638b4aff04ca690c53b7d'),
      intro: sfDocsCopy.text('/source_f9072597c991f8ae1cea9c90'),
    },
    documentation: {
      label: sfDocsCopy.text('/source_e2c0b92e1e8f24a23fdf8f61'),
      intro: sfDocsCopy.text('/source_a345dddc81cb83d92b5cce6a'),
    },
  }
  return metadata[props.type]
})

const totalAttachmentBytes = computed(() => attachments.value.reduce((total, item) => total + item.file.size, 0))
const attachmentSummary = computed(() => `${attachments.value.length}/${MAX_ATTACHMENTS} ${sfDocsCopy.text('/source_cd5ada3d1797619fd9027e40')} · ${formatBytes(totalAttachmentBytes.value)}/${formatBytes(MAX_TOTAL_BYTES)}`)

function extensionOf(file: File): string {
  return file.name.split('.').pop()?.toLowerCase() ?? ''
}

function kindOf(file: File): FileKind {
  const extension = extensionOf(file)
  if (file.type.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(extension)) return 'image'
  if (file.type.startsWith('video/') || ['mp4', 'webm', 'mov'].includes(extension)) return 'video'
  return 'other'
}

function maxBytesFor(kind: FileKind): number {
  if (kind === 'image') return MAX_IMAGE_BYTES
  if (kind === 'video') return MAX_VIDEO_BYTES
  return MAX_OTHER_BYTES
}

function isAcceptedFile(file: File): boolean {
  const extension = `.${extensionOf(file)}`
  return acceptedMimeTypes.includes(file.type) || acceptedExtensions.includes(extension)
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const unitIndex = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  const value = bytes / 1024 ** unitIndex
  return `${value.toFixed(unitIndex === 0 || value >= 10 ? 0 : 1)} ${units[unitIndex]}`
}

function formatFileKind(kind: FileKind): string {
  if (kind === 'image') return sfDocsCopy.text('/source_a1d81c26fbe314ea724c9dd9')
  if (kind === 'video') return sfDocsCopy.text('/source_a436becb2e1dc0ec28472196')
  return sfDocsCopy.text('/source_5be84a41cfc9f9e5fe7cf692')
}

function fileIcon(kind: FileKind): string {
  if (kind === 'image') return '▧'
  if (kind === 'video') return '▶'
  return '≡'
}

function validateFile(file: File, currentCount: number, currentBytes: number): string | null {
  if (currentCount >= MAX_ATTACHMENTS) return sfDocsCopy.text('/source_eea0e0369298bba69716313e',{p0:`${(MAX_ATTACHMENTS)}`},{p0:`${(MAX_ATTACHMENTS)}`})
  if (!isAcceptedFile(file)) return sfDocsCopy.text('/source_0c0b95130a79c49018eeccc5',{p0:`${(file.name)}`},{p0:`${(file.name)}`})

  const kind = kindOf(file)
  const maxBytes = maxBytesFor(kind)
  if (file.size > maxBytes) {
    return sfDocsCopy.text('/source_efb82b6d544c67ba7d07fc00',{p0:`${(file.name)}`,p1:`${(formatFileKind(kind))}`,p2:`${(formatBytes(maxBytes))}`},{p0:`${(file.name)}`,p2:`${(formatBytes(maxBytes))}`,p1:`${(formatFileKind(kind).toLowerCase())}`})
  }
  if (currentBytes + file.size > MAX_TOTAL_BYTES) {
    return sfDocsCopy.text('/source_5e5809b0a953c11a7d74ace3',{p0:`${(formatBytes(MAX_TOTAL_BYTES))}`},{p0:`${(formatBytes(MAX_TOTAL_BYTES))}`})
  }
  return null
}

function isSameFile(left: File, right: File): boolean {
  return left.name === right.name && left.size === right.size && left.type === right.type
}

function addFiles(files: File[]): void {
  errorMessage.value = ''
  successMessage.value = ''
  const nextAttachments = [...attachments.value]
  let nextBytes = totalAttachmentBytes.value

  for (const file of files) {
    if (nextAttachments.some(({ file: existingFile }) => isSameFile(existingFile, file))) continue

    const error = validateFile(file, nextAttachments.length, nextBytes)
    if (error) {
      errorMessage.value = error
      break
    }
    nextAttachments.push({ file, kind: kindOf(file) })
    nextBytes += file.size
  }

  attachments.value = nextAttachments
}

function openFilePicker(): void {
  fileInput.value?.click()
}

function handleFileInput(event: Event): void {
  const input = event.target as HTMLInputElement
  addFiles(Array.from(input.files ?? []))
  input.value = ''
}

function handleDrop(event: DragEvent): void {
  isDragging.value = false
  addFiles(Array.from(event.dataTransfer?.files ?? []))
}

function handlePaste(event: ClipboardEvent): void {
  const imageItem = Array.from(event.clipboardData?.items ?? []).find((item) => item.kind === 'file' && item.type.startsWith('image/'))
  const sourceFile = imageItem?.getAsFile()
  if (!sourceFile) return

  event.preventDefault()
  const extension = sourceFile.type.split('/')[1]?.replace('jpeg', 'jpg') || 'png'
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').replace('T', '_').replace('Z', '')
  const pastedFile = new File([sourceFile], `screenshot-${timestamp}.${extension}`, { type: sourceFile.type || 'image/png' })
  addFiles([pastedFile])
}

function removeAttachment(index: number): void {
  attachments.value.splice(index, 1)
  errorMessage.value = ''
}

function validationMessage(): string {
  if (!selectedIssue.value && !fields.title.trim()) return sfDocsCopy.text('/source_454af8094b3124c36ec45aa5')
  if (props.type === 'feature' && !fields.problem.trim()) return sfDocsCopy.text('/source_225307055096bada31fef095')
  if (props.type !== 'feature' && !fields.description.trim()) return sfDocsCopy.text('/source_08f5fa4ee33db880b7ee7279')
  return ''
}

function statusMessage(status: number): string {
  if (status === 400) return sfDocsCopy.text('/source_3c5b55384824482e418f3cd9')
  if (status === 413) return sfDocsCopy.text('/source_196a54eb70533e8abe30faad')
  if (status === 429) return sfDocsCopy.text('/source_9289b9fef847b94022e0ff8e')
  if (status === 500 || status === 502) return sfDocsCopy.text('/source_fa5ed7f45ecb0b05b3a7c2a4')
  return sfDocsCopy.text('/source_549a146182ed0d3909eb2934',{p0:`${(status)}`},{p0:`${(status)}`})
}

function serverError(payload: unknown, status: number): string {
  if (payload && typeof payload === 'object' && 'error' in payload && typeof payload.error === 'string' && payload.error.trim()) {
    return payload.error.trim().slice(0, 500)
  }
  return statusMessage(status)
}

function isSuccessfulResponse(payload: unknown): payload is { ok: true; issueNumber?: number | string } {
  return Boolean(payload && typeof payload === 'object' && 'ok' in payload && payload.ok === true)
}

async function submit(): Promise<void> {
  if (submitting.value) return
  errorMessage.value = ''
  successMessage.value = ''

  const validationError = validationMessage()
  if (validationError) {
    errorMessage.value = validationError
    return
  }

  submitting.value = true
  const submittedIssue = selectedIssue.value
  const submittedFields = { ...fields }
  const submittedAttachments = [...attachments.value]
  try {
    const formData = new FormData()
    const payload: Record<string, string> = {
      type: props.type,
      action: submittedIssue ? 'comment' : 'create',
      ...(submittedIssue ? { issueNumber: String(submittedIssue.number) } : {}),
      title: fields.title.trim(),
      description: props.type === 'feature' ? fields.problem.trim() : fields.description.trim(),
      version: fields.version.trim(),
      os: fields.os.trim(),
      browser: fields.browser.trim(),
      module: fields.module.trim(),
      model: fields.model.trim(),
      page: fields.page.trim(),
      contact: fields.contact.trim(),
      problem: fields.problem.trim(),
      steps: fields.steps.trim(),
      expected: fields.expected.trim(),
      actual: fields.actual.trim(),
      solution: fields.solution.trim(),
      correction: fields.correction.trim(),
      extra: props.type === 'feature'
        ? [fields.workaround.trim(), fields.extra.trim()].filter(Boolean).join('\n\n')
        : fields.extra.trim(),
      website: honeypot.value,
    }

    const signature = JSON.stringify([payload, submittedAttachments.map(x => [x.file.name, x.file.size, x.file.lastModified])])
    if (submissionKey?.signature !== signature) submissionKey = { signature, id: crypto.randomUUID() }
    payload.requestId = submissionKey.id
    Object.entries(payload).forEach(([key, value]) => formData.append(key, value))
    submittedAttachments.forEach(({ file }) => formData.append('attachments', file, file.name))

    const response = await fetch('/api/feedback', { method: 'POST', body: formData })
    const result: unknown = await response.json().catch(() => null)
    if (!response.ok || !isSuccessfulResponse(result)) {
      throw new Error(serverError(result, response.status))
    }

    const number = result.issueNumber
    submittedNumber.value = Number.isSafeInteger(Number(number)) && Number(number) > 0 ? Number(number) : null
    submissionKey = null
    if (fields.extra === submittedFields.extra) importedDiagnostics.value = false
    attachments.value = attachments.value.filter(item => !submittedAttachments.includes(item))
    for (const key of Object.keys(submittedFields) as Array<keyof FeedbackFields>) {
      if (fields[key] === submittedFields[key]) fields[key] = ''
    }
    const retainedDraft = Object.values(fields).some(value => value !== '') || attachments.value.length > 0
    const submittedMessage = number === undefined ? sfDocsCopy.text('/source_6bff6cd5b48c9bf72f59807c') : (submittedIssue ? sfDocsCopy.text('/source_9d9052be9819bbf9702825f3',{p0:`${(number)}`},{p0:`${(number)}`}) : sfDocsCopy.text('/source_90b121d63fb80bf8caea4c43',{p0:`${(number)}`},{p0:`${(number)}`}))
    successMessage.value = submittedMessage + (retainedDraft
      ? sfDocsCopy.text('/source_62ee28a9b8637cb839cd9de6')
      : '')
  } catch (error) {
    errorMessage.value = error instanceof Error && error.message ? error.message : sfDocsCopy.text('/source_afda66cbe1b22a5dc47646d8')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <section class="feedback-form-shell" :aria-label="typeMeta.label">
    <p v-if="importedDiagnostics" class="feedback-notice">{{ sfDocsCopy.text('/source_9c28fea8de42bce6f87ef13d') }}</p>
    <section class="feedback-followup" :aria-label="sfDocsCopy.text('/source_4d6294fd89227f783e5721c0')">
      <h2>{{ sfDocsCopy.text('/source_1874cb504a957f79c475b467') }}</h2>
      <p>{{ sfDocsCopy.text('/source_35ffeca6ba625d1b39fb5d05') }}</p>
      <label>{{ sfDocsCopy.text('/source_49e221fc83612e580acddd9b') }} <input v-model="searchQuery" /></label>
      <button type="button" :disabled="searching" @click="lookup()">{{ sfDocsCopy.text('/source_65b61d791ac81445e909d949') }}</button>
      <label>{{ sfDocsCopy.text('/source_98fde7857b09e9ba68d15b15') }} <input v-model="issueInput" inputmode="numeric" /></label>
      <button type="button" :disabled="searching" @click="chooseNumber">{{ sfDocsCopy.text('/source_4aa051943bb8ece4c2c3a712') }}</button>
      <p v-if="searchError" role="alert">{{ searchError }}</p>
      <ul><li v-for="issue in matches" :key="issue.number"><button type="button" @click="lookup(issue.number)">#{{ issue.number }} {{ issue.title }} ({{ issue.state }})</button></li></ul>
      <div v-if="selectedIssue">
        <h3>#{{ selectedIssue.number }} {{ selectedIssue.title }} ({{ selectedIssue.state }})</h3>
        <p style="white-space: pre-wrap; overflow-wrap: anywhere">{{ selectedIssue.body }}</p>
        <details><summary>{{ sfDocsCopy.text('/source_ddd25bd2b48f8029e5b0b1f0') }}</summary><p v-for="(comment, index) in commentRows" :key="index" style="white-space: pre-wrap; overflow-wrap: anywhere">{{ comment.body }}</p></details>
        <button v-if="moreComments" type="button" :disabled="searching" @click="lookup(selectedIssue.number, commentPage + 1)">{{ sfDocsCopy.text('/source_72382d3dba3019f7161b6ada') }}</button>
        <a :href="`https://github.com/yuanbw2025/storyforge/issues/${selectedIssue.number}`" target="_blank" rel="noopener noreferrer">{{ sfDocsCopy.text('/source_108c667192387067cbcc21f8') }}</a>
        <p>{{ sfDocsCopy.text('/source_6488527ff24ab8dae564b280') }}</p>
        <button type="button" @click="newIssue">{{ sfDocsCopy.text('/source_a74b7cfde21334c8742c496e') }}</button>
      </div>
    </section>
    <p class="feedback-form-intro">{{ typeMeta.intro }}</p>

    <div v-if="successMessage" class="feedback-notice feedback-notice--success" role="status" aria-live="polite">
      {{ successMessage }} <a v-if="submittedNumber" :href="`https://github.com/yuanbw2025/storyforge/issues/${submittedNumber}`" target="_blank" rel="noopener noreferrer">{{ sfDocsCopy.text('/source_4a0532d2ed5ba7df0f6229a2') }}</a>
    </div>
    <div v-if="errorMessage" class="feedback-notice feedback-notice--error" role="alert" aria-live="assertive">
      {{ errorMessage }}
    </div>

    <form class="feedback-form" @submit.prevent="submit" @paste="handlePaste">
      <input v-model="honeypot" class="feedback-honeypot" type="text" name="website" autocomplete="off" tabindex="-1" aria-hidden="true" />

      <div class="feedback-field feedback-field--full">
        <label :for="props.type + '-title'">{{ sfDocsCopy.text('/source_2d1fa0952a814b79353f4e49') }} <span class="feedback-required">{{ sfDocsCopy.text('/source_988ff082f8506a0489e6578a') }}</span></label>
        <input :id="props.type + '-title'" v-model="fields.title" type="text" name="title" :required="!selectedIssue" maxlength="160" autocomplete="off" />
      </div>

      <template v-if="props.type === 'bug'">
        <div class="feedback-field feedback-field--full">
          <label :for="props.type + '-description'">{{ sfDocsCopy.text('/source_cbb91f4fddf426cdaf4346af') }} <span class="feedback-required">{{ sfDocsCopy.text('/source_988ff082f8506a0489e6578a') }}</span></label>
          <textarea :id="props.type + '-description'" v-model="fields.description" name="description" required rows="7" :placeholder="sfDocsCopy.text('/source_259226b39de1725e465da1e3')"></textarea>
        </div>
        <div class="feedback-field-grid">
          <div class="feedback-field"><label :for="props.type + '-version'">{{ sfDocsCopy.text('/source_1b292c2106a5fac0a8d1e862') }}</label><input :id="props.type + '-version'" v-model="fields.version" type="text" name="version" /></div>
          <div class="feedback-field"><label :for="props.type + '-os'">{{ sfDocsCopy.text('/source_9b9b51269d15de356573717a') }}</label><input :id="props.type + '-os'" v-model="fields.os" type="text" name="os" /></div>
          <div class="feedback-field"><label :for="props.type + '-browser'">{{ sfDocsCopy.text('/source_653c6fb4cf342acd037e1b5b') }}</label><input :id="props.type + '-browser'" v-model="fields.browser" type="text" name="browser" /></div>
          <div class="feedback-field"><label :for="props.type + '-module'">{{ sfDocsCopy.text('/source_4300b46a3f2b7f408b569645') }}</label><input :id="props.type + '-module'" v-model="fields.module" type="text" name="module" /></div>
          <div class="feedback-field feedback-field--full"><label :for="props.type + '-model'">{{ sfDocsCopy.text('/source_7232ee23ed277087200f4fdb') }}</label><input :id="props.type + '-model'" v-model="fields.model" type="text" name="model" /></div>
        </div>
        <div class="feedback-field feedback-field--full"><label :for="props.type + '-steps'">{{ sfDocsCopy.text('/source_1bf56ce2bc80c66de7a0c89e') }}</label><textarea :id="props.type + '-steps'" v-model="fields.steps" name="steps" rows="5" placeholder="1. …&#10;2. …&#10;3. …"></textarea></div>
        <div class="feedback-field-grid">
          <div class="feedback-field"><label :for="props.type + '-expected'">{{ sfDocsCopy.text('/source_834bf2ae9b7b04e1cd1557a0') }}</label><textarea :id="props.type + '-expected'" v-model="fields.expected" name="expected" rows="4"></textarea></div>
          <div class="feedback-field"><label :for="props.type + '-actual'">{{ sfDocsCopy.text('/source_89e6cbdf5bc4936d95560e37') }}</label><textarea :id="props.type + '-actual'" v-model="fields.actual" name="actual" rows="4"></textarea></div>
        </div>
        <div class="feedback-field-grid">
          <div class="feedback-field"><label :for="props.type + '-extra'">{{ sfDocsCopy.text('/source_ad42fc15e6135bc098b96e8c') }}</label><textarea :id="props.type + '-extra'" v-model="fields.extra" name="extra" rows="4"></textarea></div>
          <div class="feedback-field"><label :for="props.type + '-contact'">{{ sfDocsCopy.text('/source_44d1622880151c7386b4e381') }}</label><input :id="props.type + '-contact'" v-model="fields.contact" type="text" name="contact" autocomplete="email" :placeholder="sfDocsCopy.text('/source_12f2e0555b32fb7e1fef2c68')"></div>
        </div>
      </template>

      <template v-else-if="props.type === 'feature'">
        <div class="feedback-field feedback-field--full">
          <label :for="props.type + '-problem'">{{ sfDocsCopy.text('/source_ab724a5630c5e6bb3cb5be22') }} <span class="feedback-required">{{ sfDocsCopy.text('/source_988ff082f8506a0489e6578a') }}</span></label>
          <textarea :id="props.type + '-problem'" v-model="fields.problem" name="problem" required rows="7" :placeholder="sfDocsCopy.text('/source_aedd416411ad0b06fdec1b0a')"></textarea>
        </div>
        <div class="feedback-field"><label :for="props.type + '-module'">{{ sfDocsCopy.text('/source_4300b46a3f2b7f408b569645') }}</label><input :id="props.type + '-module'" v-model="fields.module" type="text" name="module" /></div>
        <div class="feedback-field feedback-field--full"><label :for="props.type + '-solution'">{{ sfDocsCopy.text('/source_ec6154f16883c82e8cb288cd') }}</label><textarea :id="props.type + '-solution'" v-model="fields.solution" name="solution" rows="5"></textarea></div>
        <div class="feedback-field-grid">
          <div class="feedback-field"><label :for="props.type + '-workaround'">{{ sfDocsCopy.text('/source_5c5d7899863ae39b37a1802a') }}</label><textarea :id="props.type + '-workaround'" v-model="fields.workaround" rows="5"></textarea></div>
          <div class="feedback-field"><label :for="props.type + '-extra'">{{ sfDocsCopy.text('/source_ad42fc15e6135bc098b96e8c') }}</label><textarea :id="props.type + '-extra'" v-model="fields.extra" name="extra" rows="5"></textarea></div>
          <div class="feedback-field"><label :for="props.type + '-contact'">{{ sfDocsCopy.text('/source_44d1622880151c7386b4e381') }}</label><input :id="props.type + '-contact'" v-model="fields.contact" type="text" name="contact" autocomplete="email" :placeholder="sfDocsCopy.text('/source_12f2e0555b32fb7e1fef2c68')"></div>
        </div>
      </template>

      <template v-else>
        <div class="feedback-field feedback-field--full">
          <label :for="props.type + '-description'">{{ sfDocsCopy.text('/source_cbb91f4fddf426cdaf4346af') }} <span class="feedback-required">{{ sfDocsCopy.text('/source_988ff082f8506a0489e6578a') }}</span></label>
          <textarea :id="props.type + '-description'" v-model="fields.description" name="description" required rows="7" :placeholder="sfDocsCopy.text('/source_344a898ad25b1fd9f45fa5e7')"></textarea>
        </div>
        <div class="feedback-field feedback-field--full"><label :for="props.type + '-page'">{{ sfDocsCopy.text('/source_d7ded638299e90944f40f98e') }}</label><input :id="props.type + '-page'" v-model="fields.page" type="text" name="page" :placeholder="sfDocsCopy.text('/source_303741a3b4ad4ef5047291de')"></div>
        <div class="feedback-field feedback-field--full"><label :for="props.type + '-correction'">{{ sfDocsCopy.text('/source_3a22e8a99c0dddac785a65d3') }}</label><textarea :id="props.type + '-correction'" v-model="fields.correction" name="correction" rows="5"></textarea></div>
        <div class="feedback-field-grid">
          <div class="feedback-field"><label :for="props.type + '-extra'">{{ sfDocsCopy.text('/source_ad42fc15e6135bc098b96e8c') }}</label><textarea :id="props.type + '-extra'" v-model="fields.extra" name="extra" rows="4"></textarea></div>
          <div class="feedback-field"><label :for="props.type + '-contact'">{{ sfDocsCopy.text('/source_44d1622880151c7386b4e381') }}</label><input :id="props.type + '-contact'" v-model="fields.contact" type="text" name="contact" autocomplete="email" :placeholder="sfDocsCopy.text('/source_12f2e0555b32fb7e1fef2c68')"></div>
        </div>
      </template>

      <div class="feedback-upload-section">
        <div class="feedback-upload-heading">
          <div>
            <h2>{{ sfDocsCopy.text('/source_302003716eb84e98df889917') }}</h2>
            <p>{{ sfDocsCopy.text('/source_ee418e96f46e1ea9226af6c4') }}</p>
          </div>
          <span>{{ attachmentSummary }}</span>
        </div>
        <div
          class="feedback-dropzone"
          :class="{ 'is-dragging': isDragging }"
          tabindex="0"
          @dragenter.prevent="isDragging = true"
          @dragover.prevent="isDragging = true"
          @dragleave.prevent="isDragging = false"
          @drop.prevent="handleDrop"
          @keydown.enter.prevent="openFilePicker"
          @keydown.space.prevent="openFilePicker"
        >
          <input ref="fileInput" class="feedback-file-input" type="file" multiple :accept="acceptedTypes" @change="handleFileInput" />
          <strong>{{ sfDocsCopy.text('/source_85d2cf3dfc27b3d86b5b30bf') }}</strong>
          <button class="feedback-upload-button" type="button" @click="openFilePicker">{{ sfDocsCopy.text('/source_21ac29a39feebb8ef305ab09') }}</button>
          <p>{{ sfDocsCopy.text('/source_de5a15e4f51f47b904bc690b') }}</p>
          <small>{{ sfDocsCopy.text('/source_5025dc0e8f640b3aaef0bcb6') }}</small>
          <small>{{ sfDocsCopy.text('/source_f826d6638eab94cc7aadeda5') }}</small>
        </div>
        <ul v-if="attachments.length" class="feedback-file-list" :aria-label="sfDocsCopy.text('/source_07a8a2b6d3daf4d321d8ac96')">
          <li v-for="(attachment, index) in attachments" :key="attachment.file.name + attachment.file.size + attachment.file.lastModified" class="feedback-file-item">
            <span class="feedback-file-icon" aria-hidden="true">{{ fileIcon(attachment.kind) }}</span>
            <span class="feedback-file-meta"><strong>{{ attachment.file.name }}</strong><small>{{ formatFileKind(attachment.kind) }} · {{ formatBytes(attachment.file.size) }}</small></span>
            <button type="button" class="feedback-file-remove" :aria-label="sfDocsCopy.text('/source_73ad960f12caaea5d3240d7a',{p0:`${(attachment.file.name)}`},{p0:`${(attachment.file.name)}`})" @click="removeAttachment(index)">{{ sfDocsCopy.text('/source_13aa0e381156415f9285ce5f') }}</button>
          </li>
        </ul>
      </div>

      <div class="feedback-form-actions">
        <button class="feedback-submit-button" type="submit" :disabled="submitting || searching || Boolean(selectedIssue?.locked)">
          {{ submitting ? sfDocsCopy.text('/source_4627e5c3b5dd55b99b8599b0') : selectedIssue ? sfDocsCopy.text('/source_1bee9295e1b50c84df795ecd') : sfDocsCopy.text('/source_b65ff0181bb139f2e67f3ae9') }}
        </button>
        <span>{{ sfDocsCopy.text('/source_7776564aeed9f284494c594a') }}</span>
      </div>
    </form>
  </section>
</template>
