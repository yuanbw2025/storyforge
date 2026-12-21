import type { LangCode } from '../../i18n/catalog'
import type { ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { TextOpenWorldFeedbackReceiptV1 } from '../types'

type Text = string | ProjectCopyFragment
type View = TextOpenWorldFeedbackReceiptV1['presentation']
const values = new WeakMap<View, { headline: Text; details: Text[] }>()

// Attach the message origins only to the verified view. Unknown/copied views
// and modified fields retain their own bytes, even if they resemble UI text.
export function feedbackPresentation(headline: Text, details: Text[], mayNarrateSuccess: boolean): View {
  const view = { headline: String(headline), details: details.map(String), mayNarrateSuccess }
  values.set(view, { headline, details })
  return view
}

export function transferFeedbackPresentation(source: View, target: View) {
  const original = values.get(source)
  if (original) values.set(target, original)
}

export function renderFeedbackPresentation(view: View, locale?: LangCode): View {
  const messages = values.get(view)
  if (!messages || !locale) return view
  function render(text: Text | undefined, fallback: string) {
    return text && typeof text !== 'string' && String(text) === fallback && locale
      ? text.formatNative(locale) : fallback
  }
  return {
    ...view,
    headline: render(messages.headline, view.headline),
    details: view.details.map((value, i) => render(messages.details[i], value)),
  }
}
