import { serviceMessageFields } from '../../i18n/service-message'
import { ProjectCopyText as ServiceText } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import {
  AuthoritativeOnlineRoomV1,
  OnlineRoomAuthorityError,
  type OnlineRoomCommandV1,
  type OnlineRoomManagementReviewV1,
  type OnlineRoomReviewedInviteSignerV1,
  type OnlineRoomSeatSetupModeV1,
  type OnlineRoomSeatSetupRequestV1,
} from "./room-authority";
import type { OnlineRoomRealtimeCoordinatorV1 } from "./realtime-hub";

export interface OnlineRoomGatewayRequestV1 {
  method: string;
  path: string;
  contentType: string;
  body: unknown;
  signal?: AbortSignal;
}

export interface OnlineRoomGatewayResponseV1 {
  status: number;
  headers: Record<string, string>;
  body: unknown;
}

export interface OnlineRoomGatewayAuditV1 {
  path: string;
  roomId: string | null;
  memberId: string | null;
  requestId: string | null;
  outcome: "accepted" | "rejected";
  code: string;
  status: number;
  latencyMs: number;
}

export interface OnlineRoomAuthorityRegistryV1 {
  load(roomId: string): Promise<AuthoritativeOnlineRoomV1 | null>;
  signReviewedInvite?: OnlineRoomReviewedInviteSignerV1;
  /** Deployment boundary: validates identity/entitlement before provisioning. */
  create?(input: {
    requestId: string;
    roomId: string;
    releaseHash: string;
    selectedCharacterKeys: string[];
    creatorAccessToken: string;
    gmDisplayName: string;
    setupProof?: string;
  }): Promise<{
    room: AuthoritativeOnlineRoomV1;
    gm: Awaited<ReturnType<typeof AuthoritativeOnlineRoomV1.create>>["gm"];
  }>;
  joinAuthenticated?(input: {
    requestId: string;
    roomId: string;
    inviteId: string;
    inviteToken: string;
    memberAccessToken: string;
    displayName: string;
    setupProof?: string;
  }): Promise<{
    room: AuthoritativeOnlineRoomV1;
    member: Awaited<ReturnType<AuthoritativeOnlineRoomV1["join"]>>;
  }>;
  resumeAuthenticated?(input: {
    roomId: string;
    memberAccessToken: string;
    seatSetup?: OnlineRoomSeatSetupRequestV1;
  }): Promise<{
    room: AuthoritativeOnlineRoomV1;
    member: Awaited<
      ReturnType<AuthoritativeOnlineRoomV1["resumeMemberByPrincipal"]>
    >;
  }>;
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function exactKeys(
  value: Record<string, unknown>,
  expected: string[],
): boolean {
  const actual = Object.keys(value);
  return (
    actual.length === expected.length &&
    actual.every((key) => expected.includes(key))
  );
}

function protocolError(message: string | SfProjectCopyFragment) {
  return new OnlineRoomAuthorityError("protocol", message);
}

function isReviewedRequestId(value: unknown): value is string {
  return typeof value === 'string' && /^mcp\.[0-9a-f-]{36}$/.test(value);
}

function readSeatSetup(body: Record<string, unknown>, mode?: OnlineRoomSeatSetupModeV1): OnlineRoomSeatSetupRequestV1 | undefined {
  if (body.setupProof === undefined) return undefined;
  const { requestId, setupProof } = body;
  if (typeof requestId !== 'string' || !/^(create|join|resume)\.[a-f0-9-]{36}$/.test(requestId) ||
    (mode && !requestId.startsWith(mode + '.')) || typeof setupProof !== 'string' || !/^[a-f0-9]{64}$/.test(setupProof)) {
    throw protocolError(new SfProjectCopyText('/source_ce424654cae12f3afe5f0720', '房间连接审核凭据不符合协议'));
  }
  return { requestId, proof: setupProof };
}

function readManagementReview(body: Record<string, unknown>): OnlineRoomManagementReviewV1 | undefined {
  if (body.review === undefined) return undefined;
  const value = record(body.review);
  if (!value || !exactKeys(value, ["expectedSequence", "requestId"]) ||
    typeof value.expectedSequence !== "number" || !Number.isSafeInteger(value.expectedSequence) || value.expectedSequence < 0 ||
    !isReviewedRequestId(value.requestId)) {
    throw protocolError(new SfProjectCopyText('/source_9c3d2c3673f39d022a62c04f', "房间审核凭据不符合协议"));
  }
  return { expectedSequence: value.expectedSequence, requestId: value.requestId };
}

function roomIdFrom(value: Record<string, unknown>): string {
  if (
    typeof value.roomId !== "string" ||
    !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(value.roomId)
  ) {
    throw protocolError(new SfProjectCopyText("/source_57383c22cc3a8586413227bc","roomId 无效"));
  }
  return value.roomId;
}

function memberCredentials(value: Record<string, unknown>): {
  roomId: string;
  memberId: string;
  authToken: string;
} {
  const roomId = roomIdFrom(value);
  if (
    typeof value.memberId !== "string" ||
    !value.memberId.trim() ||
    value.memberId.length > 200
  ) {
    throw protocolError(new SfProjectCopyText("/source_7e3621f90522a745c8dedb09","memberId 无效"));
  }
  if (
    typeof value.authToken !== "string" ||
    !value.authToken.trim() ||
    value.authToken.length > 500
  ) {
    throw protocolError(new SfProjectCopyText("/source_bda411e48bb43e9d455fa472","authToken 无效"));
  }
  return { roomId, memberId: value.memberId, authToken: value.authToken };
}

function statusFor(code: string): number {
  if (code === "unauthorized") return 401;
  if (["forbidden", "actor_spoof"].includes(code)) return 403;
  if (code === "room_not_found") return 404;
  if (
    [
      "stale_cursor",
      "request_conflict",
      "seat_taken",
      "release_spoof",
      "release_mismatch",
      "room_mismatch",
      "persistence_conflict",
      "domain_rejected",
      "transfer_invalid",
      "transfer_conflict",
    ].includes(code)
  )
    return 409;
  if (code === "rate_limited") return 429;
  if (code === "request_aborted") return 408;
  if (["service_unavailable", "domain_configuration"].includes(code))
    return 503;
  if (
    [
      "protocol",
      "protocol_version",
      "domain_protocol",
      "payload_too_large",
      "cursor_invalid",
    ].includes(code)
  )
    return 422;
  return 400;
}

function response(status: number, body: unknown): OnlineRoomGatewayResponseV1 {
  return {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
    body,
  };
}

/**
 * Framework-neutral server gateway. A deployment adapter may translate an
 * HTTP request to this contract, but authentication tokens and command
 * payloads never enter the audit record produced here.
 */
export function createOnlineRoomGatewayV1(input: {
  rooms: OnlineRoomAuthorityRegistryV1;
  realtime?: OnlineRoomRealtimeCoordinatorV1;
  audit?: (entry: OnlineRoomGatewayAuditV1) => void | Promise<void>;
  now?: () => number;
}) {
  const now = input.now ?? (() => Date.now());
  const signReviewedInvite = input.rooms.signReviewedInvite?.bind(input.rooms);
  return async (
    request: OnlineRoomGatewayRequestV1,
  ): Promise<OnlineRoomGatewayResponseV1> => {
    const startedAt = now();
    let roomId: string | null = null;
    let memberId: string | null = null;
    let requestId: string | null = null;
    let result: OnlineRoomGatewayResponseV1 = response(500, {
      code: "internal_error",
      ...serviceMessageFields(new ServiceText('/source_0e83072981efb229070261df', "在线房间服务未产生响应")),
    });
    let code = "ok";
    try {
      if (request.method.toUpperCase() !== "POST") {
        result = response(405, {
          code: "method_not_allowed",
          ...serviceMessageFields(new ServiceText('/source_52c8035b6ed725350876beca', "只支持 POST")),
        });
        code = "method_not_allowed";
      } else if (!/^application\/json(?:\s*;|$)/i.test(request.contentType)) {
        result = response(415, {
          code: "unsupported_media_type",
          ...serviceMessageFields(new ServiceText('/source_75b5744332c6932a6c62cef5', "请求必须使用 application/json")),
        });
        code = "unsupported_media_type";
      } else {
        const encoded = JSON.stringify(request.body);
        if (encoded === undefined || encoded.length > 96_000) {
          throw new OnlineRoomAuthorityError(
            "payload_too_large",
            new SfForwardedCopy("/source_dcd8e111d813d3e06ef2382d","请求体超过 96KB"),
          );
        }
        const body = record(request.body);
        if (!body) throw protocolError(new SfProjectCopyText("/source_7e50a9c4f7dcfd7172779c08","请求体必须是对象"));
        roomId = typeof body.roomId === "string" ? body.roomId : null;
        memberId = typeof body.memberId === "string" ? body.memberId : null;
        requestId = typeof body.requestId === "string" ? body.requestId : null;
        const resolvedRoomId = roomIdFrom(body);
        let managementReview: OnlineRoomManagementReviewV1 | undefined;
        let seatSetup: OnlineRoomSeatSetupRequestV1 | undefined;
        if (request.path === "/v1/rooms") {
          seatSetup = readSeatSetup(body, 'create');
          if (
            !exactKeys(body, [
              "protocolVersion",
              "requestId",
              "roomId",
              "releaseHash",
              "selectedCharacterKeys",
              "creatorAccessToken",
              "gmDisplayName",
              ...(seatSetup ? ['setupProof'] : []),
            ]) ||
            body.protocolVersion !== 1 ||
            typeof body.requestId !== "string" ||
            typeof body.releaseHash !== "string" ||
            !/^[0-9a-f]{64}$/.test(body.releaseHash) ||
            !Array.isArray(body.selectedCharacterKeys) ||
            body.selectedCharacterKeys.length < 1 ||
            body.selectedCharacterKeys.length > 20 ||
            body.selectedCharacterKeys.some(
              (value) =>
                typeof value !== "string" ||
                !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(value),
            ) ||
            new Set(body.selectedCharacterKeys).size !==
              body.selectedCharacterKeys.length ||
            typeof body.creatorAccessToken !== "string" ||
            !body.creatorAccessToken.trim() ||
            body.creatorAccessToken.length > 2_000 ||
            typeof body.gmDisplayName !== "string" ||
            !body.gmDisplayName.trim() ||
            body.gmDisplayName.length > 100
          ) {
            throw protocolError(new SfProjectCopyText("/source_7401b480e1932c9658d1b6f0","创建房间请求字段不符合协议"));
          }
        } else if (request.path === "/v1/rooms/invites") {
          managementReview = readManagementReview(body);
          if (
            !exactKeys(body, [
              "protocolVersion",
              "roomId",
              "gmMemberId",
              "gmAuthToken",
              "role",
              "actorKey",
              "expiresAt",
              "maximumUses",
              ...(managementReview ? ["review"] : []),
            ]) ||
            body.protocolVersion !== 1 ||
            typeof body.gmMemberId !== "string" ||
            typeof body.gmAuthToken !== "string" ||
            !["player", "spectator"].includes(String(body.role)) ||
            (body.actorKey != null && typeof body.actorKey !== "string") ||
            !Number.isInteger(body.expiresAt) ||
            !Number.isInteger(body.maximumUses)
          ) {
            throw protocolError(new SfProjectCopyText("/source_c68c8901529978a1c675533e","房间邀请请求字段不符合协议"));
          }
          memberId = body.gmMemberId;
        } else if (request.path === '/v1/rooms/invites/receipt') {
          if (!exactKeys(body, ['protocolVersion', 'roomId', 'memberId', 'authToken', 'requestId']) ||
            body.protocolVersion !== 1 || !isReviewedRequestId(body.requestId)) throw protocolError(new SfProjectCopyText('/source_c30c2df867b14986bf7b3fb2', '邀请回执查询字段不符合协议'));
          memberCredentials(body);
        } else if (request.path === "/v1/rooms/join") {
          if (
            !exactKeys(body, [
              "protocolVersion",
              "roomId",
              "inviteId",
              "inviteToken",
              "displayName",
            ]) ||
            body.protocolVersion !== 1 ||
            typeof body.inviteId !== "string" ||
            typeof body.inviteToken !== "string" ||
            typeof body.displayName !== "string" ||
            !body.displayName.trim() ||
            body.displayName.length > 100
          ) {
            throw protocolError(new SfProjectCopyText("/source_f5d27060d21ba18ce2c050b7","加入房间请求字段不符合协议"));
          }
        } else if (request.path === "/v1/rooms/join-account") {
          seatSetup = readSeatSetup(body, 'join');
          if (
            !exactKeys(body, [
              "protocolVersion",
              "requestId",
              "roomId",
              "inviteId",
              "inviteToken",
              "memberAccessToken",
              "displayName",
              ...(seatSetup ? ['setupProof'] : []),
            ]) ||
            body.protocolVersion !== 1 ||
            typeof body.requestId !== "string" ||
            typeof body.inviteId !== "string" ||
            typeof body.inviteToken !== "string" ||
            typeof body.memberAccessToken !== "string" ||
            !body.memberAccessToken.trim() ||
            body.memberAccessToken.length > 2_000 ||
            typeof body.displayName !== "string" ||
            !body.displayName.trim() ||
            body.displayName.length > 100
          ) {
            throw protocolError(new SfProjectCopyText("/source_4f5525259ecff3e77858ff76","账号加入房间请求字段不符合协议"));
          }
        } else if (request.path === "/v1/rooms/session") {
          seatSetup = readSeatSetup(body, 'resume');
          if (
            !exactKeys(body, [
              "protocolVersion",
              "roomId",
              "memberAccessToken",
              ...(seatSetup ? ['requestId', 'setupProof'] : []),
            ]) ||
            body.protocolVersion !== 1 ||
            typeof body.memberAccessToken !== "string" ||
            !body.memberAccessToken.trim() ||
            body.memberAccessToken.length > 2_000
          ) {
            throw protocolError(new SfProjectCopyText("/source_c6a1b8cbb378804aa74af58c","账号恢复房间请求字段不符合协议"));
          }
        } else if (request.path === '/v1/rooms/session/receipt') {
          seatSetup = readSeatSetup(body);
          if (!exactKeys(body, ['protocolVersion', 'roomId', 'memberId', 'authToken', 'requestId', 'setupProof']) ||
            body.protocolVersion !== 1 || !seatSetup) throw protocolError(new SfProjectCopyText('/source_b9c58a426cca817a5b090001', '房间连接回执查询字段不符合协议'));
          memberCredentials(body);
        } else if (request.path === '/v1/rooms/commands/receipt') {
          if (!exactKeys(body, ['protocolVersion', 'roomId', 'memberId', 'authToken', 'requestId']) ||
            body.protocolVersion !== 1 || !isReviewedRequestId(body.requestId)) throw protocolError(new SfProjectCopyText('/source_6d1fa9024c09696cfcebe968', '房间命令回执查询字段不符合协议'));
          memberCredentials(body);
        } else if (request.path === "/v1/rooms/commands") {
          if (
            !exactKeys(body, [
              "protocolVersion",
              "roomId",
              "releaseHash",
              "requestId",
              "memberId",
              "authToken",
              "expectedSequence",
              "kind",
              "actorKey",
              "payload",
            ]) ||
            body.protocolVersion !== 1
          )
            throw protocolError(new SfProjectCopyText("/source_dea7a09b9094aa2e58e965c2","命令请求字段不符合协议"));
        } else if (request.path === "/v1/rooms/reconnect") {
          if (
            !exactKeys(body, [
              "protocolVersion",
              "roomId",
              "memberId",
              "authToken",
              "afterSequence",
            ]) ||
            body.protocolVersion !== 1 ||
            !Number.isInteger(body.afterSequence)
          ) {
            throw protocolError(new SfProjectCopyText("/source_107766244f7a98bdfda454ba","重连请求字段不符合协议"));
          }
          memberCredentials(body);
        } else if (request.path === "/v1/rooms/wait") {
          if (
            !exactKeys(body, [
              "protocolVersion",
              "roomId",
              "memberId",
              "authToken",
              "afterSequence",
              "timeoutMs",
            ]) ||
            body.protocolVersion !== 1 ||
            !Number.isInteger(body.afterSequence) ||
            Number(body.afterSequence) < 0 ||
            !Number.isInteger(body.timeoutMs)
          ) {
            throw protocolError(new SfProjectCopyText("/source_55505530ca257d2eb38038fa","实时等待请求字段不符合协议"));
          }
          memberCredentials(body);
        } else if (request.path === "/v1/rooms/disconnect") {
          if (
            !exactKeys(body, [
              "protocolVersion",
              "roomId",
              "memberId",
              "authToken",
            ]) ||
            body.protocolVersion !== 1
          ) {
            throw protocolError(new SfProjectCopyText("/source_ea4c3c741621b879def1d0ac","断线请求字段不符合协议"));
          }
          memberCredentials(body);
        } else if (request.path === "/v1/rooms/members") {
          if (
            !exactKeys(body, [
              "protocolVersion",
              "roomId",
              "memberId",
              "authToken",
              ...(body.includePlayerCharacterKeys === true ? ["includePlayerCharacterKeys"] : []),
            ]) ||
            body.protocolVersion !== 1
          ) {
            throw protocolError(new SfProjectCopyText("/source_ad04f572374fe2463ba576e3","成员列表请求字段不符合协议"));
          }
          memberCredentials(body);
        } else if (request.path === "/v1/rooms/gm-transfer") {
          managementReview = readManagementReview(body);
          if (
            !exactKeys(body, [
              "protocolVersion",
              "roomId",
              "gmMemberId",
              "gmAuthToken",
              "targetMemberId",
              "expiresAt",
              ...(managementReview ? ["review"] : []),
            ]) ||
            body.protocolVersion !== 1 ||
            typeof body.gmMemberId !== "string" ||
            typeof body.gmAuthToken !== "string" ||
            typeof body.targetMemberId !== "string" ||
            !Number.isInteger(body.expiresAt)
          ) {
            throw protocolError(new SfProjectCopyText("/source_3bf2210266b40c9890289ffb","主持移交请求字段不符合协议"));
          }
          memberId = body.gmMemberId;
        } else if (request.path === "/v1/rooms/gm-transfer/accept") {
          managementReview = readManagementReview(body);
          if (
            !exactKeys(body, [
              "protocolVersion",
              "roomId",
              "memberId",
              "authToken",
              "transferId",
              ...(managementReview ? ["review"] : []),
            ]) ||
            body.protocolVersion !== 1 ||
            typeof body.transferId !== "string"
          ) {
            throw protocolError(new SfProjectCopyText("/source_813521a05df2f685907a9203","主持移交确认请求字段不符合协议"));
          }
          memberCredentials(body);
        } else if (request.path === "/v1/rooms/gm-transfer/cancel") {
          managementReview = readManagementReview(body);
          if (
            !exactKeys(body, [
              "protocolVersion",
              "roomId",
              "gmMemberId",
              "gmAuthToken",
              "transferId",
              ...(managementReview ? ["review"] : []),
            ]) ||
            body.protocolVersion !== 1 ||
            typeof body.gmMemberId !== "string" ||
            typeof body.gmAuthToken !== "string" ||
            typeof body.transferId !== "string"
          ) {
            throw protocolError(new SfProjectCopyText("/source_b3883d941f9366acbf67b325","主持移交取消请求字段不符合协议"));
          }
          memberId = body.gmMemberId;
        } else {
          result = response(404, {
            code: "endpoint_not_found",
            ...serviceMessageFields(new ServiceText('/source_6c7efedbaed5b46e69a2d02a', "在线房间端点不存在")),
          });
          code = "endpoint_not_found";
        }
        if (code === "endpoint_not_found") {
          // Unknown routes are closed before registry access.
        } else {
          if (request.path === "/v1/rooms") {
            if (!input.rooms.create)
              throw new OnlineRoomAuthorityError(
                "service_unavailable",
                new SfForwardedCopy("/source_030c08ba627487330db01ea0","当前部署未配置房间创建服务"),
              );
            const created = await input.rooms.create({
              requestId: String(body.requestId),
              roomId: resolvedRoomId,
              releaseHash: String(body.releaseHash),
              creatorAccessToken: String(body.creatorAccessToken),
              selectedCharacterKeys: structuredClone(
                body.selectedCharacterKeys as string[],
              ),
              gmDisplayName: String(body.gmDisplayName).trim(),
              ...(seatSetup ? { setupProof: seatSetup.proof } : {}),
            });
            result = response(201, {
              roomId: created.room.roomId,
              releaseHash: created.room.releaseHash,
              member: created.gm.member,
              authToken: created.gm.authToken,
              cursor: 0,
            });
          } else if (request.path === "/v1/rooms/join-account") {
            if (!input.rooms.joinAuthenticated) {
              throw new OnlineRoomAuthorityError(
                "service_unavailable",
                new SfForwardedCopy("/source_6f671b2b849dfe91260e54c8","当前部署未配置账号席位服务"),
              );
            }
            const joined = await input.rooms.joinAuthenticated({
              requestId: String(body.requestId),
              roomId: resolvedRoomId,
              inviteId: String(body.inviteId),
              inviteToken: String(body.inviteToken),
              memberAccessToken: String(body.memberAccessToken),
              displayName: String(body.displayName).trim(),
              ...(seatSetup ? { setupProof: seatSetup.proof } : {}),
            });
            result = response(200, {
              roomId: joined.room.roomId,
              releaseHash: joined.room.releaseHash,
              ...joined.member,
            });
          } else if (request.path === "/v1/rooms/session") {
            if (!input.rooms.resumeAuthenticated) {
              throw new OnlineRoomAuthorityError(
                "service_unavailable",
                new SfForwardedCopy("/source_c1a9116e0e208ad17734029a","当前部署未配置账号席位恢复服务"),
              );
            }
            const resumed = await input.rooms.resumeAuthenticated({
              roomId: resolvedRoomId,
              memberAccessToken: String(body.memberAccessToken),
              ...(seatSetup ? { seatSetup } : {}),
            });
            result = response(200, {
              roomId: resumed.room.roomId,
              releaseHash: resumed.room.releaseHash,
              ...resumed.member,
            });
          } else {
            const room = await input.rooms.load(resolvedRoomId);
            if (!room)
              throw new OnlineRoomAuthorityError(
                "room_not_found",
                new SfForwardedCopy("/source_102c568095aed73b0ba1b83e","在线房间不存在"),
              );
            if (managementReview) requestId = managementReview.requestId;
            if (request.path === "/v1/rooms/invites") {
              result = response(
                200,
                await room.issueInvite({
                  gmMemberId: String(body.gmMemberId),
                  gmAuthToken: String(body.gmAuthToken),
                  role: body.role as "player" | "spectator",
                  actorKey:
                    body.actorKey == null ? null : String(body.actorKey),
                  expiresAt: Number(body.expiresAt),
                  maximumUses: Number(body.maximumUses),
                  review: managementReview,
                  signReviewedInvite,
                }),
              );
            } else if (request.path === '/v1/rooms/invites/receipt') {
              const credentials = memberCredentials(body);
              const receipt = await room.readReviewedInvite({ gmMemberId: credentials.memberId,
                gmAuthToken: credentials.authToken, requestId: String(body.requestId), signReviewedInvite });
              result = response(200, { receipt });
            } else if (request.path === "/v1/rooms/join") {
              const joined = await room.join({
                inviteId: String(body.inviteId),
                inviteToken: String(body.inviteToken),
                displayName: String(body.displayName),
              });
              result = response(200, {
                roomId: room.roomId,
                releaseHash: room.releaseHash,
                ...joined,
              });
            } else if (request.path === '/v1/rooms/session/receipt' && seatSetup) {
              const credentials = memberCredentials(body);
              const receipt = await room.readSeatSetupEvidence({ memberId: credentials.memberId, authToken: credentials.authToken, ...seatSetup });
              result = response(200, { receipt });
            } else if (request.path === '/v1/rooms/commands/receipt') {
              const credentials = memberCredentials(body);
              const receipt = await room.readCommandEvidence({ memberId: credentials.memberId, authToken: credentials.authToken,
                requestId: String(body.requestId) });
              result = response(200, { receipt });
            } else if (request.path === "/v1/rooms/commands") {
              const receipt = await room.submit(
                body as unknown as OnlineRoomCommandV1,
              );
              await input.realtime?.notify(
                resolvedRoomId,
                receipt.acceptedSequence,
              );
              result = response(200, receipt);
            } else if (request.path === "/v1/rooms/reconnect") {
              const credentials = memberCredentials(body);
              result = response(
                200,
                await room.reconnect({
                  memberId: credentials.memberId,
                  authToken: credentials.authToken,
                  afterSequence: Number(body.afterSequence),
                }),
              );
            } else if (request.path === "/v1/rooms/wait") {
              if (!input.realtime) {
                throw new OnlineRoomAuthorityError(
                  "service_unavailable",
                  new SfForwardedCopy("/source_1b0909339476e3d2d0d48f59","当前部署未配置实时房间服务"),
                );
              }
              const credentials = memberCredentials(body);
              result = response(
                200,
                await input.realtime.waitForAdvance({
                  room,
                  memberId: credentials.memberId,
                  authToken: credentials.authToken,
                  afterSequence: Number(body.afterSequence),
                  timeoutMs: Number(body.timeoutMs),
                  signal: request.signal,
                }),
              );
            } else if (request.path === "/v1/rooms/disconnect") {
              const credentials = memberCredentials(body);
              await room.disconnect(
                credentials.memberId,
                credentials.authToken,
              );
              result = response(200, { disconnected: true });
            } else if (request.path === "/v1/rooms/members") {
              const credentials = memberCredentials(body);
              result = response(200, body.includePlayerCharacterKeys === true
                ? await room.readRosterForGm(credentials.memberId, credentials.authToken)
                : { members: await room.listMembersForGm(
                  credentials.memberId,
                  credentials.authToken,
                ) });
            } else if (request.path === "/v1/rooms/gm-transfer") {
              const transfer = await room.proposeGmTransfer({
                gmMemberId: String(body.gmMemberId),
                gmAuthToken: String(body.gmAuthToken),
                targetMemberId: String(body.targetMemberId),
                expiresAt: Number(body.expiresAt),
                review: managementReview,
              });
              await input.realtime?.notify(
                resolvedRoomId,
                transfer.acceptedSequence,
              );
              result = response(200, transfer);
            } else if (request.path === "/v1/rooms/gm-transfer/accept") {
              const credentials = memberCredentials(body);
              const transfer = await room.acceptGmTransfer({
                memberId: credentials.memberId,
                authToken: credentials.authToken,
                transferId: String(body.transferId),
                review: managementReview,
              });
              await input.realtime?.notify(
                resolvedRoomId,
                transfer.acceptedSequence,
              );
              result = response(200, transfer);
            } else if (request.path === "/v1/rooms/gm-transfer/cancel") {
              const transfer = await room.cancelGmTransfer({
                gmMemberId: String(body.gmMemberId),
                gmAuthToken: String(body.gmAuthToken),
                transferId: String(body.transferId),
                review: managementReview,
              });
              await input.realtime?.notify(
                resolvedRoomId,
                transfer.acceptedSequence,
              );
              result = response(200, transfer);
            }
          }
        }
      }
    } catch (error) {
      if (error instanceof OnlineRoomAuthorityError) {
        code = error.code;
        result = response(statusFor(error.code), {
          code: error.code,
          ...serviceMessageFields(error.diagnostic, error.message.replace(/^\[online-room:[^\]]+\]\s*/, "")),
        });
      } else {
        code = "internal_error";
        result = response(500, { code, ...serviceMessageFields(new ServiceText('/source_ba985216fa1096efcc770d68', "在线房间服务发生内部错误")) });
      }
    }
    await input.audit?.({
      path: request.path,
      roomId,
      memberId,
      requestId,
      outcome: result.status < 400 ? "accepted" : "rejected",
      code,
      status: result.status,
      latencyMs: Math.max(0, now() - startedAt),
    });
    return result;
  };
}
