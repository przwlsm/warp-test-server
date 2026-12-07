// Mock runtime: vendor / machine profile, the active scenario, the simulated machine state, delays.
"use strict";

const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));

// The vendor names the agent uses (BridgeXAgent/Infrastructure/InfrastructureDeviceCollectionExtensions.cs:53-87).
const VENDORS = { genmega: "Genmega", hyosung: "Hyosung", atec: "Atec" };

const vendorKey = String(process.env.VENDOR || "genmega").toLowerCase();
if (!VENDORS[vendorKey]) throw new Error(`mock: VENDOR must be one of ${Object.keys(VENDORS).join(", ")}`);
const machine = String(process.env.MACHINE || (vendorKey === "atec" ? "recycler" : "nonRecycler"));
const lenient = process.env.LENIENT === "1";
const scale = Number.isFinite(Number(process.env.DELAY_SCALE)) && process.env.DELAY_SCALE !== undefined ? Number(process.env.DELAY_SCALE) : 1;

const scenarios = readJson("scenarios.json");
const timing = readJson("fixtures/timing.json");

const state = {
  vendor: vendorKey,
  vendorName: VENDORS[vendorKey],
  machine,
  lenient,
  scenarioName: "default",
  outcomes: {},
  // machine state
  cash: null, // cashSummary.json copy, changed by dispenses / commits
  escrow: "EMPTY", // BxEscrowStatus (Common/Enums/BxEscrowStatus.cs: UNKNOWN, EMPTY, PRESENT)
  escrowNote: null, // { denomination }
  acceptActive: false,
  commitDoneThisCycle: false, // BillAcceptorService._commitCompletedForCurrentCycle (:546, :1600-1606)
  shutterOpen: false,
  acceptTakeNoteTimeout: 0, // AcceptNote TakeNoteTimeout (BillAcceptorService.cs:1384-1385)
  presentedNotes: [], // dispensed and not yet taken (for RetractCash)
  card: { inserted: false, locked: false },
  noteIndex: 0,
  readIndex: 0,
  journalSeq: 0,
};

function resetCash() {
  state.cash = readJson("fixtures/cashSummary.json");
}
resetCash();

function selectScenario(name) {
  if (!scenarios[name] || name.startsWith("_")) throw new Error(`unknown scenario '${name}'`);
  state.scenarioName = name;
  state.outcomes = { ...scenarios.default, ...scenarios[name] };
}
selectScenario(process.env.SCENARIO || "default");

const outcome = (key) => state.outcomes[key];

const delay = (key) => {
  const ms = timing[key];
  if (typeof ms !== "number") throw new Error(`mock: no timing '${key}' in fixtures/timing.json`);
  return Math.round(ms * scale);
};
/** A real-world duration (seconds from a request parameter) scaled like the fixture delays. */
const seconds = (s) => Math.round(s * 1000 * scale);

/**
 * CassetteStatusResponse exactly as CassetteRepository.GetCassetteDetailResponseAsync builds it
 * (BridgeXAgent.Shared/Infrastructure/Repositories/CassetteRepository.cs:321-383; item fields from
 * Domain/Models/CassetteDetail.cs - isAvailable, cassetteId, denom, count; balances from Domain/Models/CassetteStatus.cs).
 */
function cashDetails() {
  const c = state.cash;
  const info = [];
  for (const k of c.cassettes) info.push({ isAvailable: !!k.installed, cassetteId: String(k.cassetteNo), denom: k.denomination, count: k.noteCount });
  for (const k of c.cassettes) info.push({ isAvailable: !!k.installed, cassetteId: "REJ", denom: k.denomination, count: k.rejected });
  for (const d of [1, 5, 10, 20, 50, 100]) {
    const n = Number(c.cashIn[String(d)] || 0);
    if (n !== 0) info.push({ isAvailable: true, cassetteId: "DPC", denom: d, count: n }); // MapDpcCassetteResponse :210-218
  }
  const dpcTotalCount = [1, 5, 10, 20, 50, 100].reduce((s, d) => s + Number(c.cashIn[String(d)] || 0), 0);
  info.push({ isAvailable: true, cassetteId: "DPCTOTAL", denom: 0, count: dpcTotalCount }); // :366-368 (ApplicationConstant.DPCTOTAL)
  const availableBalance = c.cassettes.reduce((s, k) => s + k.noteCount * k.denomination, 0);
  const dpcBalance = [1, 5, 10, 20, 50, 100].reduce((s, d) => s + Number(c.cashIn[String(d)] || 0) * d, 0);
  return {
    currentBalance: availableBalance + dpcBalance,
    availableBalance,
    dpcBalance,
    cassetteInfo: info,
    IsCashBoxAvailable: !!c.isCashBoxAvailable,
  };
}

module.exports = { root, readJson, state, scenarios, selectScenario, outcome, delay, seconds, cashDetails, resetCash, VENDORS };
