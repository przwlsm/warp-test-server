// BarcodeScanner (HeaderValueConstant.BarcodeReader = "BarcodeScanner", :17). Routed: InitialiseDevice, ReadData,
// ResetBarcodeReader, GetBarcodeReaderStatus, Reset (BS BarcodeReaderService.cs:57-86).
"use strict";

const { base, wrap } = require("../lib/envelope");
const { state, outcome, delay, readJson } = require("../lib/runtime");

const D = "BarcodeScanner";
const plain = (name, opts) => wrap(D, base(name, opts));

/**
 * BarcodeReaderResponse (Dtos/Responses/BarcodeReaderResponse.cs): ReadData; its ToJson sets Name/Type/Detail/ReadData/
 * ErrorCode/ErrorTitle/ErrorDescription but not TechnicalMessage (stays the success default).
 */
function readFrame({ detail, code, description, readData }) {
  const b = base("ReadDataCompleted", { code, detail });
  if (description !== undefined) b.ErrorDescription = description;
  b.TechnicalMessage = base("x").TechnicalMessage;
  return wrap(D, { ...b, ReadData: readData });
}

const handlers = {
  // ReadData (:64-70 -> :370-420): startScanningCompleted once the scan starts (:407), then the device:
  // HandleOnScanCodeAsync -> ReadDataCompleted OK with the code (:136-208; \u0002 and \r removed :885-895), or
  // HandleOnScanFailedAsync -> ReadDataCompleted ERROR BR_5200, ErrorDescription = the reason (:210-240).
  ReadData(ctx) {
    const f = readJson("fixtures/barcode.json");
    ctx.later(delay("barcodeStart"), () => ctx.send(plain("startScanningCompleted")));
    ctx.later(delay("barcodeStart") + delay("barcodeRead"), () => {
      if (outcome("barcode.read") === "failed") {
        ctx.send(readFrame({ detail: "ERROR", code: "BR_5200", description: f.failReason || undefined, readData: "" }));
        return;
      }
      const raw = f.reads[state.readIndex++ % f.reads.length];
      ctx.send(readFrame({ readData: String(raw).replace(/\u0002/g, "").replace(/\r/g, "") }));
    });
  },
  // ResetBarcodeReader -> ResetDeviceCompleted (:456)
  ResetBarcodeReader(ctx) {
    ctx.later(delay("status"), () => ctx.send(plain("ResetDeviceCompleted")));
  },
  // GetBarcodeReaderStatus -> BarcodeReaderStatusDetailResponse.ToJson serializes itself, no envelope (:319, :820-830;
  // Dtos/Responses/BarcodeReaderStatusDetailResponse.cs:30). UNVERIFIED values: online.
  GetBarcodeReaderStatus(ctx) {
    ctx.later(delay("status"), () => ctx.send({ ...base("GetBarcodeReaderStatus"), DeviceStatusValue: "DEVONLINE", IsAvailable: true }));
  },
  InitialiseDevice(ctx) {
    ctx.later(delay("status"), () => ctx.send(plain("InitialiseDeviceCompleted"))); // :273
  },
};

module.exports = { device: D, handlers };
