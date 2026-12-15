import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { OnlineRoomAuthorityError } from "./room-authority";

export type OnlineTtrpgCampaignSessionCommandV1 =
  | { kind: "start"; title: string }
  | {
      kind: "complete";
      publicNote: string;
      memorySummary: string;
      memoryAudience: "party" | "gm-only" | `actor:${string}`;
    };

function fail(message: string | SfProjectCopyFragment): never {
  throw new OnlineRoomAuthorityError("domain_protocol", message);
}

function exact(
  value: Record<string, unknown>,
  expected: readonly string[],
  label: string | SfProjectCopyFragment,
): void {
  const actual = Object.keys(value);
  if (actual.length !== expected.length || actual.some(field => !expected.includes(field))) {
    fail(((sfDetailP0)=>new SfProjectCopyText("/source_facb6b2f1c12a4570b2d1344",`${sfDetailP0} 字段不符合闭集协议`,{p0:sfDetailP0}))(sfCopyParameter(label)));
  }
}

function text(value: unknown, label: string | SfProjectCopyFragment, maximum: number, allowEmpty = false): string {
  if (typeof value !== "string") fail(((sfDetailP02)=>new SfProjectCopyText("/source_105f4c9e14088064ffa0f788",`${sfDetailP02} 必须是字符串`,{p0:sfDetailP02}))(sfCopyParameter(label)));
  const result = value.trim().normalize("NFC");
  if ((!allowEmpty && !result) || result.length > maximum) fail(((sfDetailP03)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(label)));
  return result;
}

export function parseOnlineTtrpgCampaignSessionStartV1(
  value: unknown,
): Extract<OnlineTtrpgCampaignSessionCommandV1, { kind: "start" }> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail(new SfProjectCopyText("/source_c666dc22ad48eec3825fbac7","campaign.session.start.payload 必须是对象"));
  }
  const row = value as Record<string, unknown>;
  exact(row, ["title"], "campaign.session.start.payload");
  return { kind: "start", title: text(row.title, "title", 300) };
}

export function parseOnlineTtrpgCampaignSessionCompleteV1(
  value: unknown,
): Extract<OnlineTtrpgCampaignSessionCommandV1, { kind: "complete" }> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail(new SfProjectCopyText("/source_f6eed3b39dc9a80fb09a979d","campaign.session.complete.payload 必须是对象"));
  }
  const row = value as Record<string, unknown>;
  exact(
    row,
    ["publicNote", "memorySummary", "memoryAudience"],
    "campaign.session.complete.payload",
  );
  const audience = text(row.memoryAudience, "memoryAudience", 220);
  if (
    audience !== "party" &&
    audience !== "gm-only" &&
    !/^actor:[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(audience)
  ) {
    fail(new SfProjectCopyText("/source_0dc9d23072e62e02d882a2ef","memoryAudience 无效"));
  }
  return {
    kind: "complete",
    publicNote: text(row.publicNote, "publicNote", 8_000, true),
    memorySummary: text(row.memorySummary, "memorySummary", 8_000, true),
    memoryAudience: audience as "party" | "gm-only" | `actor:${string}`,
  };
}
