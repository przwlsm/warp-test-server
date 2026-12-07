// BillDispenser (header "BillDispenser", HeaderValueConstant.cs:10). Commands routed by CashDispenserService.HandlerAsync
// (BS Application/Services/CashDispenserService.cs:113-160): InitialiseDevice, ResetDevice, DispenseByCount,
// GetBillDispenserStatus, SetConfig, GetCassetteInfo, RetractCash, Reset. NOT routed: DispenseByAmount (flowKit
// bridge/commands.ts:11).
"use strict";

const { base, wrap } = require("../lib/envelope");
const { state, outcome, delay, seconds, cashDetails, readJson } = require("../lib/runtime");

const D = "BillDispenser";
const plain = (name, opts) => wrap(D, base(name, opts)); // SendDeviceBaseResponseAsync :1565-1595

const handlers = {
  // BS DispenseNoteAsync :534-600 (CommandReadyCompleted from its finally, :574-580, once the SDK Dispense() returns)
  // + the vendor callbacks. Genmega (BA Genmega/BxCashDispenser.cs:619-655, :687-702):
  //   OnDispensing  -> DispenseStarted (BS HandleOnDispensingAsync :1961-1992)
  //   OnDispensed   -> DispenseNoteCompleted with DispenseResponse (BS HandleOnDispensedAsync :1996-2187), then on an SDK
  //                    SUCCESS: ShutterOpened (:2394-2424), ItemsPresented (:2487-2519), ItemsTaken OK (:2258-2291; Genmega
  //                    has no take sensor, it reports taken straight away), ShutterClosed (:2363-2393).
  // UNVERIFIED: where CommandReadyCompleted falls relative to the callbacks (SDK threading) - sent first here, as the old
  // mock did; and the per-vendor order for Atec / Hyosung (the same Genmega order is used, see their notes below).
  DispenseByCount(ctx, p) {
    const counts = Array.isArray(p.count) ? p.count.map(Number) : Array.isArray(p.Count) ? p.Count.map(Number) : [];
    const takeNoteTimeout = Number(p.takeNoteTimeout ?? p.TakeNoteTimeout ?? 0);
    const result = outcome("cd.dispense");

    // Per cassette (cassette i = counts[i-1]) - only cassettes asked for (RequestCount > 0) are listed (:2032-2051).
    const items = [];
    let firstPartial = true;
    counts.forEach((n, i) => {
      const cassette = state.cash.cassettes.find((k) => k.cassetteNo === i + 1);
      if (!cassette || !(n > 0)) return;
      let dispensed = Math.min(n, cassette.noteCount);
      if (result === "none") dispensed = 0;
      if (result === "partial" && firstPartial) {
        dispensed = Math.floor(n / 2); // mock choice: half of the first cassette asked for
        firstPartial = false;
      }
      items.push({ CassetteNumber: cassette.cassetteNo, Denomination: cassette.denomination, RequestedCount: n, DispensedCount: dispensed });
    });
    const requested = items.reduce((s, x) => s + x.Denomination * x.RequestedCount, 0);
    const dispensedAmount = items.reduce((s, x) => s + x.Denomination * x.DispensedCount, 0);
    // NO_DISPENSE when requested > 0 and nothing went out; PARTIAL when some but not all (:2109-2132).
    const code = requested > 0 && dispensedAmount === 0 ? "CD_5301" : requested > 0 && dispensedAmount !== requested ? "CD_5300" : undefined;

    ctx.later(delay("dispenseCommandReady"), () => ctx.send(plain("CommandReadyCompleted")));
    let t = delay("dispenseCommandReady");
    if (dispensedAmount > 0) ctx.later((t += delay("dispenseStarted")), () => ctx.send(plain("DispenseStarted")));
    ctx.later((t += delay("dispenseCompleted")), () => {
      for (const x of items) {
        const cassette = state.cash.cassettes.find((k) => k.cassetteNo === x.CassetteNumber);
        cassette.noteCount -= x.DispensedCount; // UpdateKioskDispensedCountAsync (:2065)
      }
      state.presentedNotes = items.filter((x) => x.DispensedCount > 0).map((x) => ({ ...x }));
      ctx.send(
        wrap(D, {
          ...base("DispenseNoteCompleted", { code }),
          DispenseResponse: { RequestedAmount: requested, DispensedAmount: dispensedAmount, CashDispenseItemResponses: items }, // CashDispenseResponse.cs, DispenseResponse.cs
        }),
      );
    });
    // UNVERIFIED: the SDK result for a dispense where nothing went out - treated as not SUCCESS (no shutter / present / take).
    if (dispensedAmount === 0) return;
    ctx.later((t += delay("dispensePresented")), () => {
      ctx.send(plain("ShutterOpened"));
      ctx.send(plain("ItemsPresented"));
    });
    const notTaken = outcome("cd.take") === "notTaken";
    if (state.vendor === "genmega") {
      // Genmega: ItemsTaken OK right after, then ShutterClosed (BA Genmega/BxCashDispenser.cs:640-644) - cash is never
      // reported "not taken" (flowKit machine/capabilities.ts cashOutTakeTimeout false).
      ctx.later((t += delay("dispenseTaken")), () => {
        state.presentedNotes = [];
        ctx.send(plain("ItemsTaken"));
        ctx.send(plain("ShutterClosed"));
      });
      return;
    }
    if (!notTaken) {
      ctx.later((t += delay("dispenseTaken")), () => {
        state.presentedNotes = [];
        ctx.send(plain("ItemsTaken"));
        ctx.send(plain("ShutterClosed")); // UNVERIFIED for Atec / Hyosung
      });
    } else if (state.vendor === "hyosung") {
      // Hyosung: not taken within takeNoteTimeout -> ItemsTaken TIMEOUT (BA Hyosung/BxCashDispenser.cs:356/373, :1309-1367;
      // BS :2258-2277 Detail TIMEOUT). Atec: nothing (capabilities.ts cashOutTakeTimeout false).
      ctx.later(t + seconds(takeNoteTimeout || 30), () => ctx.send(plain("ItemsTaken", { detail: "TIMEOUT" })));
    }
  },

  // BS RetractCashAsync :844-938: CommandReadyCompleted (success only) then RetractCashCompleted on every path, with the
  // RetractResponse (CashRetractResponse.cs; RetractResponseBuilder.Build - Common/RetractResponseBuilder.cs:26-66).
  // UNVERIFIED: the notes the device reports retracted; the mock reports what it presented and was not taken.
  RetractCash(ctx) {
    ctx.later(delay("retract"), () => {
      const items = state.presentedNotes.map((x) => ({ Currency: "USD", Denomination: x.Denomination, Count: x.DispensedCount, Amount: x.Denomination * x.DispensedCount, CassetteNumber: x.CassetteNumber }));
      state.presentedNotes = [];
      ctx.send(plain("CommandReadyCompleted"));
      ctx.send(
        wrap(D, {
          ...base("RetractCashCompleted"),
          RetractResponse: { Currency: items[0] ? "USD" : null, TotalCount: items.reduce((s, i) => s + i.Count, 0), TotalAmount: items.reduce((s, i) => s + i.Amount, 0), Items: items },
        }),
      );
    });
  },

  // BS GetDispenserStatusAsync :428-478 -> SendCashDispenserStatusResponseAsync :1519-1563 ->
  // CashDispenserStatusDetailResponse.ToJson, which serializes the response itself (no envelope,
  // Dtos/Responses/CashDispenserStatusDetailResponse.cs:47). IsAvailable = DeviceStatus == "HEALTHY" (:459).
  GetBillDispenserStatus(ctx) {
    ctx.later(delay("status"), () => {
      const s = readJson("fixtures/statuses.json").cashDispenser;
      ctx.send({
        ...base("CashDispenserStatusResponse"),
        RetainBinStatus: s.RetainBinStatus,
        RetractedBinStatus: s.RetractedBinStatus,
        MaxDispenseItems: s.MaxDispenseItems,
        NumberOfLogicalUnits: s.NumberOfLogicalUnits,
        CashDetails: cashDetails(),
        DeviceStatus: s.DeviceStatus,
        IsAvailable: s.DeviceStatus === "HEALTHY",
      });
    });
  },

  // InitialiseDeviceCompleted (:289-336)
  InitialiseDevice(ctx) {
    ctx.later(delay("status"), () => ctx.send(plain("InitialiseDeviceCompleted")));
  },
};

module.exports = { device: D, handlers };
