import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage4, useProjectCopy as useSfProjectCopy4 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage3, useProjectCopy as useSfProjectCopy3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useState } from "react";
import type { ProductProductionSourceOptionsV1, ProductProductionSourceSelectionV1, TtrpgRulePackRecordV1, WorkspaceScope } from "../../lib/types";
import { listValidatedTtrpgRulePacksV1, listValidatedTtrpgRulePacksV2 } from "../../lib/ttrpg/rule-pack-library";
import TtrpgOpenRuleImport from './TtrpgOpenRuleImport';
import { TTRPG_DEFAULT_STARTING_TIER } from "../../lib/ttrpg/authoring-settings"
import type { TtrpgProductionWizardValueV2, SeatDraft } from "../../lib/ttrpg/authoring-settings";
export { createDefaultTtrpgProductionWizardValueV2, toTtrpgProductionBriefDraftInputV2 } from "../../lib/ttrpg/authoring-settings";
export type { TtrpgProductionWizardValueV2 } from "../../lib/ttrpg/authoring-settings";
const STEPS = [
  "世界与指令",
  "战役愿景",
  "规则与村规",
  "主持与席位",
  "车卡策略",
  "剧情结构",
  "信息与安全",
  "动态媒资",
  "审查确认",
] as const;

const inputClass =
  "rounded border border-border bg-bg-base p-2 text-xs text-text-primary";
const labelClass = "grid gap-2 text-[10px] text-text-muted";

