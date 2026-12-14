import { getLang, useTranslation } from '../../i18n'
import { formatProjectCopyText, ProjectCopyText as SfCampaignCopyText } from '../../i18n/project-copy-value'
import { useProjectCopy as useSfDisplayCopy3 } from "../../i18n/project-copy-react"
import {getProjectCopy as getSfInitialCopy} from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage5 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy2 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useState } from "react";
import {
  BookOpenText,
  CheckCircle2,
  Dices,
  Eye,
  EyeOff,
  GitBranch,
  Loader2,
  MapPinned,
  Monitor,
  PauseCircle,
  Pencil,
  PlayCircle,
  RotateCcw,
  Save,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
  X,
} from "lucide-react";
import { db } from "../../lib/db/schema";
import { verifyProductRuntimeSource } from "../../lib/product-production/preview-source";
import { verifyProductReleaseManifestV1 } from "../../lib/product-production/runtime-package";
import {
  activateTtrpgCampaignSupplementV2,
  completeTtrpgSessionZero,
  completeTtrpgCampaignSessionV2,
  changeTtrpgCampaignRosterV2,
  changeTtrpgSafetyStatus,
  commitTtrpgDeterministicFallbackV1,
  commitTtrpgEffectPlanV2,
  commitTtrpgHumanGmNarrationV1,
  commitTtrpgIntentDispositionV2,
  commitTtrpgItemCommandV2,
  completeTtrpgRestV2,
  completeTtrpgCampaignEnding,
  advanceTtrpgCharacterV1,
  customizeTtrpgPlayerCharacterV1,
  discoverTtrpgClue,
  openTtrpgCampaignScene,
  readProductRuntimeStateVersion,
  recordTtrpgHumanResponseV2,
  recordTtrpgVersionTransitionV2,
  recordTtrpgWorldEvolutionV2,
  startTtrpgCampaignSessionV2,
  submitTtrpgActionIntentV2,
  updateTtrpgTabletopV1,
  type TtrpgTabletopOperationV1,
} from "../../lib/ttrpg/runtime-api";
import { parseTtrpgCampaignContentV1 } from "../../lib/ttrpg/campaign";
import {
  createTtrpgContinuationFromPlanV2,
  previewTtrpgContinuationV2,
} from "../../lib/ttrpg/continuity";
import type { TtrpgContinuationPlanV2 } from "../../lib/ttrpg/continuity-state";
import {
  adoptTtrpgGmNarrationCandidateV1,
  generateTtrpgGmNarrationCandidateV1,
  rejectTtrpgGmNarrationCandidateV1,
  type TtrpgGmNarrationCandidateV1,
} from "../../lib/ttrpg/gm-harness";
import type { TtrpgGmActorActionCandidateV1 } from "../../lib/ttrpg/gm-actor-harness";
import {
  adoptTtrpgPlayerActionCandidateV1,
  rejectTtrpgPlayerActionCandidateV1,
  type TtrpgPlayerActionCandidateV1,
} from "../../lib/ttrpg/player-harness";
import type { TtrpgItemCommandV2 } from "../../lib/ttrpg/item-ledger";
import { runTtrpgAiPlayerCycleV1 } from "../../lib/ttrpg/player-coordinator";
import {
  parseRulePackV1,
  ruleCheckDefaultDifficultyV2,
  ruleCheckDifficultyOptionsV2,
} from "../../lib/ttrpg/rule-pack";
import {
  configureTtrpgSessionParticipantV2,
  readTtrpgSessionParticipantsV2,
} from "../../lib/ttrpg/participants";
import {
  createTtrpgAutomaticSessionRecapsV2,
  createTtrpgViewerProjectionV1,
  type TtrpgViewerProjectionV1,
  type TtrpgViewerRoleV1,
} from "../../lib/ttrpg/viewer-projection";
import { resolveRequestConfig } from "../../lib/ai/client";
import { isAIConfigReady } from "../../lib/ai/config-readiness";
import { useAIConfigStore } from "../../stores/ai-config";
import { useProjectStore } from "../../stores/project";
import TtrpgOnlineRoomPanel from "./TtrpgOnlineRoomPanel";
import type { OnlineRoomJoinHandoffV1 } from "../../lib/online/http-transport";
import {
  currentAiGmBetaGatePassedV1,
  currentProductPlatformEnvironmentV1,
  productPlatformCapabilityViewV1,
} from "../../lib/product-platform/capability-status";
import type {
  ProductRelease,
  ProductRuntimePackageV1,
  ProductRuntimeSourceV1,
  RulePackV1,
  ProductRuntimeCheckpoint,
  ProductRuntimeState,
  ProductRuntimeSession,
  TtrpgCampaignContentV1,
  TtrpgCharacterSheetV2,
  TtrpgEffectAudienceV2,
  TtrpgEffectPlanV2,
  TtrpgEffectPrimitiveV2,
  TtrpgSessionParticipantRecordV2,
  WorkspaceScope,
} from "../../lib/types";
import TtrpgTabletopSurface from "./TtrpgTabletopSurface";
import TtrpgSessionRecap from "./TtrpgSessionRecap";
import TtrpgRuntimeMediaPanel from "./TtrpgRuntimeMediaPanel";

type PlayerMode = "player" | "gm";








interface FrozenCampaignView {
  runtimePackage: ProductRuntimePackageV1;
  source: ProductRuntimeSourceV1;
  /** Online rooms may only bind an immutable published ProductRelease. */
  onlineReleaseHash: string | null;
  rulePack: RulePackV1;
  campaign: TtrpgCampaignContentV1;
}

function commandId(
  kind: string,
  sessionId: number,
  sequence: number,
  key = "",
): string {
  return `ttrpg-ui:${kind}:${sessionId}:${sequence}${key ? `:${key}` : ""}`;
}

