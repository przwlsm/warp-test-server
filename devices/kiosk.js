// KioskCore + KioskStatus (both headers route to TerminalService.HandlerAsync - BS Application/Services/
// RequestRouterService.cs:112-129; commands at TerminalService.cs:64-116) and TransactionCycle (TransactionService.cs:75-81).
"use strict";

const { base, wrap } = require("../lib/envelope");
const { state, outcome, delay, cashDetails, readJson } = require("../lib/runtime");

const fixture = (name) => {
  const f = readJson(`fixtures/${name}.json`);
  delete f._source;
  delete f._note;
  return f;
};

/** DeviceConfigResponse - TerminalResponse.ToJson (Dtos/Responses/TerminalResponse.cs:26-66), Device KioskCore. */
function deviceConfig() {
  const c = fixture("deviceConfig");
  const atc = { ...c.AtmTransactionConfig };
  delete atc._source;
  return wrap("KioskCore", {
    ...base("DeviceConfigResponse", { type: "DeviceConfig", detail: null }), // TerminalService.cs:897-900
    MachineNumber: c.MachineNumber,
    PartnerID: c.PartnerID,
    IsSettlementRequired: c.IsSettlementRequired,
    IsInitialSetup: c.IsInitialSetup,
    PinPadKeyManagement: c.PinPadKeyManagement,
    CassetteCount: c.CassetteCount,
    AtmModel: c.AtmModel,
    AtmType: c.AtmType,
    AtmCassettes: c.AtmCassettes,
    KioskCassettes: c.KioskCassettes,
    ATMProvider: c.ATMProvider,
    IsCassetteSeparationRequired: c.IsCassetteSeparationRequired,
    AtmTransactionConfig: atc,
    KeyPattern: c.KeyPattern,
  });
}

/** ModeResponse - TerminalModeResponse.ToJson (Dtos/Responses/TerminalModeResponse.cs:9-26), from HandleGetDeviceModeAsync :258-284. */
function modeResponse() {
  return wrap("KioskCore", {
    ...base("ModeResponse", { detail: null }),
    State: "ServiceState", // ApplicationConstant.TerminalState (:69)
    Status: "IN SERVICE", // ApplicationConstant.TerminalInServiceStatus (:43) - with a space, not "IN_SERVICE"
  });
}

/** AllDeviceStatusResponse - TerminalService.HandleDeviceStatusAsync :508-850 (Device KioskStatus :839-844). */
function allDeviceStatus() {
  const en = fixture("devices");
  const st = fixture("statuses");
  const cash = cashDetails();
  const ok = (name) => base(name, { detail: null });
  return wrap("KioskStatus", {
    ...ok("AllDeviceStatusResponse"),
    CashAcceptorStatus: en.BillAcceptor
      ? {
          ...ok("GetBillAcceptorStatus"), // :553-565
          IsAvailable: true,
          AcceptorStatus: "OK",
          EscrowStatus: state.escrow,
          StackerStatus: st.billAcceptor.StackerStatus,
          ShutterStatus: "UNKNOWN", // not set in the initializer -> DTO default nameof(BxShutterStatus.UNKNOWN)
          PositionStatus: "UNKNOWN",
          CashDetails: cash,
        }
      : null,
    CashDispenserStatus: en.CashDispenser
      ? {
          ...ok("CashDispenserStatusResponse"), // :629-641
          RetainBinStatus: "",
          RetractedBinStatus: null,
          MaxDispenseItems: 70, // ApplicationConstant.MaxDispenseItems (:55)
          NumberOfLogicalUnits: st.cashDispenser.NumberOfLogicalUnits,
          CashDetails: cash,
          DeviceStatus: st.cashDispenser.DeviceHealth,
          IsAvailable: st.cashDispenser.DeviceStatus === "HEALTHY",
        }
      : null,
    ReceiptPrinterStatus: en.ReceiptPrinter
      ? {
          ...ok("ReceiptPrinterStatusResponse"), // :789-804
          PaperStatus: st.receiptPrinter.PaperStatus,
          TonerStatus: null,
          DeviceStatus: st.receiptPrinter.DeviceStatus,
          JamStatus: st.receiptPrinter.JamStatus,
          IsAvailable: true,
          CutterStatus: st.receiptPrinter.CutterStatus,
        }
      : null,
    BarcodeReaderStatus: en.BarcodeScanner
      ? { ...ok("GetBarcodeReaderStatus"), DeviceStatusValue: "DEVONLINE", IsAvailable: true } // :593-600
      : null,
    PinPadStatus: en.Pinpad ? { ...ok("GetPinPadStatus"), DeviceStatusValue: "DEVONLINE", IsAvailable: true } : null, // :733-742
    CardDispenserStatus: en.CardDispenser
      ? { ...base(null, { detail: null, type: null }), IsAvailable: true, ...st.cardDispenser } // :698-706 (Name/Type not set)
      : null,
    CardReaderStatus: en.CardReader
      ? {
          ...base(null, { detail: null, type: null }), // :667-672 (Name/Type not set)
          IsAvailable: true,
          CardInsertStatus: state.card.inserted ? 1 : 0, // BxCardInsertStatus as a number
          CardLockStatus: state.card.locked ? 1 : 0, // BxCardLockStatus as a number
        }
      : null,
    CashDetails: cash,
  });
}