export default function TtrpgProductionWizard(props: {
  scope: WorkspaceScope | null;
  runFormat?: 'scripted' | 'open';
  activeStep?: number;
  onStepChange?: (step: number) => void;
  value: TtrpgProductionWizardValueV2;
  onChange: (next: TtrpgProductionWizardValueV2) => void;
  sourceOptions: ProductProductionSourceOptionsV1 | null;
  sourceSelection: ProductProductionSourceSelectionV1 | null;
  sourceLabel?: string;
}) {
 const sfDisplayCopy=useSfDisplayCopy()


  const sfProjectCopy4 = useSfProjectCopy4()

  const sfProjectCopy3 = useSfProjectCopy3()

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()
const sfStepLabels = [sfProjectCopy.text("/source_9ed2ebfd4b78fcd904ea9cd7"),sfProjectCopy.text("/source_5fbef4cd008dd454fe0218da"),sfProjectCopy.text("/source_c2c7692fccaf13c613b1ce39"),sfProjectCopy.text("/source_270940128935cd16b0dd917d"),sfProjectCopy.text("/source_f3bc96bee78375436c3fad8d"),sfProjectCopy.text("/source_50e0b4e250504ddfac129db4"),sfProjectCopy.text("/source_986d08191229fba9eb7852bc"),sfProjectCopy.text("/source_2cb1fa20139491058a2bbbbf"),sfProjectCopy.text("/source_55c9249176f1feaf7978b0b4")] as const


  const [localStep, setLocalStep] = useState(0);
  const step = props.activeStep ?? localStep;
  const setStep = (value: number | ((prior: number) => number)) => { const next = typeof value === "function" ? value(step) : value; setLocalStep(next); props.onStepChange?.(next); };
  const [rulePackList, setRulePackList] = useState<{ key: string; rows: TtrpgRulePackRecordV1[]; error: string }>({ key: '', rows: [], error: '' });
  const scopeProjectId = props.scope?.projectId;
  const scopeWorldId = props.scope?.worldId;
  const scopeWorkId = props.scope?.workId;
  const open = props.runFormat === 'open';
  const ruleScopeKey = `${open ? 'open' : 'scripted'}:${scopeProjectId}:${scopeWorldId}:${scopeWorkId}`;
  const rulePacks = rulePackList.key === ruleScopeKey ? rulePackList.rows : [];
  useEffect(() => {
    if (scopeProjectId == null || scopeWorldId == null || scopeWorkId == null) return;
    let active = true;
    setRulePackList({ key: ruleScopeKey, rows: [], error: '' });
    const list = open ? listValidatedTtrpgRulePacksV2 : listValidatedTtrpgRulePacksV1;
    void list({
      projectId: scopeProjectId,
      worldId: scopeWorldId,
      workId: scopeWorkId,
    })
      .then((result) => {
        if (active) setRulePackList(prior => ({ key: ruleScopeKey,
          // A rule explicitly saved while the initial list was pending wins.
          rows: [...result.filter(row => !prior.rows.some(saved => prior.key === ruleScopeKey && saved.id === row.id)),
            ...(prior.key === ruleScopeKey ? prior.rows : [])], error: '' }));
      })
      .catch(error => {
        if (active) setRulePackList(prior => ({ key: ruleScopeKey, rows: prior.key === ruleScopeKey ? prior.rows : [], error: String(error) }));
      });
    return () => {
      active = false;
    };
  }, [scopeProjectId, scopeWorldId, scopeWorkId, open, ruleScopeKey]);
  const value = props.value;
  const patch = (next: Partial<TtrpgProductionWizardValueV2>) =>
    props.onChange({ ...value, ...next });
  const selectedCharacters = useMemo(() => {
    const ids = new Set(props.sourceSelection?.characterResourceKeys ?? []);
    return (
      props.sourceOptions?.characters.filter((option) =>
        ids.has(option.resourceKey),
      ) ?? []
    );
  }, [props.sourceOptions, props.sourceSelection]);
  const patchSeat = (index: number, next: Partial<SeatDraft>) =>
    patch({
      seats: value.seats.map((seat, seatIndex) =>
        seatIndex === index ? { ...seat, ...next } : seat,
      ),
    });
  const boolean = (
    label: string,
    field: keyof TtrpgProductionWizardValueV2,
  ) => (
    <label className="flex items-center gap-2 text-[10px] text-text-muted">
      <input
        type="checkbox"
        checked={Boolean(value[field])}
        onChange={(event) =>
          patch({
            [field]: event.target.checked,
          } as Partial<TtrpgProductionWizardValueV2>)
        }
      />
      {label}
    </label>
  );
  const mediaCount = [
    value.sceneImages,
    value.characterPortraits,
    value.characterExpressions,
    value.itemIcons,
    value.handouts,
    value.maps,
    value.tokens,
  ].filter(Boolean).length;

  return (
    <section
      className="rounded border border-accent/30 bg-accent/5 p-4 md:col-span-2"
      data-testid="ttrpg-production-wizard"
    >
      <div hidden={props.activeStep !== undefined} className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <small className="font-mono text-[9px] text-accent">
            <SfProjectMessage id="/source_37ec984c2a78ac112b77b70b" /></small>
          <h3 className="mt-1 text-sm font-semibold">
            {step + 1}. {sfStepLabels[step]}
          </h3>
        </div>
        <span className="text-[10px] text-text-muted">
          {step + 1}/9 · {Math.round(((step + 1) / 9) * 100)}%
        </span>
      </div>
      <div hidden={props.activeStep !== undefined} className="mt-3 grid grid-cols-9 gap-1" aria-label={sfProjectCopy.text("/source_d1d34095afbe62dd5d90cb56")}>
        {STEPS.map((label, index) => (
          <button
            type="button"
            key={label}
            title={sfStepLabels[index]}
            aria-label={sfProjectCopy2.text("/source_c6811cd8c7f09eacd212e9ff", {p0: (`${(index + 1)}`), p1: (`${(sfStepLabels[index])}`)})}
            onClick={() => setStep(index)}
            className={`h-1.5 rounded ${index <= step ? "bg-accent" : "bg-border"}`}
          />
        ))}
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {step === 0 && (
          <>
            <label className={labelClass}><SfProjectMessage id="/source_8c10e48353a1bf9913fbc37a" params={{p0: (<select
                className={inputClass}
                value={value.creationMode}
                onChange={(event) =>
                  patch({
                    creationMode: event.target
                      .value as typeof value.creationMode,
                  })
                }
              >
                <option value="quick"><SfProjectMessage id="/source_db70db46a14fc99b00375da6" /></option>
                <option value="advanced"><SfProjectMessage id="/source_b55c2070bcb758fdb1bf5d0c" /></option>
              </select>)}} /></label>
            <label className={`${labelClass} md:col-span-2`}><SfProjectMessage id="/source_0ac73327bdd841f1d9791275" params={{p0: (<textarea
                rows={5}
                className={inputClass}
                value={value.instruction}
                onChange={(event) => patch({ instruction: event.target.value })}
                placeholder={sfProjectCopy.text("/source_4ef06bea3f57c302bb61c60c")}
              />)}} /></label>
            <p className="text-[10px] leading-5 text-text-muted md:col-span-2"><SfProjectMessage id="/source_da1293523e5ff7ce5b34ee6e" params={{p0: (props.sourceLabel ?? getSfHelperCopy().text("/source_ff6669b3fb6af9eca394e11e"))}} /></p>
          </>
        )}
        {step === 1 && (
          <>
            <label className={`${labelClass} md:col-span-2`}><SfProjectMessage id="/source_6459b5be1aee3ce21d232928" params={{p0: (<textarea
                rows={4}
                className={inputClass}
                value={value.background}
                onChange={(event) => patch({ background: event.target.value })}
                placeholder={sfProjectCopy.text("/source_3ef051f4214e38fccd61cc80")}
              />)}} /></label>
            <label className={`${labelClass} md:col-span-2`}><SfProjectMessage id="/source_9f7f9a16c98da929a9b7ab11" params={{p0: (<textarea
                rows={3}
                className={inputClass}
                value={value.coreConflict}
                onChange={(event) =>
                  patch({ coreConflict: event.target.value })
                }
              />)}} /></label>
            <label className={labelClass}><SfProjectMessage id="/source_d0905d77e645fd00bd62f778" params={{p0: (<select
                className={inputClass}
                value={value.difficulty}
                onChange={(event) =>
                  patch({
                    difficulty: event.target.value as typeof value.difficulty,
                  })
                }
              >
                <option value="introductory"><SfProjectMessage id="/source_9f4d8636b82415c3761332a6" /></option>
                <option value="standard"><SfProjectMessage3 id="/source_e2799fad4e1b3555e8fb0d90" /></option>
                <option value="challenging"><SfProjectMessage id="/source_4eed57b5a12b5dc42bf4b315" /></option>
              </select>)}} /></label>
            <label className={labelClass}>
              <SfProjectMessage id="/source_ccba0d960e47fb2c3f6b1b1a" /><div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={1}
                  max={100}
                  className={inputClass}
                  value={value.targetSessions}
                  onChange={(event) =>
                    patch({ targetSessions: Number(event.target.value) })
                  }
                />
                <input
                  type="number"
                  min={15}
                  max={720}
                  className={inputClass}
                  value={value.targetSessionMinutes}
                  onChange={(event) =>
                    patch({ targetSessionMinutes: Number(event.target.value) })
                  }
                />
              </div>
            </label>
          </>
        )}
        {step === 2 && (
          <>
            <label className={`${labelClass} md:col-span-2`}><SfProjectMessage id="/source_6b5f8a63db8bb432720b3b62" params={{p0: (<select
                className={inputClass}
                value={value.ruleOrigin}
                onChange={(event) =>
                  patch({
                    ruleOrigin: event.target.value as typeof value.ruleOrigin,
                    savedRulePackId: null,
                    progressionMode:
                      event.target.value === "builtin-rank-lite"
                        ? "rank-lite"
                        : "rule-native",
                    startingLevelOrTier:
                      event.target.value === "builtin-rank-lite"
                        ? "C"
                        : event.target.value === "builtin-d20-fantasy"
                          ? "1"
                          : TTRPG_DEFAULT_STARTING_TIER,
                    deathRecoveryHeroicDiceCost: null,
                  })
                }
              >
                {open && value.ruleOrigin !== 'saved-rule-pack' && <option value={value.ruleOrigin} disabled><SfProjectMessage id="/source_ef8f8b2b53cb5cca9426da45" /></option>}
                {!open && <><option value="builtin-storyforge">
                  <SfProjectMessage id="/source_9f3e97243e89201de04e9925" /></option>
                <option value="builtin-rank-lite">
                  <SfProjectMessage id="/source_460208eb58d9da7e50ab183f" /></option>
                <option value="builtin-d20-fantasy">
                  <SfProjectMessage id="/source_f39563eb49648f7001e0d679" /></option>
                <option value="builtin-d100-investigation">
                  <SfProjectMessage id="/source_0087a5fc6a6cf8b56dd059ff" /></option></>}
                <option value="saved-rule-pack">
                  <SfProjectMessage id="/source_d090d90a69a3e5c731198668" /></option>
              </select>)}} /></label>
            {value.ruleOrigin === "saved-rule-pack" && (
              <label className={`${labelClass} md:col-span-2`}><SfProjectMessage id="/source_b596256f87e907ce078cbc24" params={{p0: (<select
                  className={inputClass}
                  value={value.savedRulePackId ?? ""}
                  onChange={(event) =>
                    patch({
                      savedRulePackId: Number(event.target.value) || null,
                    })
                  }
                >
                  <option value=""><SfProjectMessage id="/source_6d0265b5d20a06e2c6f9ce33" /></option>
                  {value.savedRulePackId != null && !rulePacks.some(pack => pack.id === value.savedRulePackId) && <option value={value.savedRulePackId} disabled><SfProjectMessage id="/source_e3d5825955da6c6246803c98" /></option>}
                  {rulePacks.map((pack) => (
                    <option key={pack.id} value={pack.id}>
                      {pack.title} · {pack.ruleSystemId}@
                      {pack.ruleSystemVersion}
                    </option>
                  ))}
                </select>)}} /></label>
            )}
            {rulePackList.key === ruleScopeKey && rulePackList.error && <p role="alert"><SfProjectMessage id="/source_02595c305a39ee7e3d5cf3c6" params={{p0: (rulePackList.error)}} /></p>}
            {props.runFormat === 'open' && props.scope && <TtrpgOpenRuleImport
              key={`${props.scope.projectId}:${props.scope.worldId}:${props.scope.workId}`} scope={props.scope}
              onSaved={record => {
                setRulePackList(prior => ({ key: ruleScopeKey, rows: [...(prior.key === ruleScopeKey ? prior.rows : []).filter(row => row.id !== record.id),record], error: '' }));
                patch({ ruleOrigin: 'saved-rule-pack',savedRulePackId: record.id! });
              }} />}
            {open && <p><SfProjectMessage id="/source_51b28938f2f4e0f44bfcc925" /></p>}
            {!open && (value.ruleOrigin === "builtin-storyforge" ||
              value.ruleOrigin === "builtin-rank-lite") && (
              <label className={labelClass}><SfProjectMessage id="/source_0484c62f1af54819eca275fb" params={{p0: (<input
                  type="number"
                  min={2}
                  max={100}
                  className={inputClass}
                  value={value.initiativeDiceSides ?? ""}
                  placeholder={sfProjectCopy.text("/source_38c3633bd66440cfb925a66a")}
                  onChange={(event) =>
                    patch({
                      initiativeDiceSides: event.target.value
                        ? Number(event.target.value)
                        : null,
                    })
                  }
                />)}} /></label>
            )}
            {(value.ruleOrigin === "builtin-d20-fantasy" ||
              value.ruleOrigin === "builtin-d100-investigation") && (
              <p className="rounded border border-border bg-bg-base p-2 text-[10px] leading-5 text-text-muted">
                <SfProjectMessage id="/source_768dd9ece803f28b8792d336" /></p>
            )}
            <label className={labelClass}>
              <SfProjectMessage id="/source_d0513c89cf1a182e0c309fe0" /><div className="grid grid-cols-2 gap-2">
                <input
                  aria-label={sfProjectCopy.text("/source_d3686cc436bc4d3cc8740cad")}
                  type="number"
                  min={1}
                  max={20}
                  className={inputClass}
                  value={value.actionsPerTurn ?? ""}
                  placeholder={sfProjectCopy4.text("/source_64d37a39595b69e6994fe575")}
                  onChange={(event) =>
                    patch({
                      actionsPerTurn: event.target.value
                        ? Number(event.target.value)
                        : null,
                    })
                  }
                />
                <input
                  aria-label={sfProjectCopy.text("/source_8e64fc51a4cef4495c5fcbf9")}
                  type="number"
                  min={0}
                  max={20}
                  className={inputClass}
                  value={value.reactionsPerRound ?? ""}
                  placeholder={sfProjectCopy4.text("/source_64d37a39595b69e6994fe575")}
                  onChange={(event) =>
                    patch({
                      reactionsPerRound: event.target.value
                        ? Number(event.target.value)
                        : null,
                    })
                  }
                />
              </div>
            </label>
            {value.ruleOrigin === "builtin-d20-fantasy" && (
              <label className={labelClass}><SfProjectMessage id="/source_8f616421b3c8d573ee73698b" params={{p0: (<input
                  aria-label={sfProjectCopy.text("/source_27650702483edcf7ce48df9b")}
                  type="number"
                  min={0}
                  max={100}
                  className={inputClass}
                  value={value.deathRecoveryHeroicDiceCost ?? ""}
                  placeholder={sfProjectCopy.text("/source_019174258c2eebd676f71838")}
                  onChange={(event) =>
                    patch({
                      deathRecoveryHeroicDiceCost: event.target.value
                        ? Number(event.target.value)
                        : null,
                    })
                  }
                />), p1: (<span>
                  <SfProjectMessage id="/source_ad4f80aa8f7e77d8a3777a3c" /></span>)}} /></label>
            )}
            <section className="space-y-2 rounded border border-border bg-bg-base p-3 md:col-span-2">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <strong className="text-[10px] text-text-primary"><SfProjectMessage id="/source_6b4e23a37d5c84c3c5692c45" /></strong>
                  <p className="mt-1 text-[9px] leading-4 text-text-muted">
                    <SfProjectMessage id="/source_31fb3fe667e55722da5cced4" /></p>
                </div>
                <button
                  type="button"
                  className="rounded border border-accent/40 px-2 py-1 text-[10px] text-accent"
                  onClick={() =>
                    patch({
                      customHouseRulePatches: [
                        ...value.customHouseRulePatches,
                        { path: "", value: "", reason: "" },
                      ],
                    })
                  }
                >
                  <SfProjectMessage id="/source_a815d2819b336b0b884f5950" /></button>
              </div>
              {value.customHouseRulePatches.map((custom, index) => (
                <div
                  key={`house-rule-${index}`}
                  className="grid gap-2 md:grid-cols-[2fr_1fr_3fr_auto]"
                >
                  <input
                    aria-label={sfProjectCopy2.text("/source_e45887d391bec0df1e556a49", {p0: (`${(index + 1)}`)})}
                    className={inputClass}
                    value={custom.path}
                    placeholder={sfProjectCopy.text("/source_b556d8fef4e1ea88825ad9c2")}
                    onChange={(event) =>
                      patch({
                        customHouseRulePatches: value.customHouseRulePatches.map(
                          (item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, path: event.target.value }
                              : item,
                        ),
                      })
                    }
                  />
                  <input
                    aria-label={sfProjectCopy2.text("/source_cf229be5d80c2a5d34a31122", {p0: (`${(index + 1)}`)})}
                    className={inputClass}
                    value={custom.value}
                    placeholder={sfProjectCopy.text("/source_f1f1b44c5224c4418430a474")}
                    onChange={(event) =>
                      patch({
                        customHouseRulePatches: value.customHouseRulePatches.map(
                          (item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, value: event.target.value }
                              : item,
                        ),
                      })
                    }
                  />
                  <input
                    aria-label={sfProjectCopy2.text("/source_7448a7dc90da0b41a77abe75", {p0: (`${(index + 1)}`)})}
                    className={inputClass}
                    value={custom.reason}
                    placeholder={sfProjectCopy.text("/source_5a318be9fe0413e48a6bf4b6")}
                    onChange={(event) =>
                      patch({
                        customHouseRulePatches: value.customHouseRulePatches.map(
                          (item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, reason: event.target.value }
                              : item,
                        ),
                      })
                    }
                  />
                  <button
                    type="button"
                    aria-label={sfProjectCopy2.text("/source_5fa79170fa1833ab90353d24", {p0: (`${(index + 1)}`)})}
                    className="rounded border border-error/30 px-2 text-[10px] text-error"
                    onClick={() =>
                      patch({
                        customHouseRulePatches: value.customHouseRulePatches.filter(
                          (_, itemIndex) => itemIndex !== index,
                        ),
                      })
                    }
                  >
                    <SfProjectMessage4 id="/source_d583eeb759c572581375e284" /></button>
                </div>
              ))}
            </section>
            <p className="text-[10px] leading-5 text-text-muted md:col-span-2">
              <SfProjectMessage id="/source_6b2f00b4ad001621bc24fe30" /></p>
          </>
        )}
        {step === 3 && (
          <>
            <label className={labelClass}><SfProjectMessage id="/source_f43e24fc21ac80aa90f5234b" params={{p0: (<select
                className={inputClass}
                value={value.gmMode}
                onChange={(event) =>
                  patch({ gmMode: event.target.value as typeof value.gmMode })
                }
              >
                <option value="ai"><SfProjectMessage id="/source_9443708d6ca49c1c16b96d42" /></option>
                <option value="human"><SfProjectMessage id="/source_d0053569c26848658961622d" /></option>
                <option value="hybrid"><SfProjectMessage id="/source_f39d8cdaf0fe9c191e961975" /></option>
              </select>)}} /></label>
            <div className="md:col-span-2 space-y-2">
              {value.seats.map((seat, index) => (
                <article
                  key={seat.seatKey}
                  className="grid gap-2 rounded border border-border bg-bg-base p-3 md:grid-cols-4"
                >
                  <input
                    aria-label={sfProjectCopy2.text("/source_eab20016454cac01d0a6ed1f", {p0: (`${(index + 1)}`)})}
                    className={inputClass}
                    value={seat.label}
                    onChange={(event) =>
                      patchSeat(index, { label: event.target.value })
                    }
                  />
                  <select
                    aria-label={sfProjectCopy2.text("/source_7c1e2c9d224b91a988ee6de0", {p0: (`${(index + 1)}`)})}
                    className={inputClass}
                    value={seat.controller}
                    onChange={(event) =>
                      patchSeat(index, {
                        controller: event.target
                          .value as SeatDraft["controller"],
                      })
                    }
                  >
                    <option value="human"><SfProjectMessage id="/source_3c0e873ef0c2bfbac9dfc22b" /></option>
                    <option value="ai"><SfProjectMessage id="/source_6bec69ed6aa2d922c3ecbd29" /></option>
                    <option value="open"><SfProjectMessage id="/source_f36eab64ff821fcf61450fbe" /></option>
                  </select>
                  <select
                    aria-label={sfProjectCopy2.text("/source_7afea295d28c23903fef8544", {p0: (`${(index + 1)}`)})}
                    className={inputClass}
                    value={seat.characterMode}
                    onChange={(event) =>
                      patchSeat(index, {
                        characterMode: event.target
                          .value as SeatDraft["characterMode"],
                        sourceCharacterResourceKey: null,
                        rankTier:
                          event.target.value === "quick-card" ? "C" : null,
                      })
                    }
                  >
                    <option value="world-template"><SfProjectMessage id="/source_06c2aa34f790139c037dc9c7" /></option>
                    <option value="quick-card"><SfProjectMessage id="/source_d7adfc168e8c70bcd310c568" /></option>
                    <option value="manual"><SfProjectMessage id="/source_edeef081079b37090288a468" /></option>
                    <option value="ai-generated"><SfProjectMessage id="/source_7b24a1a13926687b32fd798f" /></option>
                  </select>
                  {seat.characterMode === "world-template" ? (
                    <select
                      aria-label={sfProjectCopy2.text("/source_bc33f023066f3fac848f2115", {p0: (`${(index + 1)}`)})}
                      className={inputClass}
                      value={seat.sourceCharacterResourceKey ?? ""}
                      onChange={(event) =>
                        patchSeat(index, {
                          sourceCharacterResourceKey: event.target.value || null,
                        })
                      }
                    >
                      <option value=""><SfProjectMessage id="/source_0d385a4f6ad1e72e14f8a8f2" /></option>
                      {selectedCharacters.map((character) => (
                        <option
                          key={character.resourceKey}
                          value={character.resourceKey}
                        >
                          {character.label}
                        </option>
                      ))}
                    </select>
                  ) : seat.characterMode === "quick-card" ? (
                    <select
                      aria-label={sfProjectCopy2.text("/source_0706966c7f1bc15a0ac40b58", {p0: (`${(index + 1)}`)})}
                      className={inputClass}
                      value={seat.rankTier ?? "C"}
                      onChange={(event) =>
                        patchSeat(index, {
                          rankTier: event.target.value as SeatDraft["rankTier"],
                        })
                      }
                    >
                      <option value={"D"}><SfProjectMessage id="/source_3f39d5c348e5b79d06e842c1" /></option>
                      <option value={"C"}><SfProjectMessage id="/source_6b23c0d5f35d1b11f9b683f0" /></option>
                      <option value={"B"}><SfProjectMessage id="/source_df7e70e5021544f4834bbee6" /></option>
                      <option value={"A"}><SfProjectMessage id="/source_559aead08264d5795d390971" /></option>
                    </select>
                  ) : (
                    <input
                      aria-label={sfProjectCopy2.text("/source_fce3d3c279a8a0ddc994541e", {p0: (`${(index + 1)}`)})}
                      className={inputClass}
                      value={seat.characterName}
                      placeholder={sfProjectCopy.text("/source_8781da86a917bbc9c35356af")}
                      onChange={(event) =>
                        patchSeat(index, { characterName: event.target.value })
                      }
                    />
                  )}
                  <textarea
                    aria-label={sfProjectCopy2.text("/source_5f024fc8703a3f3108b64af9", {p0: (`${(index + 1)}`)})}
                    className={`${inputClass} md:col-span-3`}
                    rows={2}
                    value={seat.privateGoal}
                    placeholder={sfProjectCopy.text("/source_f5cec62756281354acc13db6")}
                    onChange={(event) =>
                      patchSeat(index, { privateGoal: event.target.value })
                    }
                  />
                  {value.seats.length > 1 && (
                    <button
                      type="button"
                      className="rounded border border-error/30 px-2 text-[10px] text-error"
                      onClick={() =>
                        patch({
                          seats: value.seats.filter(
                            (_, seatIndex) => seatIndex !== index,
                          ),
                        })
                      }
                    >
                      <SfProjectMessage id="/source_0b77e8b23e33475fd5026913" /></button>
                  )}
                </article>
              ))}
            </div>
            <button
              type="button"
              disabled={value.seats.length >= 12}
              className="rounded border border-accent/40 px-3 py-2 text-[10px] text-accent disabled:opacity-40"
              onClick={() =>
                patch({
                  seats: [
                    ...value.seats,
                    {
                      seatKey: `player.${value.seats.length + 1}`,
                      label: sfProjectCopy.text("/source_56bf69b86135e7c9b8b057e2", { p0: value.seats.length + 1 }),
                      controller: "open",
                      role: "player",
                      characterMode: "ai-generated",
                      sourceCharacterResourceKey: null,
                      characterName: "",
                      rankTier: null,
                      privateGoal: "",
                    },
                  ],
                })
              }
            >
              <SfProjectMessage id="/source_452f407bc18d00f6cfb2aa4e" /></button>
          </>
        )}
        {step === 4 && (
          <>
            <div className="space-y-3 md:col-span-2">
              {boolean(sfDisplayCopy.text("/source_ab0351e94ddad2edd7aafe0d"), "allowCustomSheets")}
              {boolean(sfDisplayCopy.text("/source_0dcec05b6264b63cdc91a98d"), "allowAiGeneration")}
              {boolean(sfDisplayCopy.text("/source_416d39e5103ac3abe78af758"), "requireGmApproval")}
            </div>
            <label className={labelClass}><SfProjectMessage id="/source_6c4bfdea97761a715926a632" params={{p0: (<select
                className={inputClass}
                value={value.progressionMode}
                onChange={(event) =>
                  patch({
                    progressionMode: event.target
                      .value as typeof value.progressionMode,
                  })
                }
              >
                <option value="rule-native"><SfProjectMessage id="/source_7bd7caa68e0f74aa1333ffba" /></option>
                <option value="rank-lite"><SfProjectMessage id="/source_c0b079bb94479213bf0ccc3f" /></option>
                <option value="none"><SfProjectMessage id="/source_fe1eac34acf1854e24a86a74" /></option>
              </select>)}} /></label>
            <label className={labelClass}><SfProjectMessage id="/source_9979f52bee8454bb80254293" params={{p0: (<input
                className={inputClass}
                value={value.startingLevelOrTier === TTRPG_DEFAULT_STARTING_TIER ? "" : value.startingLevelOrTier}
                placeholder={getSfHelperCopy().text("/source_396363381c7092757ccf783e")}
                onChange={(event) =>
                  patch({ startingLevelOrTier: event.target.value })
                }
              />)}} /></label>
            <p className="text-[10px] leading-5 text-text-muted md:col-span-2">
              <SfProjectMessage id="/source_1d29cc58480a4edd5cfeadb6" /></p>
          </>
        )}
        {step === 5 && (
          <>
            <label className={labelClass}><SfProjectMessage id="/source_3574f217bb68111e51e0e4d4" params={{p0: (<select
                className={inputClass}
                value={value.structure}
                onChange={(event) =>
                  patch({
                    structure: event.target.value as typeof value.structure,
                  })
                }
              >
                <option value="linear"><SfProjectMessage id="/source_078e4caeda5cffbce2377b57" /></option>
                <option value="branching"><SfProjectMessage id="/source_a251448a845f061b697a95ef" /></option>
                <option value="node-based"><SfProjectMessage id="/source_76bb381c402dda47b4aea98a" /></option>
                <option value="sandbox"><SfProjectMessage id="/source_2a8ce2b15d652a0eee895a46" /></option>
              </select>)}} /></label>
            <label className={labelClass}>
              <SfProjectMessage id="/source_e6eb5c531b73e78386237e8e" /><div className="grid grid-cols-3 gap-2">
                <input
                  aria-label={sfProjectCopy.text("/source_b00f5aca63034370a09cf842")}
                  type="number"
                  min={props.runFormat === 'open' ? 0 : 1}
                  max={1000}
                  className={inputClass}
                  value={value.targetSceneCount}
                  onChange={(event) =>
                    patch({ targetSceneCount: Number(event.target.value) })
                  }
                />
                <input
                  aria-label={sfProjectCopy.text("/source_372b50ef64564f7edeafeda5")}
                  type="number"
                  min={1}
                  max={100}
                  className={inputClass}
                  value={value.targetQuestCount}
                  onChange={(event) =>
                    patch({ targetQuestCount: Number(event.target.value) })
                  }
                />
                <input
                  aria-label={sfProjectCopy3.text("/source_5187222ab6a64b3b45b6ae5e")}
                  type="number"
                  min={props.runFormat === 'open' ? 0 : 1}
                  max={100}
                  className={inputClass}
                  value={value.targetEndingCount}
                  onChange={(event) =>
                    patch({ targetEndingCount: Number(event.target.value) })
                  }
                />
              </div>
            </label>
            <label className={labelClass}><SfProjectMessage id="/source_e481cb7e7b8d2ec6e1ed8f9f" params={{p0: (<input
                type="number"
                min={1}
                max={10}
                className={inputClass}
                value={value.clueRedundancy}
                onChange={(event) =>
                  patch({ clueRedundancy: Number(event.target.value) })
                }
              />)}} /></label>
            <div className="space-y-2">
              {boolean(sfDisplayCopy.text("/source_c7c7999f62093e44774249d1"), "failForward")}
              {boolean(sfDisplayCopy.text("/source_bfe926d2daf8ece998441e55"), "freeRoam")}
            </div>
          </>
        )}
        {step === 6 && (
          <>
            <div className="space-y-2">
              {boolean(sfDisplayCopy.text("/source_ec9d06daaf2bdf956a81b356"), "characterPrivateChannels")}
              {boolean(sfDisplayCopy.text("/source_20d303cfa1a49d543d62f598"), "gmSecrets")}
              {boolean(sfDisplayCopy.text("/source_307d79a448e26039f6fe2ade"), "hiddenNpcState")}
              {boolean(sfDisplayCopy.text("/source_af1309a609691b35c01e49a8"), "interPlayerWhispers")}
              {boolean(sfDisplayCopy.text("/source_bf7d6cde896224808899c5b6"), "revealAuditTrail")}
            </div>
            <label className={labelClass}><SfProjectMessage id="/source_9887a2bdd50b9afabf1e12c4" params={{p0: (<select
                className={inputClass}
                value={value.hiddenDice}
                onChange={(event) =>
                  patch({
                    hiddenDice: event.target.value as typeof value.hiddenDice,
                  })
                }
              >
                <option value="never"><SfProjectMessage id="/source_abb742ef19ca64de35a00daf" /></option>
                <option value="gm-only"><SfProjectMessage id="/source_77faaadfeb462279f9c71d51" /></option>
                <option value="allowed"><SfProjectMessage id="/source_073517d67a7b54996f0ca029" /></option>
              </select>)}} /></label>
            <label className={labelClass}><SfProjectMessage id="/source_43dda975d6b1181e4a89ae03" params={{p0: (<textarea
                rows={4}
                className={inputClass}
                value={value.linesText}
                onChange={(event) => patch({ linesText: event.target.value })}
                placeholder={sfProjectCopy3.text("/source_c1cf8a29541a84c6660bff31")}
              />)}} /></label>
            <label className={labelClass}><SfProjectMessage id="/source_581c4b3c74c46f06642269d9" params={{p0: (<textarea
                rows={4}
                className={inputClass}
                value={value.veilsText}
                onChange={(event) => patch({ veilsText: event.target.value })}
                placeholder={sfProjectCopy3.text("/source_c1cf8a29541a84c6660bff31")}
              />)}} /></label>
            <div className="space-y-2">
              {boolean(sfDisplayCopy.text("/source_cc170f417628b7b34d49d69d"), "sessionZeroRequired")}
              {boolean(sfDisplayCopy.text("/source_931217914f88b48a001df04a"), "openDoor")}
            </div>
            <label className={labelClass}><SfProjectMessage id="/source_fc58914dc631903fd220447e" params={{p0: (<input
                className={inputClass}
                value={value.pauseSignal}
                onChange={(event) => patch({ pauseSignal: event.target.value })}
              />)}} /></label>
          </>
        )}
        {step === 7 && (
          <>
            <label className={`${labelClass} md:col-span-2`}><SfProjectMessage id="/source_1af062285ba6fd73dcf561f8" params={{p0: (<textarea
                rows={3}
                className={inputClass}
                value={value.visualStyle}
                onChange={(event) => patch({ visualStyle: event.target.value })}
              />)}} /></label>
            <div className="grid gap-2 sm:grid-cols-2 md:col-span-2 lg:grid-cols-4">
              {boolean(sfDisplayCopy.text("/source_bd7533862b4c778efd964816"), "sceneImages")}
              {boolean(sfDisplayCopy.text("/source_82d38587d720c0a1bb0e8823"), "characterPortraits")}
              {boolean(sfDisplayCopy.text("/source_ed971cc9aee0e7ea2e158903"), "characterExpressions")}
              {boolean(sfDisplayCopy.text("/source_e531643f63d70a737a3d2393"), "itemIcons")}
              {boolean(sfDisplayCopy.text("/source_23d9b5e1d0e911beb5cbeb59"), "handouts")}
              {boolean(sfDisplayCopy.text("/source_41ab2e0ecbec6674679cf06c"), "maps")}
              {boolean(sfDisplayCopy.text("/source_f3554959441ac944b1e1e8a1"), "tokens")}
            </div>
            <label className={labelClass}><SfProjectMessage id="/source_4057673fc22e0f40c049b7ad" params={{p0: (<select
                className={inputClass}
                value={value.generationTiming}
                onChange={(event) =>
                  patch({
                    generationTiming: event.target
                      .value as typeof value.generationTiming,
                  })
                }
              >
                <option value="prebuild"><SfProjectMessage id="/source_56ba6acccc23a4112d3b8906" /></option>
                <option value="background-during-play"><SfProjectMessage id="/source_548155a03385d52a2a87553f" /></option>
                <option value="hybrid"><SfProjectMessage id="/source_c2019ddbca04cc97c9b1ff34" /></option>
              </select>)}} /></label>
            <label className={labelClass}><SfProjectMessage id="/source_f554ebba0ada7268fb16447f" params={{p0: (<input
                type="number"
                min={mediaCount ? 1 : 0}
                max={10000}
                className={inputClass}
                value={value.maximumGeneratedAssets}
                onChange={(event) =>
                  patch({ maximumGeneratedAssets: Number(event.target.value) })
                }
              />)}} /></label>
            <p className="text-[10px] leading-5 text-text-muted md:col-span-2">
              <SfProjectMessage id="/source_ada2933d85c11cf2976ac21c" /></p>
          </>
        )}
        {step === 8 && (
          <>
            <div className="grid gap-2 text-[10px] text-text-muted md:col-span-2 sm:grid-cols-2">
              <span><SfProjectMessage id="/source_3c20bbef371ad9eb6b74dde1" params={{p0: (value.ruleOrigin), p1: (" "), p2: (value.actionsPerTurn != null ||
                value.reactionsPerRound != null ||
                value.initiativeDiceSides != null
                  ? getSfHelperCopy().text("/source_7baa850faaf6fd0d17f62e38")
                  : getSfHelperCopy().text("/source_d66709832bf1050b407bd796"))}} /></span>
              <span><SfProjectMessage id="/source_039f3e111b70646123bbe0e3" params={{p0: (value.gmMode), p1: (value.seats.length)}} /></span>
              <span>
                {props.runFormat === 'open' ? <SfProjectMessage2 id="/source_73e492769c0a31006fa1d1f5" /> : <><SfProjectMessage id="/source_8b8fd2259e0db14612f02bc3" params={{p0: (value.structure), p1: (value.targetSceneCount), p2: (value.targetEndingCount)}} /></>}
              </span>
              <span><SfProjectMessage id="/source_bb6ce784f09afb31b830dc13" params={{p0: (mediaCount), p1: (value.maximumGeneratedAssets)}} /></span>
            </div>
            <label className="flex items-start gap-2 rounded border border-border bg-bg-base p-3 text-[10px] leading-5 text-text-muted md:col-span-2">
              <input
                type="checkbox"
                checked={value.confirmAll}
                onChange={(event) =>
                  patch({ confirmAll: event.target.checked })
                }
                className="mt-1"
              />
              <span><SfProjectMessage id="/source_56a6a77ef0aa84c1a1126590" params={{p0: (<strong className="block text-xs text-text-primary">
                  <SfProjectMessage id="/source_2cde89b3af9a6611a2a3c55b" /></strong>)}} /></span>
            </label>
            {!value.confirmAll && (
              <p className="text-[10px] text-error md:col-span-2">
                <SfProjectMessage id="/source_7c11f8162de9643ce2ce2cd0" /></p>
            )}
          </>
        )}
      </div>
      <div className="mt-4 flex justify-between">
        <button
          type="button"
          disabled={step === 0}
          onClick={() => setStep((current) => Math.max(0, current - 1))}
          className="rounded border border-border px-3 py-2 text-[10px] disabled:opacity-30"
        >
          <SfProjectMessage id="/source_da336fdc0dbd1818ebecfb5c" /></button>
        <button
          type="button"
          disabled={step === STEPS.length - 1}
          onClick={() =>
            setStep((current) => Math.min(STEPS.length - 1, current + 1))
          }
          className="rounded border border-accent/40 bg-accent/10 px-3 py-2 text-[10px] text-accent disabled:opacity-30"
        >
          <SfProjectMessage3 id="/source_8969e51d210daddb09ee31b6" /></button>
      </div>
    </section>
  );
}
