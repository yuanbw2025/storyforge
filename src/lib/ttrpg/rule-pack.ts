import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value.js"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value.js"
import type {
  RuleActionEffectV1,
  RuleCheckDefinitionV1,
  RuleCheckResolverV2,
  RuleItemDefinitionV1,
  RuleNumberExpressionV1,
  RulePackV1,
  TtrpgDegreeV2,
  TtrpgDiceRollTraceV2,
  TtrpgResolutionRequestV2,
} from "../types/ttrpg-product.js";
import { hashProductProductionValueV2 } from "../product-production/hash.js";
import { assertTtrpgDieSidesV2, sampleTtrpgDiceWithSha256V2 } from "./dice.js";
import { resolveTtrpgResolutionV2 } from "./resolution.js";
import { parseTtrpgAbilityDefinitionV2 } from "./ability-ledger.js";

const KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_01561f553dd984ec1562b617", `[ttrpg-rule-pack] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message));
}

function object(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)));
  return value as Record<string, unknown>;
}

function exact(
  value: Record<string, unknown>,
  keys: readonly string[],
  label: string | SfProjectCopyFragment,
): void {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  if (
    actual.length !== expected.length ||
    expected.some((key, index) => key !== actual[index])
  ) {
    fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_2a52cd0a556e5a8ec27b22e8",`${sfDetailP02} 字段不精确:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(","))));
  }
}

function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 10_000): string {
  if (typeof value !== "string") fail(((sfDetailP03)=>new SfProjectCopyText("/source_105f4c9e14088064ffa0f788",`${sfDetailP03} 必须是字符串`,{p0:sfDetailP03}))(sfCopyParameter(label)));
  const result = value.trim().normalize("NFC");
  if (!result || result.length > maximum) fail(((sfDetailP04)=>new SfProjectCopyText("/source_cf7a17e1a1147277c73b3e4b",`${sfDetailP04} 为空或过长`,{p0:sfDetailP04}))(sfCopyParameter(label)));
  return result;
}

function key(value: unknown, label: string | SfProjectCopyFragment): string {
  const result = text(value, label, 128);
  if (!KEY.test(result)) fail(((sfDetailP05)=>new SfProjectCopyText("/source_0efe6b06abd8fcb0c703451f",`${sfDetailP05} 不是稳定 key`,{p0:sfDetailP05}))(sfCopyParameter(label)));
  return result;
}

function finite(
  value: unknown,
  label: string | SfProjectCopyFragment,
  minimum = -1_000_000,
  maximum = 1_000_000,
): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < minimum ||
    value > maximum
  ) {
    fail(((sfDetailP06)=>new SfProjectCopyText("/source_26263bd59f83527ab0d322da",`${sfDetailP06} 数值越界`,{p0:sfDetailP06}))(sfCopyParameter(label)));
  }
  return value;
}

function integer(
  value: unknown,
  label: string | SfProjectCopyFragment,
  minimum = 0,
  maximum = 1_000_000,
): number {
  const result = finite(value, label, minimum, maximum);
  if (!Number.isInteger(result)) fail(((sfDetailP07)=>new SfProjectCopyText("/source_40a57d561df308167786b467",`${sfDetailP07} 必须是整数`,{p0:sfDetailP07}))(sfCopyParameter(label)));
  return result;
}

function bool(value: unknown, label: string | SfProjectCopyFragment): boolean {
  if (typeof value !== "boolean") fail(((sfDetailP08)=>new SfProjectCopyText("/source_ffcc1906c85709f3851d8e6c",`${sfDetailP08} 必须是 boolean`,{p0:sfDetailP08}))(sfCopyParameter(label)));
  return value;
}

function enumValue<T extends string>(
  value: unknown,
  values: readonly T[],
  label: string | SfProjectCopyFragment,
): T {
  if (typeof value !== "string" || !values.includes(value as T))
    fail(((sfDetailP09)=>new SfProjectCopyText("/source_4cf67ba1216c2dd752c87a4f",`${sfDetailP09} 枚举无效`,{p0:sfDetailP09}))(sfCopyParameter(label)));
  return value as T;
}

function array(value: unknown, label: string | SfProjectCopyFragment, maximum = 500): unknown[] {
  if (!Array.isArray(value) || value.length > maximum)
    fail(((sfDetailP010)=>new SfProjectCopyText("/source_2da57908d5d3ba4d8c0a323b",`${sfDetailP010} 必须是有界数组`,{p0:sfDetailP010}))(sfCopyParameter(label)));
  return value;
}

function keyArray(value: unknown, label: string | SfProjectCopyFragment, maximum = 500): string[] {
  const result = array(value, label, maximum).map((item, index) =>
    key(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])),
  );
  if (new Set(result).size !== result.length) fail(((sfDetailP011)=>new SfProjectCopyText("/source_6415046bc7bd352d121bb35d",`${sfDetailP011} 不允许重复`,{p0:sfDetailP011}))(sfCopyParameter(label)));
  return result;
}

function textArray(value: unknown, label: string | SfProjectCopyFragment, maximum = 500): string[] {
  const result = array(value, label, maximum).map((item, index) =>
    text(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 2_000),
  );
  if (new Set(result).size !== result.length) fail(((sfDetailP012)=>new SfProjectCopyText("/source_6415046bc7bd352d121bb35d",`${sfDetailP012} 不允许重复`,{p0:sfDetailP012}))(sfCopyParameter(label)));
  return result;
}

