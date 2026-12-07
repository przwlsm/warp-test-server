// CardDispenser, Pyramid, Journal, CashManage, ApiTokenManager. Names and envelopes checked in BridgeX; data values are
// the old mock's (UNVERIFIED shapes where noted).
"use strict";

const { base, wrap } = require("../lib/envelope");
const { delay, readJson } = require("../lib/runtime");

const fixture = (name) => {
  const f = readJson(`fixtures/${name}.json`);
  delete f._source;
  return f;
};

// CardDispenser (header "CardDispenser"; BS CardDispenserService.cs:74-160). Event names: DispenseCardCompleted :475,
// EjectCompleted :571, RetrieveCompleted :633, GetCardDispenserStatusCompleted (DeviceEventConstant). Data shapes UNVERIFIED.
const cardDispenser = {
  DispenseWait(ctx) {
    ctx.later(delay("cardDispenser"), () => ctx.send(wrap("CardDispenser", { ...base("DispenseCardCompleted"), Data: fixture("cardDispenser").dispenseData })));
  },
  Eject(ctx) {
    ctx.later(delay("cardDispenser"), () => ctx.send(wrap("CardDispenser", base("EjectCompleted"))));
  },
  Retrieve(ctx) {
    ctx.later(delay("cardDispenser"), () => ctx.send(wrap("CardDispenser", base("RetrieveCompleted"))));
  },
  GetCardDispenserStatus(ctx) {
    const s = readJson("fixtures/statuses.json").cardDispenser;
    ctx.later(delay("cardDispenser"), () => ctx.send(wrap("CardDispenser", { ...base("GetCardDispenserStatusCompleted"), Data: { IsConnected: true, ...s } })));
  },
};

// Pyramid (header "Pyramid" -> SentryService; BS SentryService.cs:41-66). PyramidCodeValidationResponse (:789-790,
// Dtos/Responses/PyramidCodeValidationResponse.cs:8-34).
const pyramid = {
  PyramidCodeValidation(ctx) {
    ctx.later(delay("pyramid"), () => ctx.send(wrap("Pyramid", { ...base("PyramidCodeValidationResponse"), ...fixture("pyramid") })));
  },
};

// Journal (header "Journal"; BS JournalService.cs:51-70). GetJournal -> GetJournalCompleted (JournalCommandConstant,
// :164-165) with JournalDataResponse.Data (Dtos/Responses/JournalDataResponse.cs:11). Data shape UNVERIFIED (old mock).
const journal = {
  GetJournal(ctx) {
    ctx.later(delay("journal"), () => ctx.send(wrap("Journal", { ...base("GetJournalCompleted"), Data: fixture("journal").Data })));
  },
};

// CashManage (HeaderValueConstant.CashManager = "CashManage"; BS CassetteInfoService.cs:146-243). CashManagerResponse<T>
// { Data } (Dtos/Responses/CashManagerResponse.cs:11/42). Names from Common/Constants/CashManageConstant.cs:38-43 - the
// old mock's ClearCassetteTotalResponse / ClearDayTotalResponse are really ClearCassetteTotalCompleted / ClearDayTotalCompleted.
const cashManage = {
  GetCassetteTotal(ctx) {
    ctx.later(delay("cashManage"), () => ctx.send(wrap("CashManage", { ...base("GetCassetteTotalResponse"), Data: fixture("cashManage").totalText })));
  },
  GetDayTotal(ctx) {
    ctx.later(delay("cashManage"), () => ctx.send(wrap("CashManage", { ...base("GetDayTotalResponse"), Data: fixture("cashManage").totalText })));
  },
  // UNVERIFIED: the cassette info Data ClearCassetteTotal sends (:2706) - null here.
  ClearCassetteTotal(ctx) {
    ctx.later(delay("cashManage"), () => ctx.send(wrap("CashManage", { ...base("ClearCassetteTotalCompleted"), Data: null })));
  },
  ClearDayTotal(ctx) {
    ctx.later(delay("cashManage"), () => ctx.send(wrap("CashManage", { ...base("ClearDayTotalCompleted"), Data: null }))); // :2557 (Data null)
  },
};

// ApiTokenManager (header "ApiTokenManager"; BS AccessTokenClient.cs:83-110). AuthTokenResponse fields
// (Dtos/Responses/AuthTokenResponse.cs:8-13). Names: GetApiTokenCompleted (AuthTokenResponse :329),
// AdminLoginCompleted (:576). Values: old mock (UNVERIFIED).
const apiToken = {
  GetApiToken(ctx) {
    ctx.later(delay("token"), () => ctx.send(wrap("ApiTokenManager", { ...base("GetApiTokenCompleted"), ...fixture("apiToken").GetApiTokenCompleted })));
  },
  GetAdminLoginApiToken(ctx) {
    ctx.later(delay("token"), () => ctx.send(wrap("ApiTokenManager", { ...base("AdminLoginCompleted"), ...fixture("apiToken").AdminLoginCompleted })));
  },
};

module.exports = {
  CardDispenser: { device: "CardDispenser", handlers: cardDispenser },
  Pyramid: { device: "Pyramid", handlers: pyramid },
  Journal: { device: "Journal", handlers: journal },
  CashManage: { device: "CashManage", handlers: cashManage },
  ApiTokenManager: { device: "ApiTokenManager", handlers: apiToken },
};
