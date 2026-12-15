import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { db } from '../db/schema';
import { assertRecordInScope, resolveScope } from '../workspace/scope';
import type { WorkspaceScope } from '../types';
import { verifyProductBuildPreviewManifest } from '../product-production/preview-manifest';
import { parseProductProductionBriefV3 } from '../product-production/contracts';
import { hashProductProductionValueV2 } from '../product-production/hash';
import { scanProductBuildMediaRuntimeV1 } from '../product-production/media-runtime-scan';
import { recordProductMediaRuntimeMeasurementV1, type ProductPlaythroughBrowserEnvironmentV1,
    type ProductQualityGateCommitAuthorityV1 } from '../product-production/quality-receipts';
import { avgRuntimeStage } from './executable-module';
import { classifyAvgAuthorPrototypeBriefV1 } from './prototype-contract';
import { assertAvgPrototypeBuildWriteEnabledV1 } from './prototype-write-guard';

export function readAvgPrototypeBrowserEnvironmentV1(): ProductPlaythroughBrowserEnvironmentV1 {
    return { browserName: 'browser', browserVersion: navigator.userAgent, platform: navigator.platform || 'unknown',
        viewport: { width: Math.max(1, innerWidth), height: Math.max(1, innerHeight) } };
}
/** Full immutable catalog validation is separate from the player's lazy scene
 * window. Keep at most two assets alive, but sign only the complete result. */
export async function scanAvgPrototypeMediaV1(input: {
    scope: WorkspaceScope;
    buildId: number;
    expectedPreviewHash: string;
    environment: ProductPlaythroughBrowserEnvironmentV1;
    signal: AbortSignal;
    onProgress?: (completed: number, total: number) => void;
}, authority?: ProductQualityGateCommitAuthorityV1) {
    const scope = await resolveScope({ scope: input.scope }), build = await db.productBuilds.get(input.buildId);
    if (!build || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })
        || !['preview-ready', 'release-ready'].includes(build.status) || build.previewHash !== input.expectedPreviewHash)
        throw new SfProjectCopyError("/source_e59b1032fb0a34efcdf45be8", '[avg] 媒资验收的预览已变化，请刷新');
    const row = await db.productProductionBriefs.where('[productionId+revision]').equals([build.productionId, build.briefRevision]).first();
    if (!row || !await assertRecordInScope(scope, 'productProductionBriefs', row, { owner: 'work' }) || row.status !== 'authorized' || row.briefHash !== build.briefHash)
        throw new SfProjectCopyError("/source_43edb58cb17ba36ba6588ab5", '[avg] 仅允许核验已授权的作者原型');
    const brief = parseProductProductionBriefV3(row.briefJson);
    if (await hashProductProductionValueV2(brief) !== build.briefHash) throw new SfProjectCopyError("/source_e04f9203268e86746d882ddb", '[avg] 原型方案字节与冻结版本不一致');
    const prototypeKind = classifyAvgAuthorPrototypeBriefV1(brief);
    if (!prototypeKind) throw new SfProjectCopyError("/source_43edb58cb17ba36ba6588ab5", '[avg] 仅允许核验已授权的作者原型');
    await assertAvgPrototypeBuildWriteEnabledV1(scope, build.id!, brief);
    const preview = await verifyProductBuildPreviewManifest(build.previewManifestJson);
    if (preview.version !== 2 || preview.previewHash !== build.previewHash || preview.packageHash !== build.packageHash)
        throw new SfProjectCopyError("/source_fe8e43f988819c88f855a228", '[avg] 原生预览来源不闭合');
    if (!avgRuntimeStage(preview.runtimePackage)) throw new SfProjectCopyError("/source_86e4e11d03dcf407f25e9876", '[avg] 此预览没有已登记的原生舞台');
    const measurement = await scanProductBuildMediaRuntimeV1({ ...input, scope, productBuildId: build.id!, preview });
    if (!measurement) return null;
    return recordProductMediaRuntimeMeasurementV1({ scope, productBuildId: build.id!, measurement, signal: input.signal }, authority);
}
