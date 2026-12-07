// Mock BridgeX agent - answers like the real agent (BridgeXAgent / BridgeXAgent.Shared, branch dev), over the agent's
// WebSocket transport, so the kiosk can be tested without hardware.
//
//   node server.js                 (or npm start)        ws://localhost:9091
//   VENDOR=genmega|hyosung|atec    vendor profile (default genmega - the UK2 non-recycler)
//   MACHINE=nonRecycler|recycler   (default: recycler for atec, else nonRecycler)
//   SCENARIO=<name>                outcome set from scenarios.json (default "default" = happy path)
//   DELAY_SCALE=0.1                scale every delay (fixtures/timing.json)
//   LENIENT=1                      also answer the commands the real agent does NOT route, and send the old
//                                  connect-time frames, exactly as the old mock did (legacy/server.old.js)
//
// HTTP control on the same port (anything else over plain HTTP gets 400, like the agent's HttpListener -
// BridgeXAgent.Shared/Infrastructure/Repositories/WebSocketInboundRepository.cs StartAsync):
//   GET /mock/state                       vendor, scenario, outcomes, machine state
//   GET /mock/scenario?name=<name>         switch scenario
//   GET /mock/set?<outcome>=<value>        change single outcomes (e.g. /mock/set?ba.accept=timeout)
//   GET /mock/reset                        reset the machine state (cash, escrow, card)
//
// Every frame's source is cited next to it in devices/*.js. Read README.md for what is verified and what is not.
"use strict";

const http = require("http");
const { URL } = require("url");
const WebSocket = require("ws");
const runtime = require("./lib/runtime");
const { state, selectScenario, resetCash } = runtime;

const PORT = Number(process.env.PORT || 9091);

// Header -> device module. Headers exactly as HeaderValueConstant.cs; routing as RequestRouterService.RouteAsync :58-165.
const kiosk = require("./devices/kiosk");
const misc = require("./devices/misc");
const ROUTES = {
  BillAcceptor: require("./devices/billAcceptor"),
  BillDispenser: require("./devices/billDispenser"),
  ReceiptPrinter: require("./devices/receiptPrinter"),
  CardReader: require("./devices/cardReader"),
  CardDispenser: misc.CardDispenser,
  BarcodeScanner: require("./devices/barcode"),
  PinPad: require("./devices/pinPad"),
  HostCommunication: require("./devices/host"),
  KioskCore: kiosk.KioskCore,
  TransactionCycle: kiosk.TransactionCycle,
  KioskStatus: kiosk.KioskStatus,
  CashManage: misc.CashManage,
  Pyramid: misc.Pyramid,
  Journal: misc.Journal,
  ApiTokenManager: misc.ApiTokenManager,
  // Indicator, CashLog: routed by the agent, not modelled here (no answer).
};
const { lenientHandlers, onConnect } = require("./devices/lenient");
// Names the old mock also accepted for real commands (LENIENT only).
const LENIENT_ALIASES = { DeviceConfig: "GetDeviceConfig", ModeRequest: "GetMode", AllDeviceStatus: "GetAllDeviceStatus", Inputdata: "InputData" };

const log = (...a) => console.log(new Date().toISOString().slice(11, 23), ...a);

// ---------------------------------------------------------------- HTTP control
const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const reply = (code, body) => {
    res.writeHead(code, { "Content-Type": "application/json" });
    res.end(JSON.stringify(body, null, 2));
  };
  try {
    if (url.pathname === "/mock/state") {
      return reply(200, { vendor: state.vendorName, machine: state.machine, lenient: state.lenient, scenario: state.scenarioName, outcomes: state.outcomes, escrow: state.escrow, card: state.card, cashDetails: runtime.cashDetails(), scenarios: Object.keys(runtime.scenarios).filter((k) => !k.startsWith("_")) });
    }
    if (url.pathname === "/mock/scenario") {
      selectScenario(url.searchParams.get("name") || "default");
      log(`scenario -> ${state.scenarioName}`);
      return reply(200, { scenario: state.scenarioName, outcomes: state.outcomes });
    }
    if (url.pathname === "/mock/set") {
      for (const [k, v] of url.searchParams) {
        let value = v;
        try {
          value = JSON.parse(v);
        } catch {
          /* plain string */
        }
        state.outcomes[k] = value;
      }
      log("outcomes ->", state.outcomes);
      return reply(200, { outcomes: state.outcomes });
    }
    if (url.pathname === "/mock/reset") {
      resetCash();
      Object.assign(state, { escrow: "EMPTY", escrowNote: null, acceptActive: false, shutterOpen: false, presentedNotes: [], card: { inserted: false, locked: false } });
      return reply(200, { reset: true });
    }
  } catch (e) {
    return reply(400, { error: e.message });
  }
  // Not a WebSocket request: the agent answers 400 (WebSocketInboundRepository.cs StartAsync).
  res.writeHead(400);
  res.end();
});

// ---------------------------------------------------------------- WebSocket
const wss = new WebSocket.Server({ server });
let current = null;

