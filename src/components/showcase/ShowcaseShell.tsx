import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import './showcase.css'

export default function ShowcaseShell({ children }: { children: ReactNode }) {
  const sfProjectCopy = useSfProjectCopy()

  const [details, setDetails] = useState(false)
  return <div className="showcase-shell">
    <header className="showcase-bar" aria-label={sfProjectCopy.text("/source_bd7a63f3f4b1b2409f161e26")}>
      <a href="/"><SfProjectMessage id="/source_e35286a42963655b73653846" /></a><strong><SfProjectMessage id="/source_8e17853acbead5c059183b8f" /></strong>
      <span className="showcase-hint"><SfProjectMessage id="/source_6746ca700ee5a3d59bbf3f7b" /></span>
      <nav><Link to="/home/examples"><SfProjectMessage2 id="/source_26690cb0b538f637fd4cf41d" /></Link><a href="/workshop"><SfProjectMessage2 id="/source_7e3cbdf5cd3e5879d54aad36" /></a><button onClick={() => setDetails(!details)} aria-expanded={details}><SfProjectMessage id="/source_e6d3a3afebc9b9d945016ad7" /></button><a className="showcase-download" href="https://github.com/yuanbw2025/storyforge" target="_blank" rel="noreferrer"><SfProjectMessage id="/source_705466c3450eecbaaa3f411a" /></a></nav>
    </header>
    {details && <section className="showcase-explanation"><h2><SfProjectMessage id="/source_047a8083c54d165347719d1e" /></h2><p><SfProjectMessage id="/source_7aa35e38a23ef9fb3f81e0ff" /></p><p><SfProjectMessage id="/source_be6fdbc2832f534318a4bf51" /></p><button onClick={() => setDetails(false)}><SfProjectMessage id="/source_0baf07bca4e63587478eec54" /></button></section>}
    <div className="showcase-app">{children}</div>
    <footer className="showcase-footer"><span><SfProjectMessage id="/source_a2d6423cd892a459cf582573" /></span><a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer"><SfProjectMessage id="/source_1da602ed58bf8051826d43e3" /></a><a href="https://beian.mps.gov.cn/#/query/webSearch?code=11011502040776" target="_blank" rel="noreferrer"><SfProjectMessage id="/source_34746bde1fdb0231ad3a1f5b" /></a><a href="/privacy"><SfProjectMessage id="/source_d51db0e607273cd97235db9c" /></a></footer>
  </div>
}
