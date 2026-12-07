// LENIENT=1 only: the old server.js answers for commands the real agent does NOT route (it logs "unknown command" and
// sends nothing). Copied from the old server.js (kept unchanged at legacy/server.old.js) so tests that relied on them keep
// working. Real-agent mode (default) never sends these.
"use strict";

const ok = { ErrorCode: "0000", ErrorTitle: "Success", ErrorDescription: "The operation completed successfully." };

const cmdReady = (device) => ({ Type: "CommandReadyCompleted", Name: "CommandReadyCompleted", Detail: "OK", Device: device, date: "CommandReadyCompleted", data: "CommandReadyCompleted" });

/** name -> (ctx) => void. Keyed by request Name only, as the old mock was. */
const lenientHandlers = {
  // old server.js:1186-1255 (CardReader)
  StartAcceptCard: (ctx) => ctx.later(2000, () => ctx.send(cmdReady("CardReader"))),
  SelectTransactionType: (ctx) => ctx.later(1000, () => ctx.send(cmdReady("CardReader"))),
  SetPurchaseAmount: (ctx) => ctx.later(1000, () => ctx.send(cmdReady("CardReader"))),
  SelectAccountType: (ctx) => ctx.later(1000, () => ctx.send(cmdReady("CardReader"))),
  // old server.js:1116-1181 (DispenseByAmount answered like DispenseByCount)
  DispenseByAmount: (ctx) => {
    ctx.later(2000, () => ctx.send({ Type: "CommandReadyCompleted", Name: "CommandReadyCompleted", Detail: "OK", Device: "BillDispenser", ...ok }));
    ctx.later(5000, () => ctx.send({ Type: "DispenseNoteCompleted", Name: "DispenseNoteCompleted", Detail: "OK", Device: "BillDispenser", ...ok }));
    ctx.later(7000, () => ctx.send({ Type: "ItemsPresented", Name: "ItemsPresented", Detail: "OK", Device: "BillDispenser", ...ok }));
    ctx.later(9000, () => ctx.send({ Type: "ItemsTaken", Name: "ItemsTaken", Detail: "OK", Device: "BillDispenser" }));
  },
  // old server.js:1527-1607 (ReceiptPrinter)
  PrintWithReceipt: (ctx) => ctx.later(3000, () => ctx.send({ Type: "CutCompleted", Name: "CutCompleted", Detail: "OK", Device: "ReceiptPrinter", ...ok })),
  PrintReceiptWithEject: (ctx) => ctx.later(3000, () => ctx.send({ Type: "CutCompleted", Name: "CutCompleted", Detail: "OK", Device: "ReceiptPrinter", ...ok })),
  EjectReceipt: (ctx) => ctx.later(4000, () => ctx.send({ Type: "EjectMediaCompleted", Name: "EjectMediaCompleted", Detail: "OK", ErrorCode: null, Device: "ReceiptPrinter" })),
  Reset_ReceiptPrinter: (ctx) => ctx.later(5000, () => ctx.send({ Type: "ResetDeviceCompleted", Name: "ResetDeviceCompleted", Detail: "OK", ErrorCode: null, Device: "ReceiptPrinter" })),
  // old server.js:1743-1758
  QrcodeValidation: (ctx) => ctx.later(500, () => ctx.send({ Type: "GetDongleMetadataResponse", Name: "GetDongleMetadataResponse", Detail: "OK", ResponseCode: "00", ResponseMessage: "Success", ErrorCode: null, Device: "Pyramid" })),
  // old server.js:1448-1507 (NDC)
  TransactionStart: (ctx) => ctx.later(1000, () => ctx.send({ Type: "TransactionStartResponse", Name: "TransactionStartResponse", Detail: "OK", TransactionType: "NDC", Device: "Transaction" })),
  TransactionEnd: (ctx) => ctx.later(1000, () => ctx.send({ Type: "TransactionEndResponse", Name: "TransactionEndResponse", Detail: "OK", TransactionType: "NDC", ContinueTransaction: "False", Device: "Transaction" })),
  SendNDCHostRequest: (ctx) =>
    ctx.later(1000, () =>
      ctx.send({ Type: "RecvFromNDCHostResponse", Name: "RecvFromNDCHostResponse", Detail: "OK", NextState: "DisplayScreen", FID: "100", IsRejected: false, DisplayMessage: "Welcome to ATM", ReceivedEventType: "DISPLAY", NeedICCReInit: "False", Device: "Transaction" }),
    ),
  SendNDCCloseState: (ctx) => ctx.later(1000, () => ctx.send({ Type: "NDCCloseStateResponse", Name: "NDCCloseStateResponse", Detail: "OK", Device: "Transaction" })),
  // old server.js:1919-1933
  SetATMMode: (ctx) => ctx.later(500, () => ctx.send({ Device: "KioskCore", ResponseData: { Active: true, Name: "SetModeResponse", Type: "SetModeResponse", Detail: null } })),
  // old server.js:1030-1046
  RetractNote: (ctx) =>
    ctx.later(1000, () =>
      ctx.send({ Type: "RetractNoteCompleted", Name: "RetractNoteCompleted", Detail: "OK", RetractedNoteDetail: [{ NoteType: "GENUINE", Value: 100, Currency: "USD" }], FakeNoteList: [{ NoteType: "FAKE", Value: 0, Currency: "USD" }], ErrorCode: null, Device: "BillAcceptor" }),
    ),
};

/** Old server.js:26-55 sent these on every connection; the real agent sends nothing on connect. */
const onConnect = [
  { Device: "KioskCore", ResponseData: { State: "ServiceState", Status: "IN_SERVICE", Name: "ModeResponse", Type: "ModeResponse", Detail: null } },
  {
    Device: "KioskCore",
    ResponseData: {
      Sensors: [
        { Sensor: "AUDIO_GUIDANCE", Status: true },
        { Sensor: "DOOR1", Status: true },
        { Sensor: "DOOR2", Status: true },
        { Sensor: "DOOR3", Status: true },
        { Sensor: "DOOR4", Status: true },
      ],
      ErrorCode: null,
      Name: "TerminalHealthResponse",
      Type: "TerminalHealthResponse",
      Detail: "OK",
    },
  },
];

module.exports = { lenientHandlers, onConnect };