function parseExpression(
  value: unknown,
  label: string | SfProjectCopyFragment,
  depth = 0,
): RuleNumberExpressionV1 {
  if (depth > 12) fail(((sfDetailP013)=>new SfProjectCopyText("/source_8316d1de5d2c0693f55a0218",`${sfDetailP013} 表达式嵌套过深`,{p0:sfDetailP013}))(sfCopyParameter(label)));
  const row = object(value, label);
  const op = enumValue(
    row.op,
    ["constant", "attribute", "add", "multiply", "floor-divide"] as const,
    sfCopyPath(["",".op"],[sfCopyParameter(label)]),
  );
  if (op === "constant") {
    exact(row, ["op", "value"], label);
    return { op, value: finite(row.value, sfCopyPath(["",".value"],[sfCopyParameter(label)])) };
  }
  if (op === "attribute") {
    exact(row, ["op", "key"], label);
    return { op, key: key(row.key, sfCopyPath(["",".key"],[sfCopyParameter(label)])) };
  }
  if (op === "add") {
    exact(row, ["op", "values"], label);
    const values = array(row.values, sfCopyPath(["",".values"],[sfCopyParameter(label)]), 32).map((item, index) =>
      parseExpression(item, sfCopyPath(["",".values[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), depth + 1),
    );
    if (!values.length) fail(((sfDetailP014)=>new SfProjectCopyText("/source_87a6eeae2bfa261226ce5646",`${sfDetailP014}.values 不得为空`,{p0:sfDetailP014}))(sfCopyParameter(label)));
    return { op, values };
  }
  if (op === "multiply") {
    exact(row, ["op", "left", "right"], label);
    return {
      op,
      left: parseExpression(row.left, sfCopyPath(["",".left"],[sfCopyParameter(label)]), depth + 1),
      right: parseExpression(row.right, sfCopyPath(["",".right"],[sfCopyParameter(label)]), depth + 1),
    };
  }
  exact(row, ["op", "value", "divisor"], label);
  const divisor = finite(
    row.divisor,
    sfCopyPath(["",".divisor"],[sfCopyParameter(label)]),
    -1_000_000,
    1_000_000,
  );
  if (divisor === 0) fail(((sfDetailP015)=>new SfProjectCopyText("/source_f72770dc2987ae90bd02ed67",`${sfDetailP015}.divisor 不得为零`,{p0:sfDetailP015}))(sfCopyParameter(label)));
  return {
    op,
    value: parseExpression(row.value, sfCopyPath(["",".value"],[sfCopyParameter(label)]), depth + 1),
    divisor,
  };
}

function uniqueKeys(rows: Array<{ key: string }>, label: string | SfProjectCopyFragment): void {
  if (new Set(rows.map((row) => row.key)).size !== rows.length)
    fail(((sfDetailP016)=>new SfProjectCopyText("/source_971630c862b10bbb39284390",`${sfDetailP016} key 重复`,{p0:sfDetailP016}))(sfCopyParameter(label)));
}

function validateKnown(
  values: string[],
  known: Set<string>,
  label: string | SfProjectCopyFragment,
): void {
  const missing = values.filter((value) => !known.has(value));
  if (missing.length) fail(((sfDetailP017,sfDetailP12)=>new SfProjectCopyText("/source_c46b083ab4731619b856a56b",`${sfDetailP017} 引用了未知 key:${sfDetailP12}`,{p0:sfDetailP017,p1:sfDetailP12}))(sfCopyParameter(label),sfCopyParameter(missing.join(","))));
}

function parseCheckResolverV2(
  value: unknown,
  label: string | SfProjectCopyFragment,
  diceSides: number,
): RuleCheckResolverV2 {
  const row = object(value, label);
  const mode = enumValue(
    row.mode,
    ["total-vs-target", "roll-under", "success-pool", "opposed"] as const,
    sfCopyPath(["",".mode"],[sfCopyParameter(label)]),
  );
  if (mode === "total-vs-target") {
    const fields = [
      "mode",
      "defaultDifficulty",
      "criticalSuccessMargin",
      "criticalFailureMargin",
      "partialSuccessWindow",
    ];
    for (const optional of [
      "naturalCriticalSuccessAtOrAbove",
      "naturalCriticalFailureAtOrBelow",
    ]) {
      if (Object.prototype.hasOwnProperty.call(row, optional))
        fields.push(optional);
    }
    exact(row, fields, label);
    const naturalCriticalSuccessAtOrAbove =
      row.naturalCriticalSuccessAtOrAbove == null
        ? null
        : integer(
            row.naturalCriticalSuccessAtOrAbove,
            sfCopyPath(["",".naturalCriticalSuccessAtOrAbove"],[sfCopyParameter(label)]),
            1,
            diceSides,
          );
    const naturalCriticalFailureAtOrBelow =
      row.naturalCriticalFailureAtOrBelow == null
        ? null
        : integer(
            row.naturalCriticalFailureAtOrBelow,
            sfCopyPath(["",".naturalCriticalFailureAtOrBelow"],[sfCopyParameter(label)]),
            1,
            diceSides,
          );
    if (
      naturalCriticalSuccessAtOrAbove != null &&
      naturalCriticalFailureAtOrBelow != null &&
      naturalCriticalFailureAtOrBelow >= naturalCriticalSuccessAtOrAbove
    ) {
      fail(((sfDetailP018)=>new SfProjectCopyText("/source_006410efcb9df90be722446c",`${sfDetailP018} 自然大失败与大成功点数重叠`,{p0:sfDetailP018}))(sfCopyParameter(label)));
    }
    return {
      mode,
      defaultDifficulty: finite(
        row.defaultDifficulty,
        sfCopyPath(["",".defaultDifficulty"],[sfCopyParameter(label)]),
      ),
      criticalSuccessMargin: finite(
        row.criticalSuccessMargin,
        sfCopyPath(["",".criticalSuccessMargin"],[sfCopyParameter(label)]),
        0,
      ),
      criticalFailureMargin: finite(
        row.criticalFailureMargin,
        sfCopyPath(["",".criticalFailureMargin"],[sfCopyParameter(label)]),
        0,
      ),
      partialSuccessWindow: finite(
        row.partialSuccessWindow,
        sfCopyPath(["",".partialSuccessWindow"],[sfCopyParameter(label)]),
        0,
      ),
      ...(naturalCriticalSuccessAtOrAbove == null
        ? {}
        : { naturalCriticalSuccessAtOrAbove }),
      ...(naturalCriticalFailureAtOrBelow == null
        ? {}
        : { naturalCriticalFailureAtOrBelow }),
    };
  }
  if (mode === "roll-under") {
    exact(
      row,
      [
        "mode",
        "defaultDifficulty",
        "hardDivisor",
        "extremeDivisor",
        "criticalSuccessMaximum",
        "criticalFailureMinimum",
      ],
      label,
    );
    if (diceSides !== 100) fail(((sfDetailP019)=>new SfProjectCopyText("/source_0090dc36cee98c53b60544ff",`${sfDetailP019} roll-under 必须使用 d100`,{p0:sfDetailP019}))(sfCopyParameter(label)));
    const hardDivisor = integer(
      row.hardDivisor,
      sfCopyPath(["",".hardDivisor"],[sfCopyParameter(label)]),
      2,
      100,
    );
    const extremeDivisor = integer(
      row.extremeDivisor,
      sfCopyPath(["",".extremeDivisor"],[sfCopyParameter(label)]),
      hardDivisor,
      100,
    );
    const criticalSuccessMaximum = integer(
      row.criticalSuccessMaximum,
      sfCopyPath(["",".criticalSuccessMaximum"],[sfCopyParameter(label)]),
      1,
      100,
    );
    const criticalFailureMinimum = integer(
      row.criticalFailureMinimum,
      sfCopyPath(["",".criticalFailureMinimum"],[sfCopyParameter(label)]),
      1,
      100,
    );
    if (criticalSuccessMaximum >= criticalFailureMinimum)
      fail(((sfDetailP020)=>new SfProjectCopyText("/source_bf7f138ea2c3ea0d4d22e66d",`${sfDetailP020} 临界阈值顺序无效`,{p0:sfDetailP020}))(sfCopyParameter(label)));
    return {
      mode,
      defaultDifficulty:
        row.defaultDifficulty == null
          ? null
          : integer(
              row.defaultDifficulty,
              sfCopyPath(["",".defaultDifficulty"],[sfCopyParameter(label)]),
              1,
              100,
            ),
      hardDivisor,
      extremeDivisor,
      criticalSuccessMaximum,
      criticalFailureMinimum,
    };
  }
  if (mode === "success-pool") {
    exact(
      row,
      [
        "mode",
        "defaultDifficulty",
        "dicePerAttributePoint",
        "minimumDice",
        "maximumDice",
        "successAtOrAbove",
        "criticalAtOrAbove",
        "criticalBonusSuccesses",
        "botchAtOrBelow",
        "botchesCancel",
        "criticalSuccesses",
        "criticalFailureBotches",
      ],
      label,
    );
    const minimumDice = integer(
      row.minimumDice,
      sfCopyPath(["",".minimumDice"],[sfCopyParameter(label)]),
      1,
      100,
    );
    const maximumDice = integer(
      row.maximumDice,
      sfCopyPath(["",".maximumDice"],[sfCopyParameter(label)]),
      minimumDice,
      100,
    );
    const successAtOrAbove = integer(
      row.successAtOrAbove,
      sfCopyPath(["",".successAtOrAbove"],[sfCopyParameter(label)]),
      1,
      diceSides,
    );
    const criticalAtOrAbove =
      row.criticalAtOrAbove == null
        ? null
        : integer(
            row.criticalAtOrAbove,
            sfCopyPath(["",".criticalAtOrAbove"],[sfCopyParameter(label)]),
            successAtOrAbove,
            diceSides,
          );
    const botchAtOrBelow =
      row.botchAtOrBelow == null
        ? null
        : integer(
            row.botchAtOrBelow,
            sfCopyPath(["",".botchAtOrBelow"],[sfCopyParameter(label)]),
            1,
            Math.max(1, successAtOrAbove - 1),
          );
    if (botchAtOrBelow != null && botchAtOrBelow >= successAtOrAbove) {
      fail(((sfDetailP021)=>new SfProjectCopyText("/source_96e383d41040d708d29c1df0",`${sfDetailP021} 大失败点数不得与成功点数重叠`,{p0:sfDetailP021}))(sfCopyParameter(label)));
    }
    return {
      mode,
      defaultDifficulty: integer(
        row.defaultDifficulty,
        sfCopyPath(["",".defaultDifficulty"],[sfCopyParameter(label)]),
        1,
        100,
      ),
      dicePerAttributePoint: integer(
        row.dicePerAttributePoint,
        sfCopyPath(["",".dicePerAttributePoint"],[sfCopyParameter(label)]),
        1,
        100,
      ),
      minimumDice,
      maximumDice,
      successAtOrAbove,
      criticalAtOrAbove,
      criticalBonusSuccesses: integer(
        row.criticalBonusSuccesses,
        sfCopyPath(["",".criticalBonusSuccesses"],[sfCopyParameter(label)]),
        0,
        100,
      ),
      botchAtOrBelow,
      botchesCancel: bool(row.botchesCancel, sfCopyPath(["",".botchesCancel"],[sfCopyParameter(label)])),
      criticalSuccesses: integer(
        row.criticalSuccesses,
        sfCopyPath(["",".criticalSuccesses"],[sfCopyParameter(label)]),
        1,
        200,
      ),
      criticalFailureBotches: integer(
        row.criticalFailureBotches,
        sfCopyPath(["",".criticalFailureBotches"],[sfCopyParameter(label)]),
        1,
        100,
      ),
    };
  }
  const fields = [
    "mode",
    "defaultDifficulty",
    "criticalSuccessMargin",
    "criticalFailureMargin",
    "partialSuccessWindow",
    "tieBreak",
  ];
  for (const optional of [
    "naturalCriticalSuccessAtOrAbove",
    "naturalCriticalFailureAtOrBelow",
  ]) {
    if (Object.prototype.hasOwnProperty.call(row, optional))
      fields.push(optional);
  }
  exact(row, fields, label);
  const naturalCriticalSuccessAtOrAbove =
    row.naturalCriticalSuccessAtOrAbove == null
      ? null
      : integer(
          row.naturalCriticalSuccessAtOrAbove,
          sfCopyPath(["",".naturalCriticalSuccessAtOrAbove"],[sfCopyParameter(label)]),
          1,
          diceSides,
        );
  const naturalCriticalFailureAtOrBelow =
    row.naturalCriticalFailureAtOrBelow == null
      ? null
      : integer(
          row.naturalCriticalFailureAtOrBelow,
          sfCopyPath(["",".naturalCriticalFailureAtOrBelow"],[sfCopyParameter(label)]),
          1,
          diceSides,
        );
  if (
    naturalCriticalSuccessAtOrAbove != null &&
    naturalCriticalFailureAtOrBelow != null &&
    naturalCriticalFailureAtOrBelow >= naturalCriticalSuccessAtOrAbove
  ) {
    fail(((sfDetailP022)=>new SfProjectCopyText("/source_006410efcb9df90be722446c",`${sfDetailP022} 自然大失败与大成功点数重叠`,{p0:sfDetailP022}))(sfCopyParameter(label)));
  }
  return {
    mode,
    defaultDifficulty: finite(
      row.defaultDifficulty,
      sfCopyPath(["",".defaultDifficulty"],[sfCopyParameter(label)]),
    ),
    criticalSuccessMargin: finite(
      row.criticalSuccessMargin,
      sfCopyPath(["",".criticalSuccessMargin"],[sfCopyParameter(label)]),
      0,
    ),
    criticalFailureMargin: finite(
      row.criticalFailureMargin,
      sfCopyPath(["",".criticalFailureMargin"],[sfCopyParameter(label)]),
      0,
    ),
    partialSuccessWindow: finite(
      row.partialSuccessWindow,
      sfCopyPath(["",".partialSuccessWindow"],[sfCopyParameter(label)]),
      0,
    ),
    tieBreak: enumValue(
      row.tieBreak,
      ["higher-total", "higher-margin", "reroll", "stalemate"] as const,
      sfCopyPath(["",".tieBreak"],[sfCopyParameter(label)]),
    ),
    ...(naturalCriticalSuccessAtOrAbove == null
      ? {}
      : { naturalCriticalSuccessAtOrAbove }),
    ...(naturalCriticalFailureAtOrBelow == null
      ? {}
      : { naturalCriticalFailureAtOrBelow }),
  };
}

function expressionAttributeKeys(expression: RuleNumberExpressionV1): string[] {
  if (expression.op === "attribute") return [expression.key];
  if (expression.op === "add")
    return expression.values.flatMap(expressionAttributeKeys);
  if (expression.op === "multiply")
    return [
      ...expressionAttributeKeys(expression.left),
      ...expressionAttributeKeys(expression.right),
    ];
  if (expression.op === "floor-divide")
    return expressionAttributeKeys(expression.value);
  return [];
}

export function evaluateRuleNumberExpressionV1(
  expression: RuleNumberExpressionV1,
  attributes: Readonly<Record<string, number>>,
): number {
  if (expression.op === "constant") return expression.value;
  if (expression.op === "attribute") {
    const value = attributes[expression.key];
    if (!Number.isFinite(value)) fail(((sfDetailP023)=>new SfProjectCopyText("/source_92d331530d294a0c6dec1321",`缺少表达式属性:${sfDetailP023}`,{p0:sfDetailP023}))(sfCopyParameter(expression.key)));
    return value;
  }
  if (expression.op === "add")
    return expression.values.reduce(
      (sum, child) => sum + evaluateRuleNumberExpressionV1(child, attributes),
      0,
    );
  if (expression.op === "multiply")
    return (
      evaluateRuleNumberExpressionV1(expression.left, attributes) *
      evaluateRuleNumberExpressionV1(expression.right, attributes)
    );
  return Math.floor(
    evaluateRuleNumberExpressionV1(expression.value, attributes) /
      expression.divisor,
  );
}

export function ruleCheckDefaultDifficultyV2(
  check: RuleCheckDefinitionV1,
  actingAttributeValue?: number | null,
): number | null {
  if ("targetMode" in check) return check.defaultDifficulty;
  if (check.resolver.mode === "roll-under") {
    if (check.resolver.defaultDifficulty != null)
      return check.resolver.defaultDifficulty;
    return Number.isFinite(actingAttributeValue)
      ? Number(actingAttributeValue)
      : null;
  }
  return check.resolver.defaultDifficulty;
}

export interface RuleCheckDifficultyOptionsV2 {
  easy: number;
  standard: number;
  hard: number;
}

/** Produces human-facing difficulty presets without reversing roll-under semantics. */
export function ruleCheckDifficultyOptionsV2(
  check: RuleCheckDefinitionV1,
  actingAttributeValue?: number | null,
): RuleCheckDifficultyOptionsV2 | null {
  const standard = ruleCheckDefaultDifficultyV2(check, actingAttributeValue);
  if (standard == null || !Number.isFinite(standard)) return null;
  const mode = "targetMode" in check ? "total-vs-target" : check.resolver.mode;
  if (mode === "roll-under") {
    return {
      easy: Math.min(100, Math.max(1, Math.round(standard + 10))),
      standard: Math.min(100, Math.max(1, Math.round(standard))),
      hard: Math.min(100, Math.max(1, Math.round(standard - 10))),
    };
  }
  if (mode === "success-pool") {
    return {
      easy: Math.max(1, Math.round(standard - 1)),
      standard: Math.max(1, Math.round(standard)),
      hard: Math.min(100, Math.max(1, Math.round(standard + 1))),
    };
  }
  return {
    easy: standard - 2,
    standard,
    hard: standard + 2,
  };
}

function applyNaturalFaceOverrideV2(
  outcome: ReturnType<typeof resolveTtrpgResolutionV2>,
  resolver: Extract<
    RuleCheckResolverV2,
    { mode: "total-vs-target" | "opposed" }
  >,
  keptDice: number[],
): ReturnType<typeof resolveTtrpgResolutionV2> {
  if (keptDice.length !== 1) return outcome;
  const face = keptDice[0];
  if (
    resolver.naturalCriticalSuccessAtOrAbove != null &&
    face >= resolver.naturalCriticalSuccessAtOrAbove
  ) {
    return {
      ...outcome,
      degree: "critical-success",
      succeeded: true,
      calculationTrace: [
        ...outcome.calculationTrace,
        `natural-face ${face} >= ${resolver.naturalCriticalSuccessAtOrAbove}: critical-success`,
      ],
    };
  }
  if (
    resolver.naturalCriticalFailureAtOrBelow != null &&
    face <= resolver.naturalCriticalFailureAtOrBelow
  ) {
    return {
      ...outcome,
      degree: "critical-failure",
      succeeded: false,
      calculationTrace: [
        ...outcome.calculationTrace,
        `natural-face ${face} <= ${resolver.naturalCriticalFailureAtOrBelow}: critical-failure`,
      ],
    };
  }
  return outcome;
}

function validateEffects(
  effects: unknown,
  known: {
    attributes: Set<string>;
    checks: Set<string>;
    dice: Set<string>;
    resources: Set<string>;
    conditions: Set<string>;
  },
  label: string | SfProjectCopyFragment,
): RuleActionEffectV1[] {
  return array(effects, label, 20).map((value, index) => {
    const row = object(value, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]));
    const kind = enumValue(
      row.kind,
      ["check", "resource", "damage", "condition"] as const,
      sfCopyPath(["","[","].kind"],[sfCopyParameter(label),sfCopyParameter(index)]),
    );
    if (kind === "check") {
      exact(row, ["kind", "checkKey", "attributeKey"], sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]));
      const result: RuleActionEffectV1 = {
        kind,
        checkKey: key(row.checkKey, "checkKey"),
        attributeKey: key(row.attributeKey, "attributeKey"),
      };
      validateKnown([result.checkKey], known.checks, sfCopyPath(["",".checkKey"],[sfCopyParameter(label)]));
      validateKnown(
        [result.attributeKey],
        known.attributes,
        sfCopyPath(["",".attributeKey"],[sfCopyParameter(label)]),
      );
      return result;
    }
    const applicationFields = [
      ...(Object.prototype.hasOwnProperty.call(row, "appliesOnDegrees")
        ? ["appliesOnDegrees"]
        : []),
      ...(Object.prototype.hasOwnProperty.call(row, "targetScope")
        ? ["targetScope"]
        : []),
    ];
    const appliesOnDegrees = Object.prototype.hasOwnProperty.call(
      row,
      "appliesOnDegrees",
    )
      ? array(
          row.appliesOnDegrees,
          sfCopyPath(["","[","].appliesOnDegrees"],[sfCopyParameter(label),sfCopyParameter(index)]),
          8,
        ).map((degree, degreeIndex) =>
          enumValue(
            degree,
            [
              "automatic",
              "critical-failure",
              "failure",
              "partial-success",
              "success",
              "hard-success",
              "extreme-success",
              "critical-success",
            ] as const,
            sfCopyPath(["","[","].appliesOnDegrees[","]"],[sfCopyParameter(label),sfCopyParameter(index),sfCopyParameter(degreeIndex)]),
          ),
        )
      : undefined;
    if (
      appliesOnDegrees &&
      (!appliesOnDegrees.length ||
        new Set(appliesOnDegrees).size !== appliesOnDegrees.length)
    ) {
      fail(((sfDetailP024,sfDetailP13)=>new SfProjectCopyText("/source_709edc44f97547f167c5d447",`${sfDetailP024}[${sfDetailP13}].appliesOnDegrees 不能为空或重复`,{p0:sfDetailP024,p1:sfDetailP13}))(sfCopyParameter(label),sfCopyParameter(index)));
    }
    const targetScope = Object.prototype.hasOwnProperty.call(row, "targetScope")
      ? enumValue(
          row.targetScope,
          ["action-target", "actor"] as const,
          sfCopyPath(["","[","].targetScope"],[sfCopyParameter(label),sfCopyParameter(index)]),
        )
      : undefined;
    const application = {
      ...(appliesOnDegrees == null ? {} : { appliesOnDegrees }),
      ...(targetScope == null ? {} : { targetScope }),
    };
    if (kind === "resource") {
      exact(
        row,
        ["kind", "resourceKey", "delta", ...applicationFields],
        sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]),
      );
      const result: RuleActionEffectV1 = {
        kind,
        resourceKey: key(row.resourceKey, "resourceKey"),
        delta: finite(row.delta, "delta"),
        ...application,
      };
      validateKnown(
        [result.resourceKey],
        known.resources,
        sfCopyPath(["",".resourceKey"],[sfCopyParameter(label)]),
      );
      return result;
    }
    if (kind === "damage") {
      exact(
        row,
        [
          "kind",
          "resourceKey",
          "diceModelKey",
          "modifierAttributeKey",
          ...applicationFields,
        ],
        sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]),
      );
      const modifierAttributeKey =
        row.modifierAttributeKey == null
          ? null
          : key(row.modifierAttributeKey, "modifierAttributeKey");
      const result: RuleActionEffectV1 = {
        kind,
        resourceKey: key(row.resourceKey, "resourceKey"),
        diceModelKey: key(row.diceModelKey, "diceModelKey"),
        modifierAttributeKey,
        ...application,
      };
      validateKnown(
        [result.resourceKey],
        known.resources,
        sfCopyPath(["",".resourceKey"],[sfCopyParameter(label)]),
      );
      validateKnown([result.diceModelKey], known.dice, sfCopyPath(["",".diceModelKey"],[sfCopyParameter(label)]));
      if (modifierAttributeKey)
        validateKnown(
          [modifierAttributeKey],
          known.attributes,
          sfCopyPath(["",".modifierAttributeKey"],[sfCopyParameter(label)]),
        );
      return result;
    }
    exact(
      row,
      ["kind", "conditionKey", "stacks", ...applicationFields],
      sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]),
    );
    const result: RuleActionEffectV1 = {
      kind,
      conditionKey: key(row.conditionKey, "conditionKey"),
      stacks: integer(row.stacks, "stacks", 1, 100),
      ...application,
    };
    validateKnown(
      [result.conditionKey],
      known.conditions,
      sfCopyPath(["",".conditionKey"],[sfCopyParameter(label)]),
    );
    return result;
  });
}

