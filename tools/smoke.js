// Smoke test: starts the mock (fast delays), sends commands exactly as @aliyaspay/bridgex-connector does
// (BxWebSocketManager.sendData: {Header, Payload: JSON{Name, Tag, DataParameter, Timestamp, Uuid}, IsEncrypt, Token}),
// and checks event names / order / envelopes against what BridgeX sends. Run: node tools/smoke.js
"use strict";

const { spawn } = require("child_process");
const path = require("path");
const http = require("http");
const WebSocket = require("ws");

let failures = 0;
let passes = 0;
const ok = (cond, msg) => {
  if (cond) passes++;
  else {
    failures++;
    console.log(`  FAIL ${msg}`);
  }
};

function startServer(port, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(__dirname, "..", "server.js")], { env: { ...process.env, PORT: String(port), DELAY_SCALE: "0.01", ...env }, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    child.stdout.on("data", (d) => {
      out += d;
      if (out.includes("mock BridgeX on")) resolve(child);
    });
    child.stderr.on("data", (d) => process.stderr.write(d));
    child.on("exit", (code) => reject(new Error(`server exited ${code}\n${out}`)));
  });
}

const get = (port, p) =>
  new Promise((resolve) => {
    http.get({ host: "localhost", port, path: p }, (res) => {
      let body = "";
      res.on("data", (d) => (body += d));
      res.on("end", () => resolve({ status: res.statusCode, body }));
    });
  });

async function client(port) {
  const ws = new WebSocket(`ws://localhost:${port}`);
  const frames = [];
  ws.on("message", (m) => {
    const t = m.toString();
    try {
      const v = JSON.parse(t);
      frames.push(v !== null && typeof v === "object" ? v : { raw: t });
    } catch {
      frames.push({ raw: t });
    }
  });
  await new Promise((r) => ws.on("open", r));
  let uuid = 0;
  return {
    frames,
    send(header, name, data = {}) {
      const payload = { Name: name, Tag: "", DataParameter: JSON.stringify(data), Timestamp: new Date().toISOString(), Uuid: String(++uuid) };
      ws.send(JSON.stringify({ Header: header, Payload: JSON.stringify(payload), IsEncrypt: false, Token: "" }));
    },
    raw: (t) => ws.send(t),
    async take(ms) {
      await new Promise((r) => setTimeout(r, ms));
      return frames.splice(0, frames.length);
    },
    close: () => ws.close(),
  };
}

const sig = (f) => {
  if (f.raw !== undefined) return `raw:${f.raw}`;
  const r = f.ResponseData || f;
  return `${f.Device || "-"}:${r.Name}${r.Detail && r.Detail !== "OK" ? "/" + r.Detail : ""}`;
};
const rd = (f) => f.ResponseData || f;
const hasBase = (r) => ["Name", "Type", "Detail", "ErrorCode", "ErrorTitle", "ErrorDescription", "TechnicalMessage"].every((k) => k in r);

async function expectSeq(c, label, header, name, data, expected, ms = 300) {
  c.send(header, name, data);
  const got = (await c.take(ms)).map(sig);
  const pass = JSON.stringify(got) === JSON.stringify(expected);
  ok(pass, `${label}\n     expected ${JSON.stringify(expected)}\n     got      ${JSON.stringify(got)}`);
  if (pass) console.log(`  ok   ${label}`);
  return got;
}

