import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {useTranslation as useSfHelperLocale} from "../../i18n"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { ScrollText } from "lucide-react";
import { ttrpgPreparationText, type TtrpgViewerProjectionV1 } from "../../lib/ttrpg/viewer-projection";

interface Props {
  recap: TtrpgViewerProjectionV1["recap"];
  hidden: boolean;
  resolveEntityName: (entityKey: string) => string;
}

export default function TtrpgSessionRecap({ recap, hidden, resolveEntityName }: Props) {
  const { lang } = useSfHelperLocale()
  const separator = getSfHelperCopy().text('/source_f8c3993b033662abfbd7dd6e')

  return (
    <section hidden={hidden}
      className="rounded border border-border bg-bg-base p-4"
      data-testid="ttrpg-session-recap"
    >
      <div className="flex items-center gap-2 text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_2b5e5020e47c8ba75ac25721" params={{p0: (<ScrollText className="h-4 w-4 text-accent" />)}} /></div>
      <div className="mt-3 grid gap-3 text-xs text-text-secondary md:grid-cols-3">
        <div className="rounded bg-bg-surface p-3">
          <div className="text-[10px] text-text-muted"><SfProjectMessage id="/source_7549adceae59114ab9c20fa8" /></div>
          <div className="mt-1">
            {recap.openedSceneTitles.join(separator) ||
              <SfProjectMessage2 id="/source_541e6553303b9e13a101aa8e" />}
          </div>
        </div>
        <div className="rounded bg-bg-surface p-3">
          <div className="text-[10px] text-text-muted"><SfProjectMessage id="/source_8454216dd5a8342da7b6f105" /></div>
          <div className="mt-1">
            {recap.visibleClueTitles.join(separator) ||
              <SfProjectMessage2 id="/source_0ba9585c89b857063274a9c6" />}
          </div>
        </div>
        <div className="rounded bg-bg-surface p-3">
          <div className="text-[10px] text-text-muted">
            <SfProjectMessage id="/source_1404d622db059e98cd0c9743" /></div>
          <div className="mt-1"><SfProjectMessage id="/source_d1fed46da96c07429425c252" params={{p0: (recap.resolvedActionCount), p1: (" "), p2: (recap.advancementAwarded)}} /></div>
        </div>
      </div>
      <div className="mt-3 rounded border border-border bg-bg-surface p-3 text-[10px] text-text-muted">
        <strong className="text-xs text-text-primary"><SfProjectMessage id="/source_6daea5c0255c541714e85bbe" params={{p0: (recap.scope.title)}} /></strong>
        <span className="ml-2">
          {recap.viewerKind === "gm-complete"
            ? <SfProjectMessage2 id="/source_9db88aa9aeef39cf4085dbce" />
            : recap.viewerKind === "character-private"
              ? <SfProjectMessage2 id="/source_2f7ab04d70e3d58b745e7b16" />
              : <SfProjectMessage2 id="/source_2da01335b43b76355e469fa0" />}
        </span>
        <span className="ml-2"><SfProjectMessage id="/source_52df26c872d551b99364bae6" params={{p0: (recap.scope.fromSequence), p1: (recap.scope.toSequence)}} /></span>
        <p className="mt-1"><SfProjectMessage id="/source_4d15b02296f1aa5af814cbbe" params={{p0: (recap.discoveredThisSessionTitles.join(separator) || getSfHelperCopy().text("/source_4b7eb3d026a81912b5951286")), p1: (" "), p2: (recap.unresolvedRequiredClues.visibleTitles.join(separator) ||
            getSfHelperCopy().text("/source_1f230c7b1b9052c72b7b2c7e",{p0:(`${(recap.unresolvedRequiredClues.hiddenCount)}`)}))}} /></p>
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <article className="rounded border border-border bg-bg-surface p-3 text-[10px] text-text-secondary">
          <strong className="text-xs text-text-primary">
            <SfProjectMessage id="/source_c0a946a17cf552226cf29f9f" /></strong>
          <div className="mt-2 max-h-48 space-y-1 overflow-auto">
            {recap.resourceChanges.map((change) => (
              <p
                key={`resource.${change.eventSequence}.${change.actorKey}.${change.resourceKey}`}
              >
                #{change.eventSequence} {change.actorName} ·{" "}
                {change.resourceName} {change.before} → {change.after}（
                {change.delta >= 0 ? "+" : ""}
                {change.delta}）
              </p>
            ))}
            {recap.conditionChanges.map((change) => (
              <p
                key={`condition.${change.eventSequence}.${change.actorKey}.${change.conditionKey}`}
              >
                #{change.eventSequence} {change.actorName} ·{" "}
                {change.conditionName} ×{change.stacks}
                {change.duration == null
                  ? ""
                  : <SfProjectMessage2 id="/source_77521379e7ab34b9a03f019c" params={{p0: (`${(change.duration)}`)}} />}
              </p>
            ))}
            {recap.abilityChanges.map((change) => (
              <p
                key={`ability.${change.eventSequence}.${change.actorKey}.${change.abilityKey}.${change.reason}`}
              ><SfProjectMessage id="/source_2c599831ce345b821e101722" params={{p0: (change.eventSequence), p1: (change.actorName), p2: (" "), p3: (change.abilityName), p4: (change.reason), p5: (" "), p6: (change.usesBefore ?? "∞"), p7: (change.usesAfter ?? "∞")}} /></p>
            ))}
            {!recap.resourceChanges.length &&
              !recap.conditionChanges.length &&
              !recap.abilityChanges.length && (
                <p className="text-text-muted"><SfProjectMessage id="/source_8a54e7ff5c18d37872de008a" /></p>
              )}
          </div>
        </article>
        <article className="rounded border border-border bg-bg-surface p-3 text-[10px] text-text-secondary">
          <strong className="text-xs text-text-primary">
            <SfProjectMessage id="/source_c94e1fcd722f6fdafa2ece1a" /></strong>
          <div className="mt-2 max-h-48 space-y-1 overflow-auto">
            {recap.itemChanges.map((change) => (
              <p
                key={`item.${change.eventSequence}.${change.itemInstanceId}.${change.source}`}
              >
                #{change.eventSequence} {change.title} ·{" "}
                {change.operation} ·{" "}
                {change.ownerBefore
                  ? resolveEntityName(change.ownerBefore)
                  : <SfProjectMessage2 id="/source_d8a4a1e41260adcc16344ecd" />}{" "}
                →{" "}
                {change.ownerAfter
                  ? resolveEntityName(change.ownerAfter)
                  : <SfProjectMessage3 id="/source_d583eeb759c572581375e284" />}
                {change.chargesBefore !== change.chargesAfter
                  ? <SfProjectMessage2 id="/source_1fbbb3ec39a1dc27ddc1c98c" params={{p0: (`${(change.chargesBefore ?? "—")}`), p1: (`${(change.chargesAfter ?? "—")}`)}} />
                  : ""}
                {change.durabilityBefore !== change.durabilityAfter
                  ? <SfProjectMessage2 id="/source_40c43b2a566c0c70379d043b" params={{p0: (`${(change.durabilityBefore ?? "—")}`), p1: (`${(change.durabilityAfter ?? "—")}`)}} />
                  : ""}
              </p>
            ))}
            {!recap.itemChanges.length && (
              <p className="text-text-muted"><SfProjectMessage id="/source_675baf27e0a9e37e7f560baa" /></p>
            )}
          </div>
        </article>
        <article className="rounded border border-border bg-bg-surface p-3 text-[10px] text-text-secondary lg:col-span-2">
          <strong className="text-xs text-text-primary">
            <SfProjectMessage id="/source_74fca32ddb6643803e1f6e92" /></strong>
          <div className="mt-2 max-h-48 space-y-1 overflow-auto">
            {recap.ledgerChanges
              .filter(
                (change) =>
                  !["item", "ability", "numeric", "condition"].includes(
                    change.family,
                  ),
              )
              .map((change) => (
                <p
                  key={`ledger.${change.eventSequence}.${change.family}.${change.operation}.${change.targetRef}`}
                >
                  #{change.eventSequence} {change.family}/
                  {change.operation} ·{" "}
                  {resolveEntityName(change.targetRef)}{" "}
                  · {change.before} → {change.after} · {change.reason}
                </p>
              ))}
            {!recap.ledgerChanges.some(
              (change) =>
                !["item", "ability", "numeric", "condition"].includes(
                  change.family,
                ),
            ) && (
              <p className="text-text-muted">
                <SfProjectMessage id="/source_e78d70e223a968e9b67d3062" /></p>
            )}
          </div>
          <p className="mt-2 text-text-muted"><SfProjectMessage id="/source_1deb87e5bd05f35613e0a90c" params={{p0: ([
              ...recap.outstanding.exhaustedAbilityNames.map(
                (name) => getSfHelperCopy().text('/source_fd25be38fba5d824b33aab52', { p0: name }),
              ),
              ...recap.outstanding
                .activeConditionNames,
              ...recap.outstanding.activeQuestTitles.map(
                (name) => getSfHelperCopy().text('/source_20ab56cbff752d34dd72bbff', { p0: name }),
              ),
              ...recap.outstanding.incompleteClockTitles.map(
                (name) => getSfHelperCopy().text('/source_eeb16edeb5ec0abf83d16534', { p0: name }),
              ),
            ].join(separator) || getSfHelperCopy().text("/source_4b7eb3d026a81912b5951286"))}} /></p>
        </article>
      </div>
      {recap.ending && (
        <div className="mt-3 rounded border border-success/30 bg-success/5 p-3">
          <strong className="text-xs text-text-primary">
            {recap.ending.title}
          </strong>
          <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-text-secondary">
            {recap.ending.epilogue}
          </p>
        </div>
      )}
      <p className="mt-3 text-xs text-text-muted">
        {ttrpgPreparationText(recap, lang)}
      </p>
    </section>
  );
}
