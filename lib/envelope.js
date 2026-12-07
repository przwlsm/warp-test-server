// Frames exactly as the BridgeX agent serializes them (System.Text.Json, default options: property names as declared
// in C#, nulls written, enums as numbers unless a converter says otherwise).
//
//   BaseResponse          BridgeXAgent.Shared/Application/Dtos/Responses/BaseResponse.cs:7-13
//                         Name, Type, Detail, ErrorCode, ErrorTitle, ErrorDescription, TechnicalMessage
//                         (success defaults from Common/Constants/CommonErrorCodeConstant.cs:7-10)
//   WebSocketResponse<T>  Application/Dtos/Responses/WebSocketResponse.cs:5-6  { Device, ResponseData }
//   Transport             WebSocket outbound sends the published string as-is
//                         (Infrastructure/Repositories/WebSocketOutboundPublisherRepository.cs:24-31)
//
// NOTE: the shipped BridgeXAgent/appsettings.json uses Transport "Grpc" (inbound + outbound). On gRPC the publisher
// re-wraps every frame as protobuf {Device or "Unknown", ResponseData: raw json} (GrpcOutboundPublisherRepository.cs:
// 175-226). This mock is a WebSocket server, so it reproduces the WebSocket transport.
"use strict";

const { codes } = require("./codes.json");

const SUCCESS = codes["0000"]; // CommonErrorCodeConstant.Success

/** The meta (Detail + error fields) BuildResponseMeta returns for a code (lib/codes.json, copied from BridgeX). */
function meta(code) {
  if (!code || code === "0000") {
    return {
      Detail: "OK", // ResponseStatusConstant.Ok
      ErrorCode: SUCCESS.ErrorCode,
      ErrorTitle: SUCCESS.ErrorTitle,
      ErrorDescription: SUCCESS.ErrorDescription,
      TechnicalMessage: SUCCESS.TechnicalMessage,
    };
  }
  const c = codes[code];
  if (!c) throw new Error(`mock: unknown BridgeX code ${code} (not in lib/codes.json)`);
  return {
    Detail: c.detail || "ERROR",
    ErrorCode: c.ErrorCode,
    ErrorTitle: c.ErrorTitle,
    ErrorDescription: c.ErrorDescription,
    TechnicalMessage: c.TechnicalMessage,
  };
}

/**
 * BaseResponse body. `detail` overrides the meta's Detail where the agent passes its own (e.g. "SHUTTER_OPEN",
 * "TIMEOUT", "CANCELLED") while keeping the meta's error fields - the same as the services' Send*Async calls.
 */
function base(name, { code, detail, type } = {}) {
  const m = meta(code);
  return {
    Name: name,
    Type: type === undefined ? name : type,
    Detail: detail === undefined ? m.Detail : detail,
    ErrorCode: m.ErrorCode,
    ErrorTitle: m.ErrorTitle,
    ErrorDescription: m.ErrorDescription,
    TechnicalMessage: m.TechnicalMessage,
  };
}

/** { Device, ResponseData } (WebSocketResponse<T>). */
function wrap(device, responseData) {
  return { Device: device, ResponseData: responseData };
}

module.exports = { meta, base, wrap, SUCCESS };
