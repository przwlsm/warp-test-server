// HostCommunication (header "HostCommunication", HeaderValueConstant.cs:25). Routed (BS HostCommunicationService.cs:117-186):
// CommitTransaction, HostTotal, Reversal, DownloadConfig, UpdateHost, UpdateTransactionConfig, GetTransactionConfig,
// GetHostByActionName, GetHostByTransactionType, GetATMReceiptTemplate, GetTransactionOption. ClearState is NOT routed.
// The old mock answered CommitTransaction under Device "DnsCommunication" and DownloadConfig under "PinPad" - both wrong.
"use strict";

const { base, wrap } = require("../lib/envelope");
const { outcome, delay, readJson } = require("../lib/runtime");

const D = "HostCommunication";
// HostCommunicationResponse<T> { Data } (Dtos/Responses/HostCommunicationResponse.cs:6-33)
const withData = (name, data, opts) => wrap(D, { ...base(name, opts), Data: data });
const fx = () => readJson("fixtures/hostCommunication.json");

const handlers = {
  // CommitTransactionCompleted with CommitTransactionResponse (:860-880). Values: fixture (host answers, UNVERIFIED).
  // host.commit=declined: IsApproved false - UNVERIFIED which Detail / error code the agent pairs with a host decline.
  CommitTransaction(ctx) {
    ctx.later(delay("host"), () => {
      const data = { ...fx().commitApproved };
      if (outcome("host.commit") === "declined") data.IsApproved = false;
      ctx.send(withData("CommitTransactionCompleted", data));
    });
  },
  // ReversalCompleted with { ReversalCode, Description } (SendGeneralDataResponseAsync :940-955). Values UNVERIFIED.
  Reversal(ctx) {
    ctx.later(delay("host"), () => ctx.send(withData("ReversalCompleted", fx().reversal)));
  },
  // InjectWorkingKeyCompleted, plain (:1075-1088)
  DownloadConfig(ctx) {
    ctx.later(delay("downloadConfig"), () => ctx.send(wrap(D, base("InjectWorkingKeyCompleted"))));
  },
  // GetTransactionOptionCompleted with TransactionOptionResponse { NetworkResponse } (:1652-1668). NetworkResponse UNVERIFIED.
  GetTransactionOption(ctx) {
    ctx.later(delay("host"), () => ctx.send(withData("GetTransactionOptionCompleted", fx().transactionOption)));
  },
};

module.exports = { device: D, handlers };
