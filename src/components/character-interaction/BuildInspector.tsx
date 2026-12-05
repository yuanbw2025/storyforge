import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {useTranslation as useSfHelperLocale} from "../../i18n"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useEffect, useState } from 'react';
import type { WorkspaceScope, ProductRuntimePackageV1 } from '../../lib/types';
import { readProductProductionDetailsV1 } from '../../lib/product-production/service';
import { verifyProductRuntimeSource } from '../../lib/product-production/preview-source';
import BuildMediaInspector from './BuildMediaInspector';
export default function BuildInspector({ scope, productionId, page, onProduction }: {
    scope: WorkspaceScope | null;
    productionId: number | null;
    page: string;
    onProduction: () => void;
}) {
  useSfHelperLocale()

    const [refresh, setRefresh] = useState(0);
    const identity = JSON.stringify({scope, productionId, refresh});
    const [loaded, setLoaded] = useState<{identity: string; pkg: ProductRuntimePackageV1 | null; buildId: number | null; previewHash: string; error: string}>({identity: '', pkg: null, buildId: null, previewHash: '', error: ''});
    const current = loaded.identity === identity ? loaded : null;
    const pkg = current?.pkg ?? null, error = current?.error ?? '', loading = !!scope && !!productionId && !current;
    useEffect(() => {
        if (!scope || !productionId) return;
        let active = true;
        void (async () => {
            const details = await readProductProductionDetailsV1(scope, productionId, ['character-interaction']);
            if (!active) return;
            const build = details.build;
            if (!build?.previewManifestJson || !build.previewHash) {
                setLoaded({identity, pkg: null, buildId: null, previewHash: '', error: ''});
                return;
            }
            const resolved = await verifyProductRuntimeSource({scope, source: {kind: 'build', productBuildId: build.id!, expectedPreviewHash: build.previewHash}});
            if (resolved.runtimePackage.version !== 1 || resolved.runtimePackage.productType !== 'character-interaction') {
                throw new SfProjectCopyError("/source_c51de580fe7ea970ab08058e", '当前版本不属于角色聊天作品。');
            }
            if (active) setLoaded({identity, pkg: resolved.runtimePackage, buildId: build.id!, previewHash: build.previewHash, error: ''});
        })().catch(cause => {if (active) setLoaded({identity, pkg: null, buildId: null, previewHash: '', error: String(cause)});});
        return () => {active = false;};
    }, [identity]); // eslint-disable-line react-hooks/exhaustive-deps -- identity freezes the selected scope and production
    return <section className="lf-paper"><h3>{page === 'characters' ? <SfProjectMessage3 id="/source_de920bd85d0e7e509233feae" /> : page === 'scenes' ? <SfProjectMessage3 id="/source_2826ec6ed4b952261e06446e" /> : <SfProjectMessage3 id="/source_ce6a46b1f5b4b48ff592755e" />}</h3>{error && <p role="alert">{error}</p>}{loading ? <p><SfProjectMessage id="/source_c79f85ec594447846708f241" /></p> : !pkg ? <><p><SfProjectMessage id="/source_db6fa1b133cf5ef6573ddfa9" /></p><button className="lf-action" onClick={onProduction}><SfProjectMessage id="/source_6fbd70faabe0aa366f426c38" /></button></> : page === 'characters' ? <>{pkg.interaction?.profiles.map(c => <article key={c.participantKey}><h4>{c.name} · {c.roleLabel}</h4><p>{c.voiceRules}</p><p><SfProjectMessage id="/source_76f9cab0a42fbd8aa4d7dff7" params={{p0: (c.characterKey)}} /></p>{c.initialKnowledge.map(k => <details key={k.key}><summary>{k.visibility === 'private' ? <SfProjectMessage2 id="/source_8653d5920992b1249320e4dd" /> : <SfProjectMessage2 id="/source_61777ffe161ee4c27cb40397" />}</summary><p>{k.content}</p></details>)}<p>{c.relationshipDimensions.map(d => `${d.label}：${d.initial}`).join(' · ')}</p></article>)}</> : page === 'scenes' ? <>{pkg.interaction?.sceneTemplates.map(s => <article key={s.sceneKey}><h4>{s.title}</h4><p>{s.location} · {s.timeLabel}</p><p>{s.purpose}</p><p><SfProjectMessage id="/source_f50daec33d211c0233f0109c" params={{p0: (s.participantKeys.map(k => pkg.interaction?.profiles.find(p => p.participantKey === k)?.name ?? k).join('、'))}} /></p><p><SfProjectMessage4 id="/source_571a00636be01e7562704040" params={{p0: (s.goals.join('；'))}} /></p><p><SfProjectMessage id="/source_73d8cc604b5f194a2f686704" params={{p0: (s.endingConditions.join('；') || getSfHelperCopy().text("/source_ed165c860e9d01acfc48c5e0"))}} /></p><p><SfProjectMessage id="/source_606b85e349482fffd13b8deb" params={{p0: (s.maxTurns), p1: (s.directorBudget)}} /></p>{s.relationshipRules.map(r => <p key={r.ruleKey}>{r.label}：{r.reason}</p>)}</article>)}</> : <BuildMediaInspector key={`${identity}:${current!.previewHash}`} scope={scope!} buildId={current!.buildId!} previewHash={current!.previewHash} pkg={pkg}/>}{scope && productionId && <button type="button" className="lf-action" disabled={loading} onClick={() => setRefresh(value => value + 1)}><SfProjectMessage id="/source_3397199884cf563879044e26" /></button>}</section>;
}