/** GetTerminalInfoCompleted - TerminalInfoResponse.ToJson (Dtos/Responses/TerminalInfoResponse.cs; TerminalService.cs:470-494). */
function terminalInfo() {
  const t = fixture("terminalInfo");
  const c = fixture("deviceConfig");
  const en = fixture("devices");
  return wrap("KioskCore", {
    ...base("GetTerminalInfoCompleted"),
    Vendor: t.Vendor || state.vendorName,
    ATMProvider: t.ATMProvider,
    Model: t.Model,
    TerminalId: c.PartnerID, // :479 (sic)
    CustomerNumber: c.MachineNumber, // :480 (sic)
    AtmType: t.AtmType,
    IsCardReaderAvailable: !!en.CardReader,
    IsCardDispenserAvailable: !!en.CardDispenser,
    IsBarcodeScannerAvailable: !!en.BarcodeScanner,
    IsBillAcceptorAvailable: !!en.BillAcceptor,
    IsReceiptPrinterAvailable: !!en.ReceiptPrinter,
    IsCashDispenserAvailable: !!en.CashDispenser,
    IsPinpadAvailable: !!en.Pinpad,
    IsIndicatorAvailable: !!en.Indicator,
    HostConfig: t.HostConfig,
  });
}

const terminal = {
  GetDeviceConfig(ctx) {
    ctx.later(delay("deviceConfig"), () => ctx.send(deviceConfig()));
  },
  GetMode(ctx) {
    ctx.later(delay("mode"), () => ctx.send(modeResponse()));
  },
  BxUiMode(ctx) {
    ctx.later(delay("mode"), () => ctx.send(modeResponse())); // same handler as GetMode (:76-80)
  },
  GetAllDeviceStatus(ctx) {
    ctx.later(delay("allDeviceStatus"), () => ctx.send(allDeviceStatus()));
  },
  GetTerminalInfo(ctx) {
    ctx.later(delay("terminalInfo"), () => ctx.send(terminalInfo()));
  },
  // SetAppMode (:81-86 -> HandleSetAppModeAsync :136-184 -> AppManager ActivateAtmAppAsync). The answer is the app-change
  // event: SetModeResponse {Active} under Device "AppManager" (AppManagerService.cs:325-335, AppManagerResponse.cs:8/21),
  // then SendUiControlAsync(active) publishes the bare JSON `true` (WebSocketOutboundPublisherRepository.cs:54-58).
  // UNVERIFIED: it depends on the TxAtm app actually switching (:157-178); the mock reports it active.
  SetAppMode(ctx) {
    ctx.later(delay("appMode"), () => {
      ctx.send(wrap("AppManager", { ...base("SetModeResponse"), Active: true }));
      ctx.sendRaw("true");
    });
  },
  // SetTerminalMode (:87-91 -> HandleSetTerminalModeAsync :286-323): UiModeResponse {Mode} under Device "UiMode"
  // (UiModeResponse.cs:14/41), then SendUiModeAsync(mode) publishes the bare JSON string of the mode.
  SetTerminalMode(ctx, p, rawData) {
    let mode = "";
    try {
      const doc = typeof rawData === "string" ? JSON.parse(rawData) : rawData;
      mode = (doc && (doc.mode ?? doc.Mode)) || "";
    } catch {
      /* the agent would throw and log; nothing published */
      return;
    }
    ctx.later(delay("appMode"), () => {
      ctx.send(wrap("UiMode", { ...base("UiModeResponse"), Mode: mode }));
      ctx.sendRaw(JSON.stringify(mode));
    });
  },
};

const transactionCycle = {
  // TransactionService.StartTransaction :106-169 -> SendDeviceBaseResponseAsync :256-286. ToJson(name, name, detail,
  // device: "TransactionCycle", transactionType) - the transaction type lands in ErrorCode (positional after the named
  // device argument), reproduced as is. JournalId = the request's journalId, else a new Guid (StartTransactionRequest.cs:23-24).
  TransactionStartMessage(ctx, p) {
    if (outcome("tx.start") === "noAnswer") return ctx.log("tx.start=noAnswer - no TransactionStartResponse");
    ctx.later(delay("transaction"), () => {
      const journalId = p.journalId || require("crypto").randomUUID();
      ctx.send(
        wrap("TransactionCycle", {
          ...base("TransactionStartResponse", { detail: "OK" }),
          ErrorCode: p.transactionType ?? null,
          JournalId: journalId,
        }),
      );
    });
  },
  // TransactionService.EndTransaction :171-255: Detail from the repository (OK on success), ErrorCode = responseMeta.Code
  // (ToJson positional again), plain DeviceBaseResponse.
  TransactionEndMessage(ctx) {
    ctx.later(delay("transaction"), () => ctx.send(wrap("TransactionCycle", { ...base("TransactionEndResponse", { detail: "OK" }), ErrorCode: "0000" })));
  },
};

module.exports = {
  KioskCore: { device: "KioskCore", handlers: terminal },
  KioskStatus: { device: "KioskStatus", handlers: terminal },
  TransactionCycle: { device: "TransactionCycle", handlers: transactionCycle },
  // exported for the smoke test
  frames: { deviceConfig, modeResponse, allDeviceStatus, terminalInfo },
};