wss.on("connection", (ws) => {
  // One client at a time: a new connection replaces the previous one (WebSocketInboundRepository.HandleClientAsync).
  if (current && current !== ws && current.readyState === WebSocket.OPEN) current.close(1000, "Replaced");
  current = ws;
  log(`client connected (vendor ${state.vendorName}, scenario ${state.scenarioName}${state.lenient ? ", LENIENT" : ""})`);
  // The real agent sends nothing on connect (HandleClientAsync only creates a scope for ITerminalService).
  if (state.lenient) for (const f of onConnect) ws.send(JSON.stringify(f));

  /** Timers per device, so a cancel stops only that device's pending events. */
  const timers = new Map();
  const ctxFor = (device, params, rawData) => {
    if (!timers.has(device)) timers.set(device, new Set());
    const mine = timers.get(device);
    const ctx = {
      params,
      send(frame) {
        if (ws.readyState !== WebSocket.OPEN) return;
        const json = JSON.stringify(frame);
        const r = frame.ResponseData || frame;
        log(`  -> ${frame.Device || "(no envelope)"} ${r.Name ?? ""} ${r.Detail ?? ""} ${r.ErrorCode && r.ErrorCode !== "0000" ? r.ErrorCode : ""}`.trimEnd());
        ws.send(json);
      },
      sendRaw(text) {
        if (ws.readyState !== WebSocket.OPEN) return;
        log(`  -> (raw) ${text}`);
        ws.send(text);
      },
      later(ms, fn) {
        const id = setTimeout(() => {
          mine.delete(id);
          try {
            fn();
          } catch (e) {
            log(`  !! ${device}: ${e.stack || e}`);
          }
        }, ms);
        mine.add(id);
        return id;
      },
      cancel(id) {
        clearTimeout(id);
        mine.delete(id);
      },
      cancelAll() {
        for (const id of mine) clearTimeout(id);
        mine.clear();
      },
      log: (m) => log(`  .. ${device}: ${m}`),
    };
    return ctx;
  };

  ws.on("message", (message) => {
    const text = message.toString();
    // WebsocketRequest {Header, Payload, IsEncrypt, Token} (Application/Dtos/Requests/WebsocketRequest.cs); Payload is a
    // JSON string -> BasePayload {Name, Tag, DataParameter, ...}. Decryption is commented out in the agent
    // (WebSocketInboundRepository.cs), so an encrypted Payload fails to parse and is only logged - as here.
    let envelope;
    let payload;
    try {
      envelope = JSON.parse(text);
      payload = JSON.parse(envelope.Payload && String(envelope.Payload).trim() ? envelope.Payload : "{}");
    } catch (e) {
      log(`<- bad json (the agent logs "WS bad-json" and sends nothing): ${e.message}`);
      if (state.lenient) ws.send(JSON.stringify({ Name: "Error", Payload: "Invalid JSON format", Device: "Unknown" })); // old mock
      return;
    }
    const header = envelope.Header;
    let name = payload.Name;
    // DataParameter: a JSON string; the router unwraps a top-level "payload" / "InputData" / "data" property
    // (RequestRouterService.ExtractPayload :285-301).
    let data = {};
    let rawData = payload.DataParameter;
    try {
      const root = JSON.parse(payload.DataParameter || "{}");
      data = root;
      if (root && typeof root === "object" && !Array.isArray(root)) {
        for (const k of ["payload", "InputData", "data"]) {
          if (root[k] !== undefined && root[k] !== null) {
            data = root[k];
            break;
          }
        }
      }
      if (typeof data === "string") {
        rawData = data;
        try {
          data = JSON.parse(data); // DeserializePossiblyString
        } catch {
          /* keep the string */
        }
      }
    } catch {
      data = {};
    }
    log(`<- ${header} ${name} ${payload.DataParameter && payload.DataParameter !== "{}" ? payload.DataParameter : ""}`.trimEnd());

    if (!header) return log("   RouteAsync: missing header - nothing sent");
    if (state.lenient && LENIENT_ALIASES[name] && !(ROUTES[header] && ROUTES[header].handlers[name])) name = LENIENT_ALIASES[name];
    const route = ROUTES[header];
    const handler = route && route.handlers[name];
    if (handler) return handler(ctxFor(header, data, rawData), data || {}, rawData);

    if (state.lenient && lenientHandlers[name]) {
      log(`   LENIENT: '${name}' is not routed by the agent - answering like the old mock`);
      return lenientHandlers[name](ctxFor(`lenient:${header}`, data, rawData));
    }
    if (!route) return log(`   RouteAsync: unknown header '${header}' - nothing sent (real agent)`);
    log(`   ${header}: '${name}' is not answered by this mock (unknown to the agent, or not modelled - see README)`);
  });

  ws.on("close", () => {
    for (const set of timers.values()) for (const id of set) clearTimeout(id);
    if (current === ws) current = null;
    log("client disconnected");
  });
});

server.listen(PORT, () => {
  log(`mock BridgeX on ws://localhost:${PORT}  vendor=${state.vendorName} machine=${state.machine} scenario=${state.scenarioName}${state.lenient ? " LENIENT" : ""}`);
  log(`control: http://localhost:${PORT}/mock/state`);
});
