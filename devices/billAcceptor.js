// BillAcceptor (header "BillAcceptor", BridgeXAgent.Shared/Common/Constants/HeaderValueConstant.cs:9).
// Commands routed by BillAcceptorService.HandlerAsync (BS Application/Services/BillAcceptorService.cs:84-131):
// InitialiseDevice, AcceptNote, CancelAccept, ReturnNote, CommitNote, GetBillAcceptorStatus, RetractCash, Reset.
// BS = BridgeXAgent.Shared, BA = BridgeXAgent (vendor drivers in BA/Infrastructure/Devices/<Vendor>/BxBillAcceptor.cs).
"use strict";

const { base, wrap } = require("../lib/envelope");
const { state, outcome, delay, seconds, cashDetails, readJson } = require("../lib/runtime");

const D = "BillAcceptor";
const statuses = () => readJson("fixtures/statuses.json").billAcceptor;

/** A plain DeviceBaseResponse frame (BS SendDeviceBaseResponseAsync :2212-2246, DeviceBaseResponse.cs). */
const plain = (name, opts) => wrap(D, base(name, opts));

/**
 * BillAcceptorResponse (BS Dtos/Responses/BillAcceptorResponse.cs; built by SendBillAcceptorResponse :1899-1945):
 * CashInStatus, StackerStatus, LastRefusedCount, EscrowStatus, thresholdReached (lowercase - JsonPropertyName),
 * DpcBalance only on AcceptNoteCompleted (JsonIgnore WhenWritingNull; :1918-1919, value = cassette dpc balance :2197-2210).
 * thresholdReached: false on every vendor - no IRecyclerThresholdChecker implementation exists in the source (:1951-1955).
 */
function baFrame(name, { code, detail, cashInStatus, lastRefusedCount }) {
  const body = {
    ...base(name, { code, detail }),
    CashInStatus: cashInStatus,
    StackerStatus: statuses().StackerStatus,
    LastRefusedCount: lastRefusedCount,
    EscrowStatus: state.escrow,
    thresholdReached: false,
  };
  if (name === "AcceptNoteCompleted") body.DpcBalance = cashDetails().dpcBalance;
  return wrap(D, body);
}

/** TaskCompleted SHUTTER_OPEN / SHUTTER_CLOSE (BS HandleOnShutterOpenedAsync :435-464, HandleOnShutterClosedAsync :466-495). */
function shutter(ctx, open) {
  // Genmega only sends a shutter event when the state changes (BA Genmega/BxBillAcceptor.cs:389-413).
  if (state.shutterOpen === open) return;
  state.shutterOpen = open;
  ctx.send(plain("TaskCompleted", { detail: open ? "SHUTTER_OPEN" : "SHUTTER_CLOSE" }));
}

let escrowTimer = null;
function stopEscrowTimer(ctx) {
  if (escrowTimer) ctx.cancel(escrowTimer);
  escrowTimer = null;
}

/** BillReturned on Genmega: shutter open, ReturnNoteCompleted, ItemsTaken, shutter close (BA Genmega/BxBillAcceptor.cs:487-497). */
function genmegaBillReturned(ctx) {
  stopEscrowTimer(ctx);
  state.escrow = "EMPTY"; // UNVERIFIED: the value the device reports after a return (escrow EMPTY is what a successful return means)
  state.escrowNote = null;
  shutter(ctx, true);
  ctx.send(baFrame("ReturnNoteCompleted", { cashInStatus: "", lastRefusedCount: "" })); // BS HandleOnBillReturnedAsync :653-686
  ctx.send(plain("ItemsTaken")); // BS HandleOnItemsTakenAsync :720-750
  shutter(ctx, false);
}