export function parseRulePackV1(value: string | unknown): RulePackV1 {
  let raw: unknown = value;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      fail(new SfProjectCopyText("/source_e69d6032f72bf877d8ca8f95","不是合法 JSON"));
    }
  }
  const root = object(raw, "rulePack");
  exact(
    root,
    [
      "schema",
      "version",
      "ruleSystemId",
      "ruleSystemVersion",
      "title",
      "description",
      "license",
      "attributes",
      "derivedStats",
      "diceModels",
      "checks",
      "resources",
      "conditions",
      "actions",
      "turnStructure",
      "items",
      "advancement",
      "characterSheetUi",
      "compendium",
      "migrations",
      "tests",
    ],
    "rulePack",
  );
  if (root.schema !== "storyforge.rule-pack" || root.version !== 1)
    fail(new SfProjectCopyText("/source_bfa0c1136baa7be790e1f4df","schema/version 无效"));

  const license = object(root.license, "license");
  exact(
    license,
    [
      "licenseId",
      "name",
      "attribution",
      "commercialUse",
      "derivativesAllowed",
      "sourceUrl",
    ],
    "license",
  );
  key(license.licenseId, "license.licenseId");
  text(license.name, "license.name", 300);
  text(license.attribution, "license.attribution", 2_000);
  bool(license.commercialUse, "license.commercialUse");
  bool(license.derivativesAllowed, "license.derivativesAllowed");
  if (license.sourceUrl !== null && typeof license.sourceUrl !== "string")
    fail(new SfProjectCopyText("/source_d69f2728af33de8434c13eb3","license.sourceUrl 必须是字符串或 null"));

  const attributes = array(root.attributes, "attributes", 64).map(
    (value, index) => {
      const row = object(value, `attributes[${index}]`);
      exact(
        row,
        ["key", "name", "description", "minimum", "maximum", "defaultValue"],
        `attributes[${index}]`,
      );
      const minimum = finite(row.minimum, `attributes[${index}].minimum`);
      const maximum = finite(row.maximum, `attributes[${index}].maximum`);
      const defaultValue = finite(
        row.defaultValue,
        `attributes[${index}].defaultValue`,
      );
      if (minimum > maximum || defaultValue < minimum || defaultValue > maximum)
        fail(((sfDetailP025)=>new SfProjectCopyText("/source_9f669b8261cb8ff347ece01d",`attributes[${sfDetailP025}] 范围无效`,{p0:sfDetailP025}))(sfCopyParameter(index)));
      return {
        key: key(row.key, `attributes[${index}].key`),
        name: text(row.name, "attribute.name", 200),
        description: text(row.description, "attribute.description"),
        minimum,
        maximum,
        defaultValue,
      };
    },
  );
  if (!attributes.length) fail(new SfProjectCopyText("/source_7e522b45075d4b976dec2797","attributes 不得为空"));
  uniqueKeys(attributes, "attributes");
  const attributeKeys = new Set(attributes.map((row) => row.key));

  const derivedStats = array(root.derivedStats, "derivedStats", 64).map(
    (value, index) => {
      const row = object(value, `derivedStats[${index}]`);
      exact(
        row,
        ["key", "name", "description", "formula", "minimum", "maximum"],
        `derivedStats[${index}]`,
      );
      const formula = parseExpression(
        row.formula,
        `derivedStats[${index}].formula`,
      );
      validateKnown(
        expressionAttributeKeys(formula),
        attributeKeys,
        `derivedStats[${index}].formula`,
      );
      return {
        key: key(row.key, `derivedStats[${index}].key`),
        name: text(row.name, "derivedStat.name", 200),
        description: text(row.description, "derivedStat.description"),
        formula,
        minimum:
          row.minimum == null
            ? null
            : finite(row.minimum, "derivedStat.minimum"),
        maximum:
          row.maximum == null
            ? null
            : finite(row.maximum, "derivedStat.maximum"),
      };
    },
  );
  uniqueKeys(derivedStats, "derivedStats");
  const checkTraitKeys = new Set([
    ...attributeKeys,
    ...derivedStats.map((row) => row.key),
  ]);

  const diceModels = array(root.diceModels, "diceModels", 32).map(
    (value, index) => {
      const row = object(value, `diceModels[${index}]`);
      exact(
        row,
        ["key", "name", "count", "sides", "keep"],
        `diceModels[${index}]`,
      );
      return {
        key: key(row.key, "diceModel.key"),
        name: text(row.name, "diceModel.name", 200),
        count: integer(row.count, "diceModel.count", 1, 100),
        sides: assertTtrpgDieSidesV2(row.sides, "diceModel.sides"),
        keep: enumValue(
          row.keep,
          ["all", "highest", "lowest"] as const,
          "diceModel.keep",
        ),
      };
    },
  );
  if (!diceModels.length) fail(new SfProjectCopyText("/source_ae407f5d5c95b41bfe5c3007","diceModels 不得为空"));
  uniqueKeys(diceModels, "diceModels");
  const diceKeys = new Set(diceModels.map((row) => row.key));

  const checks = array(root.checks, "checks", 64).map((value, index) => {
    const row = object(value, `checks[${index}]`);
    const attributeList = keyArray(
      row.attributeKeys,
      "check.attributeKeys",
      32,
    );
    validateKnown(attributeList, checkTraitKeys, "check.attributeKeys");
    const diceModelKey = key(row.diceModelKey, "check.diceModelKey");
    validateKnown([diceModelKey], diceKeys, "check.diceModelKey");
    const base = {
      key: key(row.key, "check.key"),
      name: text(row.name, "check.name", 200),
      diceModelKey,
      attributeKeys: attributeList,
    };
    if (Object.prototype.hasOwnProperty.call(row, "resolver")) {
      exact(
        row,
        ["key", "name", "diceModelKey", "attributeKeys", "resolver"],
        `checks[${index}]`,
      );
      const diceModel = diceModels.find((model) => model.key === diceModelKey)!;
      const resolver = parseCheckResolverV2(
        row.resolver,
        `checks[${index}].resolver`,
        diceModel.sides,
      );
      if (
        resolver.mode === "roll-under" &&
        (diceModel.count !== 1 || diceModel.keep !== "all")
      ) {
        fail(((sfDetailP026)=>new SfProjectCopyText("/source_1dcca68e8aa2567d3ae73809",`checks[${sfDetailP026}] roll-under 必须使用单颗 d100`,{p0:sfDetailP026}))(sfCopyParameter(index)));
      }
      if (resolver.mode === "success-pool" && diceModel.keep !== "all") {
        fail(((sfDetailP027)=>new SfProjectCopyText("/source_a0f46386b19ca592eb886b21",`checks[${sfDetailP027}] success-pool 必须保留全部骰子`,{p0:sfDetailP027}))(sfCopyParameter(index)));
      }
      return {
        ...base,
        resolver,
      };
    }
    exact(
      row,
      [
        "key",
        "name",
        "diceModelKey",
        "attributeKeys",
        "targetMode",
        "defaultDifficulty",
        "criticalSuccessMargin",
        "criticalFailureMargin",
      ],
      `checks[${index}]`,
    );
    return {
      ...base,
      targetMode: enumValue(
        row.targetMode,
        ["meet-or-beat"] as const,
        "check.targetMode",
      ),
      defaultDifficulty: finite(
        row.defaultDifficulty,
        "check.defaultDifficulty",
      ),
      criticalSuccessMargin: finite(
        row.criticalSuccessMargin,
        "check.criticalSuccessMargin",
        0,
      ),
      criticalFailureMargin: finite(
        row.criticalFailureMargin,
        "check.criticalFailureMargin",
        0,
      ),
    };
  });
  if (!checks.length) fail(new SfProjectCopyText("/source_965f0d8b54bf4d8526b7dbcf","checks 不得为空"));
  uniqueKeys(checks, "checks");
  const checkKeys = new Set(checks.map((row) => row.key));

  const resources = array(root.resources, "resources", 32).map(
    (value, index) => {
      const row = object(value, `resources[${index}]`);
      exact(
        row,
        [
          "key",
          "name",
          "description",
          "maximumFormula",
          "initialMode",
          "minimum",
        ],
        `resources[${index}]`,
      );
      const maximumFormula = parseExpression(
        row.maximumFormula,
        `resources[${index}].maximumFormula`,
      );
      validateKnown(
        expressionAttributeKeys(maximumFormula),
        attributeKeys,
        `resources[${index}].maximumFormula`,
      );
      return {
        key: key(row.key, "resource.key"),
        name: text(row.name, "resource.name", 200),
        description: text(row.description, "resource.description"),
        maximumFormula,
        initialMode: enumValue(
          row.initialMode,
          ["maximum", "zero"] as const,
          "resource.initialMode",
        ),
        minimum: finite(row.minimum, "resource.minimum"),
      };
    },
  );
  uniqueKeys(resources, "resources");
  const resourceKeys = new Set(resources.map((row) => row.key));

  const conditions = array(root.conditions, "conditions", 64).map(
    (value, index) => {
      const row = object(value, `conditions[${index}]`);
      exact(
        row,
        [
          "key",
          "name",
          "description",
          "stacking",
          "maximumStacks",
          "defaultDurationRounds",
          "checkModifier",
        ],
        `conditions[${index}]`,
      );
      return {
        key: key(row.key, "condition.key"),
        name: text(row.name, "condition.name", 200),
        description: text(row.description, "condition.description"),
        stacking: enumValue(
          row.stacking,
          ["replace", "stack"] as const,
          "condition.stacking",
        ),
        maximumStacks: integer(
          row.maximumStacks,
          "condition.maximumStacks",
          1,
          100,
        ),
        defaultDurationRounds:
          row.defaultDurationRounds == null
            ? null
            : integer(
                row.defaultDurationRounds,
                "condition.defaultDurationRounds",
                1,
                10_000,
              ),
        checkModifier: finite(row.checkModifier, "condition.checkModifier"),
      };
    },
  );
  uniqueKeys(conditions, "conditions");
  const conditionKeys = new Set(conditions.map((row) => row.key));

  const known = {
    attributes: checkTraitKeys,
    checks: checkKeys,
    dice: diceKeys,
    resources: resourceKeys,
    conditions: conditionKeys,
  };
  const actions = array(root.actions, "actions", 128).map((value, index) => {
    const row = object(value, `actions[${index}]`);
    exact(
      row,
      [
        "key",
        "name",
        "description",
        "phase",
        "target",
        "costResourceKey",
        "costAmount",
        "usage",
        ...(row.requirements == null ? [] : ["requirements"]),
        "effects",
      ],
      `actions[${index}]`,
    );
    const actionKey = key(row.key, "action.key");
    const costResourceKey =
      row.costResourceKey == null
        ? null
        : key(row.costResourceKey, "action.costResourceKey");
    if (costResourceKey)
      validateKnown([costResourceKey], resourceKeys, "action.costResourceKey");
    const usage = parseTtrpgAbilityDefinitionV2({
      abilityKey: actionKey,
      actionDefinitionKey: actionKey,
      usage: row.usage,
    }).usage;
    if (usage.resourceKey)
      validateKnown(
        [usage.resourceKey],
        resourceKeys,
        "action.usage.resourceKey",
      );
    if (usage.mode === "resource-cost" && costResourceKey != null) {
      fail(
        ((sfDetailP028)=>new SfProjectCopyText("/source_3da72591302a1a623b715553",`actions[${sfDetailP028}] 不能同时声明 usage.resource-cost 与旧 costResourceKey`,{p0:sfDetailP028}))(sfCopyParameter(index)),
      );
    }
    const requirements =
      row.requirements == null
        ? undefined
        : array(
            row.requirements,
            `actions[${index}].requirements`,
            32,
          ).map((rawRequirement, requirementIndex) => {
            const requirement = object(
              rawRequirement,
              `actions[${index}].requirements[${requirementIndex}]`,
            );
            if (requirement.kind === "resource") {
              exact(
                requirement,
                ["kind", "resourceKey", "operator", "value"],
                `actions[${index}].requirements[${requirementIndex}]`,
              );
              const requirementResourceKey = key(
                requirement.resourceKey,
                `actions[${index}].requirements[${requirementIndex}].resourceKey`,
              );
              validateKnown(
                [requirementResourceKey],
                resourceKeys,
                `actions[${index}].requirements[${requirementIndex}].resourceKey`,
              );
              return {
                kind: "resource" as const,
                resourceKey: requirementResourceKey,
                operator: enumValue(
                  requirement.operator,
                  ["at-most", "at-least"] as const,
                  `actions[${index}].requirements[${requirementIndex}].operator`,
                ),
                value: finite(
                  requirement.value,
                  `actions[${index}].requirements[${requirementIndex}].value`,
                ),
              };
            }
            if (requirement.kind === "condition") {
              exact(
                requirement,
                ["kind", "conditionKey", "operator", "stacks"],
                `actions[${index}].requirements[${requirementIndex}]`,
              );
              const requirementConditionKey = key(
                requirement.conditionKey,
                `actions[${index}].requirements[${requirementIndex}].conditionKey`,
              );
              validateKnown(
                [requirementConditionKey],
                conditionKeys,
                `actions[${index}].requirements[${requirementIndex}].conditionKey`,
              );
              const operator = enumValue(
                requirement.operator,
                ["present", "absent"] as const,
                `actions[${index}].requirements[${requirementIndex}].operator`,
              );
              const stacks = integer(
                requirement.stacks,
                `actions[${index}].requirements[${requirementIndex}].stacks`,
                0,
                100,
              );
              if (
                (operator === "present" && stacks < 1) ||
                (operator === "absent" && stacks !== 0)
              ) {
                fail(
                  ((sfDetailP029,sfDetailP14)=>new SfProjectCopyText("/source_ca4160a5ec22e158349b0a4d",`actions[${sfDetailP029}].requirements[${sfDetailP14}] 状态层数与 operator 不一致`,{p0:sfDetailP029,p1:sfDetailP14}))(sfCopyParameter(index),sfCopyParameter(requirementIndex)),
                );
              }
              return {
                kind: "condition" as const,
                conditionKey: requirementConditionKey,
                operator,
                stacks,
              };
            }
            fail(
              ((sfDetailP030,sfDetailP15)=>new SfProjectCopyText("/source_f0b95caf2e438d8373a8014f",`actions[${sfDetailP030}].requirements[${sfDetailP15}].kind 无效`,{p0:sfDetailP030,p1:sfDetailP15}))(sfCopyParameter(index),sfCopyParameter(requirementIndex)),
            );
          });
    return {
      key: actionKey,
      name: text(row.name, "action.name", 200),
      description: text(row.description, "action.description"),
      phase: enumValue(
        row.phase,
        ["free", "action", "reaction", "downtime"] as const,
        "action.phase",
      ),
      target: enumValue(
        row.target,
        ["self", "single-ally", "single-enemy", "scene"] as const,
        "action.target",
      ),
      costResourceKey,
      costAmount: finite(row.costAmount, "action.costAmount", 0),
      usage,
      ...(requirements === undefined ? {} : { requirements }),
      effects: validateEffects(row.effects, known, `actions[${index}].effects`),
    };
  });
  if (!actions.length) fail(new SfProjectCopyText("/source_a9d51a59cf88bced15eb3f94","actions 不得为空"));
  uniqueKeys(actions, "actions");
  const actionKeys = new Set(actions.map((row) => row.key));

  const turn = object(root.turnStructure, "turnStructure");
  exact(
    turn,
    [
      "initiativeDiceModelKey",
      "initiativeAttributeKey",
      "phases",
      "actionsPerTurn",
      "reactionsPerRound",
    ],
    "turnStructure",
  );
  validateKnown(
    [key(turn.initiativeDiceModelKey, "turnStructure.initiativeDiceModelKey")],
    diceKeys,
    "turnStructure.initiativeDiceModelKey",
  );
  validateKnown(
    [key(turn.initiativeAttributeKey, "turnStructure.initiativeAttributeKey")],
    checkTraitKeys,
    "turnStructure.initiativeAttributeKey",
  );
  const phases = array(turn.phases, "turnStructure.phases", 3).map(
    (value, index) =>
      enumValue(
        value,
        ["start", "action", "end"] as const,
        `turnStructure.phases[${index}]`,
      ),
  );
  if (phases.join(",") !== "start,action,end")
    fail(new SfProjectCopyText("/source_1accbe06532391e24ab6c251","turnStructure.phases 必须是 start/action/end"));
  integer(turn.actionsPerTurn, "turnStructure.actionsPerTurn", 1, 20);
  integer(turn.reactionsPerRound, "turnStructure.reactionsPerRound", 0, 20);

  const items = array(root.items, "items", 256).map((value, index) => {
    const row = object(value, `items[${index}]`);
    exact(
      row,
      [
        "key",
        "name",
        "description",
        "tags",
        "grantedActionKeys",
        "mechanics",
      ],
      `items[${index}]`,
    );
    const grantedActionKeys = keyArray(
      row.grantedActionKeys,
      "item.grantedActionKeys",
      64,
    );
    validateKnown(grantedActionKeys, actionKeys, "item.grantedActionKeys");
    const raw = object(row.mechanics, `items[${index}].mechanics`);
      exact(
        raw,
        [
          "category",
          "stackPolicy",
          "maxStack",
          "weight",
          "equipSlots",
          "requiresAttunement",
          "maximumCharges",
          "maximumDurability",
        ],
        `items[${index}].mechanics`,
      );
      const stackPolicy = enumValue(
        raw.stackPolicy,
        ["unique", "stackable"] as const,
        `items[${index}].mechanics.stackPolicy`,
      );
      const maxStack =
        raw.maxStack == null
          ? null
          : integer(
              raw.maxStack,
              `items[${index}].mechanics.maxStack`,
              1,
              100_000,
            );
      if (
        (stackPolicy === "unique" && maxStack != null && maxStack !== 1) ||
        (stackPolicy === "stackable" && maxStack == null)
      ) {
        fail(((sfDetailP031)=>new SfProjectCopyText("/source_d1d0386f4e3a5644bf81190b",`items[${sfDetailP031}].mechanics 堆叠规则无效`,{p0:sfDetailP031}))(sfCopyParameter(index)));
      }
      const weight =
        raw.weight == null
          ? null
          : finite(raw.weight, `items[${index}].mechanics.weight`, 0, 1_000_000);
      if (typeof raw.requiresAttunement !== "boolean")
        fail(((sfDetailP032)=>new SfProjectCopyText("/source_6c4fe5b6387cb44dbb193a11",`items[${sfDetailP032}].mechanics.requiresAttunement 无效`,{p0:sfDetailP032}))(sfCopyParameter(index)));
    const mechanics: RuleItemDefinitionV1["mechanics"] = {
        category: key(raw.category, `items[${index}].mechanics.category`),
        stackPolicy,
        maxStack,
        weight,
        equipSlots: keyArray(
          raw.equipSlots,
          `items[${index}].mechanics.equipSlots`,
          20,
        ),
        requiresAttunement: raw.requiresAttunement,
        maximumCharges:
          raw.maximumCharges == null
            ? null
            : integer(
                raw.maximumCharges,
                `items[${index}].mechanics.maximumCharges`,
                0,
                100_000,
              ),
        maximumDurability:
          raw.maximumDurability == null
            ? null
            : integer(
                raw.maximumDurability,
                `items[${index}].mechanics.maximumDurability`,
                1,
                100_000,
              ),
    };
    return {
      key: key(row.key, "item.key"),
      name: text(row.name, "item.name", 200),
      description: text(row.description, "item.description"),
      tags: textArray(row.tags, "item.tags", 64),
      grantedActionKeys,
      mechanics,
    };
  });
  uniqueKeys(items, "items");

  const advancement = object(root.advancement, "advancement");
  const advancementFields = [
    "currencyKey",
    "currencyName",
    "awardPerMilestone",
    "attributeIncreaseCost",
    "maximumAttributeValue",
    "progressionModel",
    "skillIncreaseCost",
    "maximumSkillValue",
    "levelIncreaseCost",
    "maximumLevel",
    "rankOrder",
    "rankIncreaseCost",
  ];
  exact(advancement, advancementFields, "advancement");
  key(advancement.currencyKey, "advancement.currencyKey");
  text(advancement.currencyName, "advancement.currencyName", 200);
  integer(advancement.awardPerMilestone, "advancement.awardPerMilestone", 0);
  integer(
    advancement.attributeIncreaseCost,
    "advancement.attributeIncreaseCost",
    1,
  );
  finite(
    advancement.maximumAttributeValue,
    "advancement.maximumAttributeValue",
  );
  const progressionModel = enumValue(
    advancement.progressionModel,
    ["numeric-level", "rank", "point-buy", "classless"] as const,
    "advancement.progressionModel",
  );
  integer(advancement.skillIncreaseCost, "advancement.skillIncreaseCost", 1);
  finite(advancement.maximumSkillValue, "advancement.maximumSkillValue", 0);
  integer(advancement.levelIncreaseCost, "advancement.levelIncreaseCost", 1);
  integer(advancement.maximumLevel, "advancement.maximumLevel", 1);
  integer(advancement.rankIncreaseCost, "advancement.rankIncreaseCost", 1);
  const rankOrder = keyArray(advancement.rankOrder, "advancement.rankOrder", 32);
  if (progressionModel === "rank" && rankOrder.length < 2)
    fail(new SfProjectCopyText("/source_bb8a4be3d8edf1aeb78ab8b9","阶位成长必须声明至少两个 rankOrder"));
  if (progressionModel !== "rank" && rankOrder.length)
    fail(new SfProjectCopyText("/source_f865f3efa2472fef3862db27","非阶位成长不得声明 rankOrder"));

  const sheet = object(root.characterSheetUi, "characterSheetUi");
  exact(sheet, ["sections"], "characterSheetUi");
  const knownSheetKeys = new Set([
    ...attributeKeys,
    ...derivedStats.map((row) => row.key),
    ...resourceKeys,
  ]);
  const sectionKeys = array(
    sheet.sections,
    "characterSheetUi.sections",
    32,
  ).map((value, index) => {
    const row = object(value, `characterSheetUi.sections[${index}]`);
    exact(
      row,
      ["key", "title", "fieldKeys"],
      `characterSheetUi.sections[${index}]`,
    );
    const fieldKeys = keyArray(row.fieldKeys, "characterSheetUi.fieldKeys", 64);
    validateKnown(fieldKeys, knownSheetKeys, "characterSheetUi.fieldKeys");
    return key(row.key, "characterSheetUi.section.key");
  });
  if (new Set(sectionKeys).size !== sectionKeys.length)
    fail(new SfProjectCopyText("/source_2496faeb570c69ab8a2c495e","characterSheetUi section key 重复"));

  const compendiumKeys = array(root.compendium, "compendium", 512).map(
    (value, index) => {
      const row = object(value, `compendium[${index}]`);
      exact(
        row,
        ["key", "title", "category", "body", "relatedKeys"],
        `compendium[${index}]`,
      );
      text(row.title, "compendium.title", 300);
      enumValue(
        row.category,
        [
          "core",
          "check",
          "combat",
          "condition",
          "item",
          "advancement",
          "safety",
        ] as const,
        "compendium.category",
      );
      text(row.body, "compendium.body", 20_000);
      keyArray(row.relatedKeys, "compendium.relatedKeys", 128);
      return key(row.key, "compendium.key");
    },
  );
  if (new Set(compendiumKeys).size !== compendiumKeys.length)
    fail(new SfProjectCopyText("/source_f97f920066dd121a457a3636","compendium key 重复"));

  array(root.migrations, "migrations", 64).forEach((value, index) => {
    const row = object(value, `migrations[${index}]`);
    exact(
      row,
      ["fromVersion", "toVersion", "compatibility", "notes"],
      `migrations[${index}]`,
    );
    text(row.fromVersion, "migration.fromVersion", 100);
    text(row.toVersion, "migration.toVersion", 100);
    enumValue(
      row.compatibility,
      ["compatible", "migration-required", "breaking"] as const,
      "migration.compatibility",
    );
    text(row.notes, "migration.notes");
  });

  const fixtureKeys = array(root.tests, "tests", 128).map((value, index) => {
    const row = object(value, `tests[${index}]`);
    exact(
      row,
      [
        "fixtureKey",
        "attributes",
        "expectedDerivedStats",
        "expectedResourceMaximums",
      ],
      `tests[${index}]`,
    );
    const fixtureAttributes = object(
      row.attributes,
      `tests[${index}].attributes`,
    );
    const expectedDerived = object(
      row.expectedDerivedStats,
      `tests[${index}].expectedDerivedStats`,
    );
    const expectedResources = object(
      row.expectedResourceMaximums,
      `tests[${index}].expectedResourceMaximums`,
    );
    validateKnown(
      Object.keys(fixtureAttributes),
      attributeKeys,
      `tests[${index}].attributes`,
    );
    validateKnown(
      Object.keys(expectedDerived),
      new Set(derivedStats.map((item) => item.key)),
      `tests[${index}].expectedDerivedStats`,
    );
    validateKnown(
      Object.keys(expectedResources),
      resourceKeys,
      `tests[${index}].expectedResourceMaximums`,
    );
    Object.entries(fixtureAttributes).forEach(([name, number]) =>
      finite(number, `tests[${index}].attributes.${name}`),
    );
    Object.entries(expectedDerived).forEach(([name, number]) =>
      finite(number, `tests[${index}].expectedDerivedStats.${name}`),
    );
    Object.entries(expectedResources).forEach(([name, number]) =>
      finite(number, `tests[${index}].expectedResourceMaximums.${name}`),
    );
    return key(row.fixtureKey, `tests[${index}].fixtureKey`);
  });
  if (!fixtureKeys.length || new Set(fixtureKeys).size !== fixtureKeys.length)
    fail(new SfProjectCopyText("/source_86389a2276c1076e3c9327e4","tests 必须存在且 fixtureKey 唯一"));

  text(root.ruleSystemId, "ruleSystemId", 128);
  text(root.ruleSystemVersion, "ruleSystemVersion", 128);
  text(root.title, "title", 300);
  text(root.description, "description", 10_000);
  return structuredClone(root) as unknown as RulePackV1;
}