async function genmega() {
  const port = 9391;
  const srv = await startServer(port, { VENDOR: "genmega" });
  try {
    console.log("== genmega (default)");
    const http400 = await get(port, "/");
    ok(http400.status === 400, "plain HTTP -> 400");
    const st = await get(port, "/mock/state");
    ok(st.status === 200 && JSON.parse(st.body).vendor === "Genmega", "/mock/state");

    const c = await client(port);
    ok((await c.take(100)).length === 0, "nothing sent on connect");

    c.send("KioskCore", "GetDeviceConfig");
    let f = await c.take(100);
    ok(f.length === 1 && sig(f[0]) === "KioskCore:DeviceConfigResponse" && rd(f[0]).Detail === null, `GetDeviceConfig ${f.map(sig)}`);
    const dc = rd(f[0]);
    ok(dc.Type === "DeviceConfig" && dc.MachineNumber === "TERM0001" && dc.PartnerID === "100001" && dc.AtmModel === "UK2" && dc.IsInitialSetup.IsSetUp === true && hasBase(dc), "DeviceConfig fields");

    c.send("KioskCore", "GetMode");
    f = await c.take(100);
    ok(f.length === 1 && rd(f[0]).Status === "IN SERVICE" && rd(f[0]).State === "ServiceState", "ModeResponse Status 'IN SERVICE'");

    c.send("KioskStatus", "GetAllDeviceStatus");
    f = await c.take(100);
    const all = rd(f[0]);
    ok(f[0].Device === "KioskStatus" && all.Name === "AllDeviceStatusResponse" && all.CardDispenserStatus === null && all.CashAcceptorStatus.Name === "GetBillAcceptorStatus", "AllDeviceStatus envelope");
    const ids = all.CashDetails.cassetteInfo.map((x) => x.cassetteId);
    ok(JSON.stringify(ids) === JSON.stringify(["1", "2", "REJ", "REJ", "DPC", "DPCTOTAL"]) && all.CashDetails.availableBalance === 280 && all.CashDetails.dpcBalance === 8, `cassetteInfo order / balances ${ids}`);

    c.send("KioskCore", "GetTerminalInfo");
    f = await c.take(100);
    ok(rd(f[0]).Vendor === "Genmega" && rd(f[0]).TerminalId === "100001" && rd(f[0]).CustomerNumber === "TERM0001", "GetTerminalInfoCompleted (TerminalId=PartnerID, as the agent)");

    // Bill acceptor
    await expectSeq(c, "AcceptNote -> accepted (Genmega: no ItemsInserted)", "BillAcceptor", "AcceptNote", { denominationList: [1, 5, 20, 100], currencyId: "USD", insertNoteTimeout: 60, takeNoteTimeout: 0 }, [
      "BillAcceptor:CommandReadyCompleted",
      "BillAcceptor:TaskCompleted/SHUTTER_OPEN",
      "BillAcceptor:TaskCompleted/SHUTTER_CLOSE",
      "BillAcceptor:AcceptNoteCompleted",
    ]);
    c.send("BillAcceptor", "GetBillAcceptorStatus");
    f = await c.take(100);
    ok(f.length === 1 && f[0].Device === undefined && f[0].Name === "GetBillAcceptorStatus" && f[0].EscrowStatus === "PRESENT", "GetBillAcceptorStatus flat, escrow PRESENT");
    await expectSeq(c, "CommitNote -> CommitNoteCompleted", "BillAcceptor", "CommitNote", {}, ["BillAcceptor:CommitNoteCompleted"]);
    await expectSeq(c, "duplicate CommitNote ignored", "BillAcceptor", "CommitNote", {}, []);

    c.send("BillAcceptor", "AcceptNote", { currencyId: "USD", insertNoteTimeout: 60, takeNoteTimeout: 0 });
    f = await c.take(150);
    const acc = rd(f.find((x) => rd(x).Name === "AcceptNoteCompleted"));
    ok(acc.CashInStatus === "100~1" && acc.LastRefusedCount === "0" && acc.EscrowStatus === "PRESENT" && acc.thresholdReached === false && acc.DpcBalance === 108 && hasBase(acc), `AcceptNoteCompleted fields ${JSON.stringify(acc)}`);
    await expectSeq(c, "ReturnNote (Genmega BillReturned)", "BillAcceptor", "ReturnNote", { takeNoteTimeout: 30 }, [
      "BillAcceptor:TaskCompleted/SHUTTER_OPEN",
      "BillAcceptor:ReturnNoteCompleted",
      "BillAcceptor:ItemsTaken",
      "BillAcceptor:TaskCompleted/SHUTTER_CLOSE",
    ]);
    c.send("BillAcceptor", "CommitNote");
    f = await c.take(100);
    ok(f.length === 1 && rd(f[0]).ErrorCode === "BA_0021" && rd(f[0]).Detail === "ERROR", "CommitNote with empty escrow -> BA_0021");
    await expectSeq(c, "RetractCash on Genmega -> unsupported BA_0006", "BillAcceptor", "RetractCash", {}, ["BillAcceptor:RetractCashCompleted/ERROR"]);

    // escrow return timer (Genmega ReturnTimeout = AcceptNote takeNoteTimeout)
    c.send("BillAcceptor", "AcceptNote", { currencyId: "USD", insertNoteTimeout: 60, takeNoteTimeout: 40 });
    f = (await c.take(700)).map(sig);
    ok(
      JSON.stringify(f) ===
        JSON.stringify([
          "BillAcceptor:CommandReadyCompleted",
          "BillAcceptor:TaskCompleted/SHUTTER_OPEN",
          "BillAcceptor:TaskCompleted/SHUTTER_CLOSE",
          "BillAcceptor:AcceptNoteCompleted",
          "BillAcceptor:TaskCompleted/SHUTTER_OPEN",
          "BillAcceptor:ReturnNoteCompleted",
          "BillAcceptor:ItemsTaken",
          "BillAcceptor:TaskCompleted/SHUTTER_CLOSE",
        ]),
      `escrow return timer ${JSON.stringify(f)}`,
    );

    // cancel during accept
    c.send("BillAcceptor", "AcceptNote", { currencyId: "USD", insertNoteTimeout: 60, takeNoteTimeout: 0 });
    await c.take(20);
    await expectSeq(c, "CancelAccept during accept -> CANCELLED", "BillAcceptor", "CancelAccept", {}, ["BillAcceptor:TaskCompleted/SHUTTER_CLOSE", "BillAcceptor:AcceptNoteCompleted/CANCELLED"], 200);

    await get(port, "/mock/scenario?name=accept-timeout");
    await expectSeq(c, "accept-timeout", "BillAcceptor", "AcceptNote", { currencyId: "USD", insertNoteTimeout: 5, takeNoteTimeout: 0 }, ["BillAcceptor:CommandReadyCompleted", "BillAcceptor:TaskCompleted/SHUTTER_OPEN", "BillAcceptor:TaskCompleted/SHUTTER_CLOSE", "BillAcceptor:AcceptNoteCompleted/TIMEOUT"], 200);
    await get(port, "/mock/scenario?name=accept-refused");
    await expectSeq(c, "accept-refused (Genmega)", "BillAcceptor", "AcceptNote", { currencyId: "USD", takeNoteTimeout: 0 }, ["BillAcceptor:CommandReadyCompleted", "BillAcceptor:TaskCompleted/SHUTTER_OPEN", "BillAcceptor:TaskCompleted/SHUTTER_CLOSE", "BillAcceptor:ItemsPresented"], 200);
    await get(port, "/mock/scenario?name=accept-cashbox-removed");
    c.send("BillAcceptor", "AcceptNote", { currencyId: "USD" });
    f = await c.take(100);
    ok(f.length === 1 && rd(f[0]).Name === "TaskCompleted" && rd(f[0]).ErrorCode === "BA_1001", "cashbox removed -> TaskCompleted BA_1001");
    await get(port, "/mock/scenario?name=default");

    // dispenser
    await expectSeq(c, "DispenseByCount (Genmega)", "BillDispenser", "DispenseByCount", { amount: "", count: [2, 1], takeNoteTimeout: 30, present: false }, [
      "BillDispenser:CommandReadyCompleted",
      "BillDispenser:DispenseStarted",
      "BillDispenser:DispenseNoteCompleted",
      "BillDispenser:ShutterOpened",
      "BillDispenser:ItemsPresented",
      "BillDispenser:ItemsTaken",
      "BillDispenser:ShutterClosed",
    ]);
    await get(port, "/mock/scenario?name=dispense-partial");
    c.send("BillDispenser", "DispenseByCount", { count: [2, 1] });
    f = await c.take(300);
    const dn = rd(f.find((x) => rd(x).Name === "DispenseNoteCompleted"));
    ok(dn.ErrorCode === "CD_5300" && dn.DispenseResponse.RequestedAmount === 30 && dn.DispenseResponse.DispensedAmount === 25, `partial dispense ${JSON.stringify(dn.DispenseResponse)}`);
    await get(port, "/mock/scenario?name=dispense-none");
    await expectSeq(c, "dispense-none -> CD_5301, nothing presented", "BillDispenser", "DispenseByCount", { count: [1, 0] }, ["BillDispenser:CommandReadyCompleted", "BillDispenser:DispenseNoteCompleted/ERROR"]);
    await get(port, "/mock/scenario?name=default");
    c.send("BillDispenser", "GetBillDispenserStatus");
    f = await c.take(100);
    ok(f.length === 1 && f[0].Device === undefined && f[0].Name === "CashDispenserStatusResponse" && f[0].IsAvailable === true, "GetBillDispenserStatus flat");
    await expectSeq(c, "DispenseByAmount is not routed -> nothing", "BillDispenser", "DispenseByAmount", { amount: 20 }, []);

    // card reader
    await expectSeq(c, "AcceptEmvCard", "CardReader", "AcceptEmvCard", { acceptTimeout: 60 }, ["CardReader:AcceptCardStarted", "CardReader:CardInsertCompleted", "CardReader:AcceptCardCompleted"]);
    await expectSeq(c, "EjectCard (card locked) -> taken", "CardReader", "EjectCard", {}, ["CardReader:EjectCompleted", "CardReader:CardInsertCompleted", "CardReader:CardTaken"]);
    await expectSeq(c, "EjectCard (no card) -> EjectCompleted only", "CardReader", "EjectCard", {}, ["CardReader:EjectCompleted"]);
    await expectSeq(c, "StartAcceptCard is not routed -> nothing", "CardReader", "StartAcceptCard", {}, []);

    // PIN pad
    await expectSeq(c, "EnterPin", "PinPad", "EnterPin", {}, ["PinPad:EnterPinStarted", "PinPad:SecureKeyPressed", "PinPad:SecureKeyPressed", "PinPad:SecureKeyPressed", "PinPad:SecureKeyPressed", "PinPad:EnterPinCompleted"]);
    await expectSeq(c, "InputData KEY_2 allowed", "PinPad", "InputData", { maxDigits: "1", activeKeys: "KEY_2,KEY_ENTER", terminateKeys: "KEY_ENTER", timeout: "30" }, ["PinPad:KeyPressed"]);
    await expectSeq(c, "InputData KEY_2 not in activeKeys -> nothing", "PinPad", "InputData", { maxDigits: "1", activeKeys: "KEY_5", terminateKeys: "", timeout: "30" }, []);
    await expectSeq(c, "CancelPinPad", "PinPad", "CancelPinPad", {}, ["PinPad:CancelPinPadCompleted"]);
    await expectSeq(c, "CancelEnterPin (success) publishes nothing", "PinPad", "CancelEnterPin", {}, []);

    // printer / barcode
    await expectSeq(c, "PrintWithEject", "ReceiptPrinter", "PrintWithEject", { ejectMedia: true, printData: [] }, ["ReceiptPrinter:CutCompleted"]);
    await get(port, "/mock/set?printer.print=paperOut");
    c.send("ReceiptPrinter", "PrintWithEject", {});
    f = await c.take(100);
    ok(rd(f[0]).ErrorCode === "RP_5401" && rd(f[0]).Detail === "ERROR", "paper out -> RP_5401");
    await get(port, "/mock/scenario?name=default");
    c.send("BarcodeScanner", "ReadData", { timeout: 30 });
    f = await c.take(200);
    ok(f.map(sig).join() === "BarcodeScanner:startScanningCompleted,BarcodeScanner:ReadDataCompleted" && rd(f[1]).ReadData === "799366461560006371682882520102", `ReadData ${f.map(sig)}`);

    // transaction cycle
    c.send("TransactionCycle", "TransactionStartMessage", { transactionType: "BBRK", transactionStartTime: new Date().toISOString(), transactionId: "" });
    f = await c.take(100);
    ok(f.length === 1 && rd(f[0]).Name === "TransactionStartResponse" && rd(f[0]).ErrorCode === "BBRK" && /^[0-9a-f-]{36}$/.test(rd(f[0]).JournalId), `TransactionStartResponse ${JSON.stringify(rd(f[0]))}`);
    await expectSeq(c, "TransactionEndMessage", "TransactionCycle", "TransactionEndMessage", { transactionId: "x" }, ["TransactionCycle:TransactionEndResponse"]);
    await expectSeq(c, "old TransactionStart name is not routed", "TransactionCycle", "TransactionStart", {}, []);

    // host
    await expectSeq(c, "CommitTransaction", "HostCommunication", "CommitTransaction", {}, ["HostCommunication:CommitTransactionCompleted"], 100);
    await expectSeq(c, "DownloadConfig", "HostCommunication", "DownloadConfig", {}, ["HostCommunication:InjectWorkingKeyCompleted"], 100);

    // SetAppMode
    c.send("KioskCore", "SetAppMode", { mode: "ATM" });
    f = await c.take(100);
    ok(f.map(sig).join() === "AppManager:SetModeResponse,raw:true", `SetAppMode ${f.map(sig)}`);

    // bad json -> nothing
    c.raw("{not json");
    ok((await c.take(50)).length === 0, "bad json -> nothing");
    c.close();
  } finally {
    srv.kill();
  }
}

