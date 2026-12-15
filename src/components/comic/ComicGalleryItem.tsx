import type { ReactNode } from 'react'
import { useTranslation } from '../../i18n'
import { comicUiTextV1 } from '../../i18n/comic-ui-text'
import { ProjectCopyMessage } from '../../i18n/project-copy-react'
import type { ComicMediaAsset } from '../../lib/types'

interface Props {
  asset: Pick<ComicMediaAsset, 'stableKey' | 'origin'> & {
    quality: Pick<ComicMediaAsset['quality'], 'width' | 'height'>
  }
  selectedKey: string | null
  preview: ReactNode
  children: ReactNode
}

export default function ComicGalleryItem({ asset, selectedKey, preview, children }: Props) {
  const { lang } = useTranslation()
  const selected = selectedKey === asset.stableKey
  return <article className={selected ? 'selected' : ''}>
    {preview}
    {selected && <span className="comic-selected"><ProjectCopyMessage id="/source_207bcdeeecf9afa63e37a280" /></span>}
    <small>{comicUiTextV1(lang, asset.origin === 'generated' ? 'assetGenerated' : 'assetUploaded')} · {asset.quality.width}×{asset.quality.height}</small>
    <footer>{children}</footer>
  </article>
}