export function runRulePackFixturesV1(
  rulePackValue: RulePackV1 | unknown,
): void {
  const rulePack = parseRulePackV1(rulePackValue);
  for (const fixture of rulePack.tests) {
    for (const stat of rulePack.derivedStats) {
      const expected = fixture.expectedDerivedStats[stat.key];
      if (expected == null) continue;
      let actual = evaluateRuleNumberExpressionV1(
        stat.formula,
        fixture.attributes,
      );
      if (stat.minimum != null) actual = Math.max(stat.minimum, actual);
      if (stat.maximum != null) actual = Math.min(stat.maximum, actual);
      if (actual !== expected)
        fail(
          ((sfDetailP033,sfDetailP16,sfDetailP2,sfDetailP3)=>new SfProjectCopyText("/source_d822e4f771ddb99f499d8943",`fixture ${sfDetailP033} 派生值 ${sfDetailP16}: ${sfDetailP2} != ${sfDetailP3}`,{p0:sfDetailP033,p1:sfDetailP16,p2:sfDetailP2,p3:sfDetailP3}))(sfCopyParameter(fixture.fixtureKey),sfCopyParameter(stat.key),sfCopyParameter(actual),sfCopyParameter(expected)),
        );
    }
    for (const resource of rulePack.resources) {
      const expected = fixture.expectedResourceMaximums[resource.key];
      if (expected == null) continue;
      const actual = evaluateRuleNumberExpressionV1(
        resource.maximumFormula,
        fixture.attributes,
      );
      if (actual !== expected)
        fail(
          ((sfDetailP034,sfDetailP17,sfDetailP22,sfDetailP32)=>new SfProjectCopyText("/source_85d85d965f293f68d516f83b",`fixture ${sfDetailP034} 资源 ${sfDetailP17}: ${sfDetailP22} != ${sfDetailP32}`,{p0:sfDetailP034,p1:sfDetailP17,p2:sfDetailP22,p3:sfDetailP32}))(sfCopyParameter(fixture.fixtureKey),sfCopyParameter(resource.key),sfCopyParameter(actual),sfCopyParameter(expected)),
        );
    }
  }
}

