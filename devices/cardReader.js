// CardReader (header "CardReader", HeaderValueConstant.cs:13). Routed: InitialiseDevice, ResetDevice, AcceptEmvCard,
// CancelAcceptCard, EjectCard, AcceptCard, StartCardWarningSound, StopCardWarningSound, Reset (BS CardReaderService.cs:102-148).
// NOT routed: StartAcceptCard, SelectTransactionType, SetPurchaseAmount, SelectAccountType (flowKit bridge/commands.ts:13).
"use strict";

const { base, wrap } = require("../lib/envelope");
const { state, outcome, delay, readJson } = require("../lib/runtime");

const D = "CardReader";
const plain = (name, opts) => wrap(D, base(name, opts)); // SendDeviceBaseResponseAsync :1433-1460
// GeneralDataResponse<T> { Data } (Dtos/Responses/GeneralDataResponse.cs; SendGeneralDataResponseAsync :1408-1430)
const withData = (name, data, opts) => wrap(D, { ...base(name, opts), Data: data });
const insertStatus = () => (state.card.inserted ? 1 : 0); // BxCardInsertStatus NotInserted 0 / Inserted 1 / Removed 2
const lockStatus = () => (state.card.locked ? 1 : 0); // BxCardLockStatus Unlocked 0 / Locked 1

const handlers = {
  // AcceptEmvCardAsync (:400-503): AcceptCardStarted with Data {CardInsertStatus, CardLockStatus} once the reader waits
  // (:474-487); a card already in -> CARD_ALREADY_INSERTED CR_5320 (:432-440). Then the device: status change ->
  // CardInsertCompleted Data {status} (HandleOnStatusChangedAsync :1945-2047), chip reset -> RunEmvFlowAsync ->
  // AcceptCardCompleted Data {Surcharge, CardInsertStatus, CardLockStatus} (:795-810). Chip reset failed ->
  // AcceptCardCompleted CR_5100 with the same Data (:1899-1925).
  // UNVERIFIED: the insert / lock status values while the card is in (Inserted 1 / Locked 1 assumed for a held chip card).
  AcceptEmvCard(ctx) {
    if (state.card.inserted) {
      return ctx.later(delay("cardStarted"), () => ctx.send(withData("AcceptCardStarted", { CardInsertStatus: insertStatus(), CardLockStatus: lockStatus() }, { code: "CR_5320" })));
    }
    const result = outcome("card.accept");
    ctx.later(delay("cardStarted"), () => ctx.send(withData("AcceptCardStarted", { CardInsertStatus: 0, CardLockStatus: 0 })));
    if (result === "noInsert") return; // UNVERIFIED: what the agent sends when the accept times out with no card
    let t = delay("cardStarted");
    ctx.later((t += delay("cardInserted")), () => {
      state.card.inserted = true;
      state.card.locked = true;
      ctx.send(withData("CardInsertCompleted", { status: 1 })); // anonymous { status } (:2025)
    });
    const surcharge = readJson("fixtures/cardReader.json").surcharge;
    ctx.later((t += delay("cardCompleted")), () => {
      const data = { Surcharge: surcharge, CardInsertStatus: insertStatus(), CardLockStatus: lockStatus() };
      ctx.send(withData("AcceptCardCompleted", data, result === "chipResetFailed" ? { code: "CR_5100" } : undefined));
    });
  },

  // CancelAcceptCardAsync :505-551 -> AcceptCardCancelled (always, with the meta)
  CancelAcceptCard(ctx) {
    ctx.cancelAll();
    ctx.later(delay("cardCancel"), () => ctx.send(plain("AcceptCardCancelled")));
  },

  // EjectCardAsync :553-600: ejects only when the card is locked; EjectCompleted OK either way (no card -> no CardTaken,
  // flowKit bridge/commands.ts:120). Then the take: status change -> CardInsertCompleted Data {status: 2 Removed}, and
  // CardTaken (HandleOnCardTakenAsync :2049-2080). UNVERIFIED: the order of those two.
  EjectCard(ctx) {
    const hadCard = state.card.locked;
    ctx.later(delay("cardEject"), () => {
      state.card.locked = false;
      ctx.send(plain("EjectCompleted"));
    });
    if (!hadCard || outcome("card.take") === "notTaken") return;
    ctx.later(delay("cardEject") + delay("cardTaken"), () => {
      state.card.inserted = false;
      ctx.send(withData("CardInsertCompleted", { status: 2 }));
      ctx.send(plain("CardTaken"));
    });
  },

  // :1172 / :1216
  StartCardWarningSound(ctx) {
    ctx.later(delay("status"), () => ctx.send(plain("WarningSoundStarted")));
  },
  StopCardWarningSound(ctx) {
    ctx.later(delay("status"), () => ctx.send(plain("WarningSoundStopped")));
  },
  InitialiseDevice(ctx) {
    ctx.later(delay("status"), () => ctx.send(plain("InitialiseDeviceCompleted"))); // :271
  },
};

module.exports = { device: D, handlers };