function numberAttribute(
  state: ProductRuntimeState,
  entityKey: string,
  key: string,
): number | null {
  const value = state.entities[entityKey]?.attributes[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function TabletopBoard(props: {
  tabletop: NonNullable<TtrpgViewerProjectionV1["tabletop"]>;
  state: ProductRuntimeState;
  mode: TtrpgViewerRoleV1;
  actorKey: string | null;
  selectedTokenKey: string;
  disabled: boolean;
  onSelect: (tokenKey: string) => void;
  onOperation: (operation: TtrpgTabletopOperationV1) => Promise<void>;
}) {
  return (
    <TtrpgTabletopSurface
      tabletop={props.tabletop}
      viewerRole={props.mode}
      viewerActorKey={props.actorKey}
      selectedTokenKey={props.selectedTokenKey}
      disabled={props.disabled}
      resolveEntityName={(entityKey) =>
        props.state.entities[entityKey]?.name ?? entityKey
      }
      onSelectToken={props.onSelect}
      onMoveToken={({ tokenKey, x, y }) =>
        props.onOperation({ kind: "move-token", tokenKey, x, y })
      }
      onSetFog={({ fogKey, revealed }) =>
        props.onOperation({ kind: "set-fog", fogKey, revealed })
      }
      onSetLayer={({ layerKey, visible }) =>
        props.onOperation({ kind: "set-layer", layerKey, visible })
      }
    />
  );
}

export default function TtrpgCampaignGuide(props: {
  panel?: "inventory" | "tabletop" | "room" | "history";
  session: ProductRuntimeSession;
  state: ProductRuntimeState;
  workspaceScope?: WorkspaceScope;
  checkpoints: ProductRuntimeCheckpoint[];
  onCheckpoint: (name: string) => Promise<void>;
  onBranch: (title: string) => Promise<number>;
  onRestoreCheckpoint: (checkpointId: number) => Promise<number>;
  onChanged: () => Promise<void>;
  initialOnlineHandoff?: OnlineRoomJoinHandoffV1 | null;
  onOnlineHandoffConsumed?: () => void;
}) {
 const sfDisplayCopy3=useSfDisplayCopy3()


 const sfDisplayCopy2=useSfDisplayCopy2()
const OUTCOME_LABELS: Record<string, string> = {
  automatic: sfDisplayCopy2.text("/source_68a8fe38d8798ed05f64c4a6"),
  "critical-failure": sfDisplayCopy2.text("/source_f9eea85a778a1e56c7bd8c4e"),
  failure: sfDisplayCopy2.text('/source_772d834db49ccda1adb7a8b4'),
  "partial-success": sfDisplayCopy2.text("/source_553dc98d899f39dd3c1c6153"),
  success: sfDisplayCopy2.text("/source_053461ce86d265729d98285c"),
  "hard-success": sfDisplayCopy2.text("/source_3839f4e647558410772bfde9"),
  "extreme-success": sfDisplayCopy2.text("/source_a64be1a090d67b5365fbe8b9"),
  "critical-success": sfDisplayCopy2.text("/source_1552122217c6ebcce2a17c4b"),
}
const INTENT_TERMINAL_LABELS: Record<string, string> = {
  "needs-clarification": sfDisplayCopy2.text("/source_5d471b10a67ab749fd3b690c"),
  "rejected-illegal": sfDisplayCopy2.text("/source_07f5f4818efd785cdd5ef76a"),
  interrupted: sfDisplayCopy2.text("/source_c75ac3987cae265a7fe3c132"),
  "queued/deferred": sfDisplayCopy2.text("/source_183c24c79b3c5a457101e7fe"),
  cancelled: sfDisplayCopy2.text("/source_7bb7be960491445b6fa033b1"),
}

 const sfDisplayCopy=useSfDisplayCopy()
const DIFFICULTY_LABELS: Record<TtrpgCampaignContentV1["difficulty"], string> =
  {
    introductory: sfDisplayCopy.text("/source_9f4d8636b82415c3761332a6"),
    standard: sfDisplayCopy.text("/source_e2799fad4e1b3555e8fb0d90"),
    challenging: sfDisplayCopy.text("/source_4eed57b5a12b5dc42bf4b315"),
  }
const PHASE_LABELS: Record<string, string> = {
  free: sfDisplayCopy.text("/source_877170e79e5cd9a4588b1c3c"),
  action: sfDisplayCopy.text("/source_f997586fcf3156b2e4ae6bed"),
  reaction: sfDisplayCopy.text("/source_507c0d2b5514e34586e3ba45"),
  downtime: sfDisplayCopy.text("/source_6f396e6e42cb613403c3d764"),
}
const CHARACTER_IDENTITY_TEXT_FIELDS = [
  ["pronouns", sfDisplayCopy.text("/source_f772805f3d4f4773f5777a6a")],
  ["gender", sfDisplayCopy.text("/source_a752a7d8c127ff1554a7ebec")],
  ["age", sfDisplayCopy.text("/source_9ee831fcb82d7223cfefbe84")],
  ["ancestry", sfDisplayCopy.text("/source_2d8d5a90e6c8a9a6eb17dbfd")],
  ["occupation", sfDisplayCopy.text("/source_5f247816742af7d8ccf92b49")],
  ["origin", sfDisplayCopy.text("/source_6b091204be519f1f184228e9")],
  ["appearance", sfDisplayCopy.text("/source_699c751b451adcae1c440b5a")],
  ["shortTermGoal", sfDisplayCopy.text("/source_8a466e45907564fba5554161")],
  ["longTermGoal", sfDisplayCopy.text("/source_21f5a03c01e6c6eeb22e2c5c")],
  ["portrayal", sfDisplayCopy.text("/source_646f2d44f7b5170dd1e15914")],
  ["voice", sfDisplayCopy.text("/source_df7b7108864c7ee61cf313ef")],
] as const satisfies ReadonlyArray<
  readonly [keyof TtrpgCharacterSheetV2["identity"], string]
>
const CHARACTER_IDENTITY_LIST_FIELDS = [
  ["personalityTraits", sfDisplayCopy.text("/source_b125dcfa4d2e5adde5c9636e")],
  ["beliefs", sfDisplayCopy3.text("/source_babc42f10899ba2983c282d2")],
  ["flaws", sfDisplayCopy.text("/source_488d29e65ded7fd520a5ee4f")],
  ["fears", sfDisplayCopy3.text("/source_be13f663bcd861c157ee2102")],
  ["desires", sfDisplayCopy.text("/source_20027b9b351e209f57c7d222")],
  ["boundaries", sfDisplayCopy.text("/source_fb9d91a646bb3011197bf07e")],
  ["publicKnowledge", sfDisplayCopy.text("/source_7a4731bed06d8711454cd3f6")],
  ["privateKnowledge", sfDisplayCopy.text("/source_165fa9ff743069fa06a593b4")],
  ["safetyNotes", sfDisplayCopy.text("/source_91ba1abe1c4487e803ded9c0")],
  ["sampleLines", sfDisplayCopy.text("/source_ca897589124062c41dc98a6a")],
] as const satisfies ReadonlyArray<
  readonly [keyof TtrpgCharacterSheetV2["identity"], string]
>

  const sfProjectCopy2 = useSfProjectCopy2()

  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const [frozen, setFrozen] = useState<FrozenCampaignView | null>(null);
  const [mode, setMode] = useState<PlayerMode>("gm");
  const [theaterMode, setTheaterMode] = useState(false);
  const [acceptedItems, setAcceptedItems] = useState<Set<string>>(new Set());
  const [selectedCharacterKeys, setSelectedCharacterKeys] = useState<
    Set<string>
  >(new Set());
  const [actorKey, setActorKey] = useState("");
  const [targetKey, setTargetKey] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [rollVisibility, setRollVisibility] = useState<"public" | "gm-only">(
    "public",
  );
  const [declaredActionIntent, setDeclaredActionIntent] = useState("");
  const [humanResponseText, setHumanResponseText] = useState("");
  const [humanResponseKind, setHumanResponseKind] = useState<
    "speak" | "act-narratively"
  >("speak");
  const [humanResponseAudience, setHumanResponseAudience] = useState<
    "party" | "gm-only"
  >("party");
  const [effectReason, setEffectReason] = useState(
    () => getSfInitialCopy().text("/source_09134346d61a56c7ff88e1e9"),
  );
  const [effectAudience, setEffectAudience] =
    useState<TtrpgEffectAudienceV2>("party");
  const [effectClueKey, setEffectClueKey] = useState("");
  const [effectItemKey, setEffectItemKey] = useState("");
  const [effectClockKey, setEffectClockKey] = useState("");
  const [effectClockAmount, setEffectClockAmount] = useState(1);
  const [effectSocialTargetKey, setEffectSocialTargetKey] = useState("");
  const [effectSocialKey, setEffectSocialKey] = useState("attitude");
  const [effectSocialAmount, setEffectSocialAmount] = useState(0);
  const [inventoryGrantItemKey, setInventoryGrantItemKey] = useState("");
  const [inventoryGrantOwnerKey, setInventoryGrantOwnerKey] = useState("");
  const [gmObjective, setGmObjective] = useState(
    () => getSfInitialCopy().text("/source_253c231a28b7f3acdd8654f5"),
  );
  const [humanGmNarration, setHumanGmNarration] = useState("");
  const [gmCandidate, setGmCandidate] =
    useState<TtrpgGmNarrationCandidateV1 | null>(null);
  const [gmActorCandidate, setGmActorCandidate] =
    useState<TtrpgGmActorActionCandidateV1 | null>(null);
  const [gmActorPendingSequence, setGmActorPendingSequence] = useState<
    number | null
  >(null);
  const [gmActorSummary, setGmActorSummary] = useSfProjectMessageState("");
  const [playerCandidate, setPlayerCandidate] =
    useState<TtrpgPlayerActionCandidateV1 | null>(null);
  const [aiPlayerCyclePendingSequence, setAiPlayerCyclePendingSequence] =
    useState<number | null>(null);
  const [aiPlayerCycleSummary, setAiPlayerCycleSummary] = useSfProjectMessageState("");
  const [safetyReason, setSafetyReason] =
    useState(() => getSfInitialCopy().text("/source_8fa1caf6b83da926203eb1d3"));
  const [checkpointName, setCheckpointName] = useState(() => getSfInitialCopy().text("/source_0645286ce45d0b159426e135"));
  const [branchTitle, setBranchTitle] = useState(() => getSfInitialCopy().text("/source_d5a586878501988f68683068"));
  const [campaignSessionTitle, setCampaignSessionTitle] = useState("");
  const [campaignSessionSummary, setCampaignSessionSummary] = useState("");
  const [campaignMemorySummary, setCampaignMemorySummary] = useState("");
  const [campaignMemoryAudience, setCampaignMemoryAudience] = useState<
    "party" | "gm-only" | `actor:${string}`
  >("party");
  const [campaignRosterReason, setCampaignRosterReason] =
    useState(() => getSfInitialCopy().text("/source_2e50faa006f37ca3623380f9"));
  const [campaignSupplementTitle, setCampaignSupplementTitle] =
    useState(() => getSfInitialCopy().text("/source_f5141feda22df24894e06d81"));
  const [campaignSupplementHash, setCampaignSupplementHash] = useState("");
  const [campaignSupplementSource, setCampaignSupplementSource] = useState(
    "author.local.supplement",
  );
  const [campaignWorldSummary, setCampaignWorldSummary] = useState("");
  const [campaignWorldCategory, setCampaignWorldCategory] = useState<
    "character" | "location" | "faction" | "artifact" | "event" | "lore"
  >("event");
  const [campaignTransitionHash, setCampaignTransitionHash] = useState("");
  const [campaignTransitionCampaignKey, setCampaignTransitionCampaignKey] =
    useState("");
  const [campaignTransitionNotes, setCampaignTransitionNotes] = useState("");
  const [continuationReleases, setContinuationReleases] = useState<
    ProductRelease[]
  >([]);
  const [continuationTargetReleaseId, setContinuationTargetReleaseId] =
    useState("");
  const [continuationPlan, setContinuationPlan] =
    useState<TtrpgContinuationPlanV2 | null>(null);
  const [createdContinuationSessionId, setCreatedContinuationSessionId] =
    useState<number | null>(null);
  const [builderCharacterKey, setBuilderCharacterKey] = useState("");
  const [builderName, setBuilderName] = useState("");
  const [builderDescription, setBuilderDescription] = useState("");
  const [builderAttributes, setBuilderAttributes] = useState<
    Record<string, number>
  >({});
  const [builderIdentity, setBuilderIdentity] = useState<
    Partial<TtrpgCharacterSheetV2["identity"]>
  >({});
  const [selectedTokenKey, setSelectedTokenKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useSfProjectMessageState('');
  const [aiExperimentEnabled, setAiExperimentEnabled] = useState(false);
  const [participants, setParticipants] = useState<
    TtrpgSessionParticipantRecordV2[]
  >([]);
  const aiConfig = useAIConfigStore((state) => state.config);
  const updateWorkspace = useProjectStore((state) => state.updateWorkspace);

  const product = props.state.ttrpg?.product ?? null;
  const productCampaignKey = product?.campaignKey ?? null;
  const productRulePackContentHash = product?.rulePackContentHash ?? null;
  const sessionZero = product?.sessionZero ?? null;

  useEffect(() => {
    let cancelled = false;
    const projectId =
      props.workspaceScope?.projectId ?? props.session.projectId;
    void db.projects.get(projectId).then((project) => {
      if (!cancelled)
        setAiExperimentEnabled(
          project?.productPlatformOptIns?.ttrpgAiGmExperimental === true,
        );
    });
    return () => {
      cancelled = true;
    };
  }, [props.session.projectId, props.workspaceScope?.projectId]);

  useEffect(() => {
    let cancelled = false;
    setFrozen(null);
    setError("");
    if (!productCampaignKey || !productRulePackContentHash)
      return () => {
        cancelled = true;
      };
    void (async () => {
      let runtimePackage: ProductRuntimePackageV1;
      let playableSource: ProductRuntimeSourceV1;
      let onlineReleaseHash: string | null = null;
      if (props.session.productReleaseId != null) {
        playableSource = { kind: "release", productReleaseId: props.session.productReleaseId };
        const release = await db.productReleases.get(props.session.productReleaseId);
        if (!release) throw new SfProjectCopyError("/source_5adaff1459eeccb503581270", "正式战役发布不存在。");
        const manifest = await verifyProductReleaseManifestV1(
          release.manifestJson,
        );
        runtimePackage = manifest.runtimePackage;
        onlineReleaseHash = release.contentHash;
      } else if (props.session.productBuildId != null) {
        const scope =
          props.workspaceScope?.projectId != null &&
          props.workspaceScope.worldId != null &&
          props.workspaceScope.workId != null
            ? {
                projectId: props.workspaceScope.projectId,
                worldId: props.workspaceScope.worldId,
                workId: props.workspaceScope.workId,
              }
            : props.session.worldId != null && props.session.workId != null
              ? {
                  projectId: props.session.projectId,
                  worldId: props.session.worldId,
                  workId: props.session.workId,
                }
              : null;
        if (!scope)
          throw new SfProjectCopyError("/source_aceb907c3b7ccd0a1bddc05b", "TTRPG Build Preview 缺少正式工作区 owner。");
        const build = await db.productBuilds.get(props.session.productBuildId);
        if (!build?.previewHash)
          throw new SfProjectCopyError("/source_3c401343280e97239ee56516", "TTRPG Build Preview 不存在或尚未冻结。");
        playableSource = {
          kind: "build",
          productBuildId: props.session.productBuildId,
          expectedPreviewHash: build.previewHash,
        };
        const resolved = await verifyProductRuntimeSource({
          scope,
          source: playableSource,
        });
        if (resolved.runtimePackage.productType !== 'ttrpg') throw new SfProjectCopyError("/source_f302dc52adaf78a8b07d8113", '冻结来源不是 TTRPG 运行包')
        runtimePackage = resolved.runtimePackage;
      } else {
        throw new SfProjectCopyError("/source_1dad5842b15fa95072f5bb56", "TTRPG 会话没有绑定 ProductRelease 或 Build Preview。");
      }
      if (runtimePackage.productType !== "ttrpg" || !runtimePackage.ttrpg) {
        throw new SfProjectCopyError("/source_1d0f172d166bde86913a2bc7", "会话绑定的不是正式 TTRPG 产品包。");
      }
      if (
        runtimePackage.ttrpg.campaign.campaignKey !== productCampaignKey ||
        runtimePackage.ttrpg.rulePack.contentHash !== productRulePackContentHash
      ) {
        throw new SfProjectCopyError("/source_d5fa2c314f78fd3e7c6c1c73", "运行状态与冻结 TTRPG 产品包 hash 不一致。");
      }
      const rulePack = parseRulePackV1(runtimePackage.ttrpg.rulePack.content);
      const campaign = parseTtrpgCampaignContentV1(
        runtimePackage.ttrpg.campaign,
        rulePack,
      );
      if (!cancelled)
        setFrozen({
          runtimePackage,
          source: playableSource,
          onlineReleaseHash,
          rulePack,
          campaign,
        });
    })().catch((cause) => {
      if (!cancelled)
        setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)));
    });
    return () => {
      cancelled = true;
    };
  }, [productCampaignKey, productRulePackContentHash, props.session.productBuildId, props.session.productReleaseId, props.session.projectId, props.session.workId, props.session.worldId, props.workspaceScope?.projectId, props.workspaceScope?.workId, props.workspaceScope?.worldId, setError]);

  useEffect(() => {
    let cancelled = false;
    setContinuationPlan(null);
    setCreatedContinuationSessionId(null);
    if (
      props.session.worldId == null ||
      props.session.workId == null ||
      props.session.productReleaseId == null
    ) {
      setContinuationReleases([]);
      return () => {
        cancelled = true;
      };
    }
    void db.productReleases
      .where("projectId")
      .equals(props.session.projectId)
      .toArray()
      .then(async (rows) => {
        const compatible = (
          await Promise.all(
            rows
              .filter(
                (row) =>
                  row.worldId === props.session.worldId &&
                  row.workId === props.session.workId,
              )
              .map(async (row) => {
                try {
                  const manifest = await verifyProductReleaseManifestV1(
                    row.manifestJson,
                  );
                  return manifest.productType === "ttrpg" ? row : null;
                } catch {
                  return null;
                }
              }),
          )
        ).filter((row): row is ProductRelease => row != null);
        compatible.sort((left, right) => right.version - left.version);
        if (!cancelled) {
          setContinuationReleases(compatible);
          setContinuationTargetReleaseId((current) =>
            compatible.some((row) => String(row.id) === current)
              ? current
              : String(props.session.productReleaseId),
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [
    props.session.productReleaseId,
    props.session.projectId,
    props.session.workId,
    props.session.worldId,
  ]);

  useEffect(() => {
    let cancelled = false;
    void readTtrpgSessionParticipantsV2(props.session.id!)
      .then((rows) => {
        if (!cancelled) {
          setParticipants(rows);
        }
      })
      .catch((cause) => {
        if (cancelled) return;
        const message = cause instanceof Error ? cause.message : String(cause);
        setParticipants([]);
        setError(message);
      });
    return () => {
      cancelled = true;
    };
  }, [props.session.id, product?.sessionZero.completed, setError]);

  useEffect(() => {
    if (!product) return;
    setAcceptedItems(new Set(product.sessionZero.acceptedItemKeys));
  }, [product]);

  const playerTemplates = useMemo(
    () =>
      frozen?.campaign.characterTemplates.filter(
        (item) => item.role === "player",
      ) ?? [],
    [frozen],
  );
  const npcTemplates = useMemo(
    () =>
      frozen?.campaign.characterTemplates.filter(
        (item) => item.role === "npc",
      ) ?? [],
    [frozen],
  );
  useEffect(() => {
    if (!product || !frozen) return;
    if (product.sessionZero.selectedCharacterKeys.length) {
      setSelectedCharacterKeys(
        new Set(product.sessionZero.selectedCharacterKeys),
      );
      return;
    }
    const available = frozen.campaign.characterTemplates.filter(
      (item) => item.role === "player",
    );
    setSelectedCharacterKeys(
      new Set(
        available
          .slice(0, frozen.campaign.playerCount.minimum)
          .map((item) => item.characterKey),
      ),
    );
  }, [frozen, product, props.session.id]);
  useEffect(() => {
    if (
      !frozen ||
      !product ||
      !sessionZero ||
      sessionZero.completed ||
      !playerTemplates.length
    )
      return;
    const characterKey = playerTemplates.some(
      (item) => item.characterKey === builderCharacterKey,
    )
      ? builderCharacterKey
      : playerTemplates[0].characterKey;
    if (characterKey !== builderCharacterKey)
      setBuilderCharacterKey(characterKey);
    const template = playerTemplates.find(
      (item) => item.characterKey === characterKey,
    )!;
    const entity = props.state.entities[characterKey];
    setBuilderName(entity?.name ?? template.name);
    setBuilderDescription(
      typeof entity?.attributes.identity === "string"
        ? entity.attributes.identity
        : template.description,
    );
    const customization = product.characterCustomizations.find(
      (item) => item.characterKey === characterKey,
    );
    setBuilderIdentity(
      structuredClone(
        customization?.characterSheet?.identity ??
          template.characterSheet?.identity ?? {
            name: entity?.name ?? template.name,
            pronouns: getSfInitialCopy().text("/source_0d123df06149eaf920979ad2"),
            gender: getSfInitialCopy().text("/source_0d123df06149eaf920979ad2"),
            age: getSfInitialCopy().text("/source_0d123df06149eaf920979ad2"),
            ancestry: getSfInitialCopy().text("/source_0d123df06149eaf920979ad2"),
            occupation: getSfInitialCopy().text("/source_4b067bc9e34c3f45e03b98be"),
            appearance: getSfInitialCopy().text("/source_0d123df06149eaf920979ad2"),
            origin: getSfInitialCopy().text("/source_276202cbe747d907732c4620"),
            background:
              typeof entity?.attributes.identity === "string"
                ? entity.attributes.identity
                : template.description,
            personalityTraits: [],
            beliefs: [],
            flaws: [],
            fears: [],
            desires: [],
            boundaries: [],
            shortTermGoal:
              template.playerProfile?.privateGoal ?? getSfInitialCopy().text("/source_a684778ff33d5af5b05d97d9"),
            longTermGoal: getSfInitialCopy().text("/source_7252db8864931ae39b0bfb67"),
            publicKnowledge: [],
            privateKnowledge: template.playerProfile?.secret
              ? [template.playerProfile.secret]
              : [],
            safetyNotes: [],
            portrayal:
              template.playerProfile?.portrayal ?? getSfInitialCopy().text("/source_edd22a3e73138bfac89005fe"),
            voice: getSfInitialCopy().text("/source_a633b3c1f5128140f6a32b8a"),
            sampleLines: [],
            relationships: [],
            worldBindings: [],
          },
      ),
    );
    setBuilderAttributes(
      Object.fromEntries(
        frozen.rulePack.attributes.map((attribute) => [
          attribute.key,
          typeof entity?.attributes[attribute.key] === "number"
            ? Number(entity.attributes[attribute.key])
            : template.attributes[attribute.key],
        ]),
      ),
    );
  }, [
    builderCharacterKey,
    frozen,
    playerTemplates,
    product,
    sessionZero,
    props.state.entities,
  ]);
  const currentScene =
    frozen?.campaign.scenes.find(
      (item) => item.sceneKey === props.state.ttrpg?.scene?.sceneKey,
    ) ?? null;
  const activeActorKey =
    props.state.ttrpg?.activeActorKey ?? playerTemplates[0]?.characterKey ?? "";
  const activePlayerSeat =
    participants.find(
      (row) => row.role === "player" && row.actorKey === activeActorKey,
    ) ?? null;
  const gmSeat = participants.find((row) => row.role === "gm") ?? null;
  const frozenRoster = product?.sessionZero.selectedCharacterKeys ?? [];
  const clueRecipientKey =
    actorKey &&
    (frozenRoster.includes(actorKey) || selectedCharacterKeys.has(actorKey))
      ? actorKey
      : (frozenRoster[0] ?? [...selectedCharacterKeys][0] ?? "");
  const selectedActorKey =
    mode === "player" && clueRecipientKey ? clueRecipientKey : activeActorKey;
  const selectedActor =
    frozen?.campaign.characterTemplates.find(
      (item) => item.characterKey === selectedActorKey,
    ) ?? null;
  const selectedPlayerSeat =
    participants.find(
      (row) => row.role === "player" && row.actorKey === selectedActorKey,
    ) ?? null;
  const runtimeMediaViewerKey =
    mode === "gm"
      ? (participants.find((row) => row.role === "gm")?.viewerKey ?? "")
      : (selectedPlayerSeat?.viewerKey ?? "");
  const runtimeMediaScope =
    props.workspaceScope ??
    (props.session.worldId != null && props.session.workId != null
      ? {
          projectId: props.session.projectId,
          worldId: props.session.worldId,
          workId: props.session.workId,
        }
      : null);
  const otherTargets =
    props.state.ttrpg?.turnOrder.filter((key) => key !== selectedActorKey) ??
    [];
  const selectedTargetKey =
    targetKey && otherTargets.includes(targetKey)
      ? targetKey
      : (otherTargets[0] ?? "");
  const allDiscovered = product?.discoveredClues ?? [];
  const viewerRole: TtrpgViewerRoleV1 = theaterMode ? "spectator" : mode;
  const viewerProjection = useMemo(() => {
    if (!frozen || !product || !product.sessionZero.completed) return null;
    try {
      return createTtrpgViewerProjectionV1({
        state: props.state,
        campaign: frozen.campaign,
        rulePack: frozen.rulePack,
        role: viewerRole,
        actorKey: viewerRole === "player" ? clueRecipientKey : null,
        participantControllers: Object.fromEntries(
          participants.flatMap((row) =>
            row.actorKey == null ? [] : [[row.actorKey, row.controller]],
          ),
        ),
      });
    } catch {
      return null;
    }
  }, [clueRecipientKey, frozen, participants, product, props.state, viewerRole]);
  const publicProjectionUnavailable = theaterMode && !viewerProjection;
  const visibleClueKeys = new Set(
    viewerProjection?.visibleClues.map((item) => item.clueKey) ?? [],
  );
  const pendingHumanResponse =
    mode === "player"
      ? (viewerProjection?.pendingHumanResponses
          .filter((item) => item.actorKey === clueRecipientKey)
          .slice(-1)[0] ?? null)
      : null;
  const selectedActorView =
    viewerProjection?.actors.find(
      (item) => item.actorKey === selectedActorKey,
    ) ?? null;
  const selectedCharacterSheet = selectedActorView?.characterSheet ?? null;
  const visibleDiscovered =
    mode === "gm"
      ? allDiscovered
      : allDiscovered.filter((item) => visibleClueKeys.has(item.clueKey));
  const discovered = new Map(
    visibleDiscovered.map((item) => [item.clueKey, item]),
  );
  const checks = props.state.ttrpg?.checks ?? [];
  const latestCheck = checks[checks.length - 1] ?? null;
  const actionHistory = product?.actionHistory ?? [];
  const latestAction = actionHistory[actionHistory.length - 1] ?? null;
  const latestActionEffectCommitted = latestAction
    ? (product?.effectLedger?.entries.some(
        (entry) =>
          entry.sourceEventId === `event.${latestAction.eventSequence}`,
      ) ?? false)
    : false;
  const latestNarration = latestAction
    ? (product?.gmNarrations.find(
        (item) => item.actionSequence === latestAction.eventSequence,
      ) ?? null)
    : null;
  const latestProjectedAction =
    viewerProjection?.recentActions[
      viewerProjection.recentActions.length - 1
    ] ?? null;
  const latestVisibleCheck = latestCheck
    && latestProjectedAction
    && latestCheck.eventSequence === latestProjectedAction.eventSequence
    && (mode === "gm" || latestCheck.visibility !== "gm-only")
    ? latestCheck
    : null;
  const latestProjectedIntentReceipt =
    viewerProjection?.recentIntentReceipts[
      viewerProjection.recentIntentReceipts.length - 1
    ] ?? null;
  const latestProjectedRest =
    viewerProjection?.recentRests[viewerProjection.recentRests.length - 1] ??
    null;
  const allQuestsCompleted =
    product?.questProgress.every((item) => item.status === "completed") ??
    false;
  const enabledEndingKeys = new Set(
    viewerProjection?.gmControls?.endings
      .filter((ending) => ending.enabled)
      .map((ending) => ending.endingKey) ?? [],
  );
  const chosenEnding = product?.ending
    ? (product.endingCatalog.find(
        (item) => item.endingKey === product.ending?.endingKey,
      ) ?? null)
    : null;

  useEffect(() => {
    if (
      gmCandidate &&
      gmCandidate.actionSequence !== latestAction?.eventSequence
    )
      setGmCandidate(null);
  }, [gmCandidate, latestAction?.eventSequence]);
  useEffect(() => {
    if (
      playerCandidate &&
      (playerCandidate.baseSequence !== props.state.lastSequence ||
        playerCandidate.actorKey !== activeActorKey)
    )
      setPlayerCandidate(null);
  }, [activeActorKey, playerCandidate, props.state.lastSequence]);
  useEffect(() => {
    if (
      aiPlayerCyclePendingSequence != null &&
      props.state.lastSequence >= aiPlayerCyclePendingSequence
    ) {
      setAiPlayerCyclePendingSequence(null);
    }
  }, [aiPlayerCyclePendingSequence, props.state.lastSequence]);
  useEffect(() => {
    if (
      gmActorPendingSequence != null &&
      props.state.lastSequence >= gmActorPendingSequence
    ) {
      setGmActorPendingSequence(null);
    }
  }, [gmActorPendingSequence, props.state.lastSequence]);
  useEffect(() => {
    if (
      gmActorCandidate &&
      (gmActorCandidate.baseSequence !== props.state.lastSequence ||
        gmActorCandidate.actorKey !== activeActorKey)
    ) {
      setGmActorCandidate(null);
    }
  }, [activeActorKey, gmActorCandidate, props.state.lastSequence]);

  const run = async (
    action: () => Promise<unknown>,
    options: { refresh?: boolean } = {},
  ) => {
    setBusy(true);
    setError("");
    try {
      await action();
      if (options.refresh !== false) await props.onChanged();
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)));
    } finally {
      setBusy(false);
    }
  };
  const aiGmDecision = productPlatformCapabilityViewV1(lang, "ttrpg-ai-gm", {
    environment: currentProductPlatformEnvironmentV1(),
    experimentalProject: aiExperimentEnabled,
    authorOptIn: false,
    onlineServiceConfigured: false,
    aiGmBetaGatePassed: currentAiGmBetaGatePassedV1(),
  });
  const setAiGmExperiment = (enabled: boolean) =>
    run(
      async () => {
        const projectId =
          props.workspaceScope?.projectId ?? props.session.projectId;
        const project = await db.projects.get(projectId);
        if (!project)
          throw new SfProjectCopyError("/source_82224038490dff492d42f105", "当前项目不存在，无法保存 AI GM 实验授权。");
        await updateWorkspace(projectId, {
          productPlatformOptIns: {
            ...project.productPlatformOptIns,
            ttrpgAiGmExperimental: enabled,
          },
        });
        setAiExperimentEnabled(enabled);
        if (!enabled) setGmCandidate(null);
      },
      { refresh: false },
    );
  const commitTabletop = async (operation: TtrpgTabletopOperationV1) => {
    await run(async () => {
      const version = await readProductRuntimeStateVersion(props.session.id!);
      const tabletopActorKey = mode === "gm" ? "gm" : clueRecipientKey;
      await updateTtrpgTabletopV1({
        sessionId: props.session.id!,
        commandId: commandId(
          "tabletop",
          props.session.id!,
          version.sequence,
          operation.kind,
        ),
        baseSequence: version.sequence,
        baseStateHash: version.stateHash,
        role: mode,
        actorKey: tabletopActorKey,
        operation,
      });
    });
  };
  const commitInventoryCommand = async (input: {
    kind: string;
    instanceKey: string;
    build: (commandId: string, eventSequence: number) => TtrpgItemCommandV2;
  }) => {
    await run(async () => {
      const version = await readProductRuntimeStateVersion(props.session.id!);
      const id = commandId(
        `item-${input.kind}`,
        props.session.id!,
        version.sequence,
        input.instanceKey,
      );
      await commitTtrpgItemCommandV2({
        sessionId: props.session.id!,
        commandId: id,
        baseSequence: version.sequence,
        baseStateHash: version.stateHash,
        requestedBy: {
          role: mode,
          actorKey: mode === "gm" ? "gm" : clueRecipientKey,
        },
        command: input.build(id, version.sequence + 1),
      });
    });
  };
  const commitIntentDisposition = async (input: {
    actionKey: string | null;
    targetKey: string | null;
    terminalStatus: "interrupted" | "queued/deferred" | "cancelled";
    reason: string;
  }) => {
    if (!selectedActor) throw new SfProjectCopyError("/source_4e15b3970db98b1e3aed1cd7", "当前没有可处置行动的角色。");
    await run(async () => {
      const version = await readProductRuntimeStateVersion(props.session.id!);
      await commitTtrpgIntentDispositionV2({
        sessionId: props.session.id!,
        commandId: commandId(
          `intent-${input.terminalStatus.replace(/[^a-z]+/g, "-")}`,
          props.session.id!,
          version.sequence,
          input.actionKey ?? "draft",
        ),
        baseSequence: version.sequence,
        baseStateHash: version.stateHash,
        intentKey: `intent.${version.sequence + 1}.${selectedActor.characterKey}`,
        actorKey: selectedActor.characterKey,
        rawInput: declaredActionIntent,
        actionKey: input.actionKey,
        targetKey: input.targetKey,
        terminalStatus: input.terminalStatus,
        reason: input.reason,
        submittedBy: {
          role: mode,
          viewerKey:
            mode === "gm"
              ? (participants.find((row) => row.role === "gm")?.viewerKey ??
                "gm")
              : (selectedPlayerSeat?.viewerKey ?? ""),
        },
      });
      setDeclaredActionIntent("");
    });
  };

  if (!product) return null;
  if (!frozen) {
    return (
      <section className="rounded-lg border border-accent/30 bg-bg-surface p-5">
        {error ? (
          <p className="text-xs text-danger" role="alert"><SfProjectMessage id="/source_bc9f0daf511d0f296adae68e" params={{p0: (error)}} /></p>
        ) : (
          <div className="flex items-center gap-2 text-sm text-text-secondary"><SfProjectMessage id="/source_49d252d8f9d2815dee2ea074" params={{p0: (<Loader2 className="h-4 w-4 animate-spin text-accent" />)}} /></div>
        )}
      </section>
    );
  }

  const { campaign, rulePack } = frozen;
  const allSafetyAccepted = product.sessionZero.requiredItemKeys.every((key) =>
    acceptedItems.has(key),
  );
  const rosterReady =
    selectedCharacterKeys.size >= campaign.playerCount.minimum &&
    selectedCharacterKeys.size <= campaign.playerCount.maximum;
  const activeParticipantRows = participants.filter(
    (row) =>
      row.role === "gm" ||
      (row.actorKey != null && selectedCharacterKeys.has(row.actorKey)),
  );
  const participantReady =
    activeParticipantRows.some((row) => row.role === "gm") &&
    [...selectedCharacterKeys].every((characterKey) =>
      activeParticipantRows.some((row) => row.actorKey === characterKey),
    ) &&
    activeParticipantRows.every(
      (row) =>
        row.controller !== "vacant" &&
        row.assignmentState !== "vacant" &&
        row.assignmentState !== "left" &&
        ((row.controller !== "ai" && row.controller !== "hybrid") ||
          row.consent.aiIdentityDisclosed),
    );
  const safetyPaused = product.safety.status === "paused";
  const campaignState = props.state.ttrpg?.campaign ?? null;
  const activeCampaignSession = campaignState?.activeSessionKey
    ? (campaignState.playSessions.find(
        (item) => item.sessionKey === campaignState.activeSessionKey,
      ) ?? null)
    : null;
  const lastCompletedCampaignSession = campaignState
    ? ([...campaignState.playSessions]
        .reverse()
        .find((item) => item.status === "completed") ?? null)
    : null;
  const activeCampaignRoster =
    campaignState?.roster.filter((item) => item.status === "active") ?? [];
  const visibleContinuity = viewerProjection?.continuity ?? null;
  const builderTemplate =
    playerTemplates.find((item) => item.characterKey === builderCharacterKey) ??
    null;
  const builderBudget = builderTemplate
    ? rulePack.attributes.reduce(
        (sum, attribute) => sum + builderTemplate.attributes[attribute.key],
        0,
      )
    : 0;
  const builderAllocated = rulePack.attributes.reduce(
    (sum, attribute) => sum + (builderAttributes[attribute.key] ?? 0),
    0,
  );
  const selectedProgression =
    product.characterProgression?.[selectedActorKey] ?? null;
  const selectedGrowthAvailable = selectedProgression
    ? (selectedCharacterSheet?.rules.progression.unspentPoints ?? 0)
    : 0;
  const mayAdvanceSelected =
    !!selectedActorView &&
    (mode === "gm" || selectedActorView.controlledByViewer);

  return (
    <section
      className="formal-ttrpg-guide overflow-hidden rounded-lg border border-accent/40 bg-bg-surface"
      data-testid="formal-ttrpg-campaign-guide"
    >
      <header className="border-b border-border bg-accent/5 px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[10px] uppercase tracking-[0.18em] text-accent"><SfProjectMessage id="/source_0f3c9109885e2f961dddd92a" params={{p0: (rulePack.title)}} /></div>
            <h2 className="mt-1 text-lg font-semibold text-text-primary">
              {campaign.title}
            </h2>
            <p className="mt-1 max-w-3xl text-xs leading-5 text-text-muted">
              {campaign.pitch}
            </p>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            {!theaterMode && (
              <div className="flex rounded border border-border bg-bg-base p-1 text-xs">
                <button
                  aria-pressed={mode === "player"}
                  onClick={() => setMode("player")}
                  className={`rounded px-3 py-1.5 ${mode === "player" ? "bg-accent text-white" : "text-text-secondary"}`}
                ><SfProjectMessage id="/source_48adc8d84893b73744eba9c5" params={{p0: (<Users className="mr-1 inline h-3.5 w-3.5" />)}} /></button>
                <button
                  aria-pressed={mode === "gm"}
                  onClick={() => setMode("gm")}
                  className={`rounded px-3 py-1.5 ${mode === "gm" ? "bg-accent text-white" : "text-text-secondary"}`}
                ><SfProjectMessage id="/source_c763fe8a171d4dd2abec2c30" params={{p0: (<ShieldCheck className="mr-1 inline h-3.5 w-3.5" />)}} /></button>
              </div>
            )}
            <button
              aria-pressed={theaterMode}
              onClick={() => {
                setTheaterMode((current) => !current);
                setMode("player");
              }}
              className={`rounded border px-3 py-1.5 text-xs ${theaterMode ? "border-accent bg-accent text-white" : "border-border bg-bg-base text-text-secondary"}`}
            >
              <Monitor className="mr-1 inline h-3.5 w-3.5" />
              {theaterMode ? <SfProjectMessage2 id="/source_891127f31dc2af1051d114f8" /> : <SfProjectMessage2 id="/source_f2c7f49653e3d5afdebb4747" />}
            </button>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-[10px] text-text-muted">
          <span className="rounded bg-bg-base px-2 py-1"><SfProjectMessage id="/source_7ab3c7cf688fe34304b38dbf" params={{p0: (campaign.playerCount.minimum), p1: (campaign.playerCount.maximum)}} /></span>
          <span className="rounded bg-bg-base px-2 py-1"><SfProjectMessage id="/source_f7d4c2cd62dcf9cc139b375f" params={{p0: (campaign.estimatedMinutes)}} /></span>
          <span className="rounded bg-bg-base px-2 py-1">
            {DIFFICULTY_LABELS[campaign.difficulty]}
          </span>
          <span className="rounded bg-bg-base px-2 py-1"><SfProjectMessage id="/source_8bc210423061a133c81f8474" params={{p0: (rulePack.ruleSystemVersion)}} /></span>
        </div>
      </header>

      <div className="space-y-5 p-5">
        {publicProjectionUnavailable && (
          <p role="status" className="text-sm text-text-muted">
            <SfProjectMessage id="/source_476bdaae28731fe4f867af54" /></p>
        )}
        {!publicProjectionUnavailable && <>
        {theaterMode && (
          <section
            className="overflow-hidden rounded-xl border border-accent/40 bg-gradient-to-br from-bg-base via-bg-surface to-accent/10 p-5"
            data-testid="ttrpg-theater-mode"
            aria-label={sfProjectCopy.text("/source_9a2fc580b060298610efffe0")}
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="text-[10px] uppercase tracking-[0.2em] text-accent">
                  <SfProjectMessage id="/source_8b75cd2a2a0d45073e91562e" /></div>
                <h3 className="mt-2 text-2xl font-semibold text-text-primary">
                  {currentScene?.title ?? <SfProjectMessage2 id="/source_6f52744f68cf7ed503d67a24" />}
                </h3>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-text-secondary">
                  {currentScene?.description ?? campaign.pitch}
                </p>
              </div>
              <div className="rounded border border-border bg-bg-base/80 px-3 py-2 text-xs text-text-muted">
                {currentScene?.locationKey
                  ? (props.state.entities[currentScene.locationKey]?.name ??
                    <SfProjectMessage2 id="/source_60912cb15e307c53f6908a44" />)
                  : <SfProjectMessage2 id="/source_96d074d14cba0082b89f03ab" />}
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              {frozenRoster.map((key) => {
                const entity = props.state.entities[key];
                const template = playerTemplates.find(
                  (item) => item.characterKey === key,
                );
                const name = entity?.name ?? template?.name ?? key;
                return (
                  <div
                    key={key}
                    className="flex items-center gap-2 rounded-full border border-border bg-bg-base/80 px-3 py-2"
                  >
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-accent/15 text-sm font-semibold text-accent"
                      aria-hidden="true"
                    >
                      {name.slice(0, 1)}
                    </span>
                    <span className="text-xs text-text-primary">{name}</span>
                  </div>
                );
              })}
            </div>
            <div
              className="mt-5 grid gap-2 sm:grid-cols-4"
              aria-label={sfProjectCopy.text("/source_886a739bfe333828b9b29915")}
            >
              {(
                viewerProjection?.scenes ??
                campaign.scenes.map(() => ({
                  status: "locked" as const,
                  title: null,
                }))
              ).map((scene, index) => (
                <div
                  key={index}
                  className={`rounded border p-2 text-center text-[10px] ${scene.status === "current" ? "border-accent bg-accent/10 text-accent" : scene.status === "opened" ? "border-success/40 text-success" : "border-border text-text-muted"}`}
                >
                  {scene.title ?? <SfProjectMessage2 id="/source_4525063df174f70cabc6b8e8" params={{p0: (`${(index + 1)}`)}} />}
                </div>
              ))}
            </div>
            <div className="mt-4 grid gap-2 text-[10px] text-text-muted sm:grid-cols-2">
              <p>
                <SfProjectMessage id="/source_2a3bbd6b6316066fc5e43ecb" /></p>
              <p>
                <SfProjectMessage id="/source_6a187a4699da944ee91e23b9" /></p>
            </div>
          </section>
        )}
        {!product.sessionZero.completed ? (
          <section
            className="rounded border border-warning/40 bg-warning/5 p-4"
            data-testid="ttrpg-session-zero"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_c21804968f13128a9718dc6b" params={{p0: (<ShieldCheck className="h-4 w-4 text-warning" />)}} /></div>
            <p className="mt-2 text-xs leading-5 text-text-secondary">
              {campaign.sessionZero.premise}
            </p>
            {campaign.contentWarnings.length > 0 && (
              <p className="mt-2 text-xs text-warning"><SfProjectMessage id="/source_a4004714a94a0b4706183ac3" params={{p0: (campaign.contentWarnings.join("、"))}} /></p>
            )}
            <div
              className="mt-3 grid gap-2 sm:grid-cols-2"
              data-testid="ttrpg-session-zero-consent-checklist"
            >
              {campaign.sessionZero.consentChecklist.map((label, index) => {
                const key = `consent.${index + 1}`;
                return (
                  <label
                    key={key}
                    className="flex items-start gap-2 rounded border border-border bg-bg-base p-2 text-xs text-text-secondary"
                  >
                    <input
                      type="checkbox"
                      checked={acceptedItems.has(key)}
                      onChange={() =>
                        setAcceptedItems((current) => {
                          const next = new Set(current);
                          if (next.has(key)) next.delete(key);
                          else next.add(key);
                          return next;
                        })
                      }
                    />
                    <span>{label}</span>
                  </label>
                );
              })}
            </div>
            <div className="mt-3 grid gap-2 text-xs text-text-muted sm:grid-cols-3">
              <div><SfProjectMessage id="/source_3d7ff779ec5d9d9349ee16f8" params={{p0: (<strong className="text-text-primary">
                  {campaign.sessionZero.pauseSignal}
                </strong>)}} /></div>
              <div><SfProjectMessage id="/source_069bf718e88fb53b6059d9f9" params={{p0: (campaign.sessionZero.veils.join("、") || getSfHelperCopy().text("/source_8c97e856694651e5046198d6"))}} /></div>
              <div><SfProjectMessage id="/source_54b7e68cbacc8b83a3bbc7db" params={{p0: (campaign.sessionZero.openDoor ? getSfHelperCopy().text("/source_83063f6f9e718f4ecfdfd459") : getSfHelperCopy().text("/source_19a6d2c7f12156d0d30ed3c3"))}} /></div>
            </div>
            <div
              className="mt-4 space-y-2"
              data-testid="ttrpg-session-participants"
            >
              <div className="text-xs font-medium text-text-primary">
                <SfProjectMessage id="/source_f5aa2416b6c2e15dd52bcb2d" /></div>
              {participants.map((row) => {
                const actorName = row.actorKey
                  ? (props.state.entities[row.actorKey]?.name ?? row.actorKey)
                  : row.role === "gm"
                    ? "KP / GM"
                    : row.seatKey;
                const aiEnabled =
                  row.controller === "ai" || row.controller === "hybrid";
                const save = (
                  changes: Parameters<
                    typeof configureTtrpgSessionParticipantV2
                  >[0],
                ) =>
                  void run(
                    async () => {
                      await configureTtrpgSessionParticipantV2(changes);
                      setParticipants(
                        await readTtrpgSessionParticipantsV2(props.session.id!),
                      );
                    },
                    { refresh: false },
                  );
                return (
                  <article
                    key={row.seatKey}
                    className="rounded border border-border bg-bg-base p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <strong className="text-xs text-text-primary">
                          {actorName}
                        </strong>
                        <span className="ml-2 text-[9px] text-text-muted"><SfProjectMessage id="/source_adedc491393edfb1b3086b80" params={{p0: (row.seatKey), p1: (row.revision)}} /></span>
                      </div>
                      <select
                        aria-label={sfProjectCopy2.text("/source_cc67cd7ce04f0fa219fb9dee", {p0: (`${(actorName)}`)})}
                        value={row.controller}
                        disabled={busy}
                        onChange={(event) => {
                          const controller = event.target
                            .value as TtrpgSessionParticipantRecordV2["controller"];
                          save({
                            sessionId: props.session.id!,
                            seatKey: row.seatKey,
                            expectedRevision: row.revision,
                            commandId: commandId(
                              "seat-controller",
                              props.session.id!,
                              row.revision,
                              row.seatKey,
                            ),
                            requestedByViewerKey: "viewer.gm",
                            controller,
                            assignmentState:
                              controller === "vacant" ? "vacant" : "assigned",
                          });
                        }}
                        className="rounded border border-border bg-bg-surface px-2 py-1 text-[10px] text-text-primary"
                      >
                        <option value="human"><SfProjectMessage id="/source_271684499104db94fee1e9d4" /></option>
                        <option value="ai"><SfProjectMessage3 id="/source_612057c203ff9f70b69bb604" /></option>
                        <option value="hybrid"><SfProjectMessage id="/source_6f0ea2295e33679bd00dc8ac" /></option>
                        {row.role === "player" && (
                          <option value="vacant"><SfProjectMessage id="/source_f36eab64ff821fcf61450fbe" /></option>
                        )}
                      </select>
                    </div>
                    <div className="mt-2 grid gap-2 text-[10px] text-text-secondary sm:grid-cols-4">
                      <label className="flex items-center gap-2"><SfProjectMessage id="/source_781feec5b06928e2a7b33e73" params={{p0: (<input
                          type="checkbox"
                          checked={row.consent.aiIdentityDisclosed}
                          disabled={busy}
                          onChange={(event) =>
                            save({
                              sessionId: props.session.id!,
                              seatKey: row.seatKey,
                              expectedRevision: row.revision,
                              commandId: commandId(
                                "seat-ai-disclosure",
                                props.session.id!,
                                row.revision,
                                row.seatKey,
                              ),
                              requestedByViewerKey: "viewer.gm",
                              consent: {
                                aiIdentityDisclosed: event.target.checked,
                              },
                            })
                          }
                        />)}} /></label>
                      <label className="flex items-center gap-2"><SfProjectMessage id="/source_bdfb32f9b65c040135e38102" params={{p0: (<input
                          type="checkbox"
                          checked={row.consent.aiAdviceAllowed}
                          disabled={busy || !row.consent.aiIdentityDisclosed}
                          onChange={(event) =>
                            save({
                              sessionId: props.session.id!,
                              seatKey: row.seatKey,
                              expectedRevision: row.revision,
                              commandId: commandId(
                                "seat-ai-advice",
                                props.session.id!,
                                row.revision,
                                row.seatKey,
                              ),
                              requestedByViewerKey: "viewer.gm",
                              consent: {
                                aiAdviceAllowed: event.target.checked,
                              },
                            })
                          }
                        />)}} /></label>
                      <label className="flex items-center gap-2"><SfProjectMessage id="/source_d3e165e754a08d1161918482" params={{p0: (<input
                          type="checkbox"
                          checked={row.consent.aiSubstitutionAllowed}
                          disabled={
                            busy ||
                            !row.consent.aiIdentityDisclosed ||
                            row.controller === "ai"
                          }
                          onChange={(event) =>
                            save({
                              sessionId: props.session.id!,
                              seatKey: row.seatKey,
                              expectedRevision: row.revision,
                              commandId: commandId(
                                "seat-ai-substitute",
                                props.session.id!,
                                row.revision,
                                row.seatKey,
                              ),
                              requestedByViewerKey: "viewer.gm",
                              consent: {
                                aiSubstitutionAllowed: event.target.checked,
                              },
                              substitutionPolicy: event.target.checked
                                ? "with-owner-consent"
                                : "never",
                            })
                          }
                        />)}} /></label>
                      {row.role === "player" && (
                        <label className="flex items-center gap-2"><SfProjectMessage id="/source_d157550fbaa802169d498ca5" params={{p0: (<input
                            type="checkbox"
                            checked={row.consent.generatedPortraitAllowed}
                            disabled={busy}
                            onChange={(event) =>
                              save({
                                sessionId: props.session.id!,
                                seatKey: row.seatKey,
                                expectedRevision: row.revision,
                                commandId: commandId(
                                  "seat-generated-portrait",
                                  props.session.id!,
                                  row.revision,
                                  row.seatKey,
                                ),
                                requestedByViewerKey: "viewer.gm",
                                consent: {
                                  generatedPortraitAllowed:
                                    event.target.checked,
                                },
                              })
                            }
                          />)}} /></label>
                      )}
                    </div>
                    {aiEnabled && !row.consent.aiIdentityDisclosed && (
                      <p className="mt-2 text-[10px] text-warning">
                        <SfProjectMessage id="/source_bd01d23889fa72e3dc0b6382" /></p>
                    )}
                  </article>
                );
              })}
            </div>
            <p
              className={`mt-3 text-xs ${rosterReady ? "text-success" : "text-warning"}`}
            ><SfProjectMessage id="/source_b81c444ac05714181dc94de7" params={{p0: (selectedCharacterKeys.size), p1: (" "), p2: (campaign.playerCount.minimum), p3: (campaign.playerCount.maximum), p4: (" ")}} /></p>
            {!participantReady && (
              <p className="mt-2 text-xs text-warning">
                <SfProjectMessage id="/source_49f3c416796d2b207668df25" /></p>
            )}
            <button
              disabled={
                busy || !allSafetyAccepted || !rosterReady || !participantReady
              }
              onClick={() =>
                void run(async () => {
                  const version = await readProductRuntimeStateVersion(
                    props.session.id!,
                  );
                  await completeTtrpgSessionZero({
                    sessionId: props.session.id!,
                    commandId: commandId(
                      "session-zero",
                      props.session.id!,
                      version.sequence,
                    ),
                    baseSequence: version.sequence,
                    baseStateHash: version.stateHash,
                    acceptedItemKeys: [...acceptedItems],
                    selectedCharacterKeys: [...selectedCharacterKeys],
                    completedBy: "gm",
                  });
                })
              }
              className="mt-4 rounded bg-accent px-4 py-2 text-xs text-white disabled:opacity-40"
            >
              <SfProjectMessage id="/source_b5994996108373c7a9b2b3b0" /></button>
          </section>
        ) : (
          <div className="flex items-center gap-2 rounded border border-success/30 bg-success/5 px-3 py-2 text-xs text-success"><SfProjectMessage id="/source_afb427947a7cda945b9abf95" params={{p0: (<CheckCircle2 className="h-4 w-4" />)}} /></div>
        )}

        {product.sessionZero.completed && (
          <section
            className={`rounded border p-3 ${safetyPaused ? "border-warning/50 bg-warning/10" : "border-success/30 bg-success/5"}`}
            data-testid="ttrpg-safety-control"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
                  {safetyPaused ? (
                    <PauseCircle className="h-4 w-4 text-warning" />
                  ) : (
                    <ShieldCheck className="h-4 w-4 text-success" />
                  )}
                  {safetyPaused ? <SfProjectMessage2 id="/source_a40453a547ec43c6a1bf72f9" /> : <SfProjectMessage2 id="/source_b35ac66cb18fa200359ad742" />}
                </div>
                <p className="mt-1 text-xs text-text-muted">
                  <SfProjectMessage id="/source_c17d88f602e98e742d62670c" /></p>
                {safetyPaused && (
                  <p className="mt-1 text-xs text-warning"><SfProjectMessage id="/source_0f5f84640216b13607eee721" params={{p0: (product.safety.reason)}} /></p>
                )}
              </div>
              {safetyPaused ? (
                <button
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      const version = await readProductRuntimeStateVersion(
                        props.session.id!,
                      );
                      await changeTtrpgSafetyStatus({
                        sessionId: props.session.id!,
                        commandId: commandId(
                          "safety-resume",
                          props.session.id!,
                          version.sequence,
                        ),
                        baseSequence: version.sequence,
                        baseStateHash: version.stateHash,
                        status: "active",
                        reason: null,
                        changedBy: "gm",
                      });
                    })
                  }
                  className="rounded bg-success px-3 py-1.5 text-xs text-white disabled:opacity-40"
                ><SfProjectMessage id="/source_fe9eb6713ccc7ebc491e6f2e" params={{p0: (<PlayCircle className="mr-1 inline h-3.5 w-3.5" />)}} /></button>
              ) : (
                <div className="flex min-w-[260px] flex-1 flex-wrap justify-end gap-2">
                  {!theaterMode && <input
                    value={safetyReason}
                    onChange={(event) => setSafetyReason(event.target.value)}
                    aria-label={sfProjectCopy.text("/source_c724b681da3ea4de08d40af7")}
                    className="min-w-[220px] flex-1 rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                  />}
                  <button
                    disabled={busy || (!theaterMode && !safetyReason.trim())}
                    onClick={() =>
                      void run(async () => {
                        const version = await readProductRuntimeStateVersion(
                          props.session.id!,
                        );
                        await changeTtrpgSafetyStatus({
                          sessionId: props.session.id!,
                          commandId: commandId(
                            "safety-pause",
                            props.session.id!,
                            version.sequence,
                          ),
                          baseSequence: version.sequence,
                          baseStateHash: version.stateHash,
                          status: "paused",
                          reason: theaterMode
                            ? sfDisplayCopy3.text("/source_91d7a326cc9fe9da1c99bfa0")
                            : safetyReason,
                          changedBy: "player",
                        });
                      })
                    }
                    className="rounded border border-warning/50 px-3 py-1.5 text-xs text-warning disabled:opacity-40"
                  ><SfProjectMessage id="/source_ec7cc08237471bf57b78809f" params={{p0: (<PauseCircle className="mr-1 inline h-3.5 w-3.5" />)}} /></button>
                </div>
              )}
            </div>
          </section>
        )}

        </>}
        {props.panel === "room" && frozen.onlineReleaseHash == null && <p><SfProjectMessage id="/source_48261201430365992c0857d0" /></p>}
        {(!props.panel || props.panel === "room") && frozen.onlineReleaseHash != null &&
          (product.sessionZero.completed ||
            props.initialOnlineHandoff != null) && (
            <TtrpgOnlineRoomPanel
              releaseHash={frozen.onlineReleaseHash}
              selectedCharacterKeys={[
                ...new Set([
                  ...product.sessionZero.selectedCharacterKeys,
                  ...(props.initialOnlineHandoff
                    ? [props.initialOnlineHandoff.actorKey]
                    : []),
                ]),
              ]}
              characterNames={Object.fromEntries(
                [
                  ...new Set([
                    ...product.sessionZero.selectedCharacterKeys,
                    ...(props.initialOnlineHandoff
                      ? [props.initialOnlineHandoff.actorKey]
                      : []),
                  ]),
                ].map((key) => [key, props.state.entities[key]?.name ?? key]),
              )}
              initialHandoff={props.initialOnlineHandoff}
              onInitialHandoffConsumed={props.onOnlineHandoffConsumed}
              publicPresentation={theaterMode}
            />
          )}

        {!publicProjectionUnavailable && <>
        {(!props.panel || props.panel === "tabletop") && product.sessionZero.completed &&
          viewerProjection?.media &&
          runtimeMediaScope &&
          runtimeMediaViewerKey && (
            <TtrpgRuntimeMediaPanel
              sessionId={props.session.id!}
              scope={runtimeMediaScope}
              runtimePackage={frozen.runtimePackage}
              source={frozen.source}
              media={viewerProjection.media}
              viewerKey={runtimeMediaViewerKey}
              disabled={busy || theaterMode}
              publicPresentation={theaterMode}
              onChanged={props.onChanged}
            />
          )}

        {viewerProjection?.tabletop && (
          <TabletopBoard
            tabletop={viewerProjection.tabletop}
            state={props.state}
            mode={viewerRole}
            actorKey={viewerRole === "spectator" ? null : mode === "gm" ? "gm" : clueRecipientKey}
            selectedTokenKey={selectedTokenKey}
            disabled={busy || safetyPaused || !!product.ending || theaterMode}
            onSelect={setSelectedTokenKey}
            onOperation={commitTabletop}
          />
        )}

        {!product.sessionZero.completed && builderTemplate && (
          <section hidden={Boolean(props.panel && !["inventory"].includes(props.panel))}
            className="rounded border border-border bg-bg-base p-4"
            data-testid="ttrpg-character-builder"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_aac2ea3b66afe374c406fe50" params={{p0: (<Pencil className="h-4 w-4 text-accent" />)}} /></div>
            <p className="mt-1 text-xs text-text-muted">
              <SfProjectMessage id="/source_0e5eddb63a718d50e0bda4c2" /></p>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <label className="grid gap-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_598e8c54e45889d8b16cd86c" params={{p0: (<select
                  value={builderCharacterKey}
                  onChange={(event) =>
                    setBuilderCharacterKey(event.target.value)
                  }
                  className="rounded border border-border bg-bg-surface px-2 py-1.5 text-xs text-text-primary"
                >
                  {playerTemplates.map((character) => (
                    <option
                      key={character.characterKey}
                      value={character.characterKey}
                    >
                      {props.state.entities[character.characterKey]?.name ??
                        character.name}
                    </option>
                  ))}
                </select>)}} /></label>
              <label className="grid gap-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_3d659dfffbd498077dc1a87d" params={{p0: (<input
                  value={builderName}
                  maxLength={300}
                  onChange={(event) => setBuilderName(event.target.value)}
                  className="rounded border border-border bg-bg-surface px-2 py-1.5 text-xs text-text-primary"
                />)}} /></label>
            </div>
            <label className="mt-3 grid gap-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_447a57683a849b8253fa10f5" params={{p0: (<textarea
                value={builderDescription}
                maxLength={20_000}
                rows={3}
                onChange={(event) => setBuilderDescription(event.target.value)}
                className="rounded border border-border bg-bg-surface p-2 text-xs text-text-primary"
              />)}} /></label>
            <details
              open
              className="mt-3 rounded border border-border bg-bg-surface p-3"
              data-testid="ttrpg-complete-character-identity"
            >
              <summary className="cursor-pointer text-xs font-semibold text-text-primary">
                <SfProjectMessage id="/source_dbd5fbff7c6217bb4f8a6ead" /></summary>
              <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {CHARACTER_IDENTITY_TEXT_FIELDS.map(([field, label]) => (
                  <label
                    key={field}
                    className={`grid gap-1 text-[10px] text-text-muted ${field === "appearance" || field === "portrayal" || field === "voice" ? "md:col-span-2 xl:col-span-3" : ""}`}
                  >
                    {label}
                    {field === "appearance" ||
                    field === "portrayal" ||
                    field === "voice" ? (
                      <textarea
                        rows={2}
                        value={
                          typeof builderIdentity[field] === "string"
                            ? String(builderIdentity[field])
                            : ""
                        }
                        onChange={(event) =>
                          setBuilderIdentity((current) => ({
                            ...current,
                            [field]: event.target.value,
                          }))
                        }
                        className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary"
                      />
                    ) : (
                      <input
                        value={
                          typeof builderIdentity[field] === "string"
                            ? String(builderIdentity[field])
                            : ""
                        }
                        onChange={(event) =>
                          setBuilderIdentity((current) => ({
                            ...current,
                            [field]: event.target.value,
                          }))
                        }
                        className="rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                      />
                    )}
                  </label>
                ))}
                <label className="grid gap-1 text-[10px] text-text-muted md:col-span-2 xl:col-span-3"><SfProjectMessage id="/source_0ae9976eef7cf31faa8516fe" params={{p0: (<textarea
                    rows={4}
                    value={
                      typeof builderIdentity.background === "string"
                        ? builderIdentity.background
                        : ""
                    }
                    onChange={(event) =>
                      setBuilderIdentity((current) => ({
                        ...current,
                        background: event.target.value,
                      }))
                    }
                    className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary"
                  />)}} /></label>
                {CHARACTER_IDENTITY_LIST_FIELDS.map(([field, label]) => (
                  <label
                    key={field}
                    className="grid gap-1 text-[10px] text-text-muted"
                  >
                    {label}
                    <span className="text-[9px]"><SfProjectMessage3 id="/source_c1cf8a29541a84c6660bff31" /></span>
                    <textarea
                      rows={3}
                      value={
                        Array.isArray(builderIdentity[field])
                          ? (builderIdentity[field] as string[]).join("\n")
                          : ""
                      }
                      onChange={(event) =>
                        setBuilderIdentity((current) => ({
                          ...current,
                          [field]: event.target.value
                            .split("\n")
                            .map((item) => item.trim())
                            .filter(Boolean),
                        }))
                      }
                      className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary"
                    />
                  </label>
                ))}
              </div>
              <p className="mt-3 text-[10px] leading-4 text-text-muted">
                <SfProjectMessage id="/source_794cc2705991192652639a6d" /></p>
            </details>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {rulePack.attributes.map((attribute) => (
                <label
                  key={attribute.key}
                  className="grid gap-1 rounded border border-border bg-bg-surface p-2 text-[10px] text-text-muted"
                >
                  <span>
                    {attribute.name}（{attribute.minimum}–{attribute.maximum}）
                  </span>
                  <input
                    type="number"
                    min={attribute.minimum}
                    max={attribute.maximum}
                    step={1}
                    value={
                      builderAttributes[attribute.key] ?? attribute.defaultValue
                    }
                    onChange={(event) =>
                      setBuilderAttributes((current) => ({
                        ...current,
                        [attribute.key]: Number(event.target.value),
                      }))
                    }
                    className="rounded border border-border bg-bg-base px-2 py-1 text-xs text-text-primary"
                  />
                </label>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <span
                className={`text-xs ${builderAllocated === builderBudget ? "text-success" : "text-warning"}`}
              ><SfProjectMessage id="/source_72897a187dd8971837fd1615" params={{p0: (builderAllocated), p1: (builderBudget)}} /></span>
              <button
                disabled={
                  busy ||
                  !builderName.trim() ||
                  !builderDescription.trim() ||
                  builderAllocated !== builderBudget
                }
                onClick={() =>
                  void run(async () => {
                    const version = await readProductRuntimeStateVersion(
                      props.session.id!,
                    );
                    await customizeTtrpgPlayerCharacterV1({
                      sessionId: props.session.id!,
                      commandId: commandId(
                        "character",
                        props.session.id!,
                        version.sequence,
                        builderCharacterKey,
                      ),
                      baseSequence: version.sequence,
                      baseStateHash: version.stateHash,
                      characterKey: builderCharacterKey,
                      name: builderName,
                      description: builderDescription,
                      attributes: builderAttributes,
                      identity: builderIdentity,
                    });
                  })
                }
                className="rounded bg-accent px-3 py-1.5 text-xs text-white disabled:opacity-40"
              >
                <SfProjectMessage id="/source_5fe1bed265c0588ce5505dfb" /></button>
            </div>
          </section>
        )}

        {mode === "gm" && (
          <section hidden={Boolean(props.panel && !["tabletop"].includes(props.panel))}
            className="rounded border border-border bg-bg-base p-4"
            data-testid="ttrpg-gm-prep-board"
            aria-label={sfProjectCopy.text("/source_c08c3a9605b3fedb3a664c98")}
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_0fd696e2f5a16c58186a79b9" params={{p0: (<Target className="h-4 w-4 text-accent" />)}} /></div>
            <p className="mt-1 text-xs text-text-muted">
              <SfProjectMessage id="/source_76443da12fe79edbb87addb1" /></p>
            <div className="mt-3 grid gap-2 text-xs sm:grid-cols-4">
              <div className="rounded bg-bg-surface p-3">
                <span className="block text-[10px] text-text-muted">
                  <SfProjectMessage id="/source_676abfcdaf614cfea3c554f9" /></span>
                <strong><SfProjectMessage id="/source_e09255d7737cdc4fd9c18385" params={{p0: (campaign.scenes.length)}} /></strong>
              </div>
              <div className="rounded bg-bg-surface p-3">
                <span className="block text-[10px] text-text-muted">
                  <SfProjectMessage id="/source_3d6043dcf961ce7dda7b4dfd" /></span>
                <strong><SfProjectMessage id="/source_9c36867c2b56304c7c69aa03" params={{p0: (campaign.clues.filter((clue) => clue.required).length)}} /></strong>
              </div>
              <div className="rounded bg-bg-surface p-3">
                <span className="block text-[10px] text-text-muted">
                  <SfProjectMessage id="/source_9d18df3d6bef5bb907a04d1e" /></span>
                <strong><SfProjectMessage id="/source_0bb2c9a61d1bc91b26d27c40" params={{p0: (campaign.clues.filter(
                      (clue) =>
                        clue.required && clue.discoveryPaths.length >= 2,
                    ).length), p1: (" ")}} /></strong>
              </div>
              <div className="rounded bg-bg-surface p-3">
                <span className="block text-[10px] text-text-muted">
                  <SfProjectMessage id="/source_90b405d164e17ff9bdda1bd9" /></span>
                <strong><SfProjectMessage id="/source_61ade1380177a5becb6c2bc9" params={{p0: (campaign.handouts.filter((handout) => !handout.assetKey)
                      .length), p1: (" ")}} /></strong>
              </div>
            </div>
            <div className="mt-3 grid gap-3 lg:grid-cols-2">
              <div className="rounded border border-border bg-bg-surface p-3">
                <div className="text-xs font-semibold text-text-primary">
                  <SfProjectMessage id="/source_9bf07fe944ef02eab133e580" /></div>
                <ol className="mt-2 space-y-2">
                  {campaign.scenes.map((scene) => {
                    const active = currentScene?.sceneKey === scene.sceneKey;
                    const opened = product.openedSceneKeys.includes(
                      scene.sceneKey,
                    );
                    return (
                      <li
                        key={scene.sceneKey}
                        className={`rounded border p-2 text-xs ${active ? "border-accent bg-accent/5" : "border-border"}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-text-primary">
                            {scene.title}
                          </strong>
                          <span className="text-[10px] text-text-muted">
                            {active ? <SfProjectMessage2 id="/source_cb62ebd689ee8f2076e71579" /> : opened ? <SfProjectMessage2 id="/source_8a4ef3e48e4e8a5a35b62a67" /> : <SfProjectMessage2 id="/source_3cffa9757b693b528a5eccc0" />}
                          </span>
                        </div>
                        <p className="mt-1 text-text-muted"><SfProjectMessage id="/source_c36eb789fc6a1a0aabe3f74a" params={{p0: (scene.nextSceneKeys
                            .map(
                              (key) =>
                                campaign.scenes.find(
                                  (item) => item.sceneKey === key,
                                )?.title ?? key,
                            )
                            .join("、") || getSfHelperCopy().text("/source_6027805e45610d31237e5689")), p1: (" "), p2: (scene.clueKeys.length)}} /></p>
                        <p className="mt-1 text-warning"><SfProjectMessage id="/source_86205a5aa316df48957ef5d8" params={{p0: (scene.failureForward)}} /></p>
                      </li>
                    );
                  })}
                </ol>
              </div>
              <div className="rounded border border-border bg-bg-surface p-3">
                <div className="text-xs font-semibold text-text-primary">
                  <SfProjectMessage id="/source_15c0e7ebda2b85717f10573d" /></div>
                <div className="mt-2 space-y-2">
                  {npcTemplates.map((npc) => {
                    const profile = npc.gmProfile ?? {
                      objective: sfDisplayCopy3.text("/source_820a2a85504803fdebf6c013", { p0: `${(npc.description)}` }),
                      leverage: sfDisplayCopy3.text("/source_9ce46886e97c8ce28ee72d93"),
                      secret: sfDisplayCopy3.text("/source_1e74be9adb163dfab85e3571"),
                      portrayal: sfDisplayCopy3.text("/source_bf6dd0c37f4b99c7faa18768"),
                      escalation: sfDisplayCopy3.text("/source_bd2556358dae6c698389036d"),
                    };
                    return (
                      <details
                        key={npc.characterKey}
                        className="rounded border border-border bg-bg-base px-3 py-2 text-xs"
                      >
                        <summary className="cursor-pointer font-medium text-text-primary">
                          {npc.name}
                        </summary>
                        <dl className="mt-2 grid gap-2 text-text-secondary">
                          <div>
                            <dt className="text-[10px] text-text-muted">
                              <SfProjectMessage4 id="/source_5ff3eb2b714fce20590d97d4" /></dt>
                            <dd>{profile.objective}</dd>
                          </div>
                          <div>
                            <dt className="text-[10px] text-text-muted">
                              <SfProjectMessage id="/source_ce25524782a44a4240dbf4f0" /></dt>
                            <dd>{profile.leverage}</dd>
                          </div>
                          <div>
                            <dt className="text-[10px] text-text-muted">
                              <SfProjectMessage id="/source_062a2931da683a9897c5a0b5" /></dt>
                            <dd>{profile.secret}</dd>
                          </div>
                          <div>
                            <dt className="text-[10px] text-text-muted">
                              <SfProjectMessage id="/source_646f2d44f7b5170dd1e15914" /></dt>
                            <dd>{profile.portrayal}</dd>
                          </div>
                          <div>
                            <dt className="text-[10px] text-text-muted">
                              <SfProjectMessage id="/source_a84504cf0ca22a2d843bdc7a" /></dt>
                            <dd>{profile.escalation}</dd>
                          </div>
                        </dl>
                      </details>
                    );
                  })}
                  {npcTemplates.length === 0 && (
                    <p className="text-xs text-warning">
                      <SfProjectMessage id="/source_4a58332f2e2b72ca28214df2" /></p>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        <section hidden={Boolean(props.panel && !["inventory"].includes(props.panel))}>
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_1c5e03f8e8cda2900f120438" params={{p0: (<Users className="h-4 w-4 text-accent" />)}} /></div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {playerTemplates
              .filter(
                (character) =>
                  !product.sessionZero.completed ||
                  selectedCharacterKeys.has(character.characterKey),
              )
              .map((character) => {
                const entity = props.state.entities[character.characterKey];
                const displayName = entity?.name ?? character.name;
                const displayDescription =
                  typeof entity?.attributes.identity === "string"
                    ? entity.attributes.identity
                    : character.description;
                const active = character.characterKey === activeActorKey;
                const rosterSelected = selectedCharacterKeys.has(
                  character.characterKey,
                );
                return (
                  <button
                    key={character.characterKey}
                    onClick={() => {
                      if (product.sessionZero.completed) {
                        setActorKey(character.characterKey);
                        return;
                      }
                      setSelectedCharacterKeys((current) => {
                        const next = new Set(current);
                        if (next.has(character.characterKey))
                          next.delete(character.characterKey);
                        else if (next.size < campaign.playerCount.maximum)
                          next.add(character.characterKey);
                        return next;
                      });
                    }}
                    aria-pressed={
                      product.sessionZero.completed
                        ? clueRecipientKey === character.characterKey
                        : rosterSelected
                    }
                    aria-label={`${product.sessionZero.completed ? getSfHelperCopy().text("/source_325c838e3219fa66e5898a12") : getSfHelperCopy().text("/source_48712c79752e942d9725ae3d")}：${displayName}`}
                    className={`rounded border p-3 text-left ${active ? "border-accent bg-accent/5" : rosterSelected ? "border-success/50 bg-success/5" : "border-border bg-bg-base"}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-sm text-text-primary">
                        {displayName}
                      </strong>
                      <span className="flex gap-1">
                        {rosterSelected && (
                          <span className="rounded bg-success/10 px-2 py-0.5 text-[10px] text-success">
                            <SfProjectMessage id="/source_df8124e8dc1a39094083c2c0" /></span>
                        )}
                        {active && (
                          <span className="rounded bg-accent/10 px-2 py-0.5 text-[10px] text-accent">
                            <SfProjectMessage id="/source_ef26096871c7cc29adb767d1" /></span>
                        )}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-text-muted">
                      {displayDescription}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {rulePack.attributes.map((attribute) => (
                        <span
                          key={attribute.key}
                          className="rounded bg-bg-surface px-2 py-1 text-[10px] text-text-secondary"
                        >
                          {attribute.name}{" "}
                          {numberAttribute(
                            props.state,
                            character.characterKey,
                            attribute.key,
                          ) ?? "—"}
                        </span>
                      ))}
                    </div>
                    <div className="mt-2 text-[10px] text-text-muted">
                      {rulePack.resources
                        .map(
                          (resource) =>
                            `${resource.name} ${numberAttribute(props.state, character.characterKey, `resource.${resource.key}`) ?? "—"}/${numberAttribute(props.state, character.characterKey, `resourceMax.${resource.key}`) ?? "—"}`,
                        )
                        .join(" · ")}
                    </div>
                    {!entity && (
                      <div className="mt-2 text-[10px] text-danger">
                        <SfProjectMessage id="/source_fa06f7d0be520be852f136e3" /></div>
                    )}
                  </button>
                );
              })}
          </div>
        </section>

        {product.sessionZero.completed &&
          selectedCharacterSheet &&
          selectedActorView && (
            <section hidden={Boolean(props.panel && !["inventory"].includes(props.panel))}
              className="rounded border border-border bg-bg-base p-4"
              data-testid="ttrpg-complete-character-sheet"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_42062a017b3b1433f066254a" params={{p0: (<BookOpenText className="h-4 w-4 text-accent" />), p1: (selectedCharacterSheet.identity.name)}} /></div>
                  <p className="mt-1 text-xs text-text-muted">
                    {selectedCharacterSheet.identity.occupation} ·{" "}
                    {selectedCharacterSheet.identity.ancestry} ·{" "}
                    {selectedCharacterSheet.identity.age} ·{" "}
                    {selectedCharacterSheet.identity.pronouns}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1 text-[10px]">
                  <span className="rounded bg-success/10 px-2 py-1 text-success">
                    <SfProjectMessage id="/source_3d45f3e7845ee633dc0a8769" /></span>
                  <span className="rounded bg-success/10 px-2 py-1 text-success">
                    <SfProjectMessage id="/source_44bb826ae0a3248731b16c6f" /></span>
                  <span className="rounded bg-success/10 px-2 py-1 text-success">
                    <SfProjectMessage id="/source_81aec70fef6826e8e49183f5" /></span>
                  <span className="rounded bg-accent/10 px-2 py-1 text-accent">
                    {selectedCharacterSheet.privateFieldsVisible
                      ? <SfProjectMessage2 id="/source_2429aa3b439786830698bcaa" />
                      : <SfProjectMessage2 id="/source_757e89a17ae622181b0298fe" />}
                  </span>
                </div>
              </div>
              <div className="mt-4 grid gap-4 xl:grid-cols-3">
                <article className="rounded border border-border bg-bg-surface p-3 text-xs">
                  <strong className="text-text-primary">
                    <SfProjectMessage id="/source_cc222984a0754df9c4f3e7ca" /></strong>
                  <dl className="mt-2 grid gap-2 text-text-secondary">
                    <div>
                      <dt className="text-[10px] text-text-muted"><SfProjectMessage3 id="/source_699c751b451adcae1c440b5a" /></dt>
                      <dd>{selectedCharacterSheet.identity.appearance}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] text-text-muted"><SfProjectMessage4 id="/source_cc2849f44d00925110bb25bc" /></dt>
                      <dd>{selectedCharacterSheet.identity.background}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] text-text-muted">
                        <SfProjectMessage id="/source_cb89bf00e58c03fe5630333e" /></dt>
                      <dd>
                        {selectedCharacterSheet.identity.shortTermGoal} /{" "}
                        {selectedCharacterSheet.identity.longTermGoal}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] text-text-muted">
                        <SfProjectMessage id="/source_16a6a45d98391276a3032c47" /></dt>
                      <dd>
                        {[
                          ...selectedCharacterSheet.identity.personalityTraits,
                          ...selectedCharacterSheet.identity.beliefs,
                          ...selectedCharacterSheet.identity.flaws,
                        ].join(" · ") || <SfProjectMessage2 id="/source_abcd7f6085638921a934af72" />}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] text-text-muted"><SfProjectMessage id="/source_61777ffe161ee4c27cb40397" /></dt>
                      <dd>
                        {selectedCharacterSheet.identity.publicKnowledge.join(
                          " · ",
                        ) || <SfProjectMessage5 id="/source_030b6e817d46a1f57ec1c1aa" />}
                      </dd>
                    </div>
                    {selectedCharacterSheet.privateFieldsVisible && (
                      <>
                        <div>
                          <dt className="text-[10px] text-warning"><SfProjectMessage id="/source_bf73ec0c1782cb308feeb637" /></dt>
                          <dd>
                            {selectedCharacterSheet.identity.privateKnowledge.join(
                              " · ",
                            ) || <SfProjectMessage5 id="/source_030b6e817d46a1f57ec1c1aa" />}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] text-warning">
                            <SfProjectMessage id="/source_32f6ae58b81253b6a077b73f" /></dt>
                          <dd>
                            {[
                              ...selectedCharacterSheet.identity.fears,
                              ...selectedCharacterSheet.identity.desires,
                            ].join(" · ") || <SfProjectMessage5 id="/source_030b6e817d46a1f57ec1c1aa" />}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] text-warning"><SfProjectMessage id="/source_13527e1b3be295c627764ef2" /></dt>
                          <dd>
                            {[
                              ...selectedCharacterSheet.identity.boundaries,
                              ...selectedCharacterSheet.identity.safetyNotes,
                            ].join(" · ") || <SfProjectMessage2 id="/source_5076981c88826dc138eff5fd" />}
                          </dd>
                        </div>
                      </>
                    )}
                  </dl>
                </article>
                <article className="rounded border border-border bg-bg-surface p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-text-primary">
                      <SfProjectMessage id="/source_229adc55d5b7aa4843120406" /></strong>
                    <span className="text-[10px] text-accent">
                      {selectedCharacterSheet.rules.progression.model === "rank"
                        ? <SfProjectMessage2 id="/source_845c38a7d46c198cf69102ed" params={{p0: (`${(selectedCharacterSheet.rules.progression.rankKey)}`)}} />
                        : selectedCharacterSheet.rules.progression.model ===
                            "numeric-level"
                          ? <SfProjectMessage2 id="/source_f09f44054b4f5dbd8464cd0e" params={{p0: (`${(selectedCharacterSheet.rules.progression.level)}`)}} />
                          : <SfProjectMessage2 id="/source_94ef08ca28fbaa6809031e26" />}
                    </span>
                  </div>
                  <p className="mt-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_be599799d09539f57154dcce" params={{p0: (product.advancement.currencyName), p1: (" "), p2: (selectedCharacterSheet.rules.progression.experience), p3: (" "), p4: (selectedProgression?.spentCurrency ?? 0), p5: (" "), p6: (selectedGrowthAvailable)}} /></p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {rulePack.attributes.map((attribute) => (
                      <div
                        key={attribute.key}
                        className="rounded border border-border bg-bg-base p-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span>{attribute.name}</span>
                          <strong>
                            {
                              selectedCharacterSheet.rules.attributes[
                                attribute.key
                              ]
                            }
                          </strong>
                        </div>
                        {mayAdvanceSelected &&
                          ["point-buy", "classless"].includes(
                            selectedCharacterSheet.rules.progression.model,
                          ) && (
                            <button
                              disabled={
                                busy ||
                                selectedGrowthAvailable <
                                  rulePack.advancement.attributeIncreaseCost ||
                                selectedCharacterSheet.rules.attributes[
                                  attribute.key
                                ] >=
                                  Math.min(
                                    attribute.maximum,
                                    rulePack.advancement.maximumAttributeValue,
                                  )
                              }
                              onClick={() =>
                                void run(async () => {
                                  const version =
                                    await readProductRuntimeStateVersion(
                                      props.session.id!,
                                    );
                                  await advanceTtrpgCharacterV1({
                                    sessionId: props.session.id!,
                                    commandId: commandId(
                                      "advance-attribute",
                                      props.session.id!,
                                      version.sequence,
                                      `${selectedActorKey}.${attribute.key}`,
                                    ),
                                    baseSequence: version.sequence,
                                    baseStateHash: version.stateHash,
                                    characterKey: selectedActorKey,
                                    kind: "attribute",
                                    targetKey: attribute.key,
                                  });
                                })
                              }
                              className="mt-1 text-[9px] text-accent disabled:text-text-muted"
                            >
                              +1（{rulePack.advancement.attributeIncreaseCost}）
                            </button>
                          )}
                      </div>
                    ))}
                  </div>
                  <div className="mt-3">
                    <span className="text-[10px] text-text-muted"><SfProjectMessage id="/source_99aea2f9131ad6dad0e5f8ee" /></span>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {Object.entries(selectedCharacterSheet.rules.skills).map(
                        ([skillKey, value]) => (
                          <span
                            key={skillKey}
                            className="rounded bg-bg-base px-2 py-1 text-[10px]"
                          >
                            {rulePack.actions.find(
                              (action) => action.key === skillKey,
                            )?.name ?? skillKey}{" "}
                            {value}
                            {mayAdvanceSelected &&
                              selectedCharacterSheet.rules.progression.model !==
                                "rank" && (
                                <button
                                  disabled={
                                    busy ||
                                    selectedGrowthAvailable <
                                      (rulePack.advancement.skillIncreaseCost ??
                                        rulePack.advancement
                                          .attributeIncreaseCost) ||
                                    value >=
                                      (rulePack.advancement.maximumSkillValue ??
                                        10)
                                  }
                                  onClick={() =>
                                    void run(async () => {
                                      const version =
                                        await readProductRuntimeStateVersion(
                                          props.session.id!,
                                        );
                                      await advanceTtrpgCharacterV1({
                                        sessionId: props.session.id!,
                                        commandId: commandId(
                                          "advance-skill",
                                          props.session.id!,
                                          version.sequence,
                                          `${selectedActorKey}.${skillKey}`,
                                        ),
                                        baseSequence: version.sequence,
                                        baseStateHash: version.stateHash,
                                        characterKey: selectedActorKey,
                                        kind: "skill",
                                        targetKey: skillKey,
                                      });
                                    })
                                  }
                                  className="ml-1 text-accent disabled:text-text-muted"
                                >
                                  +
                                </button>
                              )}
                          </span>
                        ),
                      )}
                    </div>
                  </div>
                  {mayAdvanceSelected &&
                    selectedCharacterSheet.rules.progression.model ===
                      "rank" && (
                      <button
                        disabled={
                          busy ||
                          selectedGrowthAvailable <
                            (rulePack.advancement.rankIncreaseCost ??
                              rulePack.advancement.attributeIncreaseCost) ||
                          selectedCharacterSheet.rules.progression.rankKey ===
                            rulePack.advancement.rankOrder?.[
                              rulePack.advancement.rankOrder.length - 1
                            ]
                        }
                        onClick={() =>
                          void run(async () => {
                            const version = await readProductRuntimeStateVersion(
                              props.session.id!,
                            );
                            await advanceTtrpgCharacterV1({
                              sessionId: props.session.id!,
                              commandId: commandId(
                                "advance-rank",
                                props.session.id!,
                                version.sequence,
                                selectedActorKey,
                              ),
                              baseSequence: version.sequence,
                              baseStateHash: version.stateHash,
                              characterKey: selectedActorKey,
                              kind: "rank",
                              targetKey: "rank",
                            });
                          })
                        }
                        className="mt-3 rounded border border-accent/40 px-3 py-1 text-[10px] text-accent disabled:opacity-40"
                      ><SfProjectMessage id="/source_14caa5ed656ca7d6c1f6e2f5" params={{p0: (rulePack.advancement.rankIncreaseCost ??
                          rulePack.advancement.attributeIncreaseCost)}} /></button>
                    )}
                  {mayAdvanceSelected &&
                    selectedCharacterSheet.rules.progression.model ===
                      "numeric-level" && (
                      <button
                        disabled={
                          busy ||
                          selectedGrowthAvailable <
                            (rulePack.advancement.levelIncreaseCost ??
                              rulePack.advancement.attributeIncreaseCost) ||
                          (selectedCharacterSheet.rules.progression.level ??
                            1) >= (rulePack.advancement.maximumLevel ?? 20)
                        }
                        onClick={() =>
                          void run(async () => {
                            const version = await readProductRuntimeStateVersion(
                              props.session.id!,
                            );
                            await advanceTtrpgCharacterV1({
                              sessionId: props.session.id!,
                              commandId: commandId(
                                "advance-level",
                                props.session.id!,
                                version.sequence,
                                selectedActorKey,
                              ),
                              baseSequence: version.sequence,
                              baseStateHash: version.stateHash,
                              characterKey: selectedActorKey,
                              kind: "level",
                              targetKey: "level",
                            });
                          })
                        }
                        className="mt-3 rounded border border-accent/40 px-3 py-1 text-[10px] text-accent disabled:opacity-40"
                      ><SfProjectMessage id="/source_c88fa028cc4e01676dc03243" params={{p0: (rulePack.advancement.levelIncreaseCost ??
                          rulePack.advancement.attributeIncreaseCost)}} /></button>
                    )}
                </article>
                <article className="rounded border border-border bg-bg-surface p-3 text-xs">
                  <strong className="text-text-primary">
                    <SfProjectMessage id="/source_ff3fc87374456d293f72059a" /></strong>
                  <div className="mt-2 space-y-2">
                    {selectedCharacterSheet.rules.abilityKeys.map(
                      (actionKey) => {
                        const action = rulePack.actions.find(
                          (item) => item.key === actionKey,
                        );
                        const ability =
                          product.abilityStates?.[
                            `${selectedActorKey}::${actionKey}`
                          ];
                        return (
                          <div
                            key={actionKey}
                            className="rounded border border-border bg-bg-base p-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span>{action?.name ?? actionKey}</span>
                              <span className="text-[9px] text-text-muted">
                                {ability?.remainingUses == null
                                  ? <SfProjectMessage2 id="/source_e06b63bd4fe302fd832ca521" />
                                  : <SfProjectMessage2 id="/source_b8c53db09738f76bafbb54a3" params={{p0: (`${(ability.remainingUses)}`)}} />}
                                {ability?.cooldownUntilRound == null
                                  ? ""
                                  : <SfProjectMessage2 id="/source_104ae734d42e9f9fd93e29a0" params={{p0: (`${(ability.cooldownUntilRound)}`)}} />}
                              </span>
                            </div>
                          </div>
                        );
                      },
                    )}
                  </div>
                  {!theaterMode && <div className="mt-3">
                    <span className="text-[10px] text-text-muted">
                      <SfProjectMessage id="/source_23e75ecff80ecad3bf2c7453" /></span>
                    <div className="mt-1 space-y-1">
                      {(product.inventory
                        ? Object.values(product.inventory.items).filter(
                            (item) => item.ownerRef === selectedActorKey,
                          )
                        : []
                      ).map((item) => (
                        <div
                          key={item.itemInstanceId}
                          className="flex justify-between rounded bg-bg-base px-2 py-1 text-[10px]"
                        >
                          <span>
                            {rulePack.items.find(
                              (definition) =>
                                definition.key === item.definitionRef,
                            )?.name ?? item.definitionRef}{" "}
                            ×{item.quantity}
                          </span>
                          <span className="text-text-muted">
                            {item.charges == null ? "" : <SfProjectMessage2 id="/source_92303805c001c20cbd84c152" params={{p0: (`${(item.charges)}`)}} />}
                            {item.durability == null
                              ? ""
                              : <SfProjectMessage2 id="/source_ad8ea2d97a0759d92c92bbcc" params={{p0: (`${(item.durability)}`)}} />}
                            {item.stateTags.length
                              ? ` · ${item.stateTags.join("/")}`
                              : ""}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>}
                  {selectedProgression?.history.length ? (
                    <details className="mt-3">
                      <summary className="cursor-pointer text-[10px] text-accent"><SfProjectMessage id="/source_c8c9e645a31d63082965b247" params={{p0: (selectedProgression.history.length)}} /></summary>
                      <ol className="mt-1 space-y-1 text-[10px] text-text-muted">
                        {selectedProgression.history.map((entry) => (
                          <li key={entry.eventSequence}>
                            #{entry.eventSequence} {entry.kind}:
                            {entry.targetKey} {entry.before}→{entry.after}（-
                            {entry.cost}）
                          </li>
                        ))}
                      </ol>
                    </details>
                  ) : null}
                </article>
              </div>
            </section>
          )}

        <section hidden={Boolean(props.panel && !["tabletop", "inventory"].includes(props.panel))} className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_86c614031087e858998faf12" params={{p0: (<MapPinned className="h-4 w-4 text-accent" />)}} /></div>
            <div className="space-y-2">
              {campaign.scenes.map((scene, sceneIndex) => {
                const active =
                  props.state.ttrpg?.scene?.sceneKey === scene.sceneKey;
                const sceneView = viewerProjection?.scenes[sceneIndex];
                const opened =
                  sceneView?.status === "opened" ||
                  sceneView?.status === "current";
                const canOpen = !props.state.ttrpg?.scene
                  ? scene.sceneKey === product.openingSceneKey
                  : currentScene?.nextSceneKeys.includes(scene.sceneKey) ===
                    true;
                if (mode === "player" && !opened && !active) {
                  return (
                    <article
                      key={scene.sceneKey}
                      className="rounded border border-dashed border-border bg-bg-base p-3"
                    >
                      <strong className="text-sm text-text-muted">
                        <SfProjectMessage id="/source_ec46075527e713c63abbeefb" /></strong>
                      <p className="mt-1 text-xs text-text-muted">
                        <SfProjectMessage id="/source_03827fdf39a85c230d590bc6" /></p>
                    </article>
                  );
                }
                return (
                  <article
                    key={scene.sceneKey}
                    className={`rounded border p-3 ${active ? "border-accent bg-accent/5" : "border-border bg-bg-base"}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <strong className="text-sm text-text-primary">
                          {scene.title}
                        </strong>
                        <p className="mt-1 text-xs leading-5 text-text-muted">
                          {scene.description}
                        </p>
                      </div>
                      {active && (
                        <span className="shrink-0 rounded bg-accent px-2 py-1 text-[10px] text-white">
                          <SfProjectMessage id="/source_cb62ebd689ee8f2076e71579" /></span>
                      )}
                    </div>
                    {mode === "gm" && (
                      <details className="mt-2 text-xs text-warning">
                        <summary className="cursor-pointer">
                          <SfProjectMessage id="/source_a6cc82e0d48f967570f5b42e" /></summary>
                        <p className="mt-1 whitespace-pre-wrap">
                          {scene.gmSecret}
                        </p>
                        <p className="mt-1 text-text-muted"><SfProjectMessage id="/source_af728757ec02d9f9dc1ed43d" params={{p0: (scene.failureForward)}} /></p>
                      </details>
                    )}
                    {mode === "gm" && (
                      <button
                        disabled={
                          busy ||
                          safetyPaused ||
                          !product.sessionZero.completed ||
                          active ||
                          !canOpen ||
                          !!product.ending
                        }
                        onClick={() =>
                          void run(async () => {
                            const version = await readProductRuntimeStateVersion(
                              props.session.id!,
                            );
                            await openTtrpgCampaignScene({
                              sessionId: props.session.id!,
                              commandId: commandId(
                                "scene",
                                props.session.id!,
                                version.sequence,
                                scene.sceneKey,
                              ),
                              baseSequence: version.sequence,
                              baseStateHash: version.stateHash,
                              sceneKey: scene.sceneKey,
                            });
                          })
                        }
                        className="mt-3 rounded border border-border px-3 py-1.5 text-xs text-text-secondary hover:bg-bg-hover disabled:opacity-40"
                      >
                        {active
                          ? <SfProjectMessage2 id="/source_055da4d50c7e652466572e71" />
                          : canOpen
                            ? <SfProjectMessage2 id="/source_e131e08f4358baf0dba359c2" />
                            : <SfProjectMessage2 id="/source_8a558786cc8f9c003e1307f0" />}
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          </div>

          <div className="space-y-4">
            <section className="rounded border border-border bg-bg-base p-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_0bf19b988d5cf40f79d0d6c7" params={{p0: (<Dices className="h-4 w-4 text-accent" />)}} /></div>
              {currentScene && activeActorKey && (
                <p
                  className="mt-2 text-xs text-text-secondary"
                  data-testid="ttrpg-active-actor"
                ><SfProjectMessage id="/source_cb6e15384a858b7e5be4b239" params={{p0: (<strong className="text-text-primary">
                    {props.state.entities[activeActorKey]?.name ??
                      activeActorKey}
                  </strong>), p1: (activePlayerSeat
                    ? ` · ${activePlayerSeat.controller === "human" ? getSfHelperCopy().text("/source_271684499104db94fee1e9d4") : activePlayerSeat.controller === "ai" ? getSfHelperCopy().text("/source_6bec69ed6aa2d922c3ecbd29") : activePlayerSeat.controller === "hybrid" ? getSfHelperCopy().text("/source_a5280c427eb7a4181aa5399f") : getSfHelperCopy().text("/source_f36eab64ff821fcf61450fbe")}`
                    : getSfHelperCopy().text("/source_6ac59fc76f0ddf4161104fe3"))}} /></p>
              )}
              {!currentScene && (
                <p className="mt-2 text-xs text-text-muted">
                  <SfProjectMessage id="/source_b6f824edf794e3105773a506" /></p>
              )}
              {!theaterMode && currentScene &&
              selectedActor &&
              (mode === "gm" ||
                (selectedActor.role === "player" &&
                  selectedActor.characterKey === clueRecipientKey)) ? (
                <div className="mt-3 space-y-2">
                  {product.actionEconomy?.budgets[
                    selectedActor.characterKey
                  ] && (
                    <div
                      className="flex flex-wrap gap-2 text-[10px] text-text-muted"
                      data-testid="ttrpg-action-budget"
                    >
                      <span className="rounded bg-bg-surface px-2 py-1"><SfProjectMessage id="/source_2476c5224b648cc537af8c30" params={{p0: (" "), p1: (product.actionEconomy.budgets[
                            selectedActor.characterKey
                          ].actionsRemaining)}} /></span>
                      <span className="rounded bg-bg-surface px-2 py-1"><SfProjectMessage id="/source_735aeff229ab14795b098c33" params={{p0: (" "), p1: (product.actionEconomy.budgets[
                            selectedActor.characterKey
                          ].reactionsRemaining)}} /></span>
                      <span className="rounded bg-bg-surface px-2 py-1"><SfProjectMessage id="/source_56df1dd86ce771c856155091" params={{p0: (" "), p1: (product.actionEconomy.budgets[
                            selectedActor.characterKey
                          ].freeActionsRemaining)}} /></span>
                    </div>
                  )}
                  {(props.state.ttrpg?.initiative?.entries.length ?? 0) > 0 && (
                    <div
                      className="flex flex-wrap gap-1 text-[10px] text-text-muted"
                      data-testid="ttrpg-initiative-order"
                    ><SfProjectMessage id="/source_46f81c4afac7cf045e388082" params={{p0: (props.state.ttrpg!.initiative!.entries.map((entry) => (
                        <span
                          key={entry.actorKey}
                          className="rounded bg-bg-surface px-2 py-1"
                        >
                          {props.state.entities[entry.actorKey]?.name ??
                            entry.actorKey}{" "}
                          {entry.total}
                        </span>
                      )))}} /></div>
                  )}
                  <div
                    className="rounded border border-accent/30 bg-accent/5 p-3"
                    data-testid="ttrpg-natural-language-intent"
                  >
                    <label className="text-[10px] font-medium text-text-primary"><SfProjectMessage id="/source_ad383b2c77244da1f01658c4" params={{p0: (<textarea
                        value={declaredActionIntent}
                        onChange={(event) =>
                          setDeclaredActionIntent(event.target.value)
                        }
                        rows={3}
                        maxLength={10_000}
                        placeholder={sfProjectCopy.text("/source_2bed659039757a95767f066a")}
                        className="mt-1 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs leading-5 text-text-primary"
                      />)}} /></label>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[10px] text-text-muted">
                        <SfProjectMessage id="/source_8962c74d14932c4c2a80cf4d" /></p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={
                            busy ||
                            safetyPaused ||
                            !declaredActionIntent.trim() ||
                            (mode === "player" &&
                              !selectedPlayerSeat?.viewerKey)
                          }
                          onClick={() =>
                            void run(async () => {
                              const version = await readProductRuntimeStateVersion(
                                props.session.id!,
                              );
                              await submitTtrpgActionIntentV2({
                                sessionId: props.session.id!,
                                commandId: commandId(
                                  "intent-clarify",
                                  props.session.id!,
                                  version.sequence,
                                ),
                                baseSequence: version.sequence,
                                baseStateHash: version.stateHash,
                                intentKey: `intent.${version.sequence + 1}.${selectedActor.characterKey}`,
                                actorKey: selectedActor.characterKey,
                                rawInput: declaredActionIntent,
                                actionKey: null,
                                targetKey: null,
                                submittedBy: {
                                  role: mode,
                                  viewerKey:
                                    mode === "gm"
                                      ? (participants.find(
                                          (row) => row.role === "gm",
                                        )?.viewerKey ?? "gm")
                                      : selectedPlayerSeat!.viewerKey,
                                },
                              });
                            })
                          }
                          className="rounded border border-accent/40 px-2 py-1 text-[10px] text-accent disabled:opacity-40"
                        >
                          <SfProjectMessage id="/source_e8f50334fafa1358d77e9450" /></button>
                        <button
                          type="button"
                          disabled={
                            busy ||
                            safetyPaused ||
                            !declaredActionIntent.trim() ||
                            (mode === "player" &&
                              !selectedPlayerSeat?.viewerKey)
                          }
                          onClick={() =>
                            void commitIntentDisposition({
                              actionKey: null,
                              targetKey: null,
                              terminalStatus: "cancelled",
                              reason:
                                sfDisplayCopy3.text("/source_b248ab7d657be82b93a9151c"),
                            })
                          }
                          className="rounded border border-border px-2 py-1 text-[10px] text-text-muted disabled:opacity-40"
                        >
                          <SfProjectMessage id="/source_e38335507930c7358de83c7c" /></button>
                      </div>
                    </div>
                  </div>
                  {gmActorSummary && (
                    <p
                      className="rounded border border-purple-500/20 bg-purple-500/5 p-2 text-[10px] text-text-muted"
                      data-testid="ttrpg-ai-gm-actor-summary"
                      role="status"
                    >
                      {gmActorSummary}
                    </p>
                  )}
                  {selectedActor?.role === "npc" &&
                    !activePlayerSeat &&
                    gmSeat &&
                    (gmSeat.controller === "ai" ||
                      gmSeat.controller === "hybrid") && (
                      <div
                        className="rounded border border-purple-500/30 bg-purple-500/5 p-3"
                        data-testid="ttrpg-ai-gm-actor-control"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <strong className="text-xs text-text-primary">
                              {gmSeat.controller === "ai"
                                ? <SfProjectMessage2 id="/source_2aa2cf654c5302d8d061389d" />
                                : <SfProjectMessage2 id="/source_8e3f216234e7fc981a5d6d7f" />}
                            </strong>
                            <p className="mt-1 text-[10px] leading-4 text-text-muted"><SfProjectMessage id="/source_ee6cb2de1cc75442d0cbfc20" params={{p0: (gmSeat.controller === "hybrid"
                                ? getSfHelperCopy().text("/source_7bc4b488ee4a98dfef8a401e")
                                : getSfHelperCopy().text("/source_db70234e0f6d5972997cfaba"))}} /></p>
                          </div>
                          {!gmActorCandidate && aiGmDecision.enabled && (
                            <button
                              disabled={
                                busy ||
                                gmActorPendingSequence != null ||
                                safetyPaused ||
                                !props.workspaceScope ||
                                !isAIConfigReady(
                                  resolveRequestConfig(aiConfig, {
                                    category: "runtime.ttrpg-gm",
                                  }).config,
                                )
                              }
                              onClick={() =>
                                void run(async () => {
                                  if (!props.workspaceScope)
                                    throw new SfProjectCopyError("/source_a9085d89145bbfa514af439c", "AI KP 角色行动缺少 WorkspaceScope。");
                                  const {
                                    adoptTtrpgGmActorActionCandidateV1,
                                    generateTtrpgGmActorActionCandidateV1,
                                  } = await import(
                                    "../../lib/ttrpg/gm-actor-harness"
                                  );
                                  const generated =
                                    await generateTtrpgGmActorActionCandidateV1(
                                      { locale: getLang(),
                                        scope: props.workspaceScope,
                                        productRuntimeSessionId: props.session.id!,
                                        objective:
                                          formatProjectCopyText(getLang(), "/source_57af79855949240daf5b96ce", "依据当前 NPC 的目标、已知信息、现场局势和冻结规则，选择一个合理且不替真人玩家做决定的行动。"),
                                        aiConfig,
                                      },
                                    );
                                  if (
                                    generated.candidate
                                      .requiresHumanConfirmation
                                  ) {
                                    setGmActorCandidate(generated.candidate);
                                    setGmActorSummary(
                                      new SfCampaignCopyText("/source_9548fb6d4b1df7c9ff7f669b", "AI 已给出 NPC 行动建议，等待真人 KP 确认。"),
                                    );
                                    return;
                                  }
                                  await adoptTtrpgGmActorActionCandidateV1({
                                    scope: props.workspaceScope,
                                    runId: generated.candidate.runId,
                                  });
                                  const version =
                                    await readProductRuntimeStateVersion(
                                      props.session.id!,
                                    );
                                  setGmActorPendingSequence(version.sequence);
                                  setGmActorSummary(
                                    ((sfCampaignArg0: string) => new SfCampaignCopyText("/source_d85e5aceaa049c05849e320b", `${sfCampaignArg0} 已由 RulePack 结算；正在切换到下一行动者。`, { p0: sfCampaignArg0 }))(`${(generated.candidate.actionName)}`),
                                  );
                                })
                              }
                              className="rounded bg-purple-600 px-3 py-1.5 text-[10px] text-white disabled:opacity-40"
                            >
                              <SfProjectMessage id="/source_0a7e188b70eb5b4b8c7edd7d" /></button>
                          )}
                        </div>
                        {!aiGmDecision.enabled && (
                          <div className="mt-2 rounded border border-warning/30 bg-warning/5 p-2 text-[10px] text-warning">
                            <span>{aiGmDecision.notice}</span>
                            {!aiExperimentEnabled && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void setAiGmExperiment(true)}
                                className="mt-2 block rounded bg-purple-600 px-3 py-1.5 text-[10px] text-white disabled:opacity-40"
                              >
                                <SfProjectMessage id="/source_2bf175469c2547c639b968f7" /></button>
                            )}
                          </div>
                        )}
                        {gmActorCandidate && (
                          <div className="mt-3 rounded border border-border bg-bg-surface p-3">
                            <strong className="text-xs text-text-primary"><SfProjectMessage id="/source_a5100724959380b1feec7c23" params={{p0: (gmActorCandidate.actionName), p1: (gmActorCandidate.targetName
                                ? ` → ${gmActorCandidate.targetName}`
                                : "")}} /></strong>
                            <p className="mt-1 text-xs leading-5 text-text-secondary">
                              {gmActorCandidate.approach}
                            </p>
                            {gmActorCandidate.spokenIntent && (
                              <p className="mt-1 text-xs text-accent">
                                “{gmActorCandidate.spokenIntent}”
                              </p>
                            )}
                            <div className="mt-2 flex gap-2">
                              <button
                                disabled={busy || !props.workspaceScope}
                                onClick={() =>
                                  void run(async () => {
                                    if (!props.workspaceScope)
                                      throw new SfProjectCopyError("/source_59d0aeb3dcf733f3748b315c", "混合 KP 确认缺少 WorkspaceScope。");
                                    const {
                                      adoptTtrpgGmActorActionCandidateV1,
                                    } = await import(
                                      "../../lib/ttrpg/gm-actor-harness"
                                    );
                                    await adoptTtrpgGmActorActionCandidateV1({
                                      scope: props.workspaceScope,
                                      runId: gmActorCandidate.runId,
                                    });
                                    const version =
                                      await readProductRuntimeStateVersion(
                                        props.session.id!,
                                      );
                                    setGmActorPendingSequence(version.sequence);
                                    setGmActorSummary(
                                      ((sfCampaignArg0: string) => new SfCampaignCopyText("/source_a33761e26f56345ca58bf832", `${sfCampaignArg0} 已由真人 KP 确认并完成规则结算。`, { p0: sfCampaignArg0 }))(`${(gmActorCandidate.actionName)}`),
                                    );
                                    setGmActorCandidate(null);
                                  })
                                }
                                className="rounded bg-success px-3 py-1 text-[10px] text-white disabled:opacity-40"
                              >
                                <SfProjectMessage id="/source_cbf18bb46258d4462c02ceaa" /></button>
                              <button
                                disabled={busy || !props.workspaceScope}
                                onClick={() =>
                                  void run(
                                    async () => {
                                        if (!props.workspaceScope)
                                          throw new SfProjectCopyError("/source_f57c4e5a5d82b0982c7c651d", "混合 KP 拒绝缺少 WorkspaceScope。");
                                        const {
                                          rejectTtrpgGmActorActionCandidateV1,
                                        } = await import(
                                          "../../lib/ttrpg/gm-actor-harness"
                                        );
                                        await rejectTtrpgGmActorActionCandidateV1(
                                        {
                                          scope: props.workspaceScope,
                                          runId: gmActorCandidate.runId,
                                        },
                                      );
                                      setGmActorCandidate(null);
                                      setGmActorSummary(
                                        new SfCampaignCopyText("/source_e7d3173e4d2688b1f765a8d8", "真人 KP 已拒绝本次 NPC 行动建议。"),
                                      );
                                    },
                                    { refresh: false },
                                  )
                                }
                                className="rounded border border-border px-3 py-1 text-[10px] text-text-secondary disabled:opacity-40"
                              >
                                <SfProjectMessage id="/source_0f87ff4ffec53b39dde7c6f0" /></button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  {aiPlayerCycleSummary && (
                    <p
                      className="rounded border border-purple-500/20 bg-purple-500/5 p-2 text-[10px] text-text-muted"
                      data-testid="ttrpg-ai-player-cycle-summary"
                      role="status"
                    >
                      {aiPlayerCycleSummary}
                    </p>
                  )}
                  {activePlayerSeat &&
                    (activePlayerSeat.controller === "ai" ||
                      activePlayerSeat.controller === "hybrid") && (
                      <div
                        className="rounded border border-purple-500/30 bg-purple-500/5 p-3"
                        data-testid="ttrpg-ai-player-control"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <strong className="text-xs text-text-primary">
                              {activePlayerSeat.controller === "ai"
                                ? <SfProjectMessage2 id="/source_22316adf7b5bf627da95295f" />
                                : <SfProjectMessage2 id="/source_9c052c87443712fdef14da15" />}
                            </strong>
                            <p className="mt-1 text-[10px] leading-4 text-text-muted"><SfProjectMessage id="/source_4bf32c75229034e258c51581" params={{p0: (activePlayerSeat.controller === "hybrid"
                                ? getSfHelperCopy().text("/source_c151c3d4a564d49c3be198be")
                                : getSfHelperCopy().text("/source_cf489733e92f621f557c7754"))}} /></p>
                          </div>
                          {!playerCandidate && (
                            <button
                              disabled={
                                busy ||
                                aiPlayerCyclePendingSequence != null ||
                                safetyPaused ||
                                !props.workspaceScope ||
                                !isAIConfigReady(
                                  resolveRequestConfig(aiConfig, {
                                    category: "runtime.ttrpg-player",
                                  }).config,
                                )
                              }
                              onClick={() =>
                                void run(async () => {
                                  if (!props.workspaceScope)
                                    throw new SfProjectCopyError("/source_09bcfeb5a691854fccf52545", "AI 玩家缺少 WorkspaceScope。");
                                  const cycle = await runTtrpgAiPlayerCycleV1({
                                    scope: props.workspaceScope,
                                    productRuntimeSessionId: props.session.id!,
                                    aiConfig,
                                  });
                                  const version =
                                    await readProductRuntimeStateVersion(
                                      props.session.id!,
                                    );
                                  if (cycle.committedActions > 0) {
                                    setAiPlayerCyclePendingSequence(
                                      version.sequence,
                                    );
                                  }
                                  const terminal =
                                    cycle.decisions[cycle.decisions.length - 1];
                                  setAiPlayerCycleSummary(
                                    cycle.committedActions > 0
                                      ? ((sfCampaignArg0: string, sfCampaignArg1: SfCampaignCopyText) => new SfCampaignCopyText("/source_369f972ba00fb05776f37615", `已结算 ${sfCampaignArg0} 个 AI 行动；${sfCampaignArg1}。`, { p0: sfCampaignArg0, p1: sfCampaignArg1 }))(`${(cycle.committedActions)}`, terminal?.status === "human-controlled" ? new SfCampaignCopyText("/source_eb5c398f5dbe0fc3248d76b4", "已停在真人回合") : terminal?.status === "gm-controlled" ? new SfCampaignCopyText("/source_d7b95c56cad1c40f9ecf1b34", "已停在 KP / NPC 回合") : terminal?.status === "awaiting-human-confirmation" ? new SfCampaignCopyText("/source_b62c8786e61c01c70a62df7b", "等待真人确认混合席位建议") : terminal?.status === "vacant" ? new SfCampaignCopyText("/source_2b62155dab5ec1c7f4aae31e", "已停在空缺席位") : terminal?.status === "manual-required" ? new SfCampaignCopyText("/source_46c5b599e623ee54439980cc", "已停在手动激活席位") : new SfCampaignCopyText("/source_13d90539db6d2c3c26b327dc", "已到达本次有界推进终点"))
                                      : ((sfCampaignArg0: SfCampaignCopyText) => new SfCampaignCopyText("/source_a06f550ab5d978c7e2f9d2ef", `没有自动提交行动；${sfCampaignArg0}。`, { p0: sfCampaignArg0 }))(terminal?.status === "human-controlled" ? new SfCampaignCopyText("/source_9ad41afa37766f7348cbb889", "当前是真人回合") : terminal?.status === "gm-controlled" ? new SfCampaignCopyText("/source_3077528db96fb2ecb2fe8ff3", "当前由 KP / NPC 行动") : terminal?.status === "awaiting-human-confirmation" ? new SfCampaignCopyText("/source_b62c8786e61c01c70a62df7b", "等待真人确认混合席位建议") : terminal?.status === "vacant" ? new SfCampaignCopyText("/source_8d816d00dc799edf1cc0c2b7", "当前席位空缺") : terminal?.status === "manual-required" ? new SfCampaignCopyText("/source_8b72b56a4b4295c850cee3ca", "当前席位需要手动激活") : new SfCampaignCopyText("/source_29d8226756ec2b6297f6c496", "当前没有可自动推进的 AI 玩家")),
                                  );
                                  const awaiting = cycle.decisions.find(
                                    (decision) =>
                                      decision.status ===
                                      "awaiting-human-confirmation",
                                  );
                                  setPlayerCandidate(
                                    awaiting?.status ===
                                      "awaiting-human-confirmation"
                                      ? awaiting.candidate
                                      : null,
                                  );
                                })
                              }
                              className="rounded bg-purple-600 px-3 py-1.5 text-[10px] text-white disabled:opacity-40"
                            >
                              {activePlayerSeat.controller === "ai"
                                ? <SfProjectMessage2 id="/source_0b02e8f2f450ff9fbfb5dfc3" />
                                : <SfProjectMessage2 id="/source_52f66114cb7747a5af8ec020" />}
                            </button>
                          )}
                        </div>
                        {playerCandidate && (
                          <div className="mt-3 rounded border border-border bg-bg-surface p-3">
                            <div className="text-xs font-medium text-text-primary"><SfProjectMessage id="/source_a5100724959380b1feec7c23" params={{p0: (playerCandidate.actionName), p1: (playerCandidate.targetName
                                ? ` → ${playerCandidate.targetName}`
                                : "")}} /></div>
                            <p className="mt-1 text-xs leading-5 text-text-secondary">
                              {playerCandidate.approach}
                            </p>
                            {playerCandidate.spokenIntent && (
                              <p className="mt-1 text-xs text-accent">
                                “{playerCandidate.spokenIntent}”
                              </p>
                            )}
                            <div className="mt-2 flex gap-2">
                              <button
                                disabled={busy}
                                onClick={() =>
                                  void run(async () => {
                                    if (!props.workspaceScope)
                                      throw new SfProjectCopyError("/source_96c33b33a38dc431112d1144", "混合席位确认缺少 WorkspaceScope。");
                                    await adoptTtrpgPlayerActionCandidateV1({
                                      scope: props.workspaceScope,
                                      runId: playerCandidate.runId,
                                    });
                                    setPlayerCandidate(null);
                                  })
                                }
                                className="rounded bg-accent px-3 py-1 text-[10px] text-white disabled:opacity-40"
                              >
                                <SfProjectMessage id="/source_7cff80ed18b14ef6a547dce3" /></button>
                              <button
                                disabled={busy}
                                onClick={() =>
                                  void run(
                                    async () => {
                                      if (!props.workspaceScope)
                                        throw new SfProjectCopyError("/source_44b225c1f2efe2d0e6767894", "混合席位拒绝缺少 WorkspaceScope。");
                                      await rejectTtrpgPlayerActionCandidateV1({
                                        scope: props.workspaceScope,
                                        runId: playerCandidate.runId,
                                      });
                                      setPlayerCandidate(null);
                                    },
                                    { refresh: false },
                                  )
                                }
                                className="rounded border border-border px-3 py-1 text-[10px] text-text-muted disabled:opacity-40"
                              >
                                <SfProjectMessage id="/source_0f87ff4ffec53b39dde7c6f0" /></button>
                            </div>
                            <div className="mt-2 font-mono text-[9px] text-text-muted"><SfProjectMessage id="/source_439b2f555a6162c21b4f07ff" params={{p0: (playerCandidate.runId), p1: (playerCandidate.baseSequence), p2: (" "), p3: (playerCandidate.candidateHash.slice(0, 12)), p4: (" "), p5: (playerCandidate.modelEvidence.totalTokens)}} /></div>
                          </div>
                        )}
                      </div>
                    )}
                  {otherTargets.length > 0 && (
                    <label className="grid gap-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_c718efbe6e2bf8585e89b5dd" params={{p0: (<select
                        value={selectedTargetKey}
                        onChange={(event) => setTargetKey(event.target.value)}
                        className="rounded border border-border bg-bg-surface p-2 text-xs text-text-primary"
                      >
                        {otherTargets.map((key) => (
                          <option key={key} value={key}>
                            {props.state.entities[key]?.name ??
                              campaign.characterTemplates.find(
                                (item) => item.characterKey === key,
                              )?.name ??
                              key}
                          </option>
                        ))}
                      </select>)}} /></label>
                  )}
                  {currentScene.actionKeys
                    .map((actionKey) =>
                      rulePack.actions.find((item) => item.key === actionKey),
                    )
                    .filter(
                      (action): action is NonNullable<typeof action> =>
                        !!action,
                    )
                    .map((action) => {
                      const check = action.effects.find(
                        (effect) => effect.kind === "check",
                      );
                      const ownedItemKeys =
                        product.inventory == null
                          ? selectedActor.itemKeys
                          : Object.values(product.inventory.items)
                              .filter(
                                (item) =>
                                  item.ownerRef ===
                                    selectedActor.characterKey &&
                                  !item.stateTags.includes("broken"),
                              )
                              .map((item) => item.definitionRef);
                      const allowed =
                        selectedActor.actionKeys.includes(action.key) ||
                        ownedItemKeys.some((itemKey) =>
                          rulePack.items
                            .find((item) => item.key === itemKey)
                            ?.grantedActionKeys.includes(action.key),
                        );
                      const abilityState =
                        product.abilityStates?.[
                          `${selectedActor.characterKey}::${action.key}`
                        ];
                      const onCooldown =
                        abilityState?.cooldownUntilRound != null &&
                        props.state.ttrpg!.round <
                          abilityState.cooldownUntilRound;
                      const exhausted = abilityState?.remainingUses === 0;
                      const budget =
                        product.actionEconomy?.budgets[
                          selectedActor.characterKey
                        ];
                      const budgetAvailable =
                        !budget ||
                        (action.phase === "reaction"
                          ? budget.reactionsRemaining > 0
                          : action.phase === "free"
                            ? budget.freeActionsRemaining > 0
                            : budget.actionsRemaining > 0);
                      const turnAvailable =
                        action.phase === "reaction" ||
                        activeActorKey === selectedActor.characterKey;
                      const checkDefinition =
                        check?.kind === "check"
                          ? rulePack.checks.find(
                              (item) => item.key === check.checkKey,
                            )
                          : null;
                      const defaultDifficulty = checkDefinition
                        ? ruleCheckDefaultDifficultyV2(
                            checkDefinition,
                            check?.kind === "check"
                              ? selectedActor.attributes[check.attributeKey]
                              : null,
                          )
                        : null;
                      const difficultyOptions = checkDefinition
                        ? ruleCheckDifficultyOptionsV2(
                            checkDefinition,
                            check?.kind === "check"
                              ? selectedActor.attributes[check.attributeKey]
                              : null,
                          )
                        : null;
                      return (
                        <div
                          key={action.key}
                          className="rounded border border-border bg-bg-surface p-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <strong className="text-xs text-text-primary">
                                {action.name}
                              </strong>
                              <p className="mt-0.5 text-[10px] text-text-muted">
                                {action.description}
                              </p>
                              {abilityState && (
                                <p className="mt-1 text-[10px] text-text-muted">
                                  {abilityState.remainingUses == null
                                    ? <SfProjectMessage2 id="/source_a422ee31d5ee9144440a7dd6" />
                                    : <SfProjectMessage2 id="/source_759ac0c5dce0fba4a4041713" params={{p0: (`${(abilityState.remainingUses)}`)}} />}
                                  {abilityState.cooldownUntilRound == null
                                    ? ""
                                    : <SfProjectMessage2 id="/source_064dbd094f7d280e90f74042" params={{p0: (`${(abilityState.cooldownUntilRound)}`)}} />}
                                </p>
                              )}
                            </div>
                            <span className="text-[10px] text-text-muted">
                              {PHASE_LABELS[action.phase] ?? action.phase}
                            </span>
                          </div>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            {checkDefinition && (
                              <select
                                value={
                                  difficulty || String(defaultDifficulty ?? "")
                                }
                                onChange={(event) =>
                                  setDifficulty(event.target.value)
                                }
                                aria-label={sfProjectCopy.text("/source_cc44896dab5b3e253b6fe812")}
                                className="rounded border border-border bg-bg-base px-2 py-1 text-[10px] text-text-primary"
                              >
                                <option value={difficultyOptions?.easy ?? 0}><SfProjectMessage id="/source_83ea94a08ac18a519bcf1fcb" params={{p0: (difficultyOptions?.easy ?? 0)}} /></option>
                                <option
                                  value={difficultyOptions?.standard ?? 0}
                                ><SfProjectMessage id="/source_91bf2390a1da6cbf5b5b31df" params={{p0: (difficultyOptions?.standard ?? 0)}} /></option>
                                <option value={difficultyOptions?.hard ?? 0}><SfProjectMessage id="/source_c6426ba041ee389a9787a0d2" params={{p0: (difficultyOptions?.hard ?? 0)}} /></option>
                              </select>
                            )}
                            {checkDefinition &&
                              product.hiddenDicePolicy !== "never" && (
                                <select
                                  value={rollVisibility}
                                  onChange={(event) =>
                                    setRollVisibility(
                                      event.target.value as
                                        "public" | "gm-only",
                                    )
                                  }
                                  aria-label={sfProjectCopy.text("/source_cdb257be76dc1cc7b30c75ba")}
                                  className="rounded border border-border bg-bg-base px-2 py-1 text-[10px] text-text-primary"
                                >
                                  <option value="public"><SfProjectMessage id="/source_fc0f6de7a3b01a61e2213256" /></option>
                                  <option value="gm-only"><SfProjectMessage id="/source_cff9d8ab1907574d689a8428" /></option>
                                </select>
                              )}
                            <button
                              disabled={
                                busy ||
                                safetyPaused ||
                                selectedPlayerSeat?.controller === "ai" ||
                                !declaredActionIntent.trim() ||
                                (mode === "player" &&
                                  !selectedPlayerSeat?.viewerKey)
                              }
                              onClick={() =>
                                void run(async () => {
                                  const version =
                                    await readProductRuntimeStateVersion(
                                      props.session.id!,
                                    );
                                  const target =
                                    action.target === "self"
                                      ? selectedActor.characterKey
                                      : action.target === "scene"
                                        ? null
                                        : selectedTargetKey;
                                  await submitTtrpgActionIntentV2({
                                    sessionId: props.session.id!,
                                    commandId: commandId(
                                      "intent",
                                      props.session.id!,
                                      version.sequence,
                                      action.key,
                                    ),
                                    baseSequence: version.sequence,
                                    baseStateHash: version.stateHash,
                                    intentKey: `intent.${version.sequence + 1}.${selectedActor.characterKey}`,
                                    rawInput: declaredActionIntent,
                                    actionKey: action.key,
                                    actorKey: selectedActor.characterKey,
                                    targetKey: target,
                                    difficulty: checkDefinition
                                      ? Number(
                                          difficulty || defaultDifficulty || 0,
                                        )
                                      : undefined,
                                    rollVisibility:
                                      checkDefinition &&
                                      product.hiddenDicePolicy !== "never"
                                        ? rollVisibility
                                        : "public",
                                    submittedBy: {
                                      role: mode,
                                      viewerKey:
                                        mode === "gm"
                                          ? (participants.find(
                                              (row) => row.role === "gm",
                                            )?.viewerKey ?? "gm")
                                          : selectedPlayerSeat!.viewerKey,
                                    },
                                  });
                                  setDeclaredActionIntent("");
                                })
                              }
                              className="rounded bg-accent px-3 py-1 text-[10px] text-white disabled:opacity-40"
                            >
                              {!allowed
                                ? <SfProjectMessage2 id="/source_07ba9b9011663ff35d2e8100" />
                                : !turnAvailable ||
                                    !budgetAvailable ||
                                    onCooldown ||
                                    exhausted
                                  ? <SfProjectMessage2 id="/source_a088f796648cf4fff6b47cf8" />
                                  : checkDefinition
                                    ? <SfProjectMessage2 id="/source_da8b0ce09b24b2c6d0b02d47" />
                                    : <SfProjectMessage2 id="/source_65881e568a55413db725a201" />}
                            </button>
                            <button
                              type="button"
                              disabled={
                                busy ||
                                safetyPaused ||
                                !allowed ||
                                !declaredActionIntent.trim() ||
                                (mode === "player" &&
                                  !selectedPlayerSeat?.viewerKey)
                              }
                              onClick={() =>
                                void commitIntentDisposition({
                                  actionKey: action.key,
                                  targetKey:
                                    action.target === "self"
                                      ? selectedActor.characterKey
                                      : action.target === "scene"
                                        ? null
                                        : selectedTargetKey,
                                  terminalStatus: "queued/deferred",
                                  reason:
                                    sfDisplayCopy3.text("/source_407008d9b3bdcb55dc6b69e2"),
                                })
                              }
                              className="rounded border border-border px-2 py-1 text-[10px] text-text-secondary disabled:opacity-40"
                            >
                              <SfProjectMessage id="/source_7964b25740876dcb9d9e001e" /></button>
                            {mode === "gm" && (
                              <button
                                type="button"
                                disabled={
                                  busy ||
                                  safetyPaused ||
                                  !allowed ||
                                  !declaredActionIntent.trim()
                                }
                                onClick={() =>
                                  void commitIntentDisposition({
                                    actionKey: action.key,
                                    targetKey:
                                      action.target === "self"
                                        ? selectedActor.characterKey
                                        : action.target === "scene"
                                          ? null
                                          : selectedTargetKey,
                                    terminalStatus: "interrupted",
                                    reason:
                                      sfDisplayCopy3.text("/source_07b067deec63def2617c7188"),
                                  })
                                }
                                className="rounded border border-warning/50 px-2 py-1 text-[10px] text-warning disabled:opacity-40"
                              >
                                <SfProjectMessage id="/source_709a4f66f8530b9e0a804f74" /></button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              ) : (
                currentScene && (
                  <p className="mt-2 text-xs text-text-muted"><SfProjectMessage id="/source_c7dcc84b4101022b59ef109b" params={{p0: (" "), p1: (props.state.entities[activeActorKey]?.name ??
                      activeActorKey), p2: (" ")}} /></p>
                )
              )}
              {mode === "gm" &&
                product.sessionZero.completed &&
                !product.ending && (
                  <div
                    className="mt-3 flex flex-wrap items-center gap-2 rounded border border-border bg-bg-surface p-3"
                    data-testid="ttrpg-rest-controls"
                  >
                    <div className="mr-auto">
                      <strong className="text-xs text-text-primary">
                        <SfProjectMessage id="/source_4a2d5132d396fe3c56ce79cf" /></strong>
                      <p className="mt-0.5 text-[10px] text-text-muted">
                        <SfProjectMessage id="/source_ac3372f1455a24648de3084f" /></p>
                    </div>
                    {(["short-rest", "long-rest"] as const).map((kind) => (
                      <button
                        key={kind}
                        disabled={
                          busy ||
                          safetyPaused ||
                          props.state.ttrpg?.encounter?.status === "active"
                        }
                        onClick={() =>
                          void run(async () => {
                            const version = await readProductRuntimeStateVersion(
                              props.session.id!,
                            );
                            await completeTtrpgRestV2({
                              sessionId: props.session.id!,
                              commandId: commandId(
                                kind,
                                props.session.id!,
                                version.sequence,
                              ),
                              baseSequence: version.sequence,
                              baseStateHash: version.stateHash,
                              restKey: `rest.${version.sequence + 1}.${kind}`,
                              kind,
                              actorKeys:
                                product.sessionZero.selectedCharacterKeys,
                              gmKey: "gm",
                              reason:
                                kind === "short-rest"
                                  ? sfDisplayCopy3.text("/source_7e6c423daa9aec25bd0d5e09")
                                  : sfDisplayCopy3.text("/source_0f7bbc2446b3d4edf715c4cc"),
                            });
                          })
                        }
                        className="rounded border border-border px-3 py-1.5 text-[10px] text-text-secondary disabled:opacity-40"
                      >
                        {kind === "short-rest" ? <SfProjectMessage2 id="/source_c3ae0a1037d0569e9934f224" /> : <SfProjectMessage2 id="/source_25896b90f51689960a79914d" />}
                      </button>
                    ))}
                    {latestProjectedRest && (
                      <span className="w-full text-[9px] text-text-muted"><SfProjectMessage id="/source_ddea710beb75d279944799ae" params={{p0: (latestProjectedRest.kind === "short-rest"
                          ? getSfHelperCopy().text("/source_6a46069c80db7041bebd00b7")
                          : getSfHelperCopy().text("/source_67d052bf11ef27e52ae31372")), p1: (latestProjectedRest.resetAbilityKeys.length), p2: (" ")}} /></span>
                    )}
                  </div>
                )}
              {latestProjectedIntentReceipt &&
                latestProjectedIntentReceipt.eventSequence >
                  (latestAction?.eventSequence ?? 0) && (
                  <div
                    className="mt-3 rounded border border-warning/40 bg-warning/5 p-3 text-xs"
                    data-testid="ttrpg-intent-terminal-receipt"
                    aria-live="polite"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong className="text-text-primary"><SfProjectMessage id="/source_88534a2017a505cda7898d74" params={{p0: (INTENT_TERMINAL_LABELS[
                          latestProjectedIntentReceipt.terminalStatus
                        ] ?? latestProjectedIntentReceipt.terminalStatus)}} /></strong>
                      <span className="font-mono text-[9px] text-text-muted">
                        {latestProjectedIntentReceipt.receiptKey}
                      </span>
                    </div>
                    <p className="mt-2 text-text-secondary">
                      “{latestProjectedIntentReceipt.rawInput}”
                    </p>
                    <p className="mt-2 leading-5 text-warning">
                      {latestProjectedIntentReceipt.reason}
                    </p>
                    {latestProjectedIntentReceipt.suggestedActionKeys.length >
                      0 && (
                      <p className="mt-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_b7a5b92c7481567412eb360c" params={{p0: (latestProjectedIntentReceipt.suggestedActionKeys
                          .map(
                            (key) =>
                              rulePack.actions.find(
                                (action) => action.key === key,
                              )?.name ?? key,
                          )
                          .join("、"))}} /></p>
                    )}
                  </div>
                )}
              {latestAction && (
                <div className="mt-3 rounded border border-success/30 bg-success/5 p-3 text-xs">
                  <div className="font-medium text-text-primary"><SfProjectMessage id="/source_c6371bc970ff24fd8cfd2ec0" params={{p0: (latestAction.actionName), p1: (" "), p2: (latestProjectedAction?.outcome === "hidden"
                      ? getSfHelperCopy().text("/source_44b67b0316c055d32fcffc56")
                      : (OUTCOME_LABELS[latestAction.outcome] ??
                        latestAction.outcome))}} /></div>
                  {latestAction.resourceChanges.length > 0 && (
                    <div className="mt-1 text-text-secondary">
                      {latestAction.resourceChanges
                        .map(
                          (change) =>
                            `${props.state.entities[change.entityKey]?.name ?? change.entityKey} ${rulePack.resources.find((item) => item.key === change.resourceKey)?.name ?? change.resourceKey} ${change.before}→${change.after}`,
                        )
                        .join(" · ")}
                    </div>
                  )}
                  {latestAction.conditionChanges.length > 0 && (
                    <div className="mt-1 text-text-secondary"><SfProjectMessage id="/source_d2448497a2c4b9a56c09cb5a" params={{p0: (latestAction.conditionChanges
                        .map(
                          (change) =>
                            `${rulePack.conditions.find((item) => item.key === change.conditionKey)?.name ?? change.conditionKey}${change.stacks ? `×${change.stacks}` : sfDisplayCopy3.text("/source_1121d9892c12e52292e23f4a")}`,
                        )
                        .join(" · "))}} /></div>
                  )}
                </div>
              )}
              {latestProjectedAction?.receipt && (
                <div
                  className="mt-3 rounded border border-accent/30 bg-accent/5 p-3 text-xs"
                  data-testid="ttrpg-action-receipt"
                  aria-live="polite"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-text-primary"><SfProjectMessage id="/source_2068cebdb45f031f112f5bfd" /></strong>
                    <span className="font-mono text-[9px] text-text-muted">
                      {latestProjectedAction.receipt.receiptKey} ·{" "}
                      {latestProjectedAction.receipt.criticality}
                    </span>
                  </div>
                  {latestProjectedAction.receipt.declaredIntent && (
                    <p className="mt-2 rounded bg-bg-surface p-2 text-text-secondary"><SfProjectMessage id="/source_342c1442d9fd630e8bf90f11" params={{p0: (latestProjectedAction.receipt.declaredIntent.rawInput)}} /></p>
                  )}
                  <p className="mt-2 leading-5 text-text-secondary">
                    {latestProjectedAction.receipt.mechanicalSummary}
                  </p>
                  {latestVisibleCheck ? (
                    <p className="mt-2 rounded bg-bg-surface p-2 font-mono text-[10px] text-text-secondary" data-testid="ttrpg-dice-proof-summary"><SfProjectMessage id="/source_3e5668762609254b9f3ff42a" params={{p0: (latestVisibleCheck.expression), p1: (latestVisibleCheck.dice.join("、")), p2: (latestVisibleCheck.modifier >= 0 ? "+" : ""), p3: (latestVisibleCheck.modifier), p4: (latestVisibleCheck.rule?.proofHash ? getSfHelperCopy().text("/source_d7cf2c961369f67a303fed1c",{p0:(`${(latestVisibleCheck.rule.proofHash.slice(0, 16))}`)}) : "")}} /></p>
                  ) : latestProjectedAction.outcome === "hidden" ? (
                    <p className="mt-2 rounded bg-bg-surface p-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_147d1a73b8fb994ed2d31eb4" /></p>
                  ) : null}
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <div className="rounded bg-bg-surface p-2">
                      <span className="text-[9px] text-text-muted">
                        <SfProjectMessage id="/source_ada476379265d6c1c2f4be36" /></span>
                      <p className="mt-1 text-text-secondary">
                        {latestProjectedAction.receipt.actorConsequence}
                      </p>
                    </div>
                    <div className="rounded bg-bg-surface p-2">
                      <span className="text-[9px] text-text-muted">
                        <SfProjectMessage id="/source_546f5fb4e2d953f123d4e632" /></span>
                      <p className="mt-1 text-text-secondary">
                        {latestProjectedAction.receipt.sceneConsequence}
                      </p>
                    </div>
                  </div>
                  {latestProjectedAction.receipt.failForwardAvailable && (
                    <p className="mt-2 rounded border border-warning/30 bg-warning/5 p-2 text-warning">
                      <SfProjectMessage id="/source_d33219535df9ee60e24fb374" /></p>
                  )}
                  {latestProjectedAction.receipt.observers.some(
                    (observer) =>
                      observer.relevance !== "ambient" &&
                      observer.actorKey !== latestAction.actorKey,
                  ) && (
                    <div className="mt-2">
                      <span className="text-[9px] text-text-muted">
                        <SfProjectMessage id="/source_e29152dfe86c312611d79f1d" /></span>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {latestProjectedAction.receipt.observers
                          .filter(
                            (observer) =>
                              observer.relevance !== "ambient" &&
                              observer.actorKey !== latestAction.actorKey,
                          )
                          .map((observer) => (
                            <span
                              key={observer.actorKey}
                              className="rounded border border-border bg-bg-surface px-2 py-1 text-[10px] text-text-secondary"
                            >
                              {props.state.entities[observer.actorKey]?.name ??
                                observer.actorKey}{" "}
                              ·{" "}
                              {observer.responsePolicy === "prompt-human"
                                ? <SfProjectMessage2 id="/source_1def2d4fed975f675b102805" />
                                : observer.responsePolicy === "ai-eligible"
                                  ? <SfProjectMessage2 id="/source_9637e958d6ba97b7a548a47f" />
                                  : observer.responsePolicy === "gm-eligible"
                                    ? <SfProjectMessage2 id="/source_12cb7f5b8d65787e932b56a7" />
                                    : <SfProjectMessage2 id="/source_ef42b5f3a3e62de164094480" />}
                            </span>
                          ))}
                      </div>
                    </div>
                  )}
                  {latestProjectedAction.receipt.reactionWindows.some(
                    (window) => window.status === "open",
                  ) && (
                    <p className="mt-2 text-[10px] text-accent"><SfProjectMessage id="/source_0b052c600c3b0d118f31d871" params={{p0: (latestProjectedAction.receipt.reactionWindows
                        .filter((window) => window.status === "open")
                        .flatMap((window) => window.eligibleActorKeys)
                        .map((key) => props.state.entities[key]?.name ?? key)
                        .join("、"))}} /></p>
                  )}
                  {(viewerProjection?.humanResponses ?? [])
                    .filter(
                      (response) =>
                        response.actionSequence ===
                        latestProjectedAction.eventSequence,
                    )
                    .map((response) => (
                      <p
                        key={response.responseKey}
                        className="mt-2 rounded border border-border bg-bg-surface p-2 text-text-secondary"
                      >
                        <strong><SfProjectMessage id="/source_c55b268f14708a4024dbfd5c" params={{p0: (props.state.entities[response.actorKey]?.name ??
                            response.actorKey), p1: (" ")}} /></strong>
                        {response.text}
                        <span className="ml-2 text-[9px] text-text-muted">
                          {response.audience === "gm-only"
                            ? <SfProjectMessage2 id="/source_5ff393bc6622b0034ad4c3cb" />
                            : <SfProjectMessage2 id="/source_2fd058a25f89031c03558c16" />}
                        </span>
                      </p>
                    ))}
                  <p className="mt-2 text-[9px] text-text-muted">
                    {latestProjectedAction.receipt.worldConsequence}
                  </p>
                </div>
              )}
              {pendingHumanResponse &&
                selectedPlayerSeat &&
                ["human", "hybrid"].includes(selectedPlayerSeat.controller) && (
                  <div
                    className="mt-3 rounded border border-accent/30 bg-bg-surface p-3 text-xs"
                    data-testid="ttrpg-human-response-window"
                  >
                    <strong className="text-text-primary"><SfProjectMessage id="/source_e4c65424f15a50fffa9eae64" /></strong>
                    <p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_5cdcad4426021228326e38b4" params={{p0: (" "), p1: (pendingHumanResponse.actionReceiptKey)}} /></p>
                    <textarea
                      aria-label={sfProjectCopy.text("/source_507d36376095a191f45ddf82")}
                      value={humanResponseText}
                      onChange={(event) =>
                        setHumanResponseText(event.target.value)
                      }
                      rows={2}
                      className="mt-2 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                      placeholder={sfProjectCopy.text("/source_6c69598843553cecdcc847a7")}
                    />
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_a0574f3621e949aa5fbc8e56" params={{p0: (<select
                          aria-label={sfProjectCopy.text("/source_b6b2017c54b063dc04463b65")}
                          value={humanResponseKind}
                          onChange={(event) =>
                            setHumanResponseKind(
                              event.target.value as "speak" | "act-narratively",
                            )
                          }
                          className="mt-1 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                        >
                          <option value="speak"><SfProjectMessage id="/source_7269c1003df88afac005533a" /></option>
                          <option value="act-narratively">
                            <SfProjectMessage id="/source_148e83b603e1d2ab53b4a680" /></option>
                        </select>)}} /></label>
                      <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_3cc909ecefcab6f0ec780cef" params={{p0: (<select
                          aria-label={sfProjectCopy.text("/source_6a22bfa9a0eee9cdcfec1d1e")}
                          value={humanResponseAudience}
                          onChange={(event) =>
                            setHumanResponseAudience(
                              event.target.value as "party" | "gm-only",
                            )
                          }
                          className="mt-1 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                        >
                          <option value="party"><SfProjectMessage id="/source_2fd058a25f89031c03558c16" /></option>
                          <option value="gm-only"><SfProjectMessage id="/source_6283f24ed094519d91c8aa73" /></option>
                        </select>)}} /></label>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        disabled={busy || !humanResponseText.trim()}
                        onClick={() =>
                          void run(async () => {
                            const version = await readProductRuntimeStateVersion(
                              props.session.id!,
                            );
                            await recordTtrpgHumanResponseV2({
                              sessionId: props.session.id!,
                              commandId: commandId(
                                "human-response",
                                props.session.id!,
                                pendingHumanResponse.actionSequence,
                                pendingHumanResponse.actorKey,
                              ),
                              baseSequence: version.sequence,
                              baseStateHash: version.stateHash,
                              actionSequence:
                                pendingHumanResponse.actionSequence,
                              actionReceiptKey:
                                pendingHumanResponse.actionReceiptKey,
                              actorKey: pendingHumanResponse.actorKey,
                              kind: humanResponseKind,
                              text: humanResponseText.trim(),
                              audience: humanResponseAudience,
                              viewerKey: selectedPlayerSeat.viewerKey,
                            });
                            setHumanResponseText("");
                          })
                        }
                        className="rounded border border-accent/40 bg-accent/5 px-3 py-1.5 text-xs text-accent disabled:opacity-40"
                      >
                        <SfProjectMessage id="/source_79966a61a39b434d9eac1be2" /></button>
                      <button
                        disabled={busy}
                        onClick={() =>
                          void run(async () => {
                            const version = await readProductRuntimeStateVersion(
                              props.session.id!,
                            );
                            await recordTtrpgHumanResponseV2({
                              sessionId: props.session.id!,
                              commandId: commandId(
                                "human-response-decline",
                                props.session.id!,
                                pendingHumanResponse.actionSequence,
                                pendingHumanResponse.actorKey,
                              ),
                              baseSequence: version.sequence,
                              baseStateHash: version.stateHash,
                              actionSequence:
                                pendingHumanResponse.actionSequence,
                              actionReceiptKey:
                                pendingHumanResponse.actionReceiptKey,
                              actorKey: pendingHumanResponse.actorKey,
                              kind: "decline",
                              audience: humanResponseAudience,
                              viewerKey: selectedPlayerSeat.viewerKey,
                            });
                            setHumanResponseText("");
                          })
                        }
                        className="rounded border border-border px-3 py-1.5 text-xs text-text-muted disabled:opacity-40"
                      >
                        <SfProjectMessage id="/source_225e2fe912b3dacbfe4b5542" /></button>
                    </div>
                  </div>
                )}
              {mode === "gm" && latestAction && (
                <div
                  className="mt-3 rounded border border-border bg-bg-surface p-3 text-xs"
                  data-testid="ttrpg-action-effect-builder"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-text-primary"><SfProjectMessage id="/source_25f133a7983ddbd4191ec181" /></strong>
                    <span className="font-mono text-[9px] text-text-muted"><SfProjectMessage id="/source_e5315670f8eccfec8e60d013" params={{p0: (latestAction.eventSequence), p1: (" "), p2: (latestAction.actionKey)}} /></span>
                  </div>
                  {latestActionEffectCommitted ? (
                    <p className="mt-2 rounded border border-success/30 bg-success/5 p-2 text-success">
                      <SfProjectMessage id="/source_d69f8e42df52b762e34c1582" /></p>
                  ) : (
                    <>
                      <p className="mt-2 text-[10px] leading-4 text-text-muted">
                        <SfProjectMessage id="/source_bf53ae8bebad7749ed81eddc" /></p>
                      <textarea
                        aria-label={sfProjectCopy.text("/source_408cfb5627c2d46d3e979c68")}
                        value={effectReason}
                        onChange={(event) =>
                          setEffectReason(event.target.value)
                        }
                        rows={2}
                        className="mt-2 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                      />
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_3cc909ecefcab6f0ec780cef" params={{p0: (<select
                            value={effectAudience}
                            onChange={(event) =>
                              setEffectAudience(
                                event.target.value as TtrpgEffectAudienceV2,
                              )
                            }
                            className="mt-1 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                          >
                            <option value="party"><SfProjectMessage id="/source_2fd058a25f89031c03558c16" /></option>
                            <option value="public"><SfProjectMessage id="/source_7a73baf0ce9abe54e3b5011d" /></option>
                            <option value="gm"><SfProjectMessage id="/source_8630d54991dfaab24bee9156" /></option>
                            <option value={`actor:${latestAction.actorKey}`}>
                              <SfProjectMessage id="/source_aa2eea865d336f53be6e47c6" /></option>
                          </select>)}} /></label>
                        <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_80f5740be4b2ab91e7ce85c3" params={{p0: (<select
                            value={effectClueKey}
                            onChange={(event) =>
                              setEffectClueKey(event.target.value)
                            }
                            className="mt-1 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                          >
                            <option value=""><SfProjectMessage id="/source_f71d6e6f2ad9f44d12b3045c" /></option>
                            {(currentScene?.clueKeys ?? []).map((clueKey) => {
                              const clue = campaign.clues.find(
                                (item) => item.clueKey === clueKey,
                              );
                              return (
                                <option key={clueKey} value={clueKey}>
                                  {clue?.title ?? clueKey}
                                </option>
                              );
                            })}
                          </select>)}} /></label>
                        <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_2eaecd204ac1c76d23758ed4" params={{p0: (<select
                            value={effectItemKey}
                            onChange={(event) =>
                              setEffectItemKey(event.target.value)
                            }
                            className="mt-1 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                          >
                            <option value=""><SfProjectMessage id="/source_423a2b8132260aa5be601527" /></option>
                            {rulePack.items.map((item) => (
                              <option key={item.key} value={item.key}>
                                {item.name}
                              </option>
                            ))}
                          </select>)}} /></label>
                        <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_7061573dde05251149ef9882" params={{p0: (<input
                            value={effectClockKey}
                            onChange={(event) =>
                              setEffectClockKey(event.target.value)
                            }
                            placeholder={sfProjectCopy.text("/source_5e94ec139442cfe98f5cdb0f")}
                            className="mt-1 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                          />)}} /></label>
                        <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_c67edcc179bd2a680c912b82" params={{p0: (<input
                            type="number"
                            step={1}
                            value={effectClockAmount}
                            onChange={(event) =>
                              setEffectClockAmount(Number(event.target.value))
                            }
                            className="mt-1 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                          />)}} /></label>
                        <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_c5ee183dac42347073dccbb7" params={{p0: (<select
                            value={effectSocialTargetKey}
                            onChange={(event) =>
                              setEffectSocialTargetKey(event.target.value)
                            }
                            className="mt-1 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                          >
                            <option value=""><SfProjectMessage id="/source_3e523debdd2df62dfe7e061d" /></option>
                            {(latestAction.receipt?.context.observers ?? [])
                              .filter(
                                (observer) =>
                                  observer.actorKey !== latestAction.actorKey,
                              )
                              .map((observer) => (
                                <option
                                  key={observer.actorKey}
                                  value={observer.actorKey}
                                >
                                  {props.state.entities[observer.actorKey]
                                    ?.name ?? observer.actorKey}
                                </option>
                              ))}
                          </select>)}} /></label>
                        <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_4d24afa898a2d86e8a110a5b" params={{p0: (<input
                            value={effectSocialKey}
                            onChange={(event) =>
                              setEffectSocialKey(event.target.value)
                            }
                            className="mt-1 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                          />)}} /></label>
                        <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_af43ea4700f66d5a922aa767" params={{p0: (<input
                            type="number"
                            step={1}
                            value={effectSocialAmount}
                            onChange={(event) =>
                              setEffectSocialAmount(Number(event.target.value))
                            }
                            className="mt-1 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                          />)}} /></label>
                      </div>
                      <button
                        type="button"
                        disabled={
                          busy ||
                          safetyPaused ||
                          !effectReason.trim() ||
                          (!effectClueKey &&
                            !effectItemKey &&
                            !effectClockKey.trim() &&
                            !(
                              effectSocialTargetKey && effectSocialAmount !== 0
                            ))
                        }
                        onClick={() =>
                          run(async () => {
                            const version = await readProductRuntimeStateVersion(
                              props.session.id!,
                            );
                            const effects: TtrpgEffectPrimitiveV2[] = [];
                            if (effectClueKey) {
                              effects.push({
                                effectKey: `consequence.${latestAction.eventSequence}.clue`,
                                family: "story",
                                operation: "clue.discover",
                                targetRef: latestAction.actorKey,
                                storyKey: effectClueKey,
                                value: true,
                              });
                            }
                            if (effectItemKey) {
                              effects.push({
                                effectKey: `consequence.${latestAction.eventSequence}.item`,
                                family: "item",
                                operation: "item.grant",
                                targetRef: latestAction.actorKey,
                                itemDefinitionRef: effectItemKey,
                                itemInstanceRef: null,
                                destinationRef: null,
                                amount: 1,
                              });
                            }
                            if (effectClockKey.trim()) {
                              effects.push({
                                effectKey: `consequence.${latestAction.eventSequence}.clock`,
                                family: "story",
                                operation: "clock.advance",
                                targetRef:
                                  currentScene?.sceneKey ?? product.campaignKey,
                                storyKey: effectClockKey.trim(),
                                value: effectClockAmount,
                              });
                            }
                            if (
                              effectSocialTargetKey &&
                              effectSocialAmount !== 0
                            ) {
                              effects.push({
                                effectKey: `consequence.${latestAction.eventSequence}.social`,
                                family: "social",
                                operation: "relationship",
                                targetRef: effectSocialTargetKey,
                                socialKey: effectSocialKey.trim(),
                                amount: effectSocialAmount,
                              });
                            }
                            const id = commandId(
                              "action-effect",
                              props.session.id!,
                              version.sequence,
                              String(latestAction.eventSequence),
                            );
                            const plan: TtrpgEffectPlanV2 = {
                              schema: "storyforge.ttrpg-effect-plan",
                              version: 2,
                              planKey: `action-consequence.${latestAction.eventSequence}`,
                              degree:
                                latestAction.outcome === "automatic"
                                  ? "success"
                                  : latestAction.outcome,
                              sourceEventId: `event.${latestAction.eventSequence}`,
                              ruleRef: latestAction.actionKey,
                              reason: effectReason.trim(),
                              audience: effectAudience,
                              idempotencyKey: id,
                              status: "immediate",
                              effects,
                            };
                            await commitTtrpgEffectPlanV2({
                              sessionId: props.session.id!,
                              commandId: id,
                              baseSequence: version.sequence,
                              baseStateHash: version.stateHash,
                              actionSequence: latestAction.eventSequence,
                              plan,
                            });
                            setEffectClueKey("");
                            setEffectItemKey("");
                            setEffectClockKey("");
                            setEffectSocialTargetKey("");
                            setEffectSocialAmount(0);
                          })
                        }
                        className="mt-3 rounded bg-accent px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40"
                      >
                        <SfProjectMessage id="/source_5677428dbb73114c1139ce28" /></button>
                    </>
                  )}
                </div>
              )}
              {latestCheck?.rule &&
              (mode === "gm" || latestCheck.visibility !== "gm-only") ? (
                <div className="mt-3 rounded border border-accent/30 bg-accent/5 p-3 text-xs">
                  <div className="font-medium text-text-primary"><SfProjectMessage id="/source_acc9f03232aee05edda743f5" params={{p0: (latestCheck.skill)}} /></div>
                  <div className="mt-1 text-text-secondary">
                    {latestCheck.dice.join(" + ")}{" "}
                    {latestCheck.modifier >= 0 ? "+" : "−"}{" "}
                    {Math.abs(latestCheck.modifier)} = {latestCheck.total} /{" "}
                    {latestCheck.dc}
                  </div>
                  <div className="mt-1 text-accent">
                    {OUTCOME_LABELS[latestCheck.rule.degree] ??
                      latestCheck.rule.degree}
                  </div>
                  {mode === "gm" && (
                    <details className="mt-1">
                      <summary className="cursor-pointer text-[9px] text-text-muted">
                        <SfProjectMessage id="/source_1b4a0a41dccfb55176e6d128" /></summary>
                      <div className="mt-1 break-all font-mono text-[9px] text-text-muted">
                        {latestCheck.rule.proofHash}
                      </div>
                    </details>
                  )}
                </div>
              ) : latestCheck?.rule ? (
                <div className="mt-3 rounded border border-accent/30 bg-accent/5 p-3 text-xs text-text-secondary">
                  <SfProjectMessage id="/source_615068b2f159dea2f858c735" /></div>
              ) : null}
              {latestNarration && (
                <div
                  className="mt-3 rounded border border-success/30 bg-success/5 p-3 text-xs"
                  data-testid="formal-ttrpg-gm-narration"
                  aria-live="polite"
                >
                  <div className="font-medium text-text-primary">
                    {latestNarration.source === "ai-confirmed"
                      ? <SfProjectMessage2 id="/source_5612302813973ae20eacac88" />
                      : latestNarration.source === "human-gm"
                        ? <SfProjectMessage2 id="/source_7f5a7dd35e4041c65b48ffe6" />
                        : <SfProjectMessage2 id="/source_a8b9b39862d1a6668ca85de5" />}
                  </div>
                  <p className="mt-1 whitespace-pre-wrap leading-5 text-text-secondary">
                    {latestNarration.text}
                  </p>
                  {latestNarration.synthesisFrame && (
                    <div className="mt-3 space-y-2 border-t border-border pt-2">
                      <p className="text-[10px] text-text-secondary">
                        <strong className="text-text-primary">
                          <SfProjectMessage id="/source_451c40d8452b293b9a5412b5" /></strong>
                        {latestNarration.synthesisFrame.sceneUpdate}
                      </p>
                      {latestNarration.synthesisFrame.reactions.length > 0 && (
                        <div className="space-y-1">
                          {latestNarration.synthesisFrame.reactions.map(
                            (reaction) => (
                              <p
                                key={reaction.actorKey}
                                className="rounded bg-bg-surface px-2 py-1 text-[10px] text-text-secondary"
                              >
                                <strong className="text-text-primary">
                                  {props.state.entities[reaction.actorKey]
                                    ?.name ?? reaction.actorKey}
                                  ：
                                </strong>
                                {reaction.text ??
                                  <SfProjectMessage2 id="/source_9a55e54e43afe8b58e1d94e8" />}
                              </p>
                            ),
                          )}
                        </div>
                      )}
                      {latestNarration.synthesisFrame.nextPrompts.length >
                        0 && (
                        <p className="text-[10px] text-accent"><SfProjectMessage id="/source_db01abe192d82f75a2ce40ef" params={{p0: (latestNarration.synthesisFrame.nextPrompts.join(
                            " · ",
                          ))}} /></p>
                      )}
                    </div>
                  )}
                  {latestNarration.source === "ai-confirmed" ? (
                    <div className="mt-2 font-mono text-[9px] text-text-muted"><SfProjectMessage id="/source_975f0087fdbc3c398bf451d8" params={{p0: (latestNarration.runId), p1: (" "), p2: (latestNarration.candidateHash?.slice(0, 12)), p3: (latestNarration.modelEvidence
                        ? ` · ${latestNarration.modelCalls.length || 1} call${latestNarration.repairApplied ? getSfHelperCopy().text("/source_df22ac83638af571a8863c9b") : ""} · ${latestNarration.modelEvidence.totalTokens} tokens · ${latestNarration.modelEvidence.latencyMs} ms${latestNarration.modelEvidence.estimatedCostUsd == null ? "" : ` · ${latestNarration.modelEvidence.estimatedCostUsd.toFixed(6)}`}`
                        : "")}} /></div>
                  ) : (
                    <div className="mt-2 text-[9px] text-text-muted"><SfProjectMessage id="/source_7279ca30aa15b8925f79f3cb" params={{p0: (" "), p1: (latestNarration.source === "human-gm"
                        ? getSfHelperCopy().text("/source_1ac0311add173f78e7d185ec")
                        : getSfHelperCopy().text("/source_a97d0a9d3111245845cf5133"))}} /></div>
                  )}
                </div>
              )}
              {mode === "gm" && latestAction && !latestNarration && (
                <div
                  className="mt-3 rounded border border-purple-500/30 bg-purple-500/5 p-3 text-xs"
                  data-testid="trustworthy-ai-gm"
                >
                  <div className="rounded border border-border bg-bg-surface p-3">
                    <div className="font-medium text-text-primary">
                      <SfProjectMessage id="/source_e11b957237738d31a11f094f" /></div>
                    <p className="mt-1 text-[10px] text-text-muted">
                      <SfProjectMessage id="/source_3951b1b03452d1720858769a" /></p>
                    <textarea
                      value={humanGmNarration}
                      onChange={(event) =>
                        setHumanGmNarration(event.target.value)
                      }
                      rows={3}
                      className="mt-2 w-full rounded border border-border bg-bg-base p-2 text-xs text-text-primary"
                      aria-label={sfProjectCopy.text("/source_daa6c4052d66165624a0d688")}
                    />
                    <button
                      disabled={
                        busy || safetyPaused || !humanGmNarration.trim()
                      }
                      onClick={() =>
                        void run(async () => {
                          const version = await readProductRuntimeStateVersion(
                            props.session.id!,
                          );
                          await commitTtrpgHumanGmNarrationV1({
                            sessionId: props.session.id!,
                            commandId: commandId(
                              "human-gm",
                              props.session.id!,
                              version.sequence,
                              String(latestAction.eventSequence),
                            ),
                            baseSequence: version.sequence,
                            baseStateHash: version.stateHash,
                            actionSequence: latestAction.eventSequence,
                            text: humanGmNarration,
                            gmKey: "gm",
                          });
                          setHumanGmNarration("");
                        })
                      }
                      className="mt-2 rounded bg-accent px-3 py-1.5 text-xs text-white disabled:opacity-40"
                    >
                      <SfProjectMessage id="/source_d4d0221e359119a7a407deba" /></button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 font-medium text-text-primary"><SfProjectMessage id="/source_0a07dc7ef37802ad0aba51a6" params={{p0: (<Sparkles className="h-4 w-4 text-purple-400" />), p1: (" "), p2: (<span className="rounded bg-warning/10 px-2 py-0.5 text-[9px] font-normal text-warning">
                      <SfProjectMessage id="/source_57550e4979ec648ca6f84819" /></span>), p3: (aiExperimentEnabled && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void setAiGmExperiment(false)}
                        className="ml-auto rounded border border-border px-2 py-1 text-[9px] font-normal text-text-muted disabled:opacity-40"
                      >
                        <SfProjectMessage id="/source_99216164bb1376c20f5c4197" /></button>
                    ))}} /></div>
                  <p className="mt-1 leading-5 text-text-muted">
                    <SfProjectMessage id="/source_dcfd8ab1de76b868f196170d" /></p>
                  {!aiGmDecision.enabled && (
                    <div
                      className="mt-2 rounded border border-warning/30 bg-warning/5 p-3 text-[10px] leading-5 text-warning"
                      data-testid="ttrpg-ai-gm-capability-blocker"
                    >
                      <strong className="block"><SfProjectMessage id="/source_8eef01434d2b2931984e61e5" /></strong>
                      <span>{aiGmDecision.notice}</span>
                      {!aiExperimentEnabled && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void setAiGmExperiment(true)}
                          className="mt-2 block rounded bg-purple-600 px-3 py-1.5 text-xs text-white disabled:opacity-40"
                        >
                          <SfProjectMessage id="/source_2bf175469c2547c639b968f7" /></button>
                      )}
                      <span className="mt-2 block text-text-muted">
                        <SfProjectMessage id="/source_fc2daf301a34ba7eb69ebf26" /></span>
                    </div>
                  )}
                  {!gmCandidate ? (
                    <>
                      <textarea
                        value={gmObjective}
                        onChange={(event) => setGmObjective(event.target.value)}
                        rows={3}
                        className="mt-2 w-full rounded border border-border bg-bg-surface p-2 text-xs text-text-primary"
                        aria-label={sfProjectCopy.text("/source_3c5464f9fb7207ccb0fd449e")}
                      />
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          disabled={
                            busy ||
                            safetyPaused ||
                            !aiGmDecision.enabled ||
                            !props.workspaceScope ||
                            !gmObjective.trim() ||
                            !isAIConfigReady(
                              resolveRequestConfig(aiConfig, {
                                category: "runtime.ttrpg-gm",
                              }).config,
                            )
                          }
                          onClick={() =>
                            void run(async () => {
                              if (!props.workspaceScope)
                                throw new SfProjectCopyError("/source_cbc312097e06e96f9d211b6b", "正式 AI GM 缺少 WorkspaceScope。");
                              const generated =
                                await generateTtrpgGmNarrationCandidateV1({ locale: getLang(),
                                  scope: props.workspaceScope,
                                  productRuntimeSessionId: props.session.id!,
                                  objective: gmObjective,
                                  aiConfig,
                                });
                              setGmCandidate(generated.candidate);
                            })
                          }
                          className="rounded bg-purple-600 px-3 py-1.5 text-xs text-white disabled:opacity-40"
                        >
                          <SfProjectMessage id="/source_09e4e7306e8f77e61d82ec28" /></button>
                        <button
                          disabled={busy || safetyPaused}
                          onClick={() =>
                            void run(async () => {
                              const version = await readProductRuntimeStateVersion(
                                props.session.id!,
                              );
                              await commitTtrpgDeterministicFallbackV1({
                                sessionId: props.session.id!,
                                commandId: commandId(
                                  "gm-fallback",
                                  props.session.id!,
                                  version.sequence,
                                  String(latestAction.eventSequence),
                                ),
                                baseSequence: version.sequence,
                                baseStateHash: version.stateHash,
                                actionSequence: latestAction.eventSequence,
                              });
                            })
                          }
                          className="rounded border border-border px-3 py-1.5 text-xs text-text-secondary disabled:opacity-40"
                        >
                          <SfProjectMessage id="/source_ef12498ac3c4c4165a0e03f7" /></button>
                      </div>
                    </>
                  ) : (
                    <div className="mt-2 rounded border border-border bg-bg-surface p-3">
                      <p className="whitespace-pre-wrap leading-5 text-text-secondary">
                        {gmCandidate.narration}
                      </p>
                      <div className="mt-2 space-y-1 border-t border-border pt-2">
                        <p className="text-[10px] text-text-secondary">
                          <strong className="text-text-primary">
                            <SfProjectMessage id="/source_c6e9c0e562ec5474c58f6df9" /></strong>
                          {gmCandidate.synthesisFrame.actorFeedback}
                        </p>
                        <p className="text-[10px] text-text-secondary">
                          <strong className="text-text-primary"><SfProjectMessage id="/source_026ddaeb42f35c91da48f920" /></strong>
                          {gmCandidate.synthesisFrame.sceneUpdate}
                        </p>
                        {gmCandidate.synthesisFrame.reactions.map(
                          (reaction) => (
                            <p
                              key={reaction.actorKey}
                              className="text-[10px] text-text-secondary"
                            >
                              <strong className="text-text-primary">
                                {props.state.entities[reaction.actorKey]
                                  ?.name ?? reaction.actorKey}
                                ：
                              </strong>
                              {reaction.text ?? <SfProjectMessage2 id="/source_0c4bbd38db94eafa6359e249" />}
                            </p>
                          ),
                        )}
                      </div>
                      {gmCandidate.offeredClueKeys.length > 0 && (
                        <p className="mt-2 text-[10px] text-warning"><SfProjectMessage id="/source_8de627a5fc422fcf0ecd0420" params={{p0: (gmCandidate.offeredClueKeys
                            .map(
                              (key) =>
                                campaign.clues.find(
                                  (item) => item.clueKey === key,
                                )?.title ?? key,
                            )
                            .join("、"))}} /></p>
                      )}
                      {gmCandidate.recommendedNextSceneKeys.length > 0 && (
                        <p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_830dfb57a7da31df5f784336" params={{p0: (gmCandidate.recommendedNextSceneKeys
                            .map(
                              (key) =>
                                campaign.scenes.find(
                                  (item) => item.sceneKey === key,
                                )?.title ?? key,
                            )
                            .join("、"))}} /></p>
                      )}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          disabled={
                            busy || safetyPaused || !props.workspaceScope
                          }
                          onClick={() =>
                            void run(async () => {
                              if (!props.workspaceScope)
                                throw new SfProjectCopyError("/source_cbc312097e06e96f9d211b6b", "正式 AI GM 缺少 WorkspaceScope。");
                              await adoptTtrpgGmNarrationCandidateV1({
                                scope: props.workspaceScope,
                                runId: gmCandidate.runId,
                              });
                              setGmCandidate(null);
                            })
                          }
                          className="rounded bg-success px-3 py-1.5 text-xs text-white disabled:opacity-40"
                        ><SfProjectMessage id="/source_e74b98f2cf5f8f736ce4bdd9" params={{p0: (<CheckCircle2 className="mr-1 inline h-3.5 w-3.5" />)}} /></button>
                        <button
                          disabled={busy || !props.workspaceScope}
                          onClick={() =>
                            void run(async () => {
                              if (!props.workspaceScope)
                                throw new SfProjectCopyError("/source_cbc312097e06e96f9d211b6b", "正式 AI GM 缺少 WorkspaceScope。");
                              await rejectTtrpgGmNarrationCandidateV1({
                                scope: props.workspaceScope,
                                runId: gmCandidate.runId,
                              });
                              setGmCandidate(null);
                            })
                          }
                          className="rounded border border-border px-3 py-1.5 text-xs text-text-secondary disabled:opacity-40"
                        ><SfProjectMessage id="/source_8aecea709edc1f4d03a77718" params={{p0: (<X className="mr-1 inline h-3.5 w-3.5" />)}} /></button>
                      </div>
                      <div className="mt-2 font-mono text-[9px] text-text-muted"><SfProjectMessage id="/source_0deea3d41a411c7d7927874f" params={{p0: (gmCandidate.runId), p1: (gmCandidate.baseSequence), p2: (" "), p3: (gmCandidate.candidateHash.slice(0, 12)), p4: (gmCandidate.modelEvidence
                          ? ` · ${gmCandidate.modelCalls?.length ?? 1} call${gmCandidate.repairEvidence ? getSfHelperCopy().text("/source_df22ac83638af571a8863c9b") : ""} · ${gmCandidate.modelEvidence.totalTokens} tokens · ${gmCandidate.modelEvidence.latencyMs} ms${gmCandidate.modelEvidence.estimatedCostUsd == null ? "" : ` · ${gmCandidate.modelEvidence.estimatedCostUsd.toFixed(6)}`}`
                          : "")}} /></div>
                    </div>
                  )}
                </div>
              )}
            </section>

            {!theaterMode && <section
              className="rounded border border-border bg-bg-base p-3"
              data-testid="ttrpg-inventory-ledger"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_373b57459544116a0eecb6de" params={{p0: (<ScrollText className="h-4 w-4 text-accent" />)}} /></div>
              {mode === "gm" && (
                <div className="mt-3 grid gap-2 rounded border border-border bg-bg-surface p-2 sm:grid-cols-[1fr_1fr_auto]">
                  <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_92f46b2fb9d98925ecdd5e3c" params={{p0: (<select
                      value={inventoryGrantItemKey}
                      onChange={(event) =>
                        setInventoryGrantItemKey(event.target.value)
                      }
                      className="mt-1 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                    >
                      <option value=""><SfProjectMessage id="/source_2b9dfcf1ec9a206fa5480a80" /></option>
                      {rulePack.items.map((item) => (
                        <option key={item.key} value={item.key}>
                          {item.name}
                        </option>
                      ))}
                    </select>)}} /></label>
                  <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_aa15cd5dd173478d38b92077" params={{p0: (<select
                      value={inventoryGrantOwnerKey}
                      onChange={(event) =>
                        setInventoryGrantOwnerKey(event.target.value)
                      }
                      className="mt-1 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                    >
                      <option value=""><SfProjectMessage id="/source_0e6be63d590619e31e66a83d" /></option>
                      {(props.state.ttrpg?.turnOrder ?? []).map((key) => (
                        <option key={key} value={key}>
                          {props.state.entities[key]?.name ?? key}
                        </option>
                      ))}
                    </select>)}} /></label>
                  <button
                    type="button"
                    disabled={
                      busy ||
                      safetyPaused ||
                      !inventoryGrantItemKey ||
                      !inventoryGrantOwnerKey
                    }
                    onClick={() =>
                      void commitInventoryCommand({
                        kind: "grant",
                        instanceKey: inventoryGrantItemKey,
                        build: (id, eventSequence) => ({
                          commandId: id,
                          kind: "grant",
                          instanceId: `item.manual.${eventSequence}.${inventoryGrantItemKey}`,
                          definitionRef: inventoryGrantItemKey,
                          ownerRef: inventoryGrantOwnerKey,
                          locationRef: null,
                          quantity: 1,
                          eventId: `event.${eventSequence}`,
                        }),
                      }).then(() => {
                        setInventoryGrantItemKey("");
                        setInventoryGrantOwnerKey("");
                      })
                    }
                    className="self-end rounded bg-accent px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40"
                  >
                    <SfProjectMessage id="/source_2e87bd556c124fb7656aee0c" /></button>
                </div>
              )}
              <div className="mt-3 space-y-2">
                {(product.inventory
                  ? Object.values(product.inventory.items).filter(
                      (item) =>
                        mode === "gm" || item.ownerRef === clueRecipientKey,
                    )
                  : []
                ).map((item) => {
                  const definition = rulePack.items.find(
                    (row) => row.key === item.definitionRef,
                  );
                  const destinations =
                    props.state.ttrpg?.turnOrder.filter(
                      (key) => key !== item.ownerRef,
                    ) ?? [];
                  const canOperate =
                    mode === "gm" || item.ownerRef === clueRecipientKey;
                  const canConsume =
                    (item.charges != null && item.charges > 0) ||
                    (definition?.mechanics?.stackPolicy === "stackable" &&
                      item.quantity > 0);
                  const equipSlots = definition?.mechanics?.equipSlots ?? [];
                  const maximumDurability =
                    definition?.mechanics?.maximumDurability ?? null;
                  return (
                    <div
                      key={item.itemInstanceId}
                      className="rounded border border-border bg-bg-surface p-2 text-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <strong className="text-text-primary">
                            {item.customName ??
                              definition?.name ??
                              item.definitionRef}
                          </strong>
                          <p className="mt-0.5 text-[10px] text-text-muted"><SfProjectMessage id="/source_0e3245786ebde793846a92a4" params={{p0: (item.ownerRef
                              ? (props.state.entities[item.ownerRef]?.name ??
                                item.ownerRef)
                              : getSfHelperCopy().text("/source_cecce061f532caf00dbe118f")), p1: (" "), p2: (item.quantity), p3: (item.charges == null
                              ? ""
                              : getSfHelperCopy().text("/source_1bb8fd33bc573bb8d3c7c9e7",{p0:(`${(item.charges)}`)})), p4: (item.durability == null
                              ? ""
                              : getSfHelperCopy().text("/source_ad8ea2d97a0759d92c92bbcc",{p0:(`${(item.durability)}`)})), p5: (item.equippedSlots.length
                              ? getSfHelperCopy().text("/source_f4938b740e06ba7c01936c66",{p0:(`${(item.equippedSlots.join("、"))}`)})
                              : ""), p6: (item.stateTags.length
                              ? ` · ${item.stateTags.join("、")}`
                              : "")}} /></p>
                        </div>
                        {canOperate && item.ownerRef && (
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {destinations.length > 0 && (
                              <select
                                aria-label={sfProjectCopy2.text("/source_1b1b1d98f344e00eb7f1d44e", {p0: (`${(definition?.name ?? item.definitionRef)}`)})}
                                defaultValue=""
                                disabled={busy || safetyPaused}
                                onChange={(event) => {
                                  const destinationOwnerRef =
                                    event.target.value;
                                  if (!destinationOwnerRef) return;
                                  void commitInventoryCommand({
                                    kind: "transfer",
                                    instanceKey: item.itemInstanceId,
                                    build: (id) => ({
                                      commandId: id,
                                      kind: "transfer",
                                      instanceId: item.itemInstanceId,
                                      expectedOwnerRef: item.ownerRef,
                                      destinationOwnerRef,
                                    }),
                                  });
                                }}
                                className="rounded border border-border bg-bg-base px-2 py-1 text-[10px] text-text-primary"
                              >
                                <option value=""><SfProjectMessage id="/source_89aa6aece7df41db5c30b8d9" /></option>
                                {destinations.map((key) => (
                                  <option key={key} value={key}>
                                    {props.state.entities[key]?.name ?? key}
                                  </option>
                                ))}
                              </select>
                            )}
                            {canConsume && (
                              <button
                                type="button"
                                disabled={busy || safetyPaused}
                                onClick={() =>
                                  void commitInventoryCommand({
                                    kind: "use",
                                    instanceKey: item.itemInstanceId,
                                    build: (id) => ({
                                      commandId: id,
                                      kind: "use",
                                      instanceId: item.itemInstanceId,
                                      expectedOwnerRef: item.ownerRef,
                                      amount: 1,
                                    }),
                                  })
                                }
                                className="rounded border border-border px-2 py-1 text-[10px] text-text-secondary disabled:opacity-40"
                              >
                                <SfProjectMessage id="/source_305f493c60a6baac885188a8" /></button>
                            )}
                            {equipSlots.length > 0 &&
                              item.equippedSlots.length === 0 && (
                                <button
                                  type="button"
                                  disabled={
                                    busy ||
                                    safetyPaused ||
                                    item.stateTags.includes("broken")
                                  }
                                  onClick={() =>
                                    void commitInventoryCommand({
                                      kind: "equip",
                                      instanceKey: item.itemInstanceId,
                                      build: (id) => ({
                                        commandId: id,
                                        kind: "equip",
                                        instanceId: item.itemInstanceId,
                                        expectedOwnerRef: item.ownerRef!,
                                        slots: equipSlots,
                                      }),
                                    })
                                  }
                                  className="rounded border border-border px-2 py-1 text-[10px] text-text-secondary disabled:opacity-40"
                                >
                                  <SfProjectMessage id="/source_144a327039fee815aaee2481" /></button>
                              )}
                            {item.equippedSlots.length > 0 && (
                              <button
                                type="button"
                                disabled={busy || safetyPaused}
                                onClick={() =>
                                  void commitInventoryCommand({
                                    kind: "unequip",
                                    instanceKey: item.itemInstanceId,
                                    build: (id) => ({
                                      commandId: id,
                                      kind: "unequip",
                                      instanceId: item.itemInstanceId,
                                      expectedOwnerRef: item.ownerRef!,
                                    }),
                                  })
                                }
                                className="rounded border border-border px-2 py-1 text-[10px] text-text-secondary disabled:opacity-40"
                              >
                                <SfProjectMessage id="/source_048e6cea31c1f6bbb7f37a48" /></button>
                            )}
                            {definition?.mechanics?.requiresAttunement &&
                              item.attunedToActorRef !== item.ownerRef && (
                                <button
                                  type="button"
                                  disabled={busy || safetyPaused}
                                  onClick={() =>
                                    void commitInventoryCommand({
                                      kind: "attune",
                                      instanceKey: item.itemInstanceId,
                                      build: (id) => ({
                                        commandId: id,
                                        kind: "attune",
                                        instanceId: item.itemInstanceId,
                                        expectedOwnerRef: item.ownerRef!,
                                      }),
                                    })
                                  }
                                  className="rounded border border-border px-2 py-1 text-[10px] text-text-secondary disabled:opacity-40"
                                >
                                  <SfProjectMessage id="/source_3dd97f4d27669a7fd47f2e20" /></button>
                              )}
                            {maximumDurability != null &&
                              item.durability != null &&
                              item.durability < maximumDurability && (
                                <button
                                  type="button"
                                  disabled={busy || safetyPaused}
                                  onClick={() =>
                                    void commitInventoryCommand({
                                      kind: "repair",
                                      instanceKey: item.itemInstanceId,
                                      build: (id) => ({
                                        commandId: id,
                                        kind: "repair",
                                        instanceId: item.itemInstanceId,
                                        amount: 1,
                                      }),
                                    })
                                  }
                                  className="rounded border border-border px-2 py-1 text-[10px] text-text-secondary disabled:opacity-40"
                                >
                                  <SfProjectMessage id="/source_8c22ae551828458ce5d51f63" /></button>
                              )}
                            {mode === "gm" &&
                              item.durability != null &&
                              item.durability > 0 && (
                                <button
                                  type="button"
                                  disabled={busy || safetyPaused}
                                  onClick={() =>
                                    void commitInventoryCommand({
                                      kind: "damage",
                                      instanceKey: item.itemInstanceId,
                                      build: (id) => ({
                                        commandId: id,
                                        kind: "damage",
                                        instanceId: item.itemInstanceId,
                                        amount: 1,
                                      }),
                                    })
                                  }
                                  className="rounded border border-warning/40 px-2 py-1 text-[10px] text-warning disabled:opacity-40"
                                >
                                  <SfProjectMessage id="/source_6ce7ff8fd914299830710d73" /></button>
                              )}
                            {mode === "gm" && (
                              <button
                                type="button"
                                disabled={busy || safetyPaused}
                                onClick={() =>
                                  void commitInventoryCommand({
                                    kind: "remove",
                                    instanceKey: item.itemInstanceId,
                                    build: (id) => ({
                                      commandId: id,
                                      kind: "remove",
                                      instanceId: item.itemInstanceId,
                                      expectedOwnerRef: item.ownerRef,
                                      quantity: item.quantity,
                                    }),
                                  })
                                }
                                className="rounded border border-danger/40 px-2 py-1 text-[10px] text-danger disabled:opacity-40"
                              >
                                <SfProjectMessage4 id="/source_d583eeb759c572581375e284" /></button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                {(!product.inventory ||
                  Object.values(product.inventory.items).filter(
                    (item) =>
                      mode === "gm" || item.ownerRef === clueRecipientKey,
                  ).length === 0) && (
                  <p className="text-xs text-text-muted">
                    <SfProjectMessage id="/source_53e800e0a64c4b94f10de035" /></p>
                )}
              </div>
            </section>}

            <section className="rounded border border-border bg-bg-base p-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_ada8707d7774a98b3237d41a" params={{p0: (mode === "gm" ? (
                  <EyeOff className="h-4 w-4 text-accent" />
                ) : (
                  <Eye className="h-4 w-4 text-accent" />
                ))}} /></div>
              <div className="mt-2 space-y-2">
                {(currentScene?.clueKeys ?? [])
                  .map((clueKey) =>
                    campaign.clues.find((item) => item.clueKey === clueKey),
                  )
                  .filter((clue): clue is NonNullable<typeof clue> => !!clue)
                  .map((clue) => {
                    const known = discovered.get(clue.clueKey);
                    const playerCanSee =
                      clue.visibility === "public" || !!known;
                    if (mode === "player" && !playerCanSee)
                      return (
                        <div
                          key={clue.clueKey}
                          className="rounded border border-dashed border-border p-2 text-xs text-text-muted"
                        >
                          <SfProjectMessage id="/source_51933f2e583d0d417d8a4c2a" /></div>
                      );
                    return (
                      <div
                        key={clue.clueKey}
                        className="rounded border border-border bg-bg-surface p-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-text-primary">
                            {clue.title}
                          </strong>
                          <span className="text-[10px] text-text-muted">
                            {known?.visibility ?? clue.visibility}
                          </span>
                        </div>
                        <p className="mt-1 text-text-secondary">
                          {clue.description}
                        </p>
                        {mode === "gm" && clue.visibility !== "gm-only" && (
                          <div className="mt-2 flex gap-2">
                            <button
                              disabled={busy || safetyPaused || !!known}
                              onClick={() =>
                                void run(async () => {
                                  const version =
                                    await readProductRuntimeStateVersion(
                                      props.session.id!,
                                    );
                                  await discoverTtrpgClue({
                                    sessionId: props.session.id!,
                                    commandId: commandId(
                                      "clue-private",
                                      props.session.id!,
                                      version.sequence,
                                      clue.clueKey,
                                    ),
                                    baseSequence: version.sequence,
                                    baseStateHash: version.stateHash,
                                    clueKey: clue.clueKey,
                                    actorKey: clueRecipientKey,
                                    visibility: "private",
                                  });
                                })
                              }
                              className="rounded border border-border px-2 py-1 text-[10px] disabled:opacity-40"
                            >
                              <SfProjectMessage id="/source_4f5503ec029ac905d441665f" /></button>
                            <button
                              disabled={
                                busy ||
                                safetyPaused ||
                                known?.visibility === "party"
                              }
                              onClick={() =>
                                void run(async () => {
                                  const version =
                                    await readProductRuntimeStateVersion(
                                      props.session.id!,
                                    );
                                  await discoverTtrpgClue({
                                    sessionId: props.session.id!,
                                    commandId: commandId(
                                      "clue-party",
                                      props.session.id!,
                                      version.sequence,
                                      clue.clueKey,
                                    ),
                                    baseSequence: version.sequence,
                                    baseStateHash: version.stateHash,
                                    clueKey: clue.clueKey,
                                    actorKey: clueRecipientKey,
                                    visibility: "party",
                                  });
                                })
                              }
                              className="rounded border border-border px-2 py-1 text-[10px] disabled:opacity-40"
                            >
                              <SfProjectMessage id="/source_47e82ee1970dd86258029c65" /></button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                {!currentScene && (
                  <p className="text-xs text-text-muted">
                    <SfProjectMessage id="/source_0ed27629eb8c085ba7ba6795" /></p>
                )}
              </div>
            </section>
          </div>
        </section>

        <section hidden={Boolean(props.panel && !["tabletop"].includes(props.panel))} className="grid gap-4 lg:grid-cols-2">
          <div className="rounded border border-border bg-bg-base p-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
              <ScrollText className="h-4 w-4 text-accent" />
              {mode === "gm" ? <SfProjectMessage2 id="/source_e7587f2e1edb17ac2cf38c2a" /> : <SfProjectMessage2 id="/source_87c6f4351e5cae86f1631a17" />}
            </div>
            <div className="mt-2 space-y-2">
              {campaign.handouts
                .filter((handout) =>
                  mode === "gm"
                    ? true
                    : viewerProjection?.visibleHandoutKeys.includes(
                        handout.handoutKey,
                      ) === true,
                )
                .map((handout) => (
                  <article
                    key={handout.handoutKey}
                    className="rounded border border-border bg-bg-surface p-2"
                  >
                    <strong className="text-xs text-text-primary">
                      {handout.title}
                    </strong>
                    <p className="mt-1 whitespace-pre-wrap text-xs text-text-secondary">
                      {handout.body || handout.fallbackText}
                    </p>
                    {!handout.assetKey && (
                      <span className="mt-1 block text-[10px] text-text-muted">
                        <SfProjectMessage id="/source_3441c4636edd26d170d670a0" /></span>
                    )}
                  </article>
                ))}
            </div>
          </div>
          <div className="rounded border border-border bg-bg-base p-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_54812be39b1b746e829d7440" params={{p0: (<BookOpenText className="h-4 w-4 text-accent" />)}} /></div>
            <div className="mt-2 space-y-2">
              {rulePack.compendium.map((entry) => (
                <details
                  key={entry.key}
                  className="rounded border border-border bg-bg-surface px-3 py-2 text-xs"
                >
                  <summary className="cursor-pointer font-medium text-text-primary">
                    {entry.title}
                  </summary>
                  <p className="mt-2 leading-5 text-text-secondary">
                    {entry.body}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {visibleContinuity && campaignState && (
          <section hidden={Boolean(props.panel && !["history"].includes(props.panel))}
            className="rounded border border-border bg-bg-base p-4"
            data-testid="ttrpg-long-campaign"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_23b088aff4261a01dfe488cf" params={{p0: (<GitBranch className="h-4 w-4 text-accent" />)}} /></div>
              <span className="text-[10px] text-text-muted"><SfProjectMessage id="/source_37703a25070d74af8a6147b8" params={{p0: (campaignState.playSessions.length), p1: (activeCampaignSession
                  ? getSfHelperCopy().text("/source_ebaf1fc632e5286e68b9badf",{p0:(`${(activeCampaignSession.title)}`)})
                  : getSfHelperCopy().text("/source_d55ac0a80e757acd1fb600f0"))}} /></span>
            </div>
            <p className="mt-1 text-xs text-text-muted">
              <SfProjectMessage id="/source_ac5d457eaa34b4eb571cc009" /></p>

            {mode === "gm" && (
              <div className="mt-3 grid gap-3 lg:grid-cols-2">
                {!activeCampaignSession ? (
                  <div className="rounded border border-border bg-bg-surface p-3">
                    <div className="text-xs font-medium text-text-primary"><SfProjectMessage id="/source_ef9dc8270a46de3e96672ab4" params={{p0: (campaignState.playSessions.length + 1)}} /></div>
                    <input
                      value={campaignSessionTitle}
                      onChange={(event) =>
                        setCampaignSessionTitle(event.target.value)
                      }
                      placeholder={sfProjectCopy2.text("/source_12516c33c9eca7ed66798073", {p0: (`${(campaignState.playSessions.length + 1)}`)})}
                      aria-label={sfProjectCopy.text("/source_084f529c6d2f8783fdf5b360")}
                      className="mt-2 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                    />
                    <div className="mt-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_4a96b4c2d66d214cc0a76932" params={{p0: (activeCampaignRoster
                        .map(
                          (entry) =>
                            props.state.entities[entry.characterKey]?.name ??
                            entry.characterKey,
                        )
                        .join("、") || getSfHelperCopy().text("/source_4b7eb3d026a81912b5951286"))}} /></div>
                    <button
                      disabled={
                        busy || safetyPaused || !activeCampaignRoster.length
                      }
                      onClick={() =>
                        void run(async () => {
                          const version = await readProductRuntimeStateVersion(
                            props.session.id!,
                          );
                          const ordinal = campaignState.playSessions.length + 1;
                          await startTtrpgCampaignSessionV2({
                            sessionId: props.session.id!,
                            commandId: commandId(
                              "campaign-session-start",
                              props.session.id!,
                              version.sequence,
                              String(ordinal),
                            ),
                            baseSequence: version.sequence,
                            baseStateHash: version.stateHash,
                            sessionKey: `session.${ordinal}`,
                            title:
                              campaignSessionTitle.trim() || sfDisplayCopy3.text("/source_12516c33c9eca7ed66798073", { p0: `${(ordinal)}` }),
                            participantKeys: activeCampaignRoster.map(
                              (entry) => entry.characterKey,
                            ),
                            gmKey: "gm",
                          });
                          setCampaignSessionTitle("");
                        })
                      }
                      className="mt-2 rounded border border-accent/40 bg-accent/5 px-3 py-1.5 text-xs text-accent disabled:opacity-40"
                    >
                      <SfProjectMessage id="/source_408b28b14d968d7fc3184c41" /></button>
                  </div>
                ) : (
                  <div className="rounded border border-border bg-bg-surface p-3">
                    <div className="text-xs font-medium text-text-primary">
                      <SfProjectMessage id="/source_b6493da7a6b8110c336c43cd" /></div>
                    <textarea
                      value={campaignSessionSummary}
                      onChange={(event) =>
                        setCampaignSessionSummary(event.target.value)
                      }
                      placeholder={sfProjectCopy.text("/source_1f4764adbd2fe0134622fdf4")}
                      aria-label={sfProjectCopy.text("/source_c4bd605a521a7696daeb74c0")}
                      className="mt-2 min-h-20 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                    />
                    <textarea
                      value={campaignMemorySummary}
                      onChange={(event) =>
                        setCampaignMemorySummary(event.target.value)
                      }
                      placeholder={sfProjectCopy.text("/source_669474c041017a5ea07cd192")}
                      aria-label={sfProjectCopy.text("/source_50a446e09ce032b19e04ecd3")}
                      className="mt-2 min-h-16 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                    />
                    <select
                      value={campaignMemoryAudience}
                      onChange={(event) =>
                        setCampaignMemoryAudience(
                          event.target.value as
                            "party" | "gm-only" | `actor:${string}`,
                        )
                      }
                      aria-label={sfProjectCopy.text("/source_b61db8e9543802e9a679b972")}
                      className="mt-2 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                    >
                      <option value="party"><SfProjectMessage id="/source_8dcf9604dd0663551e9b7b2b" /></option>
                      <option value="gm-only"><SfProjectMessage id="/source_8630d54991dfaab24bee9156" /></option>
                      {activeCampaignSession.participantKeys.map((key) => (
                        <option key={key} value={`actor:${key}`}><SfProjectMessage id="/source_8213e503419ee907f059e39b" params={{p0: (props.state.entities[key]?.name ?? key)}} /></option>
                      ))}
                    </select>
                    <button
                      disabled={busy || safetyPaused || !viewerProjection}
                      onClick={() =>
                        void run(async () => {
                          const version = await readProductRuntimeStateVersion(
                            props.session.id!,
                          );
                          const automaticRecaps =
                            createTtrpgAutomaticSessionRecapsV2({
                              state: props.state,
                              campaign,
                              rulePack,
                              sessionKey: activeCampaignSession.sessionKey,
                              participantKeys:
                                activeCampaignSession.participantKeys,
                            });
                          const publicSummary = automaticRecaps.publicSummary;
                          const authorSupplement =
                            campaignSessionSummary.trim();
                          await completeTtrpgCampaignSessionV2({
                            sessionId: props.session.id!,
                            commandId: commandId(
                              "campaign-session-complete",
                              props.session.id!,
                              version.sequence,
                              activeCampaignSession.sessionKey,
                            ),
                            baseSequence: version.sequence,
                            baseStateHash: version.stateHash,
                            sessionKey: activeCampaignSession.sessionKey,
                            summary: authorSupplement
                              ? sfDisplayCopy3.text("/source_ec5619df9f363ddef4ceae89", { p0: `${(publicSummary)}`, p1: `${(authorSupplement)}` }).slice(
                                  0,
                                  20_000,
                                )
                              : publicSummary,
                            memories: [
                              ...automaticRecaps.memories,
                              ...(campaignMemorySummary.trim()
                                ? [
                                    {
                                      memoryKey: `memory.${activeCampaignSession.sessionKey}.${version.sequence + 1}`,
                                      subjectKey:
                                        campaignMemoryAudience.startsWith(
                                          "actor:",
                                        )
                                          ? campaignMemoryAudience.slice(
                                              "actor:".length,
                                            )
                                          : product.campaignKey,
                                      summary: campaignMemorySummary.trim(),
                                      audience: campaignMemoryAudience,
                                    },
                                  ]
                                : []),
                            ],
                            gmKey: "gm",
                          });
                          setCampaignSessionSummary("");
                          setCampaignMemorySummary("");
                          setCampaignMemoryAudience("party");
                        })
                      }
                      className="mt-2 rounded border border-success/40 bg-success/5 px-3 py-1.5 text-xs text-success disabled:opacity-40"
                    >
                      <SfProjectMessage id="/source_af6186be4d06d62c6873a04e" /></button>
                    <p className="mt-2 text-[10px] text-text-muted">
                      <SfProjectMessage id="/source_8be0575d9bb3c893f7217639" /></p>
                  </div>
                )}

                <div className="rounded border border-border bg-bg-surface p-3">
                  <div className="text-xs font-medium text-text-primary">
                    <SfProjectMessage id="/source_87cc36778d2d3a150fdfa088" /></div>
                  <input
                    value={campaignRosterReason}
                    onChange={(event) =>
                      setCampaignRosterReason(event.target.value)
                    }
                    aria-label={sfProjectCopy.text("/source_9324a53e91121b3b165b1396")}
                    className="mt-2 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                  />
                  <div className="mt-2 space-y-2">
                    {campaignState.roster.map((entry) => {
                      const activeCount = campaignState.roster.filter(
                        (item) => item.status === "active",
                      ).length;
                      const name =
                        props.state.entities[entry.characterKey]?.name ??
                        entry.characterKey;
                      const change = async (
                        status: "active" | "reserve" | "retired",
                      ) => {
                        const version = await readProductRuntimeStateVersion(
                          props.session.id!,
                        );
                        await changeTtrpgCampaignRosterV2({
                          sessionId: props.session.id!,
                          commandId: commandId(
                            "campaign-roster",
                            props.session.id!,
                            version.sequence,
                            `${entry.characterKey}.${status}`,
                          ),
                          baseSequence: version.sequence,
                          baseStateHash: version.stateHash,
                          characterKey: entry.characterKey,
                          status,
                          reason: campaignRosterReason.trim(),
                          gmKey: "gm",
                        });
                      };
                      return (
                        <div
                          key={entry.characterKey}
                          className="flex flex-wrap items-center justify-between gap-2 rounded border border-border px-2 py-1.5"
                        >
                          <span className="text-[10px] text-text-secondary">
                            {name} · {entry.status}
                          </span>
                          <div className="flex gap-1">
                            {entry.status === "reserve" && (
                              <button
                                disabled={
                                  busy ||
                                  safetyPaused ||
                                  !!activeCampaignSession ||
                                  !campaignRosterReason.trim()
                                }
                                onClick={() => void run(() => change("active"))}
                                className="rounded border border-border px-2 py-1 text-[10px] disabled:opacity-40"
                              >
                                <SfProjectMessage id="/source_451755e3831fa39eeec844bf" /></button>
                            )}
                            {entry.status === "active" && (
                              <>
                                <button
                                  disabled={
                                    busy ||
                                    safetyPaused ||
                                    !!activeCampaignSession ||
                                    activeCount <= 1 ||
                                    !campaignRosterReason.trim()
                                  }
                                  onClick={() =>
                                    void run(() => change("reserve"))
                                  }
                                  className="rounded border border-border px-2 py-1 text-[10px] disabled:opacity-40"
                                >
                                  <SfProjectMessage id="/source_2548d53d51cc8fd391b3a865" /></button>
                                <button
                                  disabled={
                                    busy ||
                                    safetyPaused ||
                                    !!activeCampaignSession ||
                                    !lastCompletedCampaignSession ||
                                    activeCount <= 1 ||
                                    !campaignRosterReason.trim()
                                  }
                                  onClick={() =>
                                    void run(() => change("retired"))
                                  }
                                  className="rounded border border-warning/40 px-2 py-1 text-[10px] text-warning disabled:opacity-40"
                                >
                                  <SfProjectMessage id="/source_46feae7e473bfdade71c9a25" /></button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded border border-border bg-bg-surface p-3">
                  <div className="text-xs font-medium text-text-primary">
                    <SfProjectMessage id="/source_64e0731184aaa616ee8b0182" /></div>
                  <input
                    value={campaignSupplementTitle}
                    onChange={(event) =>
                      setCampaignSupplementTitle(event.target.value)
                    }
                    aria-label={sfProjectCopy.text("/source_27c214308e2ce0db4b343986")}
                    className="mt-2 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                  />
                  <input
                    value={campaignSupplementHash}
                    onChange={(event) =>
                      setCampaignSupplementHash(event.target.value)
                    }
                    placeholder={sfProjectCopy2.text("/source_18299f938c08dc453c58cf7a", {p0: (`${(product.rulePackContentHash.slice(0, 8))}`)})}
                    aria-label={sfProjectCopy.text("/source_3d268481f26fe439f2a06af9")}
                    className="mt-2 w-full rounded border border-border bg-bg-base px-2 py-1.5 font-mono text-[10px] text-text-primary"
                  />
                  <input
                    value={campaignSupplementSource}
                    onChange={(event) =>
                      setCampaignSupplementSource(event.target.value)
                    }
                    aria-label={sfProjectCopy.text("/source_6693ef8148144e039f3d5400")}
                    className="mt-2 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                  />
                  <button
                    disabled={
                      busy ||
                      safetyPaused ||
                      !!activeCampaignSession ||
                      !campaignSupplementTitle.trim() ||
                      !campaignSupplementSource.trim()
                    }
                    onClick={() =>
                      void run(async () => {
                        const version = await readProductRuntimeStateVersion(
                          props.session.id!,
                        );
                        await activateTtrpgCampaignSupplementV2({
                          sessionId: props.session.id!,
                          commandId: commandId(
                            "campaign-supplement",
                            props.session.id!,
                            version.sequence,
                          ),
                          baseSequence: version.sequence,
                          baseStateHash: version.stateHash,
                          supplementKey: `supplement.${version.sequence + 1}`,
                          title: campaignSupplementTitle.trim(),
                          contentHash:
                            campaignSupplementHash.trim() ||
                            product.rulePackContentHash,
                          compatibility: "same-release",
                          sourceRef: campaignSupplementSource.trim(),
                          gmKey: "gm",
                        });
                        setCampaignSupplementHash("");
                      })
                    }
                    className="mt-2 rounded border border-border px-3 py-1.5 text-[10px] text-text-secondary disabled:opacity-40"
                  >
                    <SfProjectMessage id="/source_f7acebf930fc6c4144638f52" /></button>

                  <textarea
                    value={campaignWorldSummary}
                    onChange={(event) =>
                      setCampaignWorldSummary(event.target.value)
                    }
                    placeholder={sfProjectCopy.text("/source_0a8c671ef6a56fd10060d653")}
                    aria-label={sfProjectCopy.text("/source_ab09e52488f7cdebb26b1ec7")}
                    className="mt-3 min-h-16 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                  />
                  <select
                    value={campaignWorldCategory}
                    onChange={(event) =>
                      setCampaignWorldCategory(
                        event.target.value as typeof campaignWorldCategory,
                      )
                    }
                    aria-label={sfProjectCopy.text("/source_56592deecefad7b9f07e1b1f")}
                    className="mt-2 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                  >
                    <option value="event"><SfProjectMessage4 id="/source_1ab7315db7f6c6ecfd041084" /></option>
                    <option value="character"><SfProjectMessage4 id="/source_652dfd4991d7042808ccbb66" /></option>
                    <option value="location"><SfProjectMessage4 id="/source_55b8aaed71d132f626a13a11" /></option>
                    <option value="faction"><SfProjectMessage4 id="/source_9de2cb2bda6773cfb41a3056" /></option>
                    <option value="artifact"><SfProjectMessage4 id="/source_64c7ae4a491326c7da0d5fc0" /></option>
                    <option value="lore"><SfProjectMessage3 id="/source_d9b0425b985b71f443eaef59" /></option>
                  </select>
                  <button
                    disabled={
                      busy ||
                      safetyPaused ||
                      !!activeCampaignSession ||
                      !lastCompletedCampaignSession ||
                      !campaignWorldSummary.trim()
                    }
                    onClick={() =>
                      void run(async () => {
                        const version = await readProductRuntimeStateVersion(
                          props.session.id!,
                        );
                        await recordTtrpgWorldEvolutionV2({
                          sessionId: props.session.id!,
                          commandId: commandId(
                            "campaign-world-evolution",
                            props.session.id!,
                            version.sequence,
                          ),
                          baseSequence: version.sequence,
                          baseStateHash: version.stateHash,
                          candidateKey: `world-evolution.${version.sequence + 1}`,
                          category: campaignWorldCategory,
                          summary: campaignWorldSummary.trim(),
                          sourceSessionKey:
                            lastCompletedCampaignSession!.sessionKey,
                          status: "proposed",
                          gmKey: "gm",
                        });
                        setCampaignWorldSummary("");
                      })
                    }
                    className="mt-2 rounded border border-border px-3 py-1.5 text-[10px] text-text-secondary disabled:opacity-40"
                  >
                    <SfProjectMessage id="/source_a6e90cad8155c95d2ee901dc" /></button>
                </div>

                <div className="rounded border border-border bg-bg-surface p-3 lg:col-span-2">
                  <div className="text-xs font-medium text-text-primary">
                    <SfProjectMessage id="/source_90168c140317f1c3d001607f" /></div>
                  <div className="mt-2 grid gap-2 md:grid-cols-2">
                    <input
                      value={campaignTransitionHash}
                      onChange={(event) =>
                        setCampaignTransitionHash(event.target.value)
                      }
                      placeholder={sfProjectCopy.text("/source_df5129c1f8bd354d6cca9922")}
                      aria-label={sfProjectCopy.text("/source_7262748371c875992153ac94")}
                      className="rounded border border-border bg-bg-base px-2 py-1.5 font-mono text-[10px] text-text-primary"
                    />
                    <input
                      value={campaignTransitionCampaignKey}
                      onChange={(event) =>
                        setCampaignTransitionCampaignKey(event.target.value)
                      }
                      placeholder={sfProjectCopy.text("/source_cc712cffa0c709ec074393da")}
                      aria-label={sfProjectCopy.text("/source_4ce73e648bdfec366c2240f5")}
                      className="rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                    />
                  </div>
                  <textarea
                    value={campaignTransitionNotes}
                    onChange={(event) =>
                      setCampaignTransitionNotes(event.target.value)
                    }
                    placeholder={sfProjectCopy.text("/source_0a2000c25e91dd3d9caccff7")}
                    aria-label={sfProjectCopy.text("/source_0fdfabe8295b520864daaae4")}
                    className="mt-2 min-h-16 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                  />
                  <button
                    disabled={
                      busy ||
                      safetyPaused ||
                      !!activeCampaignSession ||
                      !campaignTransitionHash.trim() ||
                      !campaignTransitionCampaignKey.trim() ||
                      !campaignTransitionNotes.trim()
                    }
                    onClick={() =>
                      void run(async () => {
                        const version = await readProductRuntimeStateVersion(
                          props.session.id!,
                        );
                        await recordTtrpgVersionTransitionV2({
                          sessionId: props.session.id!,
                          commandId: commandId(
                            "campaign-version-plan",
                            props.session.id!,
                            version.sequence,
                          ),
                          baseSequence: version.sequence,
                          baseStateHash: version.stateHash,
                          transitionKey: `transition.${version.sequence + 1}`,
                          toRulePackContentHash: campaignTransitionHash.trim(),
                          toCampaignKey: campaignTransitionCampaignKey.trim(),
                          compatibility: "manual-migration",
                          status: "planned",
                          notes: campaignTransitionNotes.trim(),
                          gmKey: "gm",
                        });
                        setCampaignTransitionNotes("");
                      })
                    }
                    className="mt-2 rounded border border-border px-3 py-1.5 text-[10px] text-text-secondary disabled:opacity-40"
                  >
                    <SfProjectMessage id="/source_8c1cbc40b2ecfea3d41ecec1" /></button>
                  <p className="mt-2 text-[10px] text-text-muted">
                    <SfProjectMessage id="/source_3ec80f84a4310ea4bc6f4bd5" /></p>
                  <div className="mt-3 border-t border-border pt-3">
                    <div className="text-[10px] font-medium text-text-primary">
                      <SfProjectMessage id="/source_e57302f012fe8a39a1a11d3a" /></div>
                    <select
                      value={continuationTargetReleaseId}
                      onChange={(event) => {
                        setContinuationTargetReleaseId(event.target.value);
                        setContinuationPlan(null);
                        setCreatedContinuationSessionId(null);
                      }}
                      aria-label={sfProjectCopy.text("/source_625140aeabafc753f3aee7c1")}
                      className="mt-2 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                    >
                      {continuationReleases.map((release) => (
                        <option key={release.id} value={release.id}><SfProjectMessage id="/source_2dc80ed9ff3265c295d1d02e" params={{p0: (release.version), p1: (release.label), p2: (release.id === props.session.productReleaseId
                            ? getSfHelperCopy().text("/source_302fcf0cb7768b3caed12031")
                            : "")}} /></option>
                      ))}
                    </select>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        disabled={
                          busy ||
                          !!activeCampaignSession ||
                          !continuationTargetReleaseId ||
                          props.session.worldId == null ||
                          props.session.workId == null
                        }
                        onClick={() =>
                          void run(
                            async () => {
                              const targetRelease = continuationReleases.find(
                                (release) =>
                                  String(release.id) ===
                                  continuationTargetReleaseId,
                              );
                              if (!targetRelease)
                                throw new SfProjectCopyError("/source_01b7029ccdc16a944634f83c", "目标 TTRPG 发布不存在。");
                              const targetManifest =
                                await verifyProductReleaseManifestV1(
                                  targetRelease.manifestJson,
                                );
                              const targetTtrpg =
                                targetManifest.runtimePackage.ttrpg;
                              if (!targetTtrpg)
                                throw new SfProjectCopyError("/source_83018337f4f8e76f2fe79ed4", "目标发布缺少 TTRPG 内容。");
                              const targetRule = parseRulePackV1(
                                targetTtrpg.rulePack.content,
                              );
                              const targetCampaign =
                                parseTtrpgCampaignContentV1(
                                  targetTtrpg.campaign,
                                  targetRule,
                                );
                              const sameContent =
                                targetTtrpg.rulePack.contentHash ===
                                  product.rulePackContentHash &&
                                targetCampaign.campaignKey ===
                                  product.campaignKey;
                              const plan = await previewTtrpgContinuationV2({
                                scope: props.workspaceScope ?? {
                                  projectId: props.session.projectId,
                                  worldId: props.session.worldId!,
                                  workId: props.session.workId!,
                                },
                                parentSessionId: props.session.id!,
                                targetProductReleaseId: targetRelease.id!,
                                compatibility: sameContent
                                  ? "same-content"
                                  : "manual-migration",
                                transitionKey: `transition.release.${targetRelease.id}.${props.state.lastSequence}`,
                                approvedBy: "gm",
                              });
                              setContinuationPlan(plan);
                              setCreatedContinuationSessionId(null);
                            },
                            { refresh: false },
                          )
                        }
                        className="rounded border border-border px-3 py-1.5 text-[10px] text-text-secondary disabled:opacity-40"
                      >
                        <SfProjectMessage id="/source_566f6bd20fbe75b3b4d1603c" /></button>
                      <button
                        disabled={
                          busy ||
                          !continuationPlan ||
                          props.session.worldId == null ||
                          props.session.workId == null
                        }
                        onClick={() =>
                          void run(async () => {
                            if (!continuationPlan)
                              throw new SfProjectCopyError("/source_e2614a52341dae1f32610e1a", "请先预览并确认迁移计划。");
                            const child =
                              await createTtrpgContinuationFromPlanV2({
                                scope: props.workspaceScope ?? {
                                  projectId: props.session.projectId,
                                  worldId: props.session.worldId!,
                                  workId: props.session.workId!,
                                },
                                plan: continuationPlan,
                                title: sfDisplayCopy3.text("/source_2dd46c4f09c88d2905417af6", { p0: `${(product.campaignTitle)}` }),
                              });
                            setCreatedContinuationSessionId(child.id!);
                          })
                        }
                        className="rounded border border-success/40 bg-success/5 px-3 py-1.5 text-[10px] text-success disabled:opacity-40"
                      >
                        <SfProjectMessage id="/source_cfd95924d8a5c652645135b2" /></button>
                    </div>
                    {continuationPlan && (
                      <div className="mt-2 rounded border border-border bg-bg-base p-2 text-[10px] text-text-secondary">
                        <div className="font-mono text-text-muted"><SfProjectMessage id="/source_031fd4054ce8a59d01d51467" params={{p0: (continuationPlan.planHash.slice(0, 16)), p1: (" "), p2: (continuationPlan.compatibility)}} /></div>
                        <div className="mt-1"><SfProjectMessage id="/source_4b0af5df4d73a48ac05e7414" params={{p0: (continuationPlan.carried.join("；"))}} /></div>
                        <div className="mt-1"><SfProjectMessage id="/source_8921d819e0db81e976881196" params={{p0: (continuationPlan.reset.join("；"))}} /></div>
                        {continuationPlan.warnings.map((warning) => (
                          <div key={warning} className="mt-1 text-warning">
                            {warning}
                          </div>
                        ))}
                      </div>
                    )}
                    {createdContinuationSessionId != null && (
                      <p className="mt-2 text-[10px] text-success"><SfProjectMessage id="/source_67defa6e164203d8e644ec07" params={{p0: (createdContinuationSessionId)}} /></p>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="mt-4 grid gap-3 lg:grid-cols-2">
              <div>
                <div className="text-xs font-medium text-text-primary">
                  <SfProjectMessage id="/source_174f3cd754edf48d0dde36d0" /></div>
                <div className="mt-2 max-h-64 space-y-2 overflow-auto">
                  {visibleContinuity.playSessions.map((session) => (
                    <article
                      key={session.sessionKey}
                      className="rounded border border-border bg-bg-surface p-2 text-[10px]"
                    >
                      <div className="flex justify-between gap-2 text-text-primary">
                        <strong>
                          #{session.ordinal} {session.title}
                        </strong>
                        <span>{session.status}</span>
                      </div>
                      {session.summary && (
                        <p className="mt-1 whitespace-pre-wrap text-text-secondary">
                          {session.summary}
                        </p>
                      )}
                    </article>
                  ))}
                  {!visibleContinuity.playSessions.length && (
                    <p className="text-xs text-text-muted"><SfProjectMessage id="/source_d32fd1b616a615b2191514a6" /></p>
                  )}
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-text-primary">
                  <SfProjectMessage id="/source_7094c3677f67cc20e7be1d98" /></div>
                <div className="mt-2 max-h-64 space-y-2 overflow-auto">
                  {visibleContinuity.memories.slice(-30).map((memory) => (
                    <article
                      key={memory.memoryKey}
                      className="rounded border border-border bg-bg-surface p-2 text-[10px]"
                    >
                      <div className="text-text-muted">
                        {memory.sourceSessionKey} · {memory.audience}
                      </div>
                      <p className="mt-1 text-text-secondary">
                        {memory.summary}
                      </p>
                    </article>
                  ))}
                  {!visibleContinuity.memories.length && (
                    <p className="text-xs text-text-muted"><SfProjectMessage id="/source_190a928e1fc933fe2c755b0d" /></p>
                  )}
                </div>
              </div>
            </div>

            {mode === "gm" && campaignState.worldEvolution.length > 0 && (
              <div className="mt-4 space-y-2">
                <div className="text-xs font-medium text-text-primary">
                  <SfProjectMessage id="/source_ac5952f24ea9406835584c20" /></div>
                {campaignState.worldEvolution.map((candidate) => (
                  <article
                    key={candidate.candidateKey}
                    className="rounded border border-border bg-bg-surface p-2 text-[10px]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-text-secondary">
                        {candidate.category} · {candidate.status} ·{" "}
                        {candidate.summary}
                      </span>
                      {candidate.status === "proposed" && (
                        <div className="flex gap-1">
                          {(
                            [
                              ["approved-for-world-review", sfDisplayCopy3.text("/source_bc2cd5d246af05fbe8f93178")],
                              ["rejected", sfDisplayCopy3.text('/source_94019b7718aff05139b06dcb')],
                            ] as const
                          ).map(([status, label]) => (
                            <button
                              key={status}
                              disabled={busy || !!activeCampaignSession}
                              onClick={() =>
                                void run(async () => {
                                  const version =
                                    await readProductRuntimeStateVersion(
                                      props.session.id!,
                                    );
                                  await recordTtrpgWorldEvolutionV2({
                                    sessionId: props.session.id!,
                                    commandId: commandId(
                                      "campaign-world-review",
                                      props.session.id!,
                                      version.sequence,
                                      `${candidate.candidateKey}.${status}`,
                                    ),
                                    baseSequence: version.sequence,
                                    baseStateHash: version.stateHash,
                                    candidateKey: candidate.candidateKey,
                                    category: candidate.category,
                                    summary: candidate.summary,
                                    sourceSessionKey:
                                      candidate.sourceSessionKey,
                                    status,
                                    targetWorldRef: candidate.targetWorldRef,
                                    gmKey: "gm",
                                  });
                                })
                              }
                              className="rounded border border-border px-2 py-1 disabled:opacity-40"
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        <section hidden={Boolean(props.panel && !["history"].includes(props.panel))}
          className="rounded border border-border bg-bg-base p-4"
          data-testid="ttrpg-campaign-progress"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_fea587a8434602170b31118d" params={{p0: (<CheckCircle2 className="h-4 w-4 text-accent" />)}} /></div>
          {(viewerProjection?.clocks.length ?? 0) > 0 && (
            <div
              className="mt-3 grid gap-2 md:grid-cols-2"
              data-testid="ttrpg-campaign-clocks"
            >
              {viewerProjection!.clocks.map((clock) => (
                <article
                  key={clock.clockKey}
                  className="rounded border border-border bg-bg-surface p-3"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <strong className="text-text-primary">{clock.title}</strong>
                    <span
                      className={
                        clock.completed ? "text-error" : "text-warning"
                      }
                    >
                      {clock.current}/{clock.maximum}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded bg-bg-base">
                    <div
                      className="h-full bg-accent"
                      style={{
                        width: `${Math.min(100, (clock.current / clock.maximum) * 100)}%`,
                      }}
                    />
                  </div>
                  {clock.onComplete && (
                    <p className="mt-2 text-[10px] text-text-muted">
                      {clock.onComplete}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            {campaign.quests.map((quest) => {
              const progress = product.questProgress.find(
                (item) => item.questKey === quest.questKey,
              );
              const knownConclusions = new Set(
                mode === "player"
                  ? (viewerProjection?.visibleConclusionKeys ?? [])
                  : visibleDiscovered
                      .map(
                        (item) =>
                          product.clueCatalog.find(
                            (clue) => clue.clueKey === item.clueKey,
                          )?.conclusionKey,
                      )
                      .filter((item): item is string => !!item),
              );
              const visibleCompleted = quest.requiredConclusionKeys.every(
                (key) => knownConclusions.has(key),
              );
              const completed =
                mode === "gm"
                  ? progress?.status === "completed"
                  : visibleCompleted;
              return (
                <article
                  key={quest.questKey}
                  className="rounded border border-border bg-bg-surface p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-xs text-text-primary">
                      {quest.title}
                    </strong>
                    <span
                      className={`text-[10px] ${completed ? "text-success" : "text-warning"}`}
                    >
                      {completed ? <SfProjectMessage5 id="/source_33d8af75535e9295398dd96d" /> : <SfProjectMessage2 id="/source_dc9591e56d502b436c29bdd2" />}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-text-muted">
                    {quest.objective}
                  </p>
                  <div className="mt-2 text-[10px] text-text-secondary"><SfProjectMessage id="/source_e12c6a7b69458b80d8152797" params={{p0: (quest.requiredConclusionKeys
                      .map((key) => {
                        const known = knownConclusions.has(key);
                        const title =
                          campaign.clues.find(
                            (clue) => clue.conclusionKey === key,
                          )?.title ?? sfDisplayCopy3.text("/source_3943b6b41bf5f46fdff26b08");
                        return `${known ? "✓" : "○"} ${known || mode === "gm" ? title : sfDisplayCopy3.text("/source_489a2720ebf2f9ccc724477e")}`;
                      })
                      .join(" · "))}} /></div>
                </article>
              );
            })}
          </div>
          <div className="mt-3 text-xs text-text-secondary"><SfProjectMessage id="/source_8bc1a68bb76484296f3ec1d1" params={{p0: (product.advancement.currencyName), p1: (" "), p2: (product.advancement.totalAwarded), p3: (product.advancement.awardedMilestoneKeys.length > 0
              ? ` · ${product.advancement.awardedMilestoneKeys.join("、")}`
              : getSfHelperCopy().text("/source_0fdd0f25bc232ce2fae9a856"))}} /></div>
          {(viewerProjection?.effectReceipts.length ?? 0) > 0 && (
            <div className="mt-3 space-y-2" data-testid="ttrpg-effect-receipts">
              <div className="text-xs font-medium text-text-primary">
                <SfProjectMessage id="/source_f92cf801f66af37b23c0bd23" /></div>
              {viewerProjection!.effectReceipts.map((receipt) => (
                <article
                  key={`${receipt.eventSequence}:${receipt.planKey}`}
                  className="rounded border border-border bg-bg-surface p-2 text-[10px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-text-primary">
                      {receipt.reason}
                    </strong>
                    <span className="text-text-muted">
                      #{receipt.eventSequence} ·{" "}
                      {OUTCOME_LABELS[receipt.degree] ?? receipt.degree}
                    </span>
                  </div>
                  <p className="mt-1 text-text-secondary">
                    {receipt.transitions
                      .map(
                        (transition) =>
                          `${transition.operation} → ${props.state.entities[transition.targetRef]?.name ?? transition.targetRef}`,
                      )
                      .join(" · ")}
                  </p>
                </article>
              ))}
            </div>
          )}
          {chosenEnding ? (
            <div className="mt-3 rounded border border-success/30 bg-success/5 p-4">
              <div className="font-semibold text-text-primary">
                {chosenEnding.title}
              </div>
              <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-text-secondary">
                {chosenEnding.epilogue}
              </p>
              <div className="mt-2 text-[10px] text-success">
                <SfProjectMessage id="/source_2e16118ca010b900b536ec64" /></div>
            </div>
          ) : (
            currentScene?.nextSceneKeys.length === 0 && (
              <div className="mt-3">
                <p className="text-xs text-text-muted">
                  {allQuestsCompleted
                    ? <SfProjectMessage2 id="/source_3d97298abd76e2abbf2ea0d4" />
                    : <SfProjectMessage2 id="/source_4c3b68cb9b3766d136895a37" />}
                </p>
                {mode === "gm" && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {campaign.endings.map((ending) => (
                      <button
                        key={ending.endingKey}
                        disabled={
                          busy ||
                          safetyPaused ||
                          !enabledEndingKeys.has(ending.endingKey)
                        }
                        onClick={() =>
                          void run(async () => {
                            const version = await readProductRuntimeStateVersion(
                              props.session.id!,
                            );
                            await completeTtrpgCampaignEnding({
                              sessionId: props.session.id!,
                              commandId: commandId(
                                "ending",
                                props.session.id!,
                                version.sequence,
                                ending.endingKey,
                              ),
                              baseSequence: version.sequence,
                              baseStateHash: version.stateHash,
                              endingKey: ending.endingKey,
                              completedBy: "gm",
                            });
                          })
                        }
                        className="rounded border border-accent/40 bg-accent/5 px-3 py-2 text-xs text-accent disabled:opacity-40"
                      ><SfProjectMessage id="/source_576330a170f939f4750a97eb" params={{p0: (ending.title)}} /></button>
                    ))}
                  </div>
                )}
              </div>
            )
          )}
        </section>

        {viewerProjection &&
          (viewerProjection.recap.resolvedActionCount > 0 ||
            viewerProjection.recap.ending) && (
            <TtrpgSessionRecap
              recap={viewerProjection.recap}
              hidden={Boolean(props.panel && !["history"].includes(props.panel))}
              resolveEntityName={(entityKey) =>
                props.state.entities[entityKey]?.name ?? entityKey
              }
            />
          )}

        {mode === "gm" && (
          <section hidden={Boolean(props.panel && !["history"].includes(props.panel))}
            className="rounded border border-border bg-bg-base p-4"
            data-testid="ttrpg-save-and-branch"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_b43f9752b8aa5c2acdd65212" params={{p0: (<Save className="h-4 w-4 text-accent" />)}} /></div>
            <p className="mt-1 text-xs text-text-muted">
              <SfProjectMessage id="/source_2c0c391b13063015fc6ad936" /></p>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div className="flex gap-2">
                <input
                  value={checkpointName}
                  onChange={(event) => setCheckpointName(event.target.value)}
                  aria-label={sfProjectCopy.text("/source_cd539cd2ff2c839aeccdf768")}
                  className="min-w-0 flex-1 rounded border border-border bg-bg-surface px-2 py-1.5 text-xs text-text-primary"
                />
                <button
                  disabled={busy || !checkpointName.trim()}
                  onClick={() =>
                    void run(async () => {
                      await props.onCheckpoint(checkpointName.trim());
                      setCheckpointName(getSfInitialCopy().text("/source_0645286ce45d0b159426e135"));
                    })
                  }
                  className="rounded border border-border px-3 py-1.5 text-xs text-text-secondary disabled:opacity-40"
                ><SfProjectMessage id="/source_9c9f55c760fb04589adf3a14" params={{p0: (<Save className="mr-1 inline h-3.5 w-3.5" />)}} /></button>
              </div>
              <div className="flex gap-2">
                <input
                  value={branchTitle}
                  onChange={(event) => setBranchTitle(event.target.value)}
                  aria-label={sfProjectCopy.text("/source_31417ce2851b41d67881ed4c")}
                  className="min-w-0 flex-1 rounded border border-border bg-bg-surface px-2 py-1.5 text-xs text-text-primary"
                />
                <button
                  disabled={busy || !branchTitle.trim()}
                  onClick={() =>
                    void run(
                      async () => {
                        await props.onBranch(branchTitle.trim());
                        setBranchTitle(getSfInitialCopy().text("/source_d5a586878501988f68683068"));
                      },
                      { refresh: false },
                    )
                  }
                  className="rounded border border-border px-3 py-1.5 text-xs text-text-secondary disabled:opacity-40"
                ><SfProjectMessage id="/source_d85be941077b1d14a43898d1" params={{p0: (<GitBranch className="mr-1 inline h-3.5 w-3.5" />)}} /></button>
              </div>
            </div>
            <div className="mt-3 space-y-2">
              {props.checkpoints.map((checkpoint) => (
                <div
                  key={checkpoint.id}
                  className="flex items-center gap-2 rounded border border-border bg-bg-surface px-3 py-2 text-xs"
                >
                  <span className="min-w-0 flex-1 truncate text-text-secondary">
                    {checkpoint.name}
                  </span>
                  <span className="font-mono text-[10px] text-text-muted">
                    #{checkpoint.throughSequence}
                  </span>
                  <button
                    disabled={busy || checkpoint.id == null}
                    onClick={() =>
                      void run(
                        () => props.onRestoreCheckpoint(checkpoint.id!),
                        { refresh: false },
                      )
                    }
                    className="rounded p-1 text-text-muted hover:bg-bg-hover hover:text-accent disabled:opacity-40"
                    aria-label={sfProjectCopy2.text("/source_7af002381407c4c65d353812", {p0: (`${(checkpoint.name)}`)})}
                    title={sfProjectCopy.text("/source_658cae0b2d266363a9270bd1")}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {props.checkpoints.length === 0 && (
                <p className="text-xs text-text-muted"><SfProjectMessage id="/source_c4713c2af784620880f8e4d1" /></p>
              )}
            </div>
          </section>
        )}

        {error && (
          <p
            role="alert"
            aria-live="assertive"
            className="rounded border border-danger/30 bg-danger/10 p-3 text-xs text-danger"
          >
            {theaterMode ? <SfProjectMessage2 id="/source_883521d4058a8d1c362fa276" /> : error}
          </p>
        )}
        </>}
      </div>
    </section>
  );
}