export interface RuleCheckResolutionV1 {
  checkKey: string;
  attributeKey: string;
  diceModelKey: string;
  mode: Exclude<TtrpgResolutionRequestV2["mode"], "fixed/no-roll">;
  dice: number[];
  keptDice: number[];
  attributeModifier: number;
  situationalModifier: number;
  total: number;
  difficulty: number;
  degree: TtrpgDegreeV2;
  successes: number | null;
  winnerRef: string | null;
  tiedRefs: string[];
  calculationTrace: string[];
  opponent: null | {
    contestantRef: string;
    attributeKey: string;
    dice: number[];
    keptDice: number[];
    attributeModifier: number;
    total: number;
    degree: TtrpgDegreeV2;
    rollTrace: TtrpgDiceRollTraceV2;
    proofHash: string;
  };
  rollTrace: TtrpgDiceRollTraceV2;
  seedCommitment: string;
  nonce: string;
  proofHash: string;
}

export interface RuleDiceResolutionV1 {
  diceModelKey: string;
  dice: number[];
  keptDice: number[];
  modifier: number;
  total: number;
  rollTrace: TtrpgDiceRollTraceV2;
  seedCommitment: string;
  nonce: string;
  proofHash: string;
}

export async function commitRulePackDiceSeedV2(seed: string): Promise<string> {
  if (typeof seed !== "string" || !seed.trim() || seed.length > 10_000)
    fail(new SfProjectCopyText("/source_b39468edcd22e3190a7db306","dice.seed 无效"));
  return hashProductProductionValueV2({ seed });
}

