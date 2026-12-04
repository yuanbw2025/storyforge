import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { PRODUCT_RUNTIME_CHECKPOINT_PURPOSES_V1, type ProductRuntimeCheckpointPurposeV1 } from "../types";

const PRODUCT_RUNTIME_CHECKPOINT_SUBJECT_PURPOSES_V1 = new Set<ProductRuntimeCheckpointPurposeV1>([
  "combat-retry",
  "milestone",
]);

/**
 * Normalizes the only legacy checkpoint shape: a missing purpose is `manual`.
 * Product-specific callers still own validation of what an encounter or
 * milestone key refers to; this shared boundary owns the purpose/key pairing.
 */
export function normalizeProductRuntimeCheckpointPurposeV1(input: {
  purpose?: unknown;
  subjectKey?: unknown;
}): {
  purpose: ProductRuntimeCheckpointPurposeV1;
  subjectKey: string | null;
} {
  const rawPurpose = input.purpose;
  const purpose = rawPurpose === undefined
    ? "manual"
    : typeof rawPurpose === "string"
      && PRODUCT_RUNTIME_CHECKPOINT_PURPOSES_V1.includes(
        rawPurpose as ProductRuntimeCheckpointPurposeV1,
      )
      ? rawPurpose as ProductRuntimeCheckpointPurposeV1
      : null;
  if (!purpose) throw new SfProjectCopyError("/source_5833e79879b4328177c208c7", "检查点用途无效。");

  const rawSubjectKey = input.subjectKey;
  const subjectKey = rawSubjectKey == null
    ? null
    : typeof rawSubjectKey === "string"
      ? rawSubjectKey.trim() || null
      : null;
  if (rawSubjectKey != null && typeof rawSubjectKey !== "string") {
    throw new SfProjectCopyError("/source_0169b0603563955a7fdc4b51", "检查点对象必须是字符串。");
  }
  if (subjectKey && subjectKey.length > 200) {
    throw new SfProjectCopyError("/source_0166c0ec88f66bc7b85e5e80", "检查点对象不能超过 200 个字符。");
  }

  const requiresSubject = PRODUCT_RUNTIME_CHECKPOINT_SUBJECT_PURPOSES_V1.has(purpose);
  if (requiresSubject && !subjectKey) {
    throw ((sfErrorP02) => new SfProjectCopyError("/source_c81b46bb30466c63c29a7ee5", `${sfErrorP02} 检查点必须绑定有效对象。`, {p0: sfErrorP02}))(`${(purpose)}`);
  }
  if (!requiresSubject && subjectKey != null) {
    throw ((sfErrorP0) => new SfProjectCopyError("/source_df7ce53852f2969b14ee1af0", `${sfErrorP0} 检查点不能绑定对象。`, {p0: sfErrorP0}))(`${(purpose)}`);
  }
  return { purpose, subjectKey };
}