const handlers = {
  // BS AcceptNoteAsync :1349-1452
  AcceptNote(ctx, p) {
    const vendor = state.vendor;
    // Validation before anything starts (:1360-1375); the refusal is TaskCompleted with the meta (:1427-1439).
    const result = outcome("ba.accept");
    if (result === "cashboxRemoved") return ctx.later(delay("acceptCommandReady"), () => ctx.send(plain("TaskCompleted", { code: "BA_1001" })));
    if (result === "escrowPresent" || state.escrow === "PRESENT") return ctx.later(delay("acceptCommandReady"), () => ctx.send(plain("TaskCompleted", { code: "BA_0022" })));
    if (result === "stackerFull") return ctx.later(delay("acceptCommandReady"), () => ctx.send(plain("TaskCompleted", { code: "BA_0023" })));

    state.acceptActive = true;
    state.commitDoneThisCycle = false; // :1382
    state.acceptTakeNoteTimeout = Number(p.takeNoteTimeout ?? p.TakeNoteTimeout ?? 0); // :1384-1385
    const insertTimeout = Number(p.insertNoteTimeout ?? p.InsertNoteTimeout ?? 0);

    // SetAcceptableDenominationCompleted -> CommandReadyCompleted OK, then AcceptBill (:303-343). Every vendor driver
    // raises it (Genmega BxBillAcceptor.cs:349/678-683; Atec and Hyosung call HandleOnSetAcceptableDenominationCompletedAsync).
    ctx.later(delay("acceptCommandReady"), () => ctx.send(plain("CommandReadyCompleted")));

    // Accept started.
    ctx.later(delay("acceptShutterOpen"), () => {
      if (vendor === "genmega") shutter(ctx, true); // AcceptBillStarted -> HandleOnCashInStartedAsync (sends nothing when healthy :400-433) + shutter open (Genmega :477-485)
      else if (vendor === "atec") ctx.send(plain("TaskCompleted", { detail: "SHUTTER_OPEN" })); // HandleOnAcceptBillStartedAsync :354-398
      else shutter(ctx, true); // Hyosung: HandleOnCashInStartedAsync + HandleOnShutterOpenedAsync. UNVERIFIED: their relative order.
    });

    if (result === "timeout") {
      // AcceptBillTimeout -> AcceptNoteCompleted Detail TIMEOUT, empty CashInStatus / LastRefusedCount, success error fields
      // (:879-915); Genmega closes the shutter first (:552-560). Fires after the request's insertNoteTimeout.
      return ctx.later(delay("acceptShutterOpen") + seconds(insertTimeout || 60), () => {
        state.acceptActive = false;
        if (vendor === "genmega") shutter(ctx, false);
        ctx.send(baFrame("AcceptNoteCompleted", { detail: "TIMEOUT", cashInStatus: "", lastRefusedCount: "" }));
      });
    }

    if (result === "refused") {
      // Refused note -> ItemsPresented (OnBillRejected: :783-814, Genmega :542-550 closes the shutter first).
      return ctx.later(delay("acceptRefused"), () => {
        state.acceptActive = false;
        if (vendor === "genmega") shutter(ctx, false);
        ctx.send(plain("ItemsPresented"));
        // Atec arms the take window for a refused note (HandleOnRefusedNoteAwaitingTakeAsync :847-877 -> ArmTakeTimeout
        // :2018-2081 -> ItemsTaken TIMEOUT :2141-2171); a take -> ItemsTaken OK. Genmega reports nothing more.
        if (vendor === "atec") {
          if (outcome("ba.refusedTake") === "notTaken" && state.acceptTakeNoteTimeout > 0) {
            const ms = state.acceptTakeNoteTimeout < 1000 ? state.acceptTakeNoteTimeout * 1000 : state.acceptTakeNoteTimeout; // ToTakeTimeoutMs :2010-2016
            ctx.later(Math.round(ms * (seconds(1) / 1000)), () => ctx.send(plain("ItemsTaken", { detail: "TIMEOUT" })));
          } else if (outcome("ba.refusedTake") !== "notTaken") {
            ctx.later(delay("returnTaken"), () => ctx.send(plain("ItemsTaken")));
          }
        }
        // UNVERIFIED: Hyosung's take reporting for a refused note.
      });
    }

    if (vendor !== "genmega") {
      // ItemsInserted: Atec / Hyosung only (HandleOnItemsInsertedAsync :688-718; Genmega never calls it).
      ctx.later(delay("acceptItemsInserted"), () => ctx.send(plain("ItemsInserted")));
    }

    ctx.later(delay("acceptNoteAccepted"), () => {
      state.acceptActive = false;
      if (result === "nothingAccepted" && vendor !== "genmega") {
        // IsNothingAccepted ("" or "0") -> ESCROW_EMPTY -> Detail ERROR BA_0021 (:497-522, :2491-2494). Genmega always
        // reports "<denom>~1" (BA Genmega/BxBillAcceptor.cs:664), so it cannot produce this.
        ctx.send(baFrame("AcceptNoteCompleted", { code: "BA_0021", cashInStatus: "0", lastRefusedCount: "0" }));
        return;
      }
      const notes = outcome("ba.notes") || [100];
      const denom = notes[state.noteIndex++ % notes.length];
      state.escrow = "PRESENT"; // UNVERIFIED: the device's escrow status after an accept (a held note = PRESENT)
      state.escrowNote = { denomination: denom };
      if (vendor === "genmega") shutter(ctx, false); // OnBillAccepted closes the shutter first (Genmega :653-666)
      // OnBillAccepted -> HandleOnBillAcceptedAsync("<denom>~1", "0") (Genmega :664; BS :497-536)
      ctx.send(baFrame("AcceptNoteCompleted", { cashInStatus: `${denom}~1`, lastRefusedCount: "0" }));
      if (hyosungCloses()) shutter(ctx, false);

      // Genmega's escrow return timer: AcceptNote sets the device ReturnTimeout = TakeNoteTimeout (BS :1384 ->
      // Genmega SetReturnTimeoutAsync :73-77). A note left in escrow that long is handed back by the device with no
      // command: BillReturned (seen in the kiosk log BILLBREAKE.txt, 2026-12-04: returned 41.1 s after escrow with a
      // 40 s TakeNoteTimeout). Unit = seconds (that log). 0 = not armed (UNVERIFIED: what the device does with 0).
      if (vendor === "genmega" && outcome("ba.escrowReturnTimer") !== false && state.acceptTakeNoteTimeout > 0) {
        stopEscrowTimer(ctx);
        escrowTimer = ctx.later(seconds(state.acceptTakeNoteTimeout), () => {
          escrowTimer = null;
          if (state.escrow === "PRESENT") genmegaBillReturned(ctx);
        });
      }
    });

    function hyosungCloses() {
      return vendor === "hyosung"; // UNVERIFIED: Hyosung's shutter close timing (HandleOnShutterClosedAsync exists in its driver)
    }
  },

  // BS CancelAcceptAsync :1454-1518: only a failed cancel answers from the command itself; a successful one answers
  // through the device's AcceptBillCanceled -> AcceptNoteCompleted Detail CANCELLED (:917-955).
  CancelAccept(ctx) {
    if (!state.acceptActive) {
      // UNVERIFIED: whether the device raises AcceptBillCanceled with no accept running. The mock sends nothing.
      ctx.log("CancelAccept with no accept running - no event (UNVERIFIED device behaviour)");
      return;
    }
    state.acceptActive = false;
    ctx.cancelAll(); // the pending accept events never come
    // Genmega waits up to 2 s for the escrow to settle (CancelSettleTimeoutMs, BA Genmega/BxBillAcceptor.cs:40, :586-597),
    // returning early when escrow is PRESENT.
    const wait = state.vendor === "genmega" && state.escrow !== "PRESENT" ? Math.round(2000 * (seconds(1) / 1000)) : delay("cancelAccept");
    ctx.later(wait, () => {
      if (state.vendor === "genmega") shutter(ctx, false); // :574
      ctx.send(baFrame("AcceptNoteCompleted", { detail: "CANCELLED", cashInStatus: "", lastRefusedCount: "" }));
    });
  },

  // BS StackBillAsync :1586-1672
  CommitNote(ctx) {
    ctx.later(delay("commit"), () => {
      if (state.escrow !== "PRESENT") {
        if (state.commitDoneThisCycle) {
          ctx.log("Duplicate CommitNote ignored (BillAcceptorService.cs:1600-1606) - no event");
          return;
        }
        ctx.send(plain("CommitNoteCompleted", { code: "BA_0021" })); // :1608-1616
        return;
      }
      if (outcome("ba.commit") === "fail") {
        // StackBill result not Success -> FAILED -> BA_0006 (MapToDeviceResponseType :2418-2427, :1645-1658)
        ctx.send(plain("CommitNoteCompleted", { code: "BA_0006" }));
        return;
      }
      stopEscrowTimer(ctx);
      const note = state.escrowNote;
      state.escrow = "EMPTY"; // UNVERIFIED: device value after stacking
      state.escrowNote = null;
      state.commitDoneThisCycle = true;
      if (note) state.cash.cashIn[String(note.denomination)] = Number(state.cash.cashIn[String(note.denomination)] || 0) + 1; // UpdateCashInCounters (Genmega :521-540)
      if (state.vendor === "genmega") shutter(ctx, false); // OnBillStacked (Genmega :499-519)
      if (state.vendor === "atec") {
        // Atec passes a CommitNoteBreakdown -> CommitNoteCompletedResponse (BS :2173-2194; Atec BxBillAcceptor.cs:517).
        // UNVERIFIED: the breakdown values (from the device); empty strings are the DTO defaults.
        ctx.send(wrap(D, { ...base("CommitNoteCompleted"), ToRecycler: "", ToDPC: "", ToRej: "" }));
      } else {
        ctx.send(plain("CommitNoteCompleted")); // no breakdown -> DeviceBaseResponse (:602-609)
      }
    });
  },

  // BS ReturnBillAsync :1520-1584: a failed return answers from the command (:1556-1566); a successful one through the
  // device's BillReturned (:653-686).
  ReturnNote(ctx) {
    ctx.later(delay("returnNote"), () => {
      if (outcome("ba.return") === "fail") {
        ctx.send(baFrame("ReturnNoteCompleted", { code: "BA_0006", cashInStatus: "", lastRefusedCount: "" }));
        return;
      }
      if (state.vendor === "genmega") return genmegaBillReturned(ctx); // returned note reported taken at once
      stopEscrowTimer(ctx);
      state.escrow = "EMPTY"; // UNVERIFIED value
      state.escrowNote = null;
      ctx.send(baFrame("ReturnNoteCompleted", { cashInStatus: "", lastRefusedCount: "" }));
      const notTaken = outcome("ba.returnTake") === "notTaken";
      if (!notTaken) return ctx.later(delay("returnTaken"), () => ctx.send(plain("ItemsTaken"))); // HandleOnItemsTakenAsync
      // Not taken: Hyosung -> HandleOnItemsNotTakenTimeoutAsync -> ItemsTaken TIMEOUT (:1002-1032; Hyosung
      // BxBillAcceptor.cs:2367). Atec: nothing (flowKit machine/capabilities.ts, cashInTakeTimeout false).
      if (state.vendor === "hyosung") ctx.later(seconds(Number(ctx.params.takeNoteTimeout ?? ctx.params.TakeNoteTimeout ?? 30) || 30), () => ctx.send(plain("ItemsTaken", { detail: "TIMEOUT" })));
    });
  },

  // BS RetractBillAsync :1674-1741 -> RetractCashCompleted with the RetractResponse (CashRetractResponse.cs / RetractResponse.cs)
  RetractCash(ctx) {
    ctx.later(delay("retract"), () => {
      if (state.vendor === "genmega") {
        // Genmega: RetractBillAsync returns UnsupportedCommand (BA Genmega/BxBillAcceptor.cs:230-236) -> FAILED -> BA_0006,
        // empty breakdown (RetractResponseBuilder.Build(null) - Common/RetractResponseBuilder.cs:26-31).
        ctx.send(wrap(D, { ...base("RetractCashCompleted", { code: "BA_0006" }), RetractResponse: { Currency: null, TotalCount: 0, TotalAmount: 0, Items: [] } }));
        return;
      }
      // UNVERIFIED: the notes Atec / Hyosung report (LastRetractedNotes); the mock reports the note it had out.
      const note = state.escrowNote;
      const items = note ? [{ Currency: "USD", Denomination: note.denomination, Count: 1, Amount: note.denomination, CassetteNumber: 0 }] : [];
      state.escrow = "EMPTY";
      state.escrowNote = null;
      stopEscrowTimer(ctx);
      ctx.send(
        wrap(D, {
          ...base("RetractCashCompleted"),
          RetractResponse: { Currency: items[0] ? "USD" : null, TotalCount: items.reduce((s, i) => s + i.Count, 0), TotalAmount: items.reduce((s, i) => s + i.Amount, 0), Items: items },
        }),
      );
    });
  },

  // BS GetBillAcceptorStatusAsync :1298-1347 -> SendBillAcceptorStatusResponse :1855-1897 ->
  // BillAcceptorStatusDetailResponse.ToJson, which serializes the response ITSELF (no {Device, ResponseData}:
  // Dtos/Responses/BillAcceptorStatusDetailResponse.cs:53). Sent flat, exactly like that.
  GetBillAcceptorStatus(ctx) {
    ctx.later(delay("status"), () => {
      const s = statuses();
      ctx.send({
        ...base("GetBillAcceptorStatus"),
        IsAvailable: true, // DeviceStatus HEALTHY || IsConnected (:1321)
        AcceptorStatus: "OK", // isAvailable ? Ok : Error (:1327)
        EscrowStatus: state.escrow,
        StackerStatus: s.StackerStatus,
        ShutterStatus: s.ShutterStatus,
        PositionStatus: s.PositionStatus,
        CashDetails: cashDetails(),
      });
    });
  },

  // BS InitialiseDeviceAsync :1205-1248 -> InitialiseDeviceCompleted (the connector sends "InitializeDevice", which the
  // agent does not route - flowKit bridge/commands.ts:15-16; only "InitialiseDevice" is answered).
  InitialiseDevice(ctx) {
    ctx.later(delay("status"), () => ctx.send(plain("InitialiseDeviceCompleted")));
  },
};

module.exports = { device: D, handlers };