async function deterministicRuleDice(input: {
  rulePack: RulePackV1;
  diceModelKey: string;
  seed: string;
  nonce: string;
  modifier: number;
  countOverride?: number;
}): Promise<RuleDiceResolutionV1> {
  const model = input.rulePack.diceModels.find(
    (row) => row.key === input.diceModelKey,
  );
  if (!model) fail(((sfDetailP035)=>new SfProjectCopyText("/source_3edfd3718bb5b7d1029c518e",`未知骰型:${sfDetailP035}`,{p0:sfDetailP035}))(sfCopyParameter(input.diceModelKey)));
  finite(input.modifier, "dice.modifier", -1_000, 1_000);
  const count =
    input.countOverride == null
      ? model.count
      : integer(input.countOverride, "dice.countOverride", 1, 100);
  const material = `${input.rulePack.ruleSystemId}\u0000${input.rulePack.ruleSystemVersion}\u0000${input.seed}\u0000${input.nonce}\u0000${model.key}${input.countOverride == null ? "" : `\u0000count=${count}`}`;
  const sampled = await sampleTtrpgDiceWithSha256V2({
    count,
    sides: model.sides,
    materialForBlock: (blockIndex) => `${material}\u0000${blockIndex}`,
  });
  const dice = sampled.dice;
  const keptDice =
    model.keep === "all"
      ? dice
      : [model.keep === "highest" ? Math.max(...dice) : Math.min(...dice)];
  const basis = {
    diceModelKey: model.key,
    dice,
    keptDice,
    modifier: input.modifier,
    total: keptDice.reduce((sum, die) => sum + die, input.modifier),
    rollTrace: sampled.trace,
    seedCommitment: await commitRulePackDiceSeedV2(input.seed),
    nonce: input.nonce,
  };
  return { ...basis, proofHash: await hashProductProductionValueV2(basis) };
}

