import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import {useState, type ReactNode} from 'react'
import type {ChatImageView, ChatMediaView} from './useChatMedia'

export function ChatImage({image, className, fallback = null}: {image?: ChatImageView | null; className?: string; fallback?: ReactNode}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  return image && failedUrl !== image.url ? <img src={image.url} alt={image.alt} className={className} loading="lazy" onError={() => setFailedUrl(image.url)} /> : fallback
}

export default function ChatMedia({media, open, panelId, onToggle}: {media: ChatMediaView; open: boolean; panelId: string; onToggle: () => void}) {
  if (!media.background && !media.portraits.length && !media.missing && !media.runtime) return null
  return <button type="button" className="chat-media-toggle" data-testid="chat-media-details" aria-expanded={open} aria-controls={panelId} onClick={onToggle}>{media.runtime?.running ? <SfProjectMessage2 id="/source_89835f12fc7da85aeb554ece" /> : <SfProjectMessage2 id="/source_aa1678309f7b0feb877d8544" />}</button>
}

export function ChatMediaGallery({media, id}: {media: ChatMediaView; id: string}) {
  const sfProjectCopy = useSfProjectCopy()

  return <div id={id} className="chat-media-gallery" aria-label={sfProjectCopy.text("/source_434710fe06c4e5f902de5370")}>
      {media.runtime && <div className="col-span-full space-y-2" aria-live="polite">
        <p><SfProjectMessage id="/source_edab386d658129477d9e7804" params={{p0: (media.runtime.running ? getSfHelperCopy().text("/source_28a936f95564456490a9ac31") : media.runtime.paused ? getSfHelperCopy().text("/source_c951cd016ac605fb823c0e84") : getSfHelperCopy().text("/source_babf064b7f7a1ed7f8dd6859")), p1: (media.runtime.count)}} /></p>
        {media.runtime.issue && <p role="status">{media.runtime.issue}</p>}
        <button className="lf-action" type="button" onClick={media.runtime.toggle}>{media.runtime.paused ? <SfProjectMessage2 id="/source_2f1e07dd418638774e77d2ea" /> : <SfProjectMessage2 id="/source_4539316eedae67660f5a7535" />}</button>{' '}
        <button className="lf-action" type="button" disabled={media.runtime.running} onClick={media.runtime.update}><SfProjectMessage id="/source_346d8ad4385a7a02fe9e8974" /></button>
        {media.runtime.retry && <><span> </span><button className="lf-action" type="button" disabled={media.runtime.running} onClick={media.runtime.retry}><SfProjectMessage id="/source_e266b0c74a1aac7c5137da81" /></button><p><SfProjectMessage id="/source_a573c00399fce0de3070aee9" /></p></>}
      </div>}
      {media.background && <ChatImage image={media.background} className="chat-scene-picture" />}
      <div className="chat-portraits">{media.portraits.map(person => <figure key={person.participantKey}>
        <ChatImage image={person} className="chat-portrait" /><figcaption>{person.name}</figcaption>
      </figure>)}</div>
      {media.illustration && <figure className="col-span-full"><ChatImage image={media.illustration} className="chat-scene-picture"/><figcaption>{media.illustration.alt}</figcaption></figure>}
      {media.missing > 0 && <p><SfProjectMessage id="/source_f0591aae577f3b060ace0042" /></p>}
    </div>
}
