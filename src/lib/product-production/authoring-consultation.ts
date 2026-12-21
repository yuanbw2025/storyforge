import { ProjectCopyError } from '../../i18n/project-copy-value'
import type { LangCode } from '../../i18n/catalog'
import { productProductionText, parseProductInstructionLocaleV1, productProductionMessage as notice, ProductProductionUiError, type ProductProductionKey } from '../../i18n/product-production'
import type { MessageParams } from '../../i18n/types'
import type { Transaction } from 'dexie'
import { recordAgentRunArtifactV1 } from '../memory/artifact-store'
import { chat, resolveRequestConfig } from "../ai/client";
import { assertCurrentProductEntryV1, type StoryForgeProductIdV1 } from '../product/product-catalog'
import { assembleContext } from "../registry/assemble-context";
import { getAgentSkillV1 } from "../agent/skill-registry";
import { createAgentSkillExecutionBindingV1 } from "../agent/execution-binding";
import { appendAgentRunEventV1, createAgentRunV1, } from "../agent/run/event-store";
import { createContextManifestFromAssemblyV1 } from "../agent/run/context-manifest";
import { createAgentRunCheckpointV1 } from "../agent/run/checkpoint";
import { createVerificationReceiptV1 } from "../agent/run/verification-receipt";
import { hashCanonicalValue } from "../agent/run/hash";
import type { WorkspaceScope, AIConfig, ChatMessage } from "../types";
export interface AuthoringConversationTurn<S> {
    id: string;
    question: string;
    answer: string;
    settings: S | null;
    runId: number | null;
    error: string;
    createdAt: number;
    archived?: boolean;
}
export interface AuthoringConsultationInput {
    locale?: LangCode;
    scope: WorkspaceScope;
    question: string;
    config?: AIConfig;
    signal?: AbortSignal;
    authority?: {
        expectedRevision: number;
        onRunCreated: (runId: number) => Promise<void>;
        assertCommit: (transaction: Transaction) => Promise<void>;
        assertDispatch: (config: AIConfig, revision: number, runId: number) => Promise<void>;
    };
    runAI?: (messages: ChatMessage[]) => Promise<string>;
}
export async function consultAuthoringV1<S>(input: AuthoringConsultationInput, port: {
    productId: StoryForgeProductIdV1;
    skillId: Parameters<typeof getAgentSkillV1>[0];
    step: string;
    verifier: string;
    category: string;
    prompt: string;
    read: (scope: WorkspaceScope) => Promise<{
        revision: number;
    }>;
    save: (scope: WorkspaceScope, revision: number, turn: AuthoringConversationTurn<S>, assertCommit?: (transaction: Transaction) => Promise<void>) => Promise<{
        revision: number;
    }>;
    parse: (value: unknown) => S;
}) {
    const locale = parseProductInstructionLocaleV1(input.locale === undefined ? 'zh-CN' : input.locale);
    const productText = (key: ProductProductionKey, params?: MessageParams) => productProductionText(locale, key, params);
    const prompt = port.prompt;
    const productId = port.productId;
    assertCurrentProductEntryV1(productId);
    const STEP = port.step, VERIFIER = port.verifier;
    const readDraft = port.read, saveConversation = port.save, parseSettings = port.parse;
    const question = input.question.trim();
    if (!question)
        throw new ProductProductionUiError(notice('direction54'));
    const initial = await readDraft(input.scope);
    const authority = input.authority;
    if (authority && initial.revision !== authority.expectedRevision) throw new ProjectCopyError('/source_b9b1bb89edcbfbb1bfe649ec', "方案已变化，请重新核对本轮问题。");
    const skill = getAgentSkillV1(port.skillId);
    const assembled = await assembleContext({
        projectId: input.scope.projectId,
        scope: input.scope,
        sourceKeys: [...skill.contextSourceKeys],
        inputBudgetMaxTokens: 20000,
        locale,
    });
    if (authority && assembled.overBudgetAfterTrim) throw new ProjectCopyError('/source_7e70b6ef12e3044607fb5d0e', "会谈超出上下文容量，请先归档会谈并缩短本轮问题。");
    const binding = createAgentSkillExecutionBindingV1(skill);
    const resolved = input.config
        ? resolveRequestConfig({ ...input.config }, {
            category: port.category,
            projectId: input.scope.projectId,
            contextOverflowPolicy: "reject",
        })
        : null;
    if (!input.runAI && !resolved)
        throw new ProductProductionUiError(notice('direction56'));
    const messages: ChatMessage[] = [
        {
            role: "system",
            content: prompt,
        },
        {
            role: "user",
            content: productText('direction57', { p0: assembled.text, p1: question }),
        },
    ];
    let snapshot = await createAgentRunV1({
        scope: input.scope,
        worldGroupId: null,
        contract: {
            version: 1,
            objective: question,
            failurePolicy: {
                onProtocolError: "fail",
                onVerificationFailure: "fail",
                onStaleInput: "pause-for-author",
            },
            workflowKind: "direct-generation",
            scope: { projectId: input.scope.projectId, worldGroupId: null },
            permissions: {
                contextSourceKeys: skill.contextSourceKeys,
                writeTargets: [],
            },
            runtimeBindingHash: await hashCanonicalValue({
                binding,
                revision: initial.revision,
                messages,
                model: resolved?.config.model ?? "test",
            }),
            executionBindings: [{ stepId: STEP, ...binding }],
            budget: {
                maxModelCalls: 1,
                maxToolCalls: 0,
                maxInputTokens: 24000,
                maxOutputTokens: 8000,
                maxAttemptsPerStep: 1,
            },
            acceptance: [
                {
                    id: `${STEP}.settings.valid`,
                    kind: "deterministic-check",
                    required: true,
                },
            ],
            verificationPlan: [
                {
                    id: `${STEP}.terminal`,
                    kind: "terminal",
                    verifier: VERIFIER,
                    criterionIds: [`${STEP}.settings.valid`],
                },
            ],
        },
    });
    const append = async (type: Parameters<typeof appendAgentRunEventV1>[0]["type"], payload: unknown) => {
        snapshot = await appendAgentRunEventV1({
            scope: input.scope,
            runId: snapshot.run.id,
            type,
            payload,
            expectedLastSequence: snapshot.projection.lastSequence,
        } as Parameters<typeof appendAgentRunEventV1>[0]);
    };
    const turn: AuthoringConversationTurn<S> = {
        id: crypto.randomUUID(),
        question,
        answer: "",
        settings: null,
        runId: snapshot.run.id,
        error: "",
        createdAt: Date.now(),
    };
    if (authority) await authority.onRunCreated(snapshot.run.id);
    const saved = await saveConversation(input.scope, initial.revision, turn, authority?.assertCommit);
    const dispatch = authority && resolved
        ? { beforeModelDispatch: () => authority.assertDispatch(resolved.config, saved.revision, snapshot.run.id) }
        : undefined;
    try {
        await append("step.scheduled", { stepId: STEP });
        await append("step.started", { stepId: STEP, attempt: 1 });
        const manifest = await createContextManifestFromAssemblyV1({
            runId: snapshot.run.id,
            stepId: STEP,
            attempt: 1,
            projectId: input.scope.projectId,
            worldGroupId: null,
            declaredSourceKeys: skill.contextSourceKeys,
            assembled,
            readerVersion: VERIFIER,
        });
        await append("context.assembled", {
            stepId: STEP,
            attempt: 1,
            manifestHash: manifest.manifestHash,
        });
        assertCurrentProductEntryV1(productId);
        await append("model.requested", {
            stepId: STEP,
            attempt: 1,
            bindingHash: await hashCanonicalValue(messages),
        });
        assertCurrentProductEntryV1(productId);
        const output = input.runAI
            ? await input.runAI(messages)
            : await chat(messages, input.config!, {
                category: port.category,
                projectId: input.scope.projectId,
                contextOverflowPolicy: "reject",
                ...(authority && { transportRetryPolicy: "none" as const }),
            }, input.signal, dispatch, undefined, resolved!);
        if (authority) snapshot = (await recordAgentRunArtifactV1({
            scope: input.scope, runId: snapshot.run.id, artifactKind: "raw-response", content: output,
            stepId: STEP, attempt: 1, expectedLastSequence: snapshot.projection.lastSequence,
        })).snapshot;
        await append("model.responded", {
            stepId: STEP,
            attempt: 1,
            outputHash: await hashCanonicalValue(output),
        });
        const parsed = JSON.parse(output);
        if (Object.keys(parsed).some((key) => !["answer", "settings"].includes(key)) ||
            typeof parsed.answer !== "string" ||
            !parsed.answer.trim())
            throw new ProductProductionUiError(notice('direction58'));
        const candidate = {
            ...turn,
            answer: parsed.answer,
            settings: parseSettings(parsed.settings),
        };
        const hash = await hashCanonicalValue(candidate);
        await append("candidate.persisted", {
            stepId: STEP,
            attempt: 1,
            candidateHash: hash,
            requiresConfirmation: false,
        });
        snapshot = (await createAgentRunCheckpointV1({
            scope: input.scope,
            runId: snapshot.run.id,
            resumePayload: candidate,
            expectedLastSequence: snapshot.projection.lastSequence,
        })).snapshot;
        await append("step.succeeded", {
            stepId: STEP,
            attempt: 1,
            outputHash: hash,
        });
        await append("verification.started", { verifierSetVersion: VERIFIER });
        const receipt = await createVerificationReceiptV1({
            version: 1,
            runId: snapshot.run.id,
            generation: snapshot.projection.generation,
            contractHash: snapshot.run.contractHash,
            contextManifestHashes: [manifest.manifestHash],
            candidateHashes: [hash],
            adoptionEventIds: [],
            postStateHash: hash,
            verifierSetVersion: VERIFIER,
            criteria: [
                {
                    id: `${STEP}.settings.valid`,
                    status: "passed",
                    evidenceRefs: [`candidate:${hash}`],
                },
            ],
            acceptedAt: Date.now(),
        });
        await append("verification.accepted", { receiptHash: receipt.receiptHash });
        await saveConversation(input.scope, saved.revision, candidate, authority?.assertCommit);
        return candidate;
    }
    catch (cause) {
        const error = cause instanceof Error ? cause.message : String(cause);
        if (snapshot.projection.steps[STEP]?.status === "running") {
            await append("step.failed", {
                stepId: STEP,
                attempt: 1,
                code: `${STEP}.failed`,
                retryable: false,
                category: "protocol",
                action: "fail",
            });
            await append("run.failed", {
                code: `${STEP}.failed`,
                retryable: false,
            });
        }
        await saveConversation(input.scope, saved.revision, {
            ...turn,
            error,
        }, authority?.assertCommit).catch(() => { });
        throw cause;
    }
}