export async function resolveRulePackDiceModelV1(input: {
  rulePack: RulePackV1;
  diceModelKey: string;
  seed: string;
  nonce: string;
  modifier?: number;
}): Promise<RuleDiceResolutionV1> {
  return deterministicRuleDice({
    rulePack: parseRulePackV1(input.rulePack),
    diceModelKey: input.diceModelKey,
    seed: input.seed,
    nonce: input.nonce,
    modifier: input.modifier ?? 0,
  });
}

export async function verifyRulePackDiceResolutionV2(input: {
  rulePack: RulePackV1;
  diceModelKey: string;
  seed: string;
  nonce: string;
  modifier?: number;
  resolution: RuleDiceResolutionV1;
}): Promise<boolean> {
  try {
    if (
      input.resolution.seedCommitment !==
        (await commitRulePackDiceSeedV2(input.seed)) ||
      input.resolution.nonce !== input.nonce
    )
      return false;
    const expected = await resolveRulePackDiceModelV1(input);
    return (
      (await hashProductProductionValueV2(expected)) ===
      (await hashProductProductionValueV2(input.resolution))
    );
  } catch {
    return false;
  }
}

export async function resolveRulePackCheckV1(input: {
  rulePack: RulePackV1;
  checkKey: string;
  attributeKey: string;
  attributes: Record<string, number>;
  seed: string;
  nonce: string;
  difficulty?: number;
  situationalModifier?: number;
  contestantRef?: string;
  opponent?: {
    contestantRef: string;
    attributeKey: string;
    attributes: Record<string, number>;
    /** Skill, conditions and other target-side modifiers for opposed checks. */
    situationalModifier?: number;
  };
}): Promise<RuleCheckResolutionV1> {
  const pack = parseRulePackV1(input.rulePack);
  const check = pack.checks.find((row) => row.key === input.checkKey);
  if (!check) fail(((sfDetailP036)=>new SfProjectCopyText("/source_6391553fac6fbd7dfe4d1d54",`未知检定:${sfDetailP036}`,{p0:sfDetailP036}))(sfCopyParameter(input.checkKey)));
  if (!check.attributeKeys.includes(input.attributeKey))
    fail(((sfDetailP037,sfDetailP18)=>new SfProjectCopyText("/source_3c744935210d0ae1eb575a88",`检定 ${sfDetailP037} 不允许属性 ${sfDetailP18}`,{p0:sfDetailP037,p1:sfDetailP18}))(sfCopyParameter(input.checkKey),sfCopyParameter(input.attributeKey)));
  const attribute = pack.attributes.find(
    (row) => row.key === input.attributeKey,
  );
  const derived = pack.derivedStats.find(
    (row) => row.key === input.attributeKey,
  );
  if (!attribute && !derived) fail(((sfDetailP038)=>new SfProjectCopyText("/source_9055e06892c892bdc088633c",`未知角色检定数值 ${sfDetailP038}`,{p0:sfDetailP038}))(sfCopyParameter(input.attributeKey)));
  const attributeModifier = input.attributes[input.attributeKey];
  if (
    !Number.isFinite(attributeModifier) ||
    (attribute != null &&
      (attributeModifier < attribute.minimum ||
        attributeModifier > attribute.maximum)) ||
    (derived?.minimum != null && attributeModifier < derived.minimum) ||
    (derived?.maximum != null && attributeModifier > derived.maximum)
  ) {
    fail(((sfDetailP039)=>new SfProjectCopyText("/source_7611074e62b19764886ec469",`角色属性 ${sfDetailP039} 无效`,{p0:sfDetailP039}))(sfCopyParameter(input.attributeKey)));
  }
  const model = pack.diceModels.find((row) => row.key === check.diceModelKey)!;
  const situationalModifier = input.situationalModifier ?? 0;
  finite(situationalModifier, "situationalModifier", -1_000, 1_000);
  const resolver: RuleCheckResolverV2 =
    "resolver" in check
      ? check.resolver
      : {
          mode: "total-vs-target",
          defaultDifficulty: check.defaultDifficulty,
          criticalSuccessMargin: check.criticalSuccessMargin,
          criticalFailureMargin: check.criticalFailureMargin,
          partialSuccessWindow: 0,
        };
  let difficulty: number;
  let resolvedDice: RuleDiceResolutionV1;
  let genericOutcome: ReturnType<typeof resolveTtrpgResolutionV2>;
  let opponent: RuleCheckResolutionV1["opponent"] = null;
  if (resolver.mode === "roll-under") {
    difficulty =
      input.difficulty ??
      resolver.defaultDifficulty ??
      attributeModifier + situationalModifier;
    integer(difficulty, "difficulty", 1, 100);
    resolvedDice = await deterministicRuleDice({
      rulePack: pack,
      diceModelKey: model.key,
      seed: input.seed,
      nonce: `${input.nonce}:${check.key}:${input.attributeKey}`,
      modifier: 0,
    });
    if (resolvedDice.keptDice.length !== 1)
      fail(new SfProjectCopyText("/source_020759c28971816d022bf8e7","roll-under 检定必须只保留一颗 d100"));
    const hardSuccessMaximum = Math.max(
      1,
      Math.floor(difficulty / resolver.hardDivisor),
    );
    const extremeSuccessMaximum = Math.max(
      1,
      Math.floor(difficulty / resolver.extremeDivisor),
    );
    genericOutcome = resolveTtrpgResolutionV2({
      mode: "roll-under",
      roll: resolvedDice.keptDice[0],
      successMaximum: difficulty,
      hardSuccessMaximum,
      extremeSuccessMaximum,
      criticalSuccessMaximum: Math.min(
        resolver.criticalSuccessMaximum,
        extremeSuccessMaximum,
      ),
      criticalFailureMinimum: Math.max(
        resolver.criticalFailureMinimum,
        difficulty,
      ),
    });
  } else if (resolver.mode === "success-pool") {
    difficulty = input.difficulty ?? resolver.defaultDifficulty;
    integer(difficulty, "difficulty", 1, 100);
    const diceCount = Math.max(
      resolver.minimumDice,
      Math.min(
        resolver.maximumDice,
        Math.round(
          attributeModifier * resolver.dicePerAttributePoint +
            situationalModifier,
        ),
      ),
    );
    resolvedDice = await deterministicRuleDice({
      rulePack: pack,
      diceModelKey: model.key,
      seed: input.seed,
      nonce: `${input.nonce}:${check.key}:${input.attributeKey}`,
      modifier: 0,
      countOverride: diceCount,
    });
    genericOutcome = resolveTtrpgResolutionV2({
      mode: "success-pool",
      dice: resolvedDice.keptDice,
      sides: model.sides,
      successAtOrAbove: resolver.successAtOrAbove,
      criticalAtOrAbove: resolver.criticalAtOrAbove,
      criticalBonusSuccesses: resolver.criticalBonusSuccesses,
      botchAtOrBelow: resolver.botchAtOrBelow,
      botchesCancel: resolver.botchesCancel,
      requiredSuccesses: difficulty,
      criticalSuccesses: resolver.criticalSuccesses,
      criticalFailureBotches: resolver.criticalFailureBotches,
    });
  } else {
    difficulty = input.difficulty ?? resolver.defaultDifficulty;
    finite(difficulty, "difficulty", -1_000, 1_000);
    resolvedDice = await deterministicRuleDice({
      rulePack: pack,
      diceModelKey: model.key,
      seed: input.seed,
      nonce: `${input.nonce}:${check.key}:${input.attributeKey}`,
      modifier: attributeModifier + situationalModifier,
    });
    const actingOutcome = applyNaturalFaceOverrideV2(
      resolveTtrpgResolutionV2({
        mode: "total-vs-target",
        total: resolvedDice.total,
        target: difficulty,
        criticalSuccessMargin: resolver.criticalSuccessMargin,
        criticalFailureMargin: resolver.criticalFailureMargin,
        partialSuccessWindow: resolver.partialSuccessWindow,
      }),
      resolver,
      resolvedDice.keptDice,
    );
    if (resolver.mode === "total-vs-target") {
      genericOutcome = actingOutcome;
    } else {
      if (!input.opponent) fail(new SfProjectCopyText("/source_73f97d9ac3cf6349ed913521","opposed 检定必须提供目标角色属性"));
      const opponentAttributeKey = key(
        input.opponent.attributeKey,
        "opponent.attributeKey",
      );
      if (!check.attributeKeys.includes(opponentAttributeKey)) {
        fail(((sfDetailP040,sfDetailP19)=>new SfProjectCopyText("/source_c5bbf3f6931945879078c75a",`检定 ${sfDetailP040} 不允许目标属性 ${sfDetailP19}`,{p0:sfDetailP040,p1:sfDetailP19}))(sfCopyParameter(input.checkKey),sfCopyParameter(opponentAttributeKey)));
      }
      const opponentDefinition = pack.attributes.find(
        (row) => row.key === opponentAttributeKey,
      );
      const opponentDerived = pack.derivedStats.find(
        (row) => row.key === opponentAttributeKey,
      );
      if (!opponentDefinition && !opponentDerived)
        fail(((sfDetailP041)=>new SfProjectCopyText("/source_a3196b3d2634e08177138232",`未知目标检定数值 ${sfDetailP041}`,{p0:sfDetailP041}))(sfCopyParameter(opponentAttributeKey)));
      const opponentModifier = input.opponent.attributes[opponentAttributeKey];
      const opponentSituationalModifier =
        input.opponent.situationalModifier ?? 0;
      finite(
        opponentSituationalModifier,
        "opponent.situationalModifier",
        -1_000,
        1_000,
      );
      if (
        !Number.isFinite(opponentModifier) ||
        (opponentDefinition != null &&
          (opponentModifier < opponentDefinition.minimum ||
            opponentModifier > opponentDefinition.maximum)) ||
        (opponentDerived?.minimum != null &&
          opponentModifier < opponentDerived.minimum) ||
        (opponentDerived?.maximum != null &&
          opponentModifier > opponentDerived.maximum)
      ) {
        fail(((sfDetailP042)=>new SfProjectCopyText("/source_d04d80ca19be806fe06a7bb9",`目标属性 ${sfDetailP042} 无效`,{p0:sfDetailP042}))(sfCopyParameter(opponentAttributeKey)));
      }
      const opponentRef = key(
        input.opponent.contestantRef,
        "opponent.contestantRef",
      );
      const actorRef = key(input.contestantRef ?? "actor", "contestantRef");
      if (opponentRef === actorRef) fail(new SfProjectCopyText("/source_a8c113c167624fd636a36f7d","opposed 参与者引用不得相同"));
      const opponentDice = await deterministicRuleDice({
        rulePack: pack,
        diceModelKey: model.key,
        seed: input.seed,
        nonce: `${input.nonce}:${check.key}:${opponentAttributeKey}:${opponentRef}`,
        modifier: opponentModifier + opponentSituationalModifier,
      });
      const opponentOutcome = applyNaturalFaceOverrideV2(
        resolveTtrpgResolutionV2({
          mode: "total-vs-target",
          total: opponentDice.total,
          target: difficulty,
          criticalSuccessMargin: resolver.criticalSuccessMargin,
          criticalFailureMargin: resolver.criticalFailureMargin,
          partialSuccessWindow: resolver.partialSuccessWindow,
        }),
        resolver,
        opponentDice.keptDice,
      );
      genericOutcome = resolveTtrpgResolutionV2({
        mode: "opposed",
        contestants: [
          {
            contestantRef: actorRef,
            degree: actingOutcome.degree,
            total: resolvedDice.total,
            margin: actingOutcome.margin!,
          },
          {
            contestantRef: opponentRef,
            degree: opponentOutcome.degree,
            total: opponentDice.total,
            margin: opponentOutcome.margin!,
          },
        ],
        tieBreak: resolver.tieBreak,
      });
      opponent = {
        contestantRef: opponentRef,
        attributeKey: opponentAttributeKey,
        dice: opponentDice.dice,
        keptDice: opponentDice.keptDice,
        attributeModifier: opponentModifier + opponentSituationalModifier,
        total: opponentDice.total,
        degree: opponentOutcome.degree,
        rollTrace: opponentDice.rollTrace,
        proofHash: opponentDice.proofHash,
      };
      if (genericOutcome.winnerRef !== actorRef) {
        genericOutcome = {
          ...genericOutcome,
          degree:
            genericOutcome.winnerRef == null
              ? genericOutcome.degree
              : actingOutcome.degree === "critical-failure"
                ? "critical-failure"
                : "failure",
          succeeded:
            genericOutcome.winnerRef == null ? genericOutcome.succeeded : false,
        };
      }
    }
  }
  const { dice, keptDice, total, rollTrace } = resolvedDice;
  const degree = genericOutcome.degree;
  const basis = {
    checkKey: check.key,
    attributeKey: input.attributeKey,
    diceModelKey: model.key,
    mode: resolver.mode,
    dice,
    keptDice,
    attributeModifier,
    situationalModifier,
    total,
    difficulty,
    degree,
    successes: genericOutcome.successes,
    winnerRef: genericOutcome.winnerRef,
    tiedRefs: genericOutcome.tiedRefs,
    calculationTrace: genericOutcome.calculationTrace,
    opponent,
    rollTrace,
    seedCommitment: await commitRulePackDiceSeedV2(input.seed),
    nonce: input.nonce,
  };
  return { ...basis, proofHash: await hashProductProductionValueV2(basis) };
}

