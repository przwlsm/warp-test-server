// PinPad (header "PinPad", HeaderValueConstant.cs:18). Routed: InputData, CancelPinPad, EnterPin, CancelEnterPin, ...
// (BS PinPadService.cs:106-170). NOT routed: InputPIN (connector enterPIN - flowKit bridge/commands.ts:12).
"use strict";

const { base, wrap } = require("../lib/envelope");
const { delay, readJson } = require("../lib/runtime");

const D = "PinPad";
const plain = (name, opts) => wrap(D, base(name, opts)); // SendDeviceBaseResponseAsync
/**
 * PinPadResponse (Dtos/Responses/PinPadResponse.cs:10-48): PressedKey, InputData. Its ToJson never copies the error
 * arguments, so these frames always carry the success error fields (and the default TechnicalMessage).
 */
const keyFrame = (name, pressedKey) => wrap(D, { ...base(name), PressedKey: pressedKey, InputData: null });

const handlers = {
  // EnterPin: EnterPinStarted (HandleOnGetPinBlockStartedAsync :2207-2232), SecureKeyPressed per digit
  // (HandleOnSecureKeyPressedAsync :2529-2580, PressedKey = the SDK key name), EnterPinCompleted when the PIN block
  // arrives (HandleOnGotPinBlockAsync :2235-2282). PIN digits and timing: fixtures/pinPad.json (UNVERIFIED).
  EnterPin(ctx) {
    const f = readJson("fixtures/pinPad.json");
    let t = delay("pinStarted");
    ctx.later(t, () => ctx.send(plain("EnterPinStarted")));
    for (let i = 0; i < f.pinLength; i++) ctx.later((t += delay("pinKey")), () => ctx.send(keyFrame("SecureKeyPressed", f.secureKey)));
    ctx.later((t += delay("pinCompleted")), () => ctx.send(plain("EnterPinCompleted")));
  },

  // CancelEnterPin (:1480-1520): the command itself answers ONLY when the cancel fails (:1502-1511). A successful cancel
  // publishes nothing here; what the vendor then reports for the aborted PIN entry is UNVERIFIED (Atec has no
  // GetPinBlockCanceled callback - flowKit bridge/commands.ts:146). The mock stops the PIN key events and sends nothing.
  CancelEnterPin(ctx) {
    ctx.cancelAll();
    ctx.log("CancelEnterPin: success publishes nothing (PinPadService.cs:1502-1511)");
  },

  // CancelPinPad: CancelPinPadCompleted always (:1545-1556)
  CancelPinPad(ctx) {
    ctx.cancelAll();
    ctx.later(delay("pinCancel"), () => ctx.send(plain("CancelPinPadCompleted")));
  },

  // InputData (:108-113 -> HandlePinPadRequestAsync :1213-1254): publishes nothing itself. Each key press ->
  // HandleOnKeyPressedAsync (:2284-2360) publishes KeyPressed {PressedKey: BxPinPadKey name} only when the key is in the
  // request's activeKeys (comma list; "NUMBERS" = any digit). The keys "pressed" come from fixtures/pinPad.json.
  InputData(ctx, p) {
    const f = readJson("fixtures/pinPad.json");
    const active = String(p.activeKeys ?? p.ActiveKeys ?? "")
      .split(",")
      .map((k) => k.trim().toUpperCase())
      .filter(Boolean);
    let t = 0;
    for (const key of f.inputDataKeys) {
      t += delay("inputDataKey");
      const isNumber = /^KEY_[0-9]$/.test(key);
      if (active.includes(key.toUpperCase()) || (active.includes("NUMBERS") && isNumber)) ctx.later(t, () => ctx.send(keyFrame("KeyPressed", key)));
      else ctx.log(`InputData: ${key} not in activeKeys [${active.join(",")}] - ignored, as the agent does`);
    }
  },
};

module.exports = { device: D, handlers };