async function hyosung() {
  const port = 9392;
  const srv = await startServer(port, { VENDOR: "hyosung", SCENARIO: "return-not-taken" });
  try {
    console.log("== hyosung");
    const c = await client(port);
    c.send("BillAcceptor", "AcceptNote", { currencyId: "USD", takeNoteTimeout: 0 });
    let f = (await c.take(200)).map(sig);
    ok(f.includes("BillAcceptor:ItemsInserted"), `Hyosung sends ItemsInserted ${f}`);
    await expectSeq(c, "returned note not taken -> ItemsTaken TIMEOUT", "BillAcceptor", "ReturnNote", { takeNoteTimeout: 5 }, ["BillAcceptor:ReturnNoteCompleted", "BillAcceptor:ItemsTaken/TIMEOUT"], 300);
    c.send("KioskCore", "GetTerminalInfo");
    f = await c.take(100);
    ok(rd(f[0]).Vendor === "Hyosung", "Vendor follows VENDOR");
    c.close();
  } finally {
    srv.kill();
  }
}

async function lenient() {
  const port = 9393;
  const srv = await startServer(port, { LENIENT: "1" });
  try {
    console.log("== LENIENT=1");
    const c = await client(port);
    const f = await c.take(100);
    ok(f.length === 2 && rd(f[0]).Name === "ModeResponse" && rd(f[1]).Name === "TerminalHealthResponse", "old connect frames");
    await expectSeq(c, "StartAcceptCard answered like the old mock", "CardReader", "StartAcceptCard", {}, ["CardReader:CommandReadyCompleted"], 2100);
    c.close();
  } finally {
    srv.kill();
  }
}

(async () => {
  try {
    await genmega();
    await hyosung();
    await lenient();
  } catch (e) {
    failures++;
    console.log(e);
  }
  console.log(`\n${passes} passed, ${failures} failed`);
  process.exit(failures ? 1 : 0);
})();