export async function verifyRulePackCheckResolutionV2(input: {
  rulePack: RulePackV1;
  checkKey: string;
  attributeKey: string;
  attributes: Record<string, number>;
  seed: string;
  nonce: string;
  difficulty?: number;
  situationalModifier?: number;
  contestantRef?: string;
  opponent?: {
    contestantRef: string;
    attributeKey: string;
    attributes: Record<string, number>;
    situationalModifier?: number;
  };
  resolution: RuleCheckResolutionV1;
}): Promise<boolean> {
  try {
    if (
      input.resolution.seedCommitment !==
        (await commitRulePackDiceSeedV2(input.seed)) ||
      input.resolution.nonce !== input.nonce
    )
      return false;
    const expected = await resolveRulePackCheckV1({
      rulePack: input.rulePack,
      checkKey: input.checkKey,
      attributeKey: input.attributeKey,
      attributes: input.attributes,
      seed: input.seed,
      nonce: input.nonce,
      difficulty: input.difficulty,
      situationalModifier: input.situationalModifier,
      contestantRef: input.contestantRef,
      opponent: input.opponent,
    });
    return (
      (await hashProductProductionValueV2(expected)) ===
      (await hashProductProductionValueV2(input.resolution))
    );
  } catch {
    return false;
  }
}
