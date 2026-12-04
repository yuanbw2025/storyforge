import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import BrandIcon from '../shared/BrandIcon'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Menu } from 'lucide-react'
import { useProductNavigation } from './product-navigation'
import '../longform/longform.css'
import './product-frame.css'

/** Shared application frame for cross-product tools and development-only players. */
export default function ProductFrame({ product, title, page, navigation, productPath, navigationLabel, className = '', children }: {
  product: string; title: string; page: string;
  navigation: readonly { label: string; path: string; active?: boolean }[];
  productPath?: string; navigationLabel?: string; className?: string;
  children: ReactNode;
}) {
  const { navigation: productNavigation, t: navigationText } = useProductNavigation()
  const [menu, setMenu] = useState(false)
  return <div className={`longform-app product-frame ${className} ${menu ? 'product-frame-menu-open' : ''}`}>
    <header className="lf-top"><Link className="lf-brand" to="/" aria-label={navigationText('nav.returnHome')}><BrandIcon/><span><strong>StoryForge</strong><small>{navigationText('nav.brandTagline')}</small></span></Link><nav aria-label={navigationText('nav.productNavigation')}>{productNavigation.map(item => <Link key={item.id} to={item.id === product && productPath ? productPath : item.path} aria-current={item.id === product ? 'page' : undefined}>{item.label}</Link>)}</nav></header>
    <aside className="lf-sidebar"><small><SfProjectMessage id="/source_8dcaadad197cad34d353c699" /></small><h1>{title}</h1><nav aria-label={navigationLabel ?? navigationText('nav.pageNavigation', { title })}>{navigation.map(item => <Link key={item.path} to={item.path} aria-current={item.active ? 'page' : undefined} onClick={() => setMenu(false)}>{item.label}</Link>)}</nav></aside>
    <main className="lf-main"><header className="lf-heading"><button className="product-frame-menu lf-action" aria-expanded={menu} onClick={() => setMenu(!menu)}><Menu size={18}/>{navigationText('nav.pageMenu')}</button><small>{title} › {page}</small><h2>{page}</h2></header><div className="product-frame-content">{children}</div></main>
  </div>
}
