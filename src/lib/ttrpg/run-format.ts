import { type ProjectCopyText, ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { TtrpgCampaignContentV1 } from "../types";
import type { TtrpgCampaignContentV2 } from "./open-contract";

export type TtrpgRunFormat = "scripted" | "open";

/**
 * Dispatch only after the format-specific parser has validated the content.
 * In particular, absence of a discriminator on a damaged V2 is not legacy.
 */
export function resolveTtrpgRunFormatV1(
  campaign: TtrpgCampaignContentV1 | TtrpgCampaignContentV2 | unknown,
): TtrpgRunFormat {
  if (!campaign || typeof campaign !== "object" || Array.isArray(campaign)) {
    throw new SfProjectCopyError("/source_47b33cd653c6dee22800b44b", "跑团内容必须是已验证的战役对象");
  }
  const value = campaign as Record<string, unknown>;
  if (value.schema !== "storyforge.ttrpg-campaign") {
    throw new SfProjectCopyError("/source_3ff94bca81418be9d71d2ffa", "跑团战役 schema 不匹配");
  }
  if (value.version === 1 && !Object.prototype.hasOwnProperty.call(value, "runFormat")) {
    return "scripted";
  }
  if (value.version === 2 && value.runFormat === "open") return "open";
  throw new SfProjectCopyError("/source_09f1bd395b75f7bcdc7ce897", "跑团版本与运行格式不匹配");
}

export function assertTtrpgOpenOnlyV1(
  runFormat: string,
  operation: string,
): asserts runFormat is "open" {
  if (runFormat !== "open") {
    throw ((sfErrorP03) => new SfProjectCopyError("/source_3a00e8210064f031ce522923", `${sfErrorP03} 仅适用于 open 跑团`, {p0: sfErrorP03}))(`${(operation)}`);
  }
}

export function assertTtrpgScriptedOnlyV1(
  runFormat: string,
  operation: string | ProjectCopyText,
): asserts runFormat is "scripted" {
  if (runFormat !== "scripted") {
    throw ((sfErrorP02) => new SfProjectCopyError("/source_6f0197c3a59227b0bf3e3cb0", `${sfErrorP02} 仅适用于 scripted 兼容作品`, {p0: sfErrorP02}))(operation);
  }
}

export function assertTtrpgPlayerProtocolV1(input: {
  runtimeProtocol: number;
  minimumPlayerVersion: number;
  playerVersion: number;
}): void {
  if (
    !Number.isSafeInteger(input.playerVersion) ||
    input.playerVersion < 1 ||
    (input.runtimeProtocol !== 1 && input.runtimeProtocol !== 2) ||
    input.minimumPlayerVersion !== input.runtimeProtocol
  ) {
    throw new SfProjectCopyError("/source_a27e4391e3779edfda966629", "跑团播放器协议声明无效");
  }
  if (input.playerVersion < input.minimumPlayerVersion) {
    throw ((sfErrorP0) => new SfProjectCopyError("/source_150d02f194d1c47e54d5b392", `此跑团需要播放器协议 ${sfErrorP0}`, {p0: sfErrorP0}))(`${(input.minimumPlayerVersion)}`);
  }
}
