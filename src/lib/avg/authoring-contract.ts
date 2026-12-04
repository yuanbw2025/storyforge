import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
/** AVG S2 author-owned settings. Frozen into the shared Brief, never into the source world. */
export interface AvgAuthoringSettingsV1 {
  version: 1;
  playerRole: string;
  openingSituation: string;
  experience: string;
  aspectRatio: "16:9" | "4:3";
  targetPlayMinutes: number;
  targetEndingCount: number;
  routes: string;
  variables: string;
  endings: string;
  choiceBoundaries: string;
  visualLevel: "none" | "key-scenes";
  audioLevel: "none" | "music-sfx";
  qualityProfile: "prototype" | "internal" | "commercial-candidate";
}
export const DEFAULT_AVG_SETTINGS: AvgAuthoringSettingsV1 = {
  version: 1,
  playerRole: "",
  openingSituation: "",
  experience: "",
  aspectRatio: "16:9",
  targetPlayMinutes: 30,
  targetEndingCount: 2,
  routes: "",
  variables: "",
  endings: "",
  choiceBoundaries: "",
  visualLevel: "key-scenes",
  audioLevel: "none",
  qualityProfile: "prototype",
};
export function parseAvgAuthoringSettingsV1(
  value: unknown,
): AvgAuthoringSettingsV1 {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new SfProjectCopyError("/source_579b85e3e71605abfe98cc17", "AVG 方案必须是对象");
  const row = value as Record<string, unknown>;
  if (
    Object.keys(row).length !== Object.keys(DEFAULT_AVG_SETTINGS).length ||
    Object.keys(row).some((key) => !(key in DEFAULT_AVG_SETTINGS))
  )
    throw new SfProjectCopyError("/source_64fc79b53ca991ee591829b5", "AVG 方案字段不完整或含未知字段");
  if (row.version !== 1) throw new SfProjectCopyError("/source_c0e82170e3d1eefd3f5cedbf", "AVG 方案版本不支持");
  for (const key of [
    "playerRole",
    "openingSituation",
    "experience",
    "routes",
    "variables",
    "endings",
    "choiceBoundaries",
  ]) {
    if (typeof row[key] !== "string")
      throw ((sfErrorP03) => new SfProjectCopyError("/source_77185f9d41d32580a04b43cc", `AVG ${sfErrorP03} 最多 5000 字符`, {p0: sfErrorP03}))(`${(key)}`);
  }
  for (const [key, values] of Object.entries({
    aspectRatio: ["16:9", "4:3"],
    visualLevel: ["none", "key-scenes"],
    audioLevel: ["none", "music-sfx"],
    qualityProfile: ["prototype", "internal", "commercial-candidate"],
  })) {
    if (!values.includes(row[key] as string))
      throw ((sfErrorP02) => new SfProjectCopyError("/source_3a791f57eed11488513bf6b5", `AVG ${sfErrorP02} 无效`, {p0: sfErrorP02}))(`${(key)}`);
  }
  for (const [key, max] of [
    ["targetPlayMinutes", 900],
    ["targetEndingCount", 8],
  ] as const) {
    if (
      !Number.isInteger(row[key]) ||
      Number(row[key]) < 1 ||
      Number(row[key]) > max
    )
      throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_971fbb5cc06e8f5976078524", `AVG ${sfErrorP0} 必须为 1～${sfErrorP1} 的整数`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(key)}`, `${(max)}`);
  }
  return structuredClone(value) as AvgAuthoringSettingsV1;
}
export interface AvgAuthoringDraftV1 {
  id?: number;
  projectId: number;
  worldId: number;
  workId: number;
  revision: number;
  settingsJson: string;
  /** A world-owned immutable local cache; no mutable world canon is copied. */
  worldReleaseId: number | null;
  sourcePurpose?: import('../world-engine/source-purpose-contract').WorldSourcePurposeProofV1;
  productionId: number | null;
  editorJson?: string;
  editorPreviewHash?: string;
  conversationJson: string;
  createdAt: number;
  updatedAt: number;
}

export interface AvgDraftMediaV1 {
  id?: number;
  projectId: number;
  worldId: number;
  workId: number;
  blobObjectId: number;
  assetJson: string;
  createdAt: number;
}
