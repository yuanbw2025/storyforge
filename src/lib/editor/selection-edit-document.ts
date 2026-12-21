import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { EditorState, TextSelection, type Transaction } from '@tiptap/pm/state'
import { DOMParser as ProseMirrorDOMParser, Node as ProseMirrorNode } from '@tiptap/pm/model'
import type { SelectionSnapshotV1 } from '../agent/run/selection-edit-durable'
import { htmlToPlainText, plainTextToHtml } from '../utils/html'
import { parseAuthoringHtmlV1, parseAuthoringPmProofV1 } from './authoring-html-blocks'
import { AuthoringRichTextSessionV1 } from './authoring-rich-text-session'
import { describeChapterQuote, findChapterQuoteOffset } from './mounted-chapter-editor'

export type SelectionEditTargetV1 =
  | { kind: 'quote'; text: string; occurrence?: number }
  | { kind: 'editor-range'; from: number; to: number; text: string }
  | { kind: 'chapter' }

type SelectionRange = Pick<SelectionSnapshotV1, 'from' | 'to'>

function textFromRange(doc: ProseMirrorNode, { from, to }: SelectionRange) {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to <= from || to >= doc.content.size
    || !doc.resolve(from).parent.inlineContent || !doc.resolve(to).parent.inlineContent) throw new SfProjectCopyError('/source_8e1f54347147b213a6b2137b', '选择的文字与已保存正文的位置不一致。')
  let containsNonText = false
  doc.nodesBetween(from, to, node => {
    if (node.isAtom && !node.isText && node.type.name !== 'hardBreak') containsNonText = true
  })
  if (containsNonText) throw new SfProjectCopyError('/source_b5b5e5af30f94e359bd97f2a', '选择包含非文字内容，请调整改写范围。')
  return doc.textBetween(from, to, '\n')
}

function requireExactRange(doc: ProseMirrorNode, selection: Omit<SelectionSnapshotV1, 'sourceHtml'>) {
  if (textFromRange(doc, selection) !== selection.text) throw new SfProjectCopyError('/source_8e1f54347147b213a6b2137b', '选择的文字与已保存正文的位置不一致。')
}

export function readSavedSelectionRangeV1(sourceHtml: string, { from, to }: SelectionRange): SelectionSnapshotV1 {
  const doc = new AuthoringRichTextSessionV1(sourceHtml).getDocument()
  return { from, to, text: textFromRange(doc, { from, to }), sourceHtml }
}

/** Matching just the selected text could point at a different occurrence after whitespace normalization. */
export function editorSelectionMatchesSavedChapterV1(sourceHtml: string, projected: ProseMirrorNode | string,
  selection: Omit<SelectionSnapshotV1, 'sourceHtml'>): boolean {
  try {
    const saved = new AuthoringRichTextSessionV1(sourceHtml).getDocument()
    const doc = typeof projected === 'string' ? parseAuthoringPmProofV1(projected) : projected
    const editor = doc.type.schema === saved.type.schema ? doc : ProseMirrorNode.fromJSON(saved.type.schema, doc.toJSON())
    return saved.eq(editor) && textFromRange(saved, selection) === selection.text
  } catch { return false }
}

/** Use the same rich-editor document coordinates for quotes and explicit ranges. */
export function resolveSelectionEditTargetV1(sourceHtml: string, target: SelectionEditTargetV1): SelectionSnapshotV1 {
  if (target.kind === 'chapter') {
    const doc = parseAuthoringPmProofV1(sourceHtml)
    const from = TextSelection.atStart(doc).from, to = TextSelection.atEnd(doc).to
    const text = htmlToPlainText(sourceHtml)
    if (!text.trim() || to <= from) throw new SfProjectCopyError("/source_577fc5012e1bffaec0cb7c89", '当前章节正文为空。')
    return { from, to, text, sourceHtml }
  }
  const doc = new AuthoringRichTextSessionV1(sourceHtml).getDocument()
  if (target.kind === 'editor-range') {
    requireExactRange(doc, target)
    return { from: target.from, to: target.to, text: target.text, sourceHtml }
  }
  if (!target.text) throw new SfProjectCopyError('/source_662c09d4f8bd3063b35f2743', '请选择需要改写的原文。')
  const { from, to } = findRichEditorQuoteRangeV1(doc, target)
  return { from, to, text: target.text, sourceHtml }
}

export function findRichEditorQuoteRangeV1(doc: ProseMirrorNode, target: { text: string; occurrence?: number }) {
  let plain = ''
  let prior: ProseMirrorNode | null = null
  const positions: Array<number | null> = []
  doc.descendants((node, position, parent) => {
    if (!node.isText || !node.text) return
    if (prior && parent !== prior) {
      plain += '\n'
      positions.push(null)
    }
    prior = parent
    plain += node.text
    for (let offset = 0; offset < node.text.length; offset++) positions.push(position + offset)
  })
  const index = findChapterQuoteOffset(plain, target.text, target.occurrence, index => {
    const from = positions[index], end = positions[index + target.text.length - 1]
    return from != null && end != null && doc.textBetween(from, end + 1, '\n') === target.text
  })
  if (index === null) throw new SfProjectCopyError('/source_3dc5cab701179158771fb75d', '按原文精确选择一处文字，重复引用需指定次序或编辑器位置。')
  const match = { from: positions[index]!, to: positions[index + target.text.length - 1]! + 1 }
  requireExactRange(doc, { ...match, text: target.text })
  return { ...match, quote: describeChapterQuote(plain, index, target.text) }
}

export function replaceEditorRangeTextV1(transaction: Transaction, selection: Omit<SelectionSnapshotV1, 'sourceHtml'>, text: string): Transaction {
  const { doc } = transaction
  requireExactRange(doc, selection)
  if (/\r|\n/.test(text)) {
    const literal = parseAuthoringHtmlV1(plainTextToHtml(text)).dom
    return transaction.replaceRange(selection.from, selection.to, ProseMirrorDOMParser.fromSchema(doc.type.schema).parseSlice(literal))
  }
  return transaction.insertText(text, selection.from, selection.to)
}

/** Preview a literal replacement in the native rich-text transaction while preserving other blocks. */
export function previewSelectionEditReplacementV1(selection: SelectionSnapshotV1, text: string, wholeChapter = false): string {
  if (wholeChapter) {
    const current = resolveSelectionEditTargetV1(selection.sourceHtml, { kind: 'chapter' })
    if (current.from !== selection.from || current.to !== selection.to || current.text !== selection.text) throw new SfProjectCopyError('/source_eed8d22de6491667c2d5114e', '整章改写的原稿或范围已变化。')
    return plainTextToHtml(text)
  }
  const editor = new AuthoringRichTextSessionV1(selection.sourceHtml)
  const transaction = replaceEditorRangeTextV1(EditorState.create({ doc: editor.getDocument() }).tr, selection, text)
  return editor.applyTransaction(transaction)?.html ?? selection.sourceHtml
}
