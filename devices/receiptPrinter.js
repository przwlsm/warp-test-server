// ReceiptPrinter (header "ReceiptPrinter", HeaderValueConstant.cs:11). Routed: InitialiseDevice, ResetDevice,
// PrintWithEject, GetReceiptPrinterStatus, UpdateReceiptPrinterPaperType, GetReceiptPrinterPaperType, Reset
// (BS ReceiptPrinterService.cs:100-139). NOT routed: PrintReceipt / EjectMedia / PrintWithReceipt / EjectReceipt /
// Reset_ReceiptPrinter (flowKit bridge/commands.ts:12) - the old mock answered them (LENIENT=1 keeps that).
"use strict";

const { base, wrap } = require("../lib/envelope");
const { outcome, delay, readJson } = require("../lib/runtime");

const D = "ReceiptPrinter";
const plain = (name, opts) => wrap(D, base(name, opts));

const handlers = {
  // PrintWithEject: print then cut; the cut answers CutCompleted (device HandleOnCutAsync :2515-2565 on success, the
  // command's finally on a failure :545-565). A FAILED (RP_5200) result is reported as SUCCESS (:555-557). One frame per
  // command. The old mock's CommandReadyCompleted / EjectMediaCompleted are not sent by the agent for this command.
  PrintWithEject(ctx) {
    const result = outcome("printer.print");
    ctx.later(delay("print"), () => ctx.send(plain("CutCompleted", result === "paperOut" ? { code: "RP_5401" } : undefined)));
  },

  // GetReceiptPrinterStatusAsync (:200-240) -> ReceiptPrinterStatusDetailResponse.ToJson, which serializes the response
  // itself (no envelope - Dtos/Responses/ReceiptPrinterStatusDetailResponse.cs:41). Values: fixtures/statuses.json (UNVERIFIED).
  GetReceiptPrinterStatus(ctx) {
    ctx.later(delay("status"), () => {
      const s = readJson("fixtures/statuses.json").receiptPrinter;
      ctx.send({ ...base("ReceiptPrinterStatusResponse"), PaperStatus: s.PaperStatus, TonerStatus: s.TonerStatus, DeviceStatus: s.DeviceStatus, JamStatus: s.JamStatus, IsAvailable: true, CutterStatus: s.CutterStatus });
    });
  },
  InitialiseDevice(ctx) {
    ctx.later(delay("status"), () => ctx.send(plain("InitialiseDeviceCompleted"))); // :270
  },
  ResetDevice(ctx) {
    ctx.later(delay("status"), () => ctx.send(plain("ResetDeviceCompleted"))); // :319
  },
};

module.exports = { device: D, handlers };
