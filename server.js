const WebSocket = require("ws");
const PORT = 9091;
let clientIdCounter = 0;
// Add flag so TerminalHealthResponse messages are sent only once globally
let terminalHealthSent = false;

let acceptCardCounter = 0;

let inputDataCounter = 0;

// Add counter for dynamic denominations
let acceptNoteCounter = 0;
const denominations = ["100~1"]; // Rotate through these denominations for each AcceptNote call

let count = 0;

// Add this counter variable at the top with other counters (around line 20-30)
let enterPinCounter = 0;

// add separate persisting counter for AcceptNoteCompleted parity
let acceptNoteCompletedCounter = 0;

// add counter for ReadData parity
let readDataCounter = 0;

// add counter for cassette count increment
let cassetteCountIncrement = 0;

// add counter for GetDeviceConfig parity
let getDeviceConfigCounter = 0;

let pyramidHashCounter = 0; // Add this with your other counter variables

let commitTransactionCounter = 0;

// add counter for GetATMReceiptTemplate (2nd call returns a plain string)
let getATMReceiptTemplateCounter = 0;

const wss = new WebSocket.Server({ port: PORT }, () => {
  console.log(`✅ WebSocket server running at ws://localhost:${PORT}`);
});

wss.on("connection", (ws) => {
  ws.id = ++clientIdCounter;
  console.log(`🔌 Client #${ws.id} connected`);

  // // Send ModeResponse immediately upon connection
  ws.send(
    JSON.stringify({
      Device: "KioskCore",
      ResponseData: {
        State: "ServiceState",
        Status: "IN_SERVICE",
        Name: "ModeResponse",
        Type: "ModeResponse",
        Detail: null,
      },
    }),
  );
  ws.send(
    JSON.stringify({
      Device: "KioskCore",
      ResponseData: {
        Sensors: [
          { Sensor: "AUDIO_GUIDANCE", Status: false },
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
    }),
  );

  // setTimeout(() => {
  //   ws.send(
  //     JSON.stringify({
  //       Device: "KioskCore",
  //       ResponseData: {
  //         Sensors: [
  //           { Sensor: "AUDIO_GUIDANCE", Status: false },
  //           { Sensor: "DOOR1", Status: true },
  //           { Sensor: "DOOR2", Status: true },
  //           { Sensor: "DOOR3", Status: true },
  //           { Sensor: "DOOR4", Status: true },
  //         ],
  //         ErrorCode: null,
  //         Name: "TerminalHealthResponse",
  //         Type: "TerminalHealthResponse",
  //         Detail: "OK",
  //       },
  //     }),
  //   );
  //   console.log("🔊 [KioskCore] TerminalHealthResponse sent — AUDIO_GUIDANCE: false");
  // }, 5000);

  setTimeout(() => {
    ws.send(
      JSON.stringify({
        Device: "KioskCore",
        ResponseData: {
          Name: "GrpcConnectionCheckCompleted",
          Detail: "Ok",
        },
      }),
    );
  }, 3000);
  // ws.send(
  //   JSON.stringify({
  //     Type: "GetTimeZoneResponse",
  //     Name: "GetTimeZoneResponse",
  //     Detail: "OK",
  //     TimeZone: "USA",
  //     Device: "KioskCore",
  //   })
  // );
  // Send TerminalHealthResponse only once across the whole server lifetime
  // if (!terminalHealthSent) {
  //   terminalHealthSent = true;

  //   setTimeout(() => {
  //     ws.send(
  //       JSON.stringify({
  //         SensorType: "DOOR2",
  //         Status: true,
  //         ErrorCode: null,
  //         Name: "TerminalHealthResponse",
  //         Type: "TerminalHealthResponse",
  //         Detail: "OK",
  //       })
  //     );
  //   }, 500);

  //   setTimeout(() => {
  //     ws.send(
  //       JSON.stringify({
  //         SensorType: "DOOR2",
  //         Status: false,
  //         ErrorCode: null,
  //         Name: "TerminalHealthResponse",
  //         Type: "TerminalHealthResponse",
  //         Detail: "OK",
  //       })
  //     );
  //   }, 10000);

  //   setTimeout(() => {
  //     ws.send(
  //       JSON.stringify({
  //         SensorType: "DOOR2",
  //         Status: true,
  //         ErrorCode: null,
  //         Name: "TerminalHealthResponse",
  //         Type: "TerminalHealthResponse",
  //         Detail: "OK",
  //       })
  //     );
  //   }, 20000);

  //   setTimeout(() => {
  //     ws.send(
  //       JSON.stringify({
  //         SensorType: "DOOR2",
  //         Status: false,
  //         ErrorCode: null,
  //         Name: "TerminalHealthResponse",
  //         Type: "TerminalHealthResponse",
  //         Detail: "OK",
  //       })
  //     );
  //   }, 30000);
  // }
  console.log(`📤 Sent ModeResponse to Client #${ws.id}`);

  ws.on("message", (message) => {
    try {
      const data = JSON.parse(message);
      const header = data.Header || data.Name;
      const parsedPayload = JSON.parse(data.Payload || "{}");
      const requestName = parsedPayload.Name;

      console.log(`📩 Client #${ws.id} sent:`, header, parsedPayload);

      //       if (requestName === "GetEnabledDevices") {
      //   setTimeout(() => {
      //     ws.send(
      //       JSON.stringify({
      //         Type: "GetEnabledDevicesResponse",
      //         Name: "GetEnabledDevicesResponse",
      //         Detail: "OK",
      //         CardReader: true,
      //         CardDispenser: false,
      //         BarcodeScanner: true,
      //         BillAcceptor: true,
      //         ReceiptPrinter: true,
      //         CashDispenser: true,
      //         Pinpad: true,
      //         Indicator: false,
      //         ATMProvider: "BridgeX",
      //         Vendor: "Hyosung",
      //         CustomerNumber: "CUST-001",
      //         TerminalId: "TERM-0042",
      //         Model: "MX8800",
      //         HostConfig: [
      //           { TerminalId: "TERM-0042", KeyMode: 1, TransactionType: 2 },
      //         ],
      //         ErrorCode: "0000",
      //         ErrorTitle: null,
      //         ErrorDescription: null,
      //         TechnicalMessage: null,
      //         Device: "KioskCore",
      //       }),
      //     );
      //   }, 1000);
      // }

      // if (requestName === "GetTerminalInfo") {
      //   setTimeout(() => {
      //     ws.send(
      //       JSON.stringify({
      //         Type: "GetTerminalInfoCompleted",
      //         Name: "GetTerminalInfoCompleted",
      //         Detail: "OK",
      //         Vendor: "Hyosung",
      //         AtmType: "NonRecycler",
      //         AtmProvider: "BridgeX",
      //         Model: "MX8800",
      //         TerminalId: "TERM-0042",
      //         CustomerNumber: "CUST-001",
      //         IsCardReaderAvailable: true,
      //         IsCardDispenserAvailable: false,
      //         IsBarcodeScannerAvailable: true,
      //         IsBillAcceptorAvailable: true,
      //         IsReceiptPrinterAvailable: true,
      //         IsCashDispenserAvailable: true,
      //         IsPinpadAvailable: true,
      //         IsIndicatorAvailable: false,
      //         HostConfigResponses: [
      //           {
      //             TerminalId: "TERM-0042",
      //             KeyMode: 3, // PinPadKeyMode.TRIPLE_DES
      //             TransactionType: 2, // TXN_TYPE.PIN_LESS
      //           },
      //         ],
      //         ErrorCode: "0000",
      //         ErrorTitle: "Success",
      //         ErrorDescription: "Operation completed successfully.",
      //         TechnicalMessage: null,
      //         Device: "KioskCore",
      //       }),
      //     );
      //   }, 1000);
      // }
      if (requestName === "GetTerminalInfo") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Device: "KioskCore",
              ResponseData: {
                Name: "GetTerminalInfoCompleted",
                Type: "GetTerminalInfoCompleted",
                Detail: "OK",
                ErrorCode: "0000",
                ErrorTitle: "Success",
                ErrorDescription: "Success",
                TechnicalMessage: "",
                Vendor: "Hyosung",
                ATMProvider: "liliatm",
                Model: "MX8800",
                AtmType: "NonRecycler",
                TerminalId: "TERM0001",
                CustomerNumber: "10001",
                IsCardReaderAvailable: true,
                IsCardDispenserAvailable: false,
                IsBarcodeScannerAvailable: true,
                IsBillAcceptorAvailable: true,
                IsReceiptPrinterAvailable: true,
                IsCashDispenserAvailable: true,
                IsPinpadAvailable: true,
                IsIndicatorAvailable: true,
                HostConfig: [
                  {
                    TerminalId: "TERM0001",
                    KeyMode: "TR31",
                    TransactionType: "ATM",
                  },
                ],
              },
            }),
          );
        }, 2000);
      }

      /** -------------------------------
       * DEVICE INITIALIZATION RESPONSE:
       * ------------------------------- */
      if (requestName === "InitializeDevice") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "InitializeDeviceCompleted",
              Name: "InitializeDeviceCompleted",
              Detail: "OK",
              Device: header,
              ErrorCode: "0000",
            }),
          );
        }, 3000);
      }

      /** -------------------------------
       * GETAPI TOKEN RESPONSE:
       * ------------------------------- */
      if (requestName === "GetApiToken") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "GetApiTokenCompleted",
              Name: "GetApiTokenCompleted",
              Detail: "OK",
              ErrorCode: null,
              Device: "ApiTokenManager",
              AccessToken:
                "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyNmU0NDFkMi1kNTA4LTQyMzYtODhhZi03Yzc0YmY1MWU3ODgiLCJ1bmlxdWVfbmFtZSI6IlRFUk0wMDAxIiwianRpIjoiYzRkYTFiN2MtMDU5OC00MTllLTgxMDctNTM5YWFlNzUxZWE2IiwidWlkIjoiMjZlNDQxZDItZDUwOC00MjM2LTg4YWYtN2M3NGJmNTFlNzg4IiwidHlwIjoiYWNjZXNzIiwiZ3JhbnQiOiJ0ZXJtaW5hbCIsImV4cCI6MTc5MzQyMTc2MywiaXNzIjoiaHR0cDovL2xvY2FsaG9zdDo1MDAwIiwiYXVkIjoiaHR0cDovL2xvY2FsaG9zdDo0MjAwIn0.vYT00niO8PAj0l11ZXuT6OMhIAPf0b1cGciNogQcwY4",
              TokenType: "Bearer",
              ExpiresIn: 3600,
              Scope: "admin",
            }),
          );
        }, 1000);
      }

      /** -------------------------------
       * ADMIN LOGIN API TOKEN RESPONSE:
       * ------------------------------- */
      if (requestName === "GetAdminLoginApiToken") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "AdminLoginCompleted",
              Name: "AdminLoginCompleted",
              Detail: "OK",
              ErrorCode: null,
              ErrorTitle: null,
              ErrorDescription: null,
              Device: "ApiTokenManager",
              AccessToken:
                "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyNmU0NDFkMi1kNTA4LTQyMzYtODhhZi03Yzc0YmY1MWU3ODgiLCJ1bmlxdWVfbmFtZSI6IlRFUk0wMDAxIiwianRpIjoiNzQyOTc0MzQtNzAzMi00OWUxLWFmM2YtY2JiZjY2NjI3ZmRlIiwidWlkIjoiMjZlNDQxZDItZDUwOC00MjM2LTg4YWYtN2M3NGJmNTFlNzg4IiwidHlwIjoiYWNjZXNzIiwiZ3JhbnQiOiJ0ZXJtaW5hbCIsImV4cCI6MTc5Mzc2NTc1OSwiaXNzIjoiaHR0cDovL2xvY2FsaG9zdDo1MDAwIiwiYXVkIjoiaHR0cDovL2xvY2FsaG9zdDo0MjAwIn0.lvWOLUISjAILi9DHufwotIH-i6pIfpXtFrAZvtyZbDQ",
              TokenType: "Bearer",
              ExpiresIn: 7200,
              Scope: "admin",
            }),
          );
        }, 1000);
      }

      /** -------------------------------
       * SET TERMINAL PASSWORDS RESPONSE:
       * ------------------------------- */
      if (requestName === "SetTerminalPasswords") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "SetTerminalPasswordsCompleted",
              Name: "SetTerminalPasswordsCompleted",
              Detail: "OK",
              ErrorCode: "0000",
              ErrorTitle: null,
              ErrorDescription: null,
              Device: "ApiTokenManager",
            }),
          );
        }, 1000);
      }
      /** -------------------------------
       * KIOSKCORE DEVICE RESPONSES
       * ------------------------------- */
      if (requestName === "GetDeviceConfig" || requestName === "DeviceConfig") {
        getDeviceConfigCounter++;
        const isEvenGetDeviceConfig = getDeviceConfigCounter % 2 === 0;
        const isSettlementRequired = isEvenGetDeviceConfig ? false : false;

        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Device: "KioskCore",
              ResponseData: {
                ApplicationVersion: "02.00.05.09",
                MachineNumber: "TERM0001", // "TERM0001", //RAAS1003
                PartnerID: "100001",
                CardReaderType: "MOTOR",
                CashDispenserType: "BRM",
                CashAcceptorType: "BRM",
                NFCReaderType: "P2P",
                FingerprintReaderType: "NONE",
                ReceiptPrinterType: "NORMAL",
                ResolutionWidth: "1024",
                ResolutionHeight: "768",
                LocationX: "0",
                LocationY: "0",
                HelpActive: null,
                VideoDeviceName: "USB Video Device",
                AudioDeviceName: "",
                SecondaryAudioDeviceName: "",
                MicDeviceName: "",
                SecondaryMicDeviceName: "",
                MicVolume: "80",
                Name: "DeviceConfigResponse",
                Type: "DeviceConfig",
                Detail: null,
                KioskCassettes: [1, 2],
                AtmCassettes: [1, 2],
                IsInitialSetup: {
                  IsSetUp: true,
                  ErrorCode: "1234",
                  Description: "Initial setup pending",
                },
                PinPadKeyManagement: {
                  DeviceStatusValue: "DEVONLINE",
                  IsKeyManagementCompleted: true,
                  Status: "IN_SERVICE",
                  ErrorCode: "0000",
                  Message: "Operation completed successfully.",
                  IsPasswordChanged: true,
                  IsFixed: true,
                  IsInjectedTransmitKey: true,
                  IsInjectedNonPinWorkingKey: true,
                },
                IsSettlementRequired: false, // isSettlementRequired,
                AtmModel: "UK2",
                // AtmProvider: "liliatm",
                AtmTransactionConfig: {
                  DispensedMode: 0,
                  SurchargeAmount: 0,
                  SurchargePercentage: 0,
                  FastCashAmounts: ["20.00", "40.00", "60.00", "100.00"],
                  DccEnabled: false,
                  MacEnabled: false,
                  MinTransactionAmount: 10,
                  MaxTransactionAmount: 200,
                  AtmCassettes: [1],
                  KioskCassettes: [1, 2],
                  IsCassetteSeparationRequired: true,
                },
              },
            }),
          );
        }, 500);

        //   setTimeout(() => {
        //     ws.send(
        //       JSON.stringify({
        //         Device: "KioskCore",
        //         ResponseData: {
        //           ApplicationVersion: "02.00.05.09",
        //           MachineNumber: "TERM0001",
        //           PartnerID: "1",
        //           CardReaderType: "MOTOR",
        //           CashDispenserType: "BRM",
        //           CashAcceptorType: "BRM",
        //           NFCReaderType: "P2P",
        //           FingerprintReaderType: "NONE",
        //           ReceiptPrinterType: "NORMAL",
        //           ResolutionWidth: "1024",
        //           ResolutionHeight: "768",
        //           LocationX: "0",
        //           LocationY: "0",
        //           HelpActive: null,
        //           VideoDeviceName: "USB Video Device",
        //           AudioDeviceName: "",
        //           SecondaryAudioDeviceName: "",
        //           MicDeviceName: "",
        //           SecondaryMicDeviceName: "",
        //           MicVolume: "80",
        //           Name: "DeviceConfigResponse",
        //           Type: "DeviceConfig",
        //           Detail: null,
        //           IsInitialSetup: true,
        //           IsSettlementRequired: false,
        //           AtmModel: "UK2",
        //         },
        //       }),
        //     );
        //   }, 20000);
      }

      if (requestName === "GetMode" || requestName === "ModeRequest") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Device: "KioskCore",
              ResponseData: {
                State: "ServiceState",
                Status: "IN_SERVICE",
                Name: "ModeResponse",
                Type: "ModeResponse",
                Detail: null,
              },
            }),
          );
        }, 500);
      }

      if (requestName === "GetJournal") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "GetJournalCompleted",
              Name: "GetJournalCompleted",
              Detail: "OK",
              Data: {
                totalCount: 11,
                result: [
                  {
                    terminalId: "ATM-DEL-001",
                    sequenceNumber: "0086",
                    journalName: "Withdrawal",
                    journalId: "JRN-044001",
                    journalType: 0,
                    amount: 0.4444,
                    createdTime: "2026-01-16T18:05:16",
                    status: "SUCCESS",
                    description: "Cash withdrawal completed successfully",
                    displayData:
                      "Type                :Transaction\r\nTitle                :BILLBREAK\r\nDate \u0026      :07/08/2026 10:10:47\r\nSequence No.         :ILP_0405\r\nTerminal Id          :RAAS1003\r\nTransaction Id\r\n        RAAS1003-262191000027726\r\nTransaction          :BILLBREAK\r\nTransac     :ReversalTransaction\r\nTransac     :07/08/2026 10:10:32\r\nTransac     :07/08/2026 10:10:47\r\nTransaction Amt      :$10.00\r\nTransaction Fees     :$0.00\r\nPrint req.count      :1\r\nPrinted count        :1\r\nDeposited Amt        :$10\r\nRequest Amount       :$5\r\nDispensed Amt        :$5\r\nStatus               :COMPLETED\r\n-----------------\r\nDeposited Details\r\n-----------------\r\n$10 x 1\r\n\r\n-----------------\r\nDispensed Details\r\n-----------------\r\nCST 1 Dispense       :$5x1\r\nCST 1 Rejected       :$5x0\r\nCST 1 Before         :50\r\nCST 1 After          :49\r\n\r\n----------------------------------------\r\nEvents\r\n----------------------------------------\r\n\u2022 RP_Device Online\r\n\u2022 RP_Device Online\r\n\u2022 RP_Print Completed\r\n\u2022 RP_Device Online\r\n\u2022 RP_Device Online\r\n\u2022 RP_Print Completed\r\n\u2022 RP_Cut Completed\r\n\u2022 RP_Receipt Printed\r\n\u2022 CA_Denominations Configured\r\n\u2022 CA_Accept Note Started\r\n\u2022 CA_Bill Accepted(10~1)\r\n\u2022 CA_Bill Stacked\r\n\u2022 CD_Dispense Completed\r\n\r\n----------------------------------------\r\nErrors\r\n----------------------------------------\r\n\u2022 None\r\n",
                    Status: "Incomplete",
                    Description:
                      "Recovered incomplete transaction from temp file",
                  },
                  {
                    terminalId: "ATM-DEL-001",
                    sequenceNumber: "0087",
                    journalName: "Event Journal",
                    journalType: 1,
                    createdTime: "2026-01-16T18:06:22",
                    status: "WARNING",
                    description: "Low cash alert triggered for cassette 1",
                    displayData:
                      "DEVICE STATUS CHANGE; CASH DISPENSER; LOW CASH ALERT",
                  },
                  {
                    terminalId: "ATM-DEL-001",
                    sequenceNumber: "0088",
                    journalName: "Transaction Journal",
                    journalType: 0,
                    createdTime: "2026-01-16T18:07:45",
                    status: "SUCCESS",
                    description: "Balance inquiry completed",
                    displayData:
                      "BALANCE INQUIRY; ACCOUNT FROM CHECKING; BALANCE ₹2,450.50;",
                  },
                  {
                    terminalId: "ATM-DEL-001",
                    sequenceNumber: "0089",
                    journalName: "Event Journal",
                    journalType: 1,
                    createdTime: "2026-01-16T18:08:10",
                    status: "INFO",
                    description: "Receipt printer paper level low",
                    displayData:
                      "DEVICE MAINTENANCE; RECEIPT PRINTER; PAPER LOW",
                  },

                  {
                    terminalId: "ATM-DEL-001",
                    sequenceNumber: "0086",
                    journalName: "Transaction Journal",
                    journalType: 0,
                    createdTime: "2026-01-16T18:05:16",
                    status: "SUCCESS",
                    description: "Cash withdrawal completed successfully",
                    displayData:
                      "NORMAL TRANSACTION; *WITHDRAWAL*; ACCOUNT FROM SAVINGS; REQUESTED ₹500.00;",
                  },
                  {
                    terminalId: "ATM-DEL-001",
                    sequenceNumber: "0086",
                    journalName: "Transaction Journal",
                    journalType: 0,
                    createdTime: "2026-01-16T18:05:16",
                    status: "SUCCESS",
                    description: "Cash withdrawal completed successfully",
                    displayData:
                      "NORMAL TRANSACTION; *WITHDRAWAL*; ACCOUNT FROM SAVINGS; REQUESTED ₹500.00;",
                  },
                  {
                    terminalId: "ATM-DEL-001",
                    sequenceNumber: "0086",
                    journalName: "Transaction Journal",
                    journalType: 0,
                    createdTime: "2026-01-16T18:05:16",
                    status: "SUCCESS",
                    description: "Cash withdrawal completed successfully",
                    displayData:
                      "NORMAL TRANSACTION; *WITHDRAWAL*; ACCOUNT FROM SAVINGS; REQUESTED ₹500.00;",
                  },
                  {
                    terminalId: "ATM-DEL-001",
                    sequenceNumber: "0086",
                    journalName: "Transaction Journal",
                    journalType: 0,
                    createdTime: "2026-01-16T18:05:16",
                    status: "SUCCESS",
                    description: "Cash withdrawal completed successfully",
                    displayData:
                      "NORMAL TRANSACTION; *WITHDRAWAL*; ACCOUNT FROM SAVINGS; REQUESTED ₹500.00;",
                  },
                  {
                    terminalId: "ATM-DEL-001",
                    sequenceNumber: "0086",
                    journalName: "Transaction Journal",
                    journalType: 0,
                    createdTime: "2026-01-16T18:05:16",
                    status: "SUCCESS",
                    description: "Cash withdrawal completed successfully",
                    displayData:
                      "NORMAL TRANSACTION; *WITHDRAWAL*; ACCOUNT FROM SAVINGS; REQUESTED ₹500.00;",
                  },
                  {
                    terminalId: "ATM-DEL-001",
                    sequenceNumber: "0086",
                    journalName: "Transaction Journal",
                    journalType: 0,
                    createdTime: "2026-01-16T18:05:16",
                    status: "SUCCESS",
                    description: "Cash withdrawal completed successfully",
                    displayData:
                      "Type                :Transaction\r\nTitle                :BILLBREAK\r\nDate \u0026      :07/08/2026 10:10:47\r\nSequence No.         :ILP_0405\r\nTerminal Id          :RAAS1003\r\nTransaction Id\r\n        RAAS1003-262191000027726\r\nTransaction          :BILLBREAK\r\nTransac     :ReversalTransaction\r\nTransac     :07/08/2026 10:10:32\r\nTransac     :07/08/2026 10:10:47\r\nTransaction Amt      :$10.00\r\nTransaction Fees     :$0.00\r\nPrint req.count      :1\r\nPrinted count        :1\r\nDeposited Amt        :$10\r\nRequest Amount       :$5\r\nDispensed Amt        :$5\r\nStatus               :COMPLETED\r\n-----------------\r\nDeposited Details\r\n-----------------\r\n$10 x 1\r\n\r\n-----------------\r\nDispensed Details\r\n-----------------\r\nCST 1 Dispense       :$5x1\r\nCST 1 Rejected       :$5x0\r\nCST 1 Before         :50\r\nCST 1 After          :49\r\n\r\n----------------------------------------\r\nEvents\r\n----------------------------------------\r\n\u2022 RP_Device Online\r\n\u2022 RP_Device Online\r\n\u2022 RP_Print Completed\r\n\u2022 RP_Device Online\r\n\u2022 RP_Device Online\r\n\u2022 RP_Print Completed\r\n\u2022 RP_Cut Completed\r\n\u2022 RP_Receipt Printed\r\n\u2022 CA_Denominations Configured\r\n\u2022 CA_Accept Note Started\r\n\u2022 CA_Bill Accepted(10~1)\r\n\u2022 CA_Bill Stacked\r\n\u2022 CD_Dispense Completed\r\n\r\n----------------------------------------\r\nErrors\r\n----------------------------------------\r\n\u2022 None\r\n",
                    Status: "Incomplete",
                    Description:
                      "Recovered incomplete transaction from temp file",
                  },
                ],
              },
              ErrorCode: "0000",
              ErrorTitle: "Success",
              ErrorDescription: "The operation completed successfully.",
              Device: "Journal",
            }),
          );
        }, 2000);
      }

      /** -------------------------------
       * KIOSKSTATUS DEVICE RESPONSES
       * ------------------------------- */
      if (
        requestName === "GetAllDeviceStatus" ||
        requestName === "AllDeviceStatus"
      ) {
        // Increment cassette counter by 2
        cassetteCountIncrement += 2;

        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Device: "KioskStatus",
              ResponseData: {
                CashAcceptorStatus: {
                  AcceptorStatus: "OK",
                  EscrowStatus: "EMPTY",
                  StackerStatus: "LOW",
                  CashDetails: {
                    currentBalance: 70008,
                    availableBalance: 70000,
                    dpcBalance: 28,
                    IsCashBoxAvailable: true,
                    cassetteInfo: [
                      {
                        cassetteId: "1",
                        denom: 5,
                        count: 40,
                      },
                      {
                        cassetteId: "2",
                        denom: 20,
                        count: 30,
                      },
                      {
                        cassetteId: "REJ",
                        denom: 0,
                        count: 0,
                      },
                      {
                        cassetteId: "DPC",
                        denom: 0,
                        count: 8,
                      },
                    ],
                  },
                  DeviceStatus: "DEVONLINE",
                  IsAvailable: true,
                  Name: "CashAcceptorStatusResponse",
                  Type: "CashAcceptorStatus",
                  Detail: null,
                },
                CardReaderStatus: {
                  Type: "CardReaderStatusResponse",
                  DeviceStatus: "OK",
                  Name: "CardReaderStatusResponse",
                  Detail: "Card reader is ready",
                  IsAvailable: true,
                  CardInsertStatus: 0,
                  CardLockStatus: 0,
                  ExtraStatuses: [],
                },
                CashDispenserStatus: {
                  RetainBinStatus: null,
                  RetractedBinStatus: "",
                  MaxDispenseItems: 70,
                  NumberOfLogicalUnits: 5,
                  CashDetails: {
                    currentBalance: 70008,
                    availableBalance: 70000,
                    IsCashBoxAvailable: true,
                    dpcBalance: 8,
                    cassetteInfo: [
                      {
                        cassetteId: "1",
                        denom: 5,
                        count: 40,
                      },
                      {
                        cassetteId: "2",
                        denom: 20,
                        count: 30,
                      },
                      {
                        cassetteId: "REJ",
                        denom: 0,
                        count: 0,
                      },
                      {
                        cassetteId: "DPC",
                        denom: 0,
                        count: 8,
                      },
                    ],
                  },
                  DeviceStatus: "DEVONLINE",
                  IsAvailable: true,
                  Name: "CashDispenserStatusResponse",
                  Type: "CashDispenserStatus",
                  Detail: null,
                },
                PinPadStatus: {
                  DeviceStatus: "DEVHWERROR",
                  IsAvailable: true,
                  Name: "PinPadStatusResponse",
                  Type: "PinPadStatus",
                  Detail: null,
                },
                ReceiptPrinterStatus: {
                  PaperStatus: "FULL",
                  TonerStatus: null,
                  DeviceStatus: "DEVONLINE",
                  IsAvailable: true,
                  Name: "ReceiptPrinterStatusResponse",
                  Type: "ReceiptPrinterStatus",
                  Detail: null,
                },
                CardDispenserStatus: {
                  CardDispenserHopperInfoList: null,
                  MediaStatus: null,
                  TonerStatus: null,
                  RetainBinStatus: null,
                  DeviceStatus: "DEVNODEVICE",
                  IsAvailable: null,
                  Name: "CardDispenserStatusResponse",
                  Type: "CardDispenserStatus",
                  Detail: null,
                },
                DocumentPrinterStatus: {
                  PaperStatus: null,
                  TonerStatus: null,
                  DeviceStatus: "DEVNODEVICE",
                  IsAvailable: null,
                  Name: "DocumentPrinterStatusResponse",
                  Type: "DocumentPrinterStatus",
                  Detail: null,
                },
                IDScannerStatus: {
                  MediaStatus: null,
                  RetainBinStatus: null,
                  DeviceStatus: "DEVNODEVICE",
                  IsAvailable: null,
                  Name: "IDScannerStatusResponse",
                  Type: "IDScannerStatus",
                  Detail: null,
                },
                DocumentScannerStatus: {
                  DeviceStatus: "DEVNODEVICE",
                  IsAvailable: null,
                  Name: "DocumentScannerStatusResponse",
                  Type: "DocumentScannerStatus",
                  Detail: null,
                },
                PassportScannerStatus: {
                  DeviceStatus: "DEVNODEVICE",
                  IsAvailable: null,
                  Name: "PassportScannerStatusResponse",
                  Type: "PassportScannerStatus",
                  Detail: null,
                },
                IDReaderStatus: {
                  DeviceStatus: "DEVNODEVICE",
                  IsAvailable: null,
                  Name: "IDReaderStatusResponse",
                  Type: "IDReaderStatus",
                  Detail: null,
                },
                RFIDReaderStatus: {
                  DeviceStatus: "DEVONLINE",
                  IsAvailable: true,
                  Name: "RFIDReaderStatusResponse",
                  Type: "RFIDReaderStatus",
                  Detail: null,
                },
                SignpadStatus: {
                  DeviceStatus: "DEVNODEVICE",
                  IsAvailable: null,
                  Name: "SignpadStatusResponse",
                  Type: "SignpadStatus",
                  Detail: null,
                },
                BarcodeReaderStatus: {
                  DeviceStatus: "DEVNODEVICE",
                  IsAvailable: true,
                  Name: "BarcodeReaderStatusResponse",
                  Type: "BarcodeReaderStatus",
                  Detail: null,
                },
                GuideLightStatus: {
                  DeviceStatus: "DEVONLINE",
                  isAvailable: true,
                  Name: "GuideLightStatusResponse",
                  Type: "GuideLightStatus",
                  Detail: null,
                },
                SensorStatus: {
                  HandSetStatus: "NOTAVAILABLE",
                  ProximityStatus: "NOTPRESENT",
                  EnhancedAudioStatus: "NOTPRESENT",
                  OperatorSwitchStatus: "RUN",
                  SeismicStatus: "OFF",
                  TamperStatus: "OFF",
                  HeatStatus: "OFF",
                  DeviceStatus: "DEVONLINE",
                  IsAvailable: true,
                  Name: "SensorStatusResponse",
                  Type: "SensorStatus",
                  Detail: null,
                },
                CoinAcceptorStatus: {
                  DeviceStatus: "DEVNODEVICE",
                  IsAvailable: null,
                  Name: "CoinAcceptorStatusResponse",
                  Type: "CoinAcceptorStatus",
                  Detail: null,
                },
                CoinDispenserStatus: {
                  DeviceStatus: "DEVNODEVICE",
                  IsAvailable: null,
                  Name: "CoinDispenserStatusResponse",
                  Type: "CoinDispenserStatus",
                  Detail: null,
                },
                CoinDispenser2Status: {
                  DeviceStatus: "DEVNODEVICE",
                  IsAvailable: null,
                  Name: "CoinDispenserStatusResponse",
                  Type: "CoinDispenserStatus",
                  Detail: null,
                },
                MixedMediaAcceptorStatus: {
                  DeviceStatus: "DEVNODEVICE",
                  IsAvailable: null,
                  Name: "MixedMediaAcceptorStatusResponse",
                  Type: "MixedMediaAcceptorStatus",
                  Detail: null,
                },
                DepositoryStatus: {
                  DeviceStatus: "DEVNODEVICE",
                  IsAvailable: null,
                  Name: "DepositoryStatusResponse",
                  Type: "DepositoryStatus",
                  Detail: null,
                },
                CheckAcceptorStatus: {
                  DeviceStatus: "DEVNODEVICE",
                  IsAvailable: null,
                  Name: "CheckAcceptorStatusResponse",
                  Type: "CheckAcceptorStatus",
                  Detail: null,
                },
                Name: "AllDeviceStatusResponse",
                Type: "AllDeviceStatus",
                Detail: null,
              },
            }),
          );
        }, 500);
      }

      /** -------------------------------
       * CASH ACCEPTOR — ACCEPT ONE NOTE
       * ------------------------------- */
      if (requestName === "AcceptNote") {
        // Get dynamic denomination
        const currentDenom =
          denominations[acceptNoteCounter % denominations.length];
        acceptNoteCounter++;

        // Determine if this call is an even-numbered call
        const isEvenCall = acceptNoteCounter % 2 === 0;

        // -----------------------  YASHWANTH'S -----------------------------
        // 1) CommandReadyCompleted (OK)
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "CommandReadyCompleted",
              Name: "CommandReadyCompleted",
              Detail: "OK",
              Device: "BillAcceptor",
            }),
          );
        }, 300); // tweak timings as you like

        // 2) TaskCompleted (SHUTTER_OPEN)
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "TaskCompleted",
              Name: "TaskCompleted",
              Detail: "SHUTTER_OPEN",
              Device: "BillAcceptor",
            }),
          );
        }, 1000);

        // 3) ItemsInserted (OK)
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "ItemsInserted",
              Name: "ItemsInserted",
              Detail: "OK",
              Device: "BillAcceptor",
            }),
          );
        }, 2800);

        // 4) TaskCompleted (SHUTTER_CLOSE)
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "TaskCompleted",
              Name: "TaskCompleted",
              Detail: "SHUTTER_CLOSE", // <- NOTE: use 'Detail', not 'detail'
              Device: "BillAcceptor",
            }),
          );
        }, 2600);

        // //5) Conditional: if this is an even AcceptNote call -> ItemsPresented
        if (isEvenCall) {
          setTimeout(() => {
            ws.send(
              JSON.stringify({
                Type: "ItemsPresented",
                Name: "ItemsPresented",
                Detail: "TIMEOUT",
                Device: "BillAcceptor",
                itemRefusedReason: "NULL",
              }),
            );
          }, 3000);
          // Do NOT send AcceptNoteCompleted when ItemsPresented is used
        } else {
          // odd calls -> send AcceptNoteCompleted (wrapped in ResponseData)
          setTimeout(() => {
            // use separate counter so AcceptNoteCompleted detail toggles independently
            acceptNoteCompletedCounter++;
            const isEvenAcceptNoteCompleted =
              acceptNoteCompletedCounter % 2 === 0;
            const acceptNoteCompletedDetail = isEvenAcceptNoteCompleted
              ? "OK"
              : "OK";
            ws.send(
              JSON.stringify({
                Device: "BillAcceptor",
                ResponseData: {
                  Type: "AcceptNoteCompleted",
                  Name: "AcceptNoteCompleted",
                  Detail: acceptNoteCompletedDetail,
                  CashInStatus: currentDenom, // Dynamic denomination
                  StackerStatus: "LOW",
                  LastRefusedCount: "0",
                  EscrowStatus: "EMPTY",
                },
              }),
            );
          }, 6000);
        }

        // setTimeout(() => {
        //   ws.send(
        //     JSON.stringify({
        //       CashInStatus: currentDenom,
        //       StackerStatus: "LOW",
        //       LastRefusedCount: "0",
        //       // EscrowStatus: "PRESENT",
        //       EscrowStatus: "EMPTY",
        //       ErrorCode: "0000000",
        //       Type: "AcceptNoteCompleted",
        //       Name: "AcceptNoteCompleted",
        //       Detail: "OK",
        //       Device: "BillAcceptor",
        //     }),
        //   );
        // }, 3600);

        //------------------------  MINE --------------------------------
        // setTimeout(() => {
        //   ws.send(
        //     JSON.stringify({
        //       Type: "CommandReadyCompleted",
        //       Name: "CommandReadyCompleted",
        //       Detail: "OK",
        //       Device: "BillAcceptor",
        //     })
        //   );
        // }, 3000);

        // setTimeout(() => {
        //   ws.send(
        //     JSON.stringify({
        //       Type: "ItemsInserted",
        //       Name: "ItemsInserted",
        //       Detail: "OK",
        //       Device: "BillAcceptor",
        //     })
        //   );
        // }, 5000);
        // setTimeout(() => {
        //   ws.send(
        //     JSON.stringify({
        //       Type: "TaskCompleted",
        //       Name: "TaskCompleted",
        //       Detail: "SHUTTER_CLOSE",
        //       Device: "BillAcceptor",
        //     })
        //   );
        // }, 3000);

        // setTimeout(() => {
        //   ws.send(
        //     JSON.stringify({
        //       Device: "BillAcceptor",
        //       ResponseData: {
        //         Type: "AcceptNoteCompleted",
        //         Name: "AcceptNoteCompleted",
        //         Detail: "OK",
        //         CashInStatus: currentDenom, // Dynamic denomination
        //         // CashInStatus: "50~1", // one note of 100
        //         StackerStatus: "LOW",
        //         LastRefusedCount: "0",
        //         EscrowStatus: "EMPTY",
        //       },
        //     }),
        //   );
        // }, 6000);
      }

      /** -------------------------------
       * CASH ACCEPTOR — COMMIT (STORE)
       * ------------------------------- */
      if (requestName === "CommitNote") {
        // Optional: echo command ready
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "CommandReadyCompleted",
              Name: "CommandReadyCompleted",
              Detail: "OK",
              Device: "BillAcceptor",
            }),
          );
        }, 3000);

        // Primary: tell client commit finished successfully
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "CommitNoteCompleted",
              Name: "CommitNoteCompleted",
              Detail: "OK",
              ErrorCode: null,
              Device: "BillAcceptor",
            }),
          );
        }, 2000);
      }

      // Your UI calls get status after commit — respond coherently
      if (requestName === "GetBillAcceptorStatus") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "CashAcceptorStatusResponse",
              Name: "CashAcceptorStatusResponse",
              Detail: "OK",
              IsAvailable: true,
              EscrowStatus: "EMPTY", // throat empty
              StackerStatus: "LOW", // stored note inside
              Device: "BillAcceptor",
            }),
          );
        }, 300);
      }

      if (requestName === "GetBillDispenserStatus") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "CashDispenserStatusResponse",
              Name: "CashDispenserStatusResponse",
              Detail: "OK",
              RetainBinStatus: null,
              RetractedBinStatus: "",
              MaxDispenseItems: 70,
              NumberOfLogicalUnits: 5,
              IsAvailable: true,
              CashDetails: [
                {
                  CurrencyID: "USD",
                  Value: "5",
                  Status: "LOW",
                  Count: "70",
                  UnitType: "BILLCASSETTE",
                },
                {
                  CurrencyID: "USD",
                  Value: "10",
                  Status: "LOW",
                  Count: "83",
                  UnitType: "BILLCASSETTE",
                },
                {
                  CurrencyID: "USD",
                  Value: "20",
                  Status: "LOW",
                  Count: "94",
                  UnitType: "BILLCASSETTE",
                },
                {
                  CurrencyID: "USD",
                  Value: "50",
                  Status: "LOW",
                  Count: "43",
                  UnitType: "BILLCASSETTE",
                },
              ],
              DeviceStatus: "DEVONLINE",
              IsAvailable: true,
              Device: "BillDispenser",
            }),
          );
        }, 300);
      }

      /** -------------------------------
       * CASH RETURN
       * ------------------------------- */

      if (requestName === "ReturnNote") {
        // 1) ValidTokenResponse
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "ValidTokenResponse",
              Name: "ValidTokenResponse",
              Detail: "OK",
              Device: "CoreAPI",
            }),
          );
        }, 500);

        // 2) EncryptionCompleted
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "EncryptionCompleted",
              Name: "EncryptionCompleted",
              Detail: "OK",
              TransactionDetail: {},
              Device: "CoreAPI",
            }),
          );
        }, 800);

        // 3) CommandReadyCompleted
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "CommandReadyCompleted",
              Name: "CommandReadyCompleted",
              Detail: "OK",
              Device: "CoreAPI",
            }),
          );
        }, 900);

        // 4) ReturnNoteCompleted
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "ReturnNoteCompleted",
              Name: "ReturnNoteCompleted",
              Detail: "CANCELLED",
              AcceptorStatus: "READY", // example status
              EscrowStatus: "EMPTY", // example status
              StackerStatus: "FULL", // example status
              ErrorCode: null,
              Device: "BillAcceptor",
            }),
          );
        }, 1000);

        // 5) ItemsPresented
        // setTimeout(() => {
        //   ws.send(
        //     JSON.stringify({
        //       Type: "ItemsPresented",
        //       Name: "ItemsPresented",
        //       Detail: "OK",
        //       ItemRefusedReason: "", // or null
        //       Device: "BillAcceptor",
        //     }),
        //   );
        // }, 2000);

        // 6) ItemsTaken
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "ItemsTaken",
              Name: "ItemsTaken",
              Detail: "TIMEOUT", // or "ERROR" if you want to simulate an error
              Device: "BillAcceptor",
            }),
          );
        }, 3000);
      }

      if (requestName === "RetractNote") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "RetractNoteCompleted",
              Name: "RetractNoteCompleted",
              Detail: "OK",
              RetractedNoteDetail: [
                { NoteType: "GENUINE", Value: 100, Currency: "USD" },
              ],
              FakeNoteList: [{ NoteType: "FAKE", Value: 0, Currency: "USD" }],
              ErrorCode: null,
              Device: "BillAcceptor",
            }),
          );
        }, 1000);
      }

      /** -------------------------------
       * CASH DISPENSER — 4-EVENT POSITIVE FLOW
       * ------------------------------- */
      if (
        requestName === "DispenseByAmount" ||
        requestName === "DispenseByCount"
      ) {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "CommandReadyCompleted",
              Name: "CommandReadyCompleted",
              Detail: "OK",
              Device: "BillDispenser",
              date: "CommandReadyCompleted",
              data: "CommandReadyCompleted",
            }),
          );
          console.log("✅ [Dispenser] Command ready completed successfully.");

          setTimeout(() => {
            ws.send(
              JSON.stringify({
                Type: "DispenseNoteCompleted",
                Name: "DispenseNoteCompleted",
                Detail: "ERROR",
                ErrorCode: "0001",
                ErrorDescription: "Unable to dispense the requested amount",
                TechnicalMessage: "Cassette 2 is empty",
                DispenseResponse: {
                  RequestedAmount: 20,
                  DispensedAmount: 0,
                  CashDispenseItemResponses: [
                    {
                      CassetteNumber: 1,
                      Denomination: 100,
                      RequestedCount: 1,
                      DispensedCount: 0,
                    },
                    {
                      CassetteNumber: 2,
                      Denomination: 5,
                      RequestedCount: 2,
                      DispensedCount: 2,
                    },
                  ],
                },
                Device: "BillDispenser",
              }),
            );
            console.log("💸 [Dispenser] Dispensing cash...");

            //   setTimeout(() => {
            //     ws.send(
            //       JSON.stringify({
            //         Type: "ItemsPresented",
            //         Name: "ItemsPresented",
            //         Detail: "OK",
            //         Device: "BillDispenser",
            //       }),
            //     );
            //     console.log("📤 [Dispenser] Items presented successfully.");

            //     setTimeout(() => {
            //       ws.send(
            //         JSON.stringify({
            //           Type: "ItemsTaken",
            //           Name: "ItemsTaken",
            //           Detail: "OK",
            //           Device: "BillDispenser",
            //         }),
            //       );
            //       console.log(
            //         "🤝 [Dispenser] Customer took the cash (transactionResult=true).",
            //       );
            //     }, 2000); // Wait 2s after presenting before "taken"
            //   }, 2000); // Wait 2s after dispense before present
          }, 3000); // Wait 3s after ready before dispense
        }, 2000); // Initial wait before ready
      }

      /** -------------------------------
       * CASH DISPENSER — DISPENSE MIX
       * ------------------------------- */
      if (requestName === "DispenseMix") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "DispenseMixCompleted",
              Name: "DispenseMixCompleted",
              Detail: "OK",
              ErrorCode: "0000", //"CSI_5300",
              ErrorTitle: null,
              ErrorDescription: "sorry",
              Data: {
                SystemDateTime: "2026-04-28T14:30:45.123Z",
                RemainderAmount: 150,
                Denominations: [
                  { CassetteId: 1, FaceValue: 100, Count: 3 },
                  { CassetteId: 2, FaceValue: 50, Count: 1 },
                  { CassetteId: 3, FaceValue: 20, Count: 2 },
                ],
              },
              Device: "CashManage",
            }),
          );
          console.log("💸 [Dispenser] DispenseMix completed successfully.");
        }, 3500);
      }

      if (requestName === "FastCash") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "FastCashCompleted",
              Name: "FastCashCompleted",
              Detail: "OK",
              ErrorCode: "0000",
              ErrorTitle: null,
              ErrorDescription: "fast cash done",
              FastAmountResponses: [
                {
                  FastAmount: "500",
                  DenominationResults: [
                    {
                      CassetteId: 1,
                      FaceValue: 500,
                      Count: 1,
                    },
                  ],
                },
                {
                  FastAmount: "1000",
                  DenominationResults: [
                    {
                      CassetteId: 1,
                      FaceValue: 500,
                      Count: 2,
                    },
                  ],
                },
                {
                  FastAmount: "500",
                  DenominationResults: [
                    {
                      CassetteId: 1,
                      FaceValue: 500,
                      Count: 1,
                    },
                  ],
                },
                {
                  FastAmount: "500",
                  DenominationResults: [
                    {
                      CassetteId: 1,
                      FaceValue: 500,
                      Count: 1,
                    },
                  ],
                },
                {
                  FastAmount: "500",
                  DenominationResults: [
                    {
                      CassetteId: 1,
                      FaceValue: 500,
                      Count: 1,
                    },
                  ],
                },
                {
                  FastAmount: "500",
                  DenominationResults: [
                    {
                      CassetteId: 1,
                      FaceValue: 500,
                      Count: 1,
                    },
                  ],
                },
                {
                  FastAmount: "500",
                  DenominationResults: [
                    {
                      CassetteId: 1,
                      FaceValue: 500,
                      Count: 1,
                    },
                  ],
                },
                {
                  FastAmount: "500",
                  DenominationResults: [
                    {
                      CassetteId: 1,
                      FaceValue: 500,
                      Count: 1,
                    },
                  ],
                },

                {
                  FastAmount: "2000",
                  DenominationResults: [
                    {
                      CassetteId: 1,
                      FaceValue: 500,
                      Count: 2,
                    },
                    {
                      CassetteId: 2,
                      FaceValue: 1000,
                      Count: 1,
                    },
                  ],
                },
              ],
              Device: "CashManage",
            }),
          );
          console.log(
            "💰 [CashManage] FastCash operation completed successfully.",
          );
        }, 2000);
      }

      /** -------------------------------
       * CARD READER
       * ------------------------------- */
      if (requestName === "StartAcceptCard") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "CommandReadyCompleted",
              Name: "CommandReadyCompleted",
              Detail: "OK",
              Device: "CardReader",
              date: "CommandReadyCompleted",
              data: "CommandReadyCompleted",
            }),
          );
          console.log("✅ [CardReader] Command ready completed successfully.");
        }, 2000);
      }

      // For selectTransactionType method
      if (requestName === "SelectTransactionType") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "CommandReadyCompleted",
              Name: "CommandReadyCompleted",
              Detail: "OK",
              Device: "CardReader",
              date: "CommandReadyCompleted",
              data: "CommandReadyCompleted",
            }),
          );
          console.log(
            "✅ [CardReader] Transaction type selection - Command ready completed.",
          );
        }, 1000);
      }

      if (requestName === "SetPurchaseAmount") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "CommandReadyCompleted",
              Name: "CommandReadyCompleted",
              Detail: "OK",
              Device: "CardReader",
              date: "CommandReadyCompleted",
              data: "CommandReadyCompleted",
            }),
          );
          console.log(
            "✅ [CardReader] Purchase amount set - Command ready completed.",
          );
        }, 1000);
      }

      if (requestName === "SelectAccountType") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "CommandReadyCompleted",
              Name: "CommandReadyCompleted",
              Detail: "OK",
              Device: "CardReader",
              date: "CommandReadyCompleted",
              data: "CommandReadyCompleted",
            }),
          );
          console.log(
            "✅ [CardReader] Account type selected - Command ready completed.",
          );
        }, 1000);
      }

      if (requestName === "EjectCard") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "EjectCompleted",
              Name: "EjectCompleted",
              Detail: "OK",
              ErrorCode: "0000",
              Device: "CardReader",
              ErrorDescription:
                "Card ejection failed. Please take your card and try again.",
            }),
          );
          console.log("✅ [CardReader] Card ejection completed.");
        }, 5000);

        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "CardTaken",
              Name: "CardTaken",
              Detail: "OK",
              Device: "CardReader",
            }),
          );
          console.log("🎴 [CardReader] Card taken by customer.");
        }, 10000);
      }
      // ...existing code...

      if (requestName === "AcceptEmvCard") {
        acceptCardCounter++;
        const isEvenCall = acceptCardCounter % 2 === 0;
        const acceptCardDetail = isEvenCall ? "OK" : "OK";
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "AcceptCardStarted",
              Name: "AcceptCardStarted",
              Detail: "ERROR",
              Data: {
                CardInsertStatus: 0,
                CardLockStatus: 0,
              },
              ErrorCode: "0001", //"CR_5320",
              ErrorDescription: "Card read error. Please try again.",
              Device: "CardReader",
            }),
          );

          setTimeout(() => {
            ws.send(
              JSON.stringify({
                Type: "AcceptCardCompleted",
                Name: "AcceptCardCompleted",
                Detail: "OK",
                Device: "CardReader",
                ErrorDescription: "EMV error. Please try again.",
                ErrorCode: "0000", // "CR_5100",
                Surcharge: 5.99,
                Data: {
                  CardInsertStatus: 0,
                  CardLockStatus: 1,
                  Surcharge: 5.99,
                },
              }),
            );

            //   console.log(
            //     "💳 [CardReader] Card acceptance completed successfully.",
            //   );

            //     setTimeout(() => {
            //   ws.send(
            //     JSON.stringify({
            //       Type: "CardTaken",
            //       Name: "CardTaken",
            //       Detail: "OK",
            //       Device: "CardReader",
            //     }),
            //   );
            // },8000);
          }, 10000); // Wait 3s for card acceptance
        }, 10500); // Wait 1.5s after ready
      }

      //       if (requestName === "AcceptEmvCard") {
      //   acceptCardCounter++;

      //   setTimeout(() => {
      //     // 6th attempt
      //     if (acceptCardCounter >= 6) {
      //       ws.send(
      //         JSON.stringify({
      //           Type: "AcceptCardStarted",
      //           Name: "AcceptCardStarted",
      //           Detail: "ERROR",
      //           ErrorCode: "CR_5320",
      //           ErrorDescription: "Maximum card insertion attempts reached. Please try again later.",
      //           Device: "CardReader",
      //         }),
      //       );

      //       console.log("💳 [CardReader] Max card attempts reached.");
      //       return;
      //     }

      //     // Attempts 1-5
      //     ws.send(
      //       JSON.stringify({
      //         Type: "AcceptCardStarted",
      //         Name: "AcceptCardStarted",
      //         Detail: "OK",
      //         Device: "CardReader",
      //       }),
      //     );

      //     setTimeout(() => {
      //       ws.send(
      //         JSON.stringify({
      //           Type: "AcceptCardCompleted",
      //           Name: "AcceptCardCompleted",
      //           Detail: "ERROR",
      //           Device: "CardReader",
      //           ErrorDescription: "EMV error. Please try again.",
      //           ErrorCode: "CR_5100",
      //           Surcharge: 5.99,
      //           Data: {
      //             Surcharge: 5.99,
      //           },
      //         }),
      //       );

      //       console.log(
      //         `💳 [CardReader] Attempt ${acceptCardCounter}: CR_5100 sent.`,
      //       );
      //     }, 5000);
      //   }, 1500);
      // }

      if (requestName === "CancelAcceptCard") {
        // setTimeout(() => {
        //   ws.send(
        //     JSON.stringify({
        //       Type: "AcceptCardCancelled",
        //       Name: "AcceptCardCancelled",
        //       Detail: "ERROR",
        //       ErrorCode: "0001", //"CR_5320",
        //       ErrorDescription: "Card read error. Please try again.",
        //       Device: "CardReader",
        //     }),
        //   );
        //   console.log("🎴 [CardReader] Card acceptance started...");
        // }, 4500); // Wait 1.5s after ready
      }

      // For encryptPin method (from PinPad)
      if (requestName === "EnterPin") {
        enterPinCounter++;
        const isEvenTry = enterPinCounter % 2 === 0;
        const enterPinDetail = isEvenTry ? "ERROR" : "OK";
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Device: "PinPad",
              ResponseData: {
                Type: "EnterPinStarted",
                Name: "EnterPinStarted",
                Detail: "OK",
                ErrorCode: "0000",
                TechnicalMessage: "Its technical messae",
              },
            }),
          );
        }, 1000); // Initial wait
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Device: "PinPad",
              ResponseData: {
                Type: "SecureKeyPressed",
                Name: "SecureKeyPressed",
                Detail: "OK",
                PressedKey: isEvenTry ? "KEY_HIDDEN" : "KEY_HIDDEN",
                InputData: "*",
              },
            }),
          );
          console.log("🔢 [PinPad] Secure key pressed (1/4)...");
          setTimeout(() => {
            ws.send(
              JSON.stringify({
                Device: "PinPad",
                ResponseData: {
                  Type: "SecureKeyPressed",
                  Name: "SecureKeyPressed",
                  Detail: "OK",
                  PressedKey: "KEY_HIDDEN",
                  InputData: "*",
                },
              }),
            );
            console.log("🔢 [PinPad] Secure key pressed (2/4)...");
            setTimeout(() => {
              ws.send(
                JSON.stringify({
                  Device: "PinPad",
                  ResponseData: {
                    Type: "SecureKeyPressed",
                    Name: "SecureKeyPressed",
                    Detail: "OK",
                    PressedKey: "KEY_HIDDEN",
                    InputData: "*",
                  },
                }),
              );
              console.log("🔢 [PinPad] Secure key pressed (3/4)...");
              setTimeout(() => {
                ws.send(
                  JSON.stringify({
                    Device: "PinPad",
                    ResponseData: {
                      Type: "SecureKeyPressed",
                      Name: "SecureKeyPressed",
                      Detail: "OK",
                      PressedKey: "KEY_HIDDEN",
                      InputData: "*",
                    },
                  }),
                );
                console.log("🔢 [PinPad] Secure key pressed (4/4)...");
                setTimeout(() => {
                  ws.send(
                    JSON.stringify({
                      Device: "PinPad",
                      ResponseData: {
                        Type: "SecureKeyPressed",
                        Name: "SecureKeyPressed",
                        Detail: "OK",
                        PressedKey: "KEY_ENTER",
                        InputData: "*",
                      },
                    }),
                  );
                  setTimeout(() => {
                    ws.send(
                      JSON.stringify({
                        Device: "PinPad",
                        ResponseData: {
                          Type: "EnterPinCompleted",
                          Name: "EnterPinCompleted",
                          Detail: "OK", //enterPinDetail,
                          ErrorCode: "0000",
                          ErrorDescription:
                            "PIN encryption failed Please try again.",
                          TechnicalMessage: "Its technical messae",
                        },
                      }),
                    );
                    console.log(
                      "🔐 [PinPad] PIN encryption completed successfully.",
                    );
                  }, 1500); // Wait 500ms before completing PIN entry
                }, 1500); // Wait 500ms after 4th key press
              }, 1500); // Wait 500ms between 3rd and 4th press
            }, 1500); // Wait 500ms between 2nd and 3rd press
          }, 1500); // Wait 500ms between 1st and 2nd press
        }, 1500); // Initial wait
      }
      // ...existing code...
      if (requestName === "CancelEnterPin") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Device: "PinPad",
              ResponseData: {
                Type: "CancelEnterPinCompleted",
                Name: "CancelEnterPinCompleted",
                Detail: "OK",
                ErrorCode: "0000",
                ErrorDescription: "PIN entry cancelled by user",
              },
            }),
          );
          console.log("❌ [PinPad] PIN entry cancelled by user.");
        }, 2000);
      }

      ////////////////////////////////////////////////

      if (requestName === "GetTransactionOption") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Device: "HostCommunication",
              Type: "GetTransactionOptionCompleted",
              Name: "GetTransactionOptionCompleted",
              Detail: "OK",
              ErrorCode: "0000",
              ErrorTitle: "Success",
              ErrorDescription: "Operation completed successfully.",
              TechnicalMessage: "Operation completed successfully.",
              Data: {
                FlatSurcharge: true,
                SurchargeAmount: 1.5,
                SurchargeFlatAmount: 2.5,
                CalculatedSurcharge: 2.5,
                SurchargePercentAmount: 0,
                SurchargeCreditMarkup: 0,
                CardholderAmount: 36.8,
                CardholderCurrency: "EUR",
                ExchangeRate: 0.92,
                DccMarkup: 3.5,
                DccQualified: false,
                NetworkResponse: {
                  ResponseCode: "000",
                  Message: "Approved",
                  ResponseDetail: JSON.stringify({
                    flatSurcharge: true,
                    surchargeFlatAmount: 1,
                    calculatedSurcharge: 1,
                    surchargeCreditMarkup: 0,
                    cardholderAmount: 36.8,
                    cardholderCurrency: 978,
                    exchangeRate: 0.92,
                    managementMessageStatus: 1,
                    dccMarkup: 3.5,
                    qualified: true,
                  }),
                },
              },
            }),
          );
        }, 300);
      }

      // For commitTransaction method from BxDnsCommunication
      if (requestName === "CommitTransaction") {
        commitTransactionCounter++;
        const isEvenCommit = commitTransactionCounter % 2 === 0;
        const commitDetail = isEvenCommit ? "OK" : "OK";
        const commitErrorCode = isEvenCommit ? "HC_0003" : "0000";

        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Device: "HostCommunication",
              Type: "CommitTransactionCompleted",
              Name: "CommitTransactionCompleted",

              Data: {
                TerminalId: "DNSFFFB2",
                SequenceNumber: "000123",
                IsApproved: true,
                Denominations: [
                  {
                    CassetteId: 1,
                    FaceValue: 5,
                    Count: 20,
                  },
                  {
                    CassetteId: 2,
                    FaceValue: 20,
                    Count: 40,
                  },
                ],
                AvailableBalance: "15750.00",
                BalanceAmount: 0,
              },
              ErrorDescription: "Transaction limit exceeded",
              ErrorCode: "HC_0086", // "HC_0086", //commitErrorCode, //"HC_0003", //"HC_0089",// nsf HC_0007 //HCA_3333
              Detail: "ERROR", // commitDetail,
              TechnicalMessage: "Its technical message",
            }),
          );
          console.log(
            "✅ [DnsCommunication] Transaction committed successfully.",
          );
        }, 2000);
      }

      // For downloadConfig method (from PinPad) - This is for configuration
      if (requestName === "DownloadConfig") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Device: "HostCommunication",
              Type: "InjectWorkingKeyCompleted",
              Name: "InjectWorkingKeyCompleted",
              Detail: "OK",
              ErrorCode: "0000",
              ErrorDescription: "Download config failed due to network error",
            }),
          );
          console.log(
            "🔑 [PinPad] Working key injected - Configuration downloaded successfully.",
          );
        }, 1000);
      }

      /// reversal
      if (requestName === "Reversal") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Device: "HostCommunication",
              ResponseData: {
                Type: "ReversalCompleted",
                Name: "ReversalCompleted",
                Detail: "OK",
                ErrorCode: "0000",
                ErrorDescription: "Transaction reversal completed successfully",
              },
            }),
          );
          console.log("🔄 [PinPad] Transaction reversal completed.");
        }, 1000);
      }
      // /** -------------------------------
      //  * TRANSACTION (NDC) — unchanged
      //  * ------------------------------- */
      // if (requestName === "TransactionStart") {
      //   setTimeout(() => {
      //     ws.send(
      //       JSON.stringify({
      //         Type: "TransactionStartResponse",
      //         Name: "TransactionStartResponse",
      //         Detail: "OK",
      //         ErrorCode: "0000",
      //         TransactionType: "NDC",
      //         Device: "Transaction",
      //       }),
      //     );
      //   }, 1000);
      // }

      // if (requestName === "TransactionEnd") {
      //   setTimeout(() => {
      //     ws.send(
      //       JSON.stringify({
      //         Type: "TransactionEndResponse",
      //         Name: "TransactionEndResponse",
      //         Detail: "OK",
      //         TransactionType: "NDC",
      //         ContinueTransaction: "False",
      //         Device: "Transaction",
      //       }),
      //     );
      //   }, 1000);
      // }

      if (requestName === "SendNDCHostRequest") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "RecvFromNDCHostResponse",
              Name: "RecvFromNDCHostResponse",
              Detail: "OK",
              NextState: "DisplayScreen",
              FID: "100",
              IsRejected: false,
              DisplayMessage: "Welcome to ATM",
              ReceivedEventType: "DISPLAY",
              NeedICCReInit: "False",
              Device: "Transaction",
            }),
          );
        }, 1000);
      }

      if (requestName === "SendNDCCloseState") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "NDCCloseStateResponse",
              Name: "NDCCloseStateResponse",
              Detail: "OK",
              Device: "Transaction",
            }),
          );
        }, 1000);
      }
      /** ---------------------------------
       * RECEIPT PRINTER SIMULATION
       * --------------------------------- */
      if (requestName === "GetReceiptPrinterStatus") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "ReceiptPrinterStatusResponse",
              Name: "ReceiptPrinterStatusResponse",
              Device: "ReceiptPrinter",
              DeviceStatus: "DEVONLINE",
              IsAvailable: true,
              PaperStatus: "FULL",
              TonerStatus: "FULL",
            }),
          );
        }, 1000);
      }

      if (
        requestName === "PrintWithEject" ||
        requestName === "PrintWithReceipt" ||
        requestName === "PrintReceiptWithEject"
      ) {
        // 1) Printer ready
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "CommandReadyCompleted",
              Name: "CommandReadyCompleted",
              Detail: "OK",
              Device: "ReceiptPrinter",
            }),
          );
        }, 2000);

        // 2) A single 'print' completes (your client may send multiple prints; reply each time)
        // setTimeout(() => {
        //   ws.send(
        //     JSON.stringify({
        //       Type: "PrintCompleted",
        //       Name: "PrintCompleted",
        //       Detail: "OK",
        //       ErrorCode: null,
        //       Device: "ReceiptPrinter",
        //     })
        //   );
        // }, 3000);

        // 3) Always send EjectMediaCompleted for frontend mock compatibility
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "CutCompleted",
              Name: "CutCompleted",
              Detail: "OK",
              ErrorCode: "0000",
              Device: "ReceiptPrinter",
            }),
          );
        }, 3500); // Added for frontend mock compatibility
        // If PrintReceiptWithEject, this will send twice, which is fine for mock
      }

      if (requestName === "GetATMReceiptTemplate") {
        getATMReceiptTemplateCounter++;
        const isSecondATMReceiptTemplateCall =
          getATMReceiptTemplateCounter === 2;

        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "GetATMReceiptTemplateCompleted",
              Name: "GetATMReceiptTemplateCompleted",
              Detail: "OK",
              ErrorCode: "0000",
              ErrorTitle: "Success",
              ErrorDescription: "The operation completed successfully.",
              Device: "ReceiptPrinter",
              Data: isSecondATMReceiptTemplateCall
                ? "hello"
                : "========================================\r\n               Buy Ticket\r\n----------------------------------------\r\n      04/27/2026  08:55:37 AM\r\n         Terminal ID: TERM0001\r\n \r\n           123 Sample Street\r\n\r\n----------------------------------------\r\nTransaction ID   \u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0 261171000016672\r\nPayment Type                        Cash\r\nCash Deposited                    $10.00\r\nFee                                $0.00\r\nDispensed Ticket                  $10.00\r\n----------------------------------------\r\nTicket Details:\r\n1. AP26117193348678               $10.00\r\n\r\n----------------------------------------\r\nCustomer Support - support@lilikiosk.com\r\n     Thank you for using liliKiosk\r\n        Support Number: 0123456789\r\n            www.lilikiosk.com\r\n",
            }),
          );
          console.log(
            `📋 [ReceiptPrinter] ATM Receipt Template retrieved successfully (call #${getATMReceiptTemplateCounter}${isSecondATMReceiptTemplateCall ? " → 'hello'" : ""}).`,
          );
        }, 1000);
      }

      if (requestName === "Eject" || requestName === "EjectReceipt") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "EjectMediaCompleted",
              Name: "EjectMediaCompleted",
              Detail: "OK",
              ErrorCode: null,
              Device: "ReceiptPrinter",
            }),
          );
        }, 4000);
      }

      if (requestName === "Reset_ReceiptPrinter") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "ResetDeviceCompleted",
              Name: "ResetDeviceCompleted",
              Detail: "OK",
              ErrorCode: null,
              Device: "ReceiptPrinter",
            }),
          );
        }, 5000);
      }

      // if (requestName === "ReadData") {
      //   // Increment counter and determine parity
      //   readDataCounter++;
      //   const isEvenReadData = readDataCounter % 2 === 0;
      //   const readDataDetail = isEvenReadData ? "OK" : "OK";

      //   setTimeout(() => {
      //     ws.send(
      //       JSON.stringify({
      //         Type: "CommandReadyCompleted",
      //         Name: "CommandReadyCompleted",
      //         Detail: "OK", // This tells client scanner is ready
      //         ErrorCode: null,
      //         Device: "BarcodeScanner",
      //       }),
      //     );
      //   }, 1000);

      //   setTimeout(() => {
      //     ws.send(
      //       JSON.stringify({
      //         Type: "ReadDataCompleted",
      //         Name: "ReadDataCompleted",
      //         ReadData: "AP26029743032449\r",
      //         Detail: readDataDetail,
      //         ErrorCode: "0000",
      //         Device: "BarcodeScanner",
      //       }),
      //     );
      //   }, 3000); // 2 second delay to simulate scanning time
      // }

      // // QrcodeValidation response
      // if (requestName === "QrcodeValidation") {
      //   setTimeout(() => {
      //     ws.send(
      //       JSON.stringify({
      //         Type: "GetDongleMetadataResponse",
      //         Name: "GetDongleMetadataResponse",
      //         Detail: "OK",
      //         ResponseCode: "00",
      //         ResponseMessage: "Success",
      //         ErrorCode: null,
      //         Device: "Pyramid",
      //       }),
      //     );
      //   }, 500);
      // }

      // if (requestName === "ReadData") {
      //   count++;
      //   // Increment counter and determine parity
      //   readDataCounter++;
      //   const isEvenReadData = readDataCounter % 2 === 0;
      //   const readDataDetail = isEvenReadData ? "ERROR" : "OK";

      //   setTimeout(() => {
      //     ws.send(
      //       JSON.stringify({
      //         Type: "CommandReadyCompleted",
      //         Name: "CommandReadyCompleted",
      //         Detail: "OK", // This tells client scanner is ready
      //         ErrorCode: null,
      //         Device: "BarcodeScanner",
      //         ErrorCode: "0000",
      //         ErrorTitle: "Success",
      //         ErrorDescription: "The operation completed successfully.",
      //       }),
      //     );
      //   }, 1000);

      //   // if (isEvenReadData) {
      //   //   setTimeout(() => {
      //   //     ws.send(
      //   //       JSON.stringify({
      //   //         Type: "ReadDataCompleted",
      //   //         Name: "ReadDataCompleted",
      //   //         ReadData: "AP26055493950857\r",
      //   //         Detail: "OK",
      //   //         ErrorCode: null,
      //   //         Device: "BarcodeScanner",
      //   //         ErrorCode: "0000",
      //   //         ErrorTitle: "Success",
      //   //         ErrorDescription: "The operation completed successfully.",
      //   //       }),
      //   //     );
      //   //   }, 3000);
      //   // } else {
      //   setTimeout(() => {
      //     ws.send(
      //       JSON.stringify({
      //         Type: "ReadDataCompleted",
      //         Name: "ReadDataCompleted",
      //         ReadData: "AP26055665118963\r",
      //         Detail: "OK",
      //         ErrorCode: null,
      //         Device: "BarcodeScanner",
      //         ErrorCode: "0000",
      //         ErrorTitle: "Success",
      //         ErrorDescription: "The operation completed successfully.",
      //       }),
      //     );
      //   }, 3000);
      // }
      // 2 second delay to simulate scanning time
      // }

      if (requestName === "ReadData") {
        count++;
        // Increment counter and determine parity
        // readDataCounter++;
        // const isEvenReadData = readDataCounter % 2 === 0;
        // const readDataDetail = isEvenReadData ? "ERROR" : "OK";

        // setTimeout(() => {
        //   ws.send(
        //     JSON.stringify({
        //       Type: "StartScanStarted",
        //       Name: "StartScanStarted",
        //       Detail: "ERROR", // This tells client scanner is ready
        //       Device: "BarcodeScanner",
        //       ErrorCode: "0001",
        //       ErrorTitle: "Success",
        //       ErrorDescription: "The operation completed successfully.",
        //     }),
        //   );
        // }, 1000);

        // Array of ReadData responses to cycle through
        const readDataResponses = [
          // "26287647489815",
          "786617425378232008", //  // AP26329428932358
          // "AP26288441638054",
          // "AP26219374538905",
          // "AP26219810254360",
          // "AP26219725886171",
          // "AP26219104303922",
        ];

        // Get the current response based on count (cycle through array)
        const currentReadData =
          readDataResponses[(count - 1) % readDataResponses.length];

        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "ReadDataCompleted", //"ReadDataCompleted",
              Name: "ReadDataCompleted", //"ReadDataCompleted",
              ReadData: currentReadData,
              Detail: "OK",
              ErrorCode: "0000",
              Device: "BarcodeScanner",
              ErrorTitle: "Success",
              ErrorDescription: "The operation completed successfully.",
            }),
          );
        }, 3000);
        // 2 second delay to simulate scanning time
      }

      if (requestName === "ResetBarcodeReader") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "ResetDeviceCompleted",
              Name: "ResetDeviceCompleted",
              Detail: "OK",
              ErrorCode: "0000",
              Device: "BarcodeScanner",
            }),
          );
        }, 5000);
      }

      if (requestName === "GetAllPairedDevices") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "PyramidDongleMetadataResponse",
              Name: "PyramidDongleMetadataResponse",
              Detail: "ERROR",
              ErrorCode: "0001",
              Device: "Pyramid",
              DongleMetas: [
                {
                  SerialNumber: "PYRAMID001",
                  PairingDate: "2026-10-15T10:00:00Z",
                  Status: "Paired",
                  Active: true,
                },
              ],
              Message: "Paired devices retrieved successfully",
            }),
          );
        }, 5000);
      }
      // PyramidCodeValidation response
      // PyramidCodeValidation response
      if (requestName === "PyramidCodeValidation") {
        // Function to generate fixed hash values (commented out random generation)
        const generateRandomHash = () => {
          // return Array.from({ length: 64 }, () =>
          //   Math.floor(Math.random() * 16).toString(16),
          // ).join("");

          const fixedHashes = [
            "30723321d71b85be19102727718f22b5be821e986b9bf88c871ad6bb8b1c8d1727d30de",
            "226455789abcdef0fedcba0987654321abcdef0123456789fedcba0987654321beef",
          ];

          // Use global counter instead of function property
          const hash = fixedHashes[pyramidHashCounter % fixedHashes.length];
          pyramidHashCounter++;
          return hash;
        };

        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Name: "PyramidCodeValidationResponse",
              Type: "PyramidCodeValidationResponse",
              Detail: "OK",
              Message: "Validation successful",
              ErrorDescription: "The operation completed successfully.",
              Code: "SUCCESS",
              Claim: "153",
              IsSuccess: true,
              DecryptedJson: `{"flags":"","hash":"${generateRandomHash()}"}`,
              Device: "Pyramid",
            }),
          );
        }, 500);
      }

      ///////////////////////////////////////// INPUT DATA /////////////////////////////////////

      // Inputdata response for PinPad
      //   if (requestName === "Inputdata" || requestName === "InputData") {
      // const keyPresses = ["KEY_ENTER", "KEY_1", "KEY_2", "KEY_3"];

      //     if (!inputDataCounter) inputDataCounter = 0;
      //     const currentKey = keyPresses[inputDataCounter % keyPresses.length];
      //     inputDataCounter++;

      //     setTimeout(() => {
      //       ws.send(
      //         JSON.stringify({
      //           Device: "PinPad",
      //           ResponseData: {
      //             PressedKey: currentKey,
      //             InputData: null,
      //             Name: "KeyPressed",
      //             Type: "KeyPressed",
      //             Detail: "OK",
      //           },
      //         }),
      //       );
      //     }, 3000);
      // setTimeout(() => {
      //   ws.send(
      //     JSON.stringify({
      //       Device: "PinPad",
      //       ResponseData: {
      //         PressedKey: currentKey,
      //         InputData: null,
      //         Name: "KeyPressed",
      //         Type: "KeyPressed",
      //         Detail: "OK",
      //       },
      //     }),
      //   );
      // }, 5000);
      // setTimeout(() => {
      //   ws.send(
      //     JSON.stringify({
      //       Device: "PinPad",
      //       ResponseData: {
      //         PressedKey: currentKey,
      //         InputData: null,
      //         Name: "KeyPressed",
      //         Type: "KeyPressed",
      //         Detail: "OK",
      //       },
      //     }),
      //   );
      // }, 3000);
      // setTimeout(() => {
      //   ws.send(
      //     JSON.stringify({
      //       Device: "PinPad",
      //       ResponseData: {
      //         PressedKey: currentKey,
      //         InputData: null,
      //         Name: "KeyPressed",
      //         Type: "KeyPressed",
      //         Detail: "OK",
      //       },
      //     }),
      //   );
      // }, 8000);
      // setTimeout(() => {
      //   ws.send(
      //     JSON.stringify({
      //       Device: "PinPad",
      //       ResponseData: {
      //         PressedKey: currentKey,
      //         InputData: null,
      //         Name: "KeyPressed",
      //         Type: "KeyPressed",
      //         Detail: "OK",
      //       },
      //     }),
      //   );
      // }, 12000);
      // setTimeout(() => {
      //   ws.send(
      //     JSON.stringify({
      //       Device: "PinPad",
      //       ResponseData: {
      //         PressedKey: currentKey,
      //         InputData: null,
      //         Name: "KeyPressed",
      //         Type: "KeyPressed",
      //         Detail: "OK",
      //       },
      //     }),
      //   );
      // }, 16000);
      //  setTimeout(() => {
      //   ws.send(
      //     JSON.stringify({
      //       Device: "PinPad",
      //       ResponseData: {
      //         PressedKey: currentKey,
      //         InputData: null,
      //         Name: "KeyPressed",
      //         Type: "KeyPressed",
      //         Detail: "OK",
      //       },
      //     }),
      //   );
      // }, 20000);
      //  setTimeout(() => {
      //   ws.send(
      //     JSON.stringify({
      //       Device: "PinPad",
      //       ResponseData: {
      //         PressedKey: currentKey,
      //         InputData: null,
      //         Name: "KeyPressed",
      //         Type: "KeyPressed",
      //         Detail: "OK",
      //       },
      //     }),
      //   );
      // }, 24000);
      //  setTimeout(() => {
      //   ws.send(
      //     JSON.stringify({
      //       Device: "PinPad",
      //       ResponseData: {
      //         PressedKey: currentKey,
      //         InputData: null,
      //         Name: "KeyPressed",
      //         Type: "KeyPressed",
      //         Detail: "OK",
      //       },
      //     }),
      //   );
      // }, 28000);
      //  setTimeout(() => {
      //   ws.send(
      //     JSON.stringify({
      //       Device: "PinPad",
      //       ResponseData: {
      //         PressedKey: currentKey,
      //         InputData: null,
      //         Name: "KeyPressed",
      //         Type: "KeyPressed",
      //         Detail: "OK",
      //       },
      //     }),
      //   );
      // }, 32000);
      //  setTimeout(() => {
      //   ws.send(
      //     JSON.stringify({
      //       Device: "PinPad",
      //       ResponseData: {
      //         PressedKey: currentKey,
      //         InputData: null,
      //         Name: "KeyPressed",
      //         Type: "KeyPressed",
      //         Detail: "OK",
      //       },
      //     }),
      //   );
      // }, 36000);
      //  setTimeout(() => {
      //   ws.send(
      //     JSON.stringify({
      //       Device: "PinPad",
      //       ResponseData: {
      //         PressedKey: currentKey,
      //         InputData: null,
      //         Name: "KeyPressed",
      //         Type: "KeyPressed",
      //         Detail: "OK",
      //       },
      //     }),
      //   );
      // }, 40000);
      // }

      //  if (requestName === "CancelPinPad") {
      //   setTimeout(() => {
      //     ws.send(
      //       JSON.stringify({
      //         Type: "CancelPinPadCompleted",
      //         Name: "CancelPinPadCompleted",
      //         Detail: "ERROR",
      //         ErrorCode: "0001", //"CR_5320",
      //         ErrorDescription: "Card read error. Please try again.",
      //         Device: "CardReader",
      //       }),
      //     );
      //     console.log("🎴 [CardReader] Card acceptance started...");
      //   }, 9500); // Wait 1.5s after ready
      // }

      /////////////////////////////////////////////////////////////////////////////////////////////////////////////////

      // SetModeResponse for KioskCore
      if (requestName === "SetAppMode") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Device: "KioskCore",
              ResponseData: {
                Active: true,
                Name: "SetModeResponse",
                Type: "SetModeResponse",
                Detail: null,
              },
            }),
          );
        }, 500);
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Device: "KioskCore",
              ResponseData: {
                Active: false,
                Name: "SetModeResponse",
                Type: "SetModeResponse",
                Detail: "ERROR",
              },
            }),
          );
        }, 5000);
      }
      /** -------------------------------
       * CASH MANAGEMENT — SETTLEMENT ADD CASH
       * ------------------------------- */
      if (requestName === "SettlementAddCash") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Device: "CashManage",
              ResponseData: {
                Type: "SettlementAddCashCompleted",
                Name: "SettlementAddCashCompleted",
                Detail: "OK",
                ErrorCode: null,
              },
            }),
          );
        }, 1000);
      }

      if (requestName === "GetDayTotal") {
        // Optional: echo command ready
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "GetDayTotalResponse",
              Name: "GetDayTotalResponse",
              Detail: "OK",
              Data: "15750.50", // Total amount for the day
              ErrorCode: null,
              ErrorTitle: null,
              ErrorDescription: null,
              Device: "CashManage",
            }),
          );
        }, 1000);
      }

      if (requestName === "GetCassetteTotal") {
        // Optional: echo command ready
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "GetCassetteTotalResponse",
              Name: "GetCassetteTotalResponse",
              Detail: "OK",
              Data: "25840.00", // Total amount in all cassettes
              ErrorCode: null,
              ErrorTitle: null,
              ErrorDescription: null,
              Device: "CashManage",
            }),
          );
        }, 1000);
      }

      if (requestName === "GetTrialDayTotal") {
        // Optional: echo command ready
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "GetTrialDayTotalResponse",
              Name: "GetTrialDayTotalResponse",
              Detail: "OK",
              Data: "8420.75", // Trial day total amount
              ErrorCode: null,
              ErrorTitle: null,
              ErrorDescription: null,
              Device: "CashManage",
            }),
          );
        }, 1000);
      }

      if (requestName === "GetTrialCassetteTotal") {
        // Optional: echo command ready
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "GetTrialCassetteTotalResponse",
              Name: "GetTrialCassetteTotalResponse",
              Detail: "OK",
              Data: "12650.25", // Total amount in trial cassettes (note: property name matches the schema)
              ErrorCode: null,
              ErrorTitle: null,
              ErrorDescription: null,
              Device: "CashManage",
            }),
          );
        }, 1000);
      }

      if (requestName === "ClearCassetteTotal") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "ClearCassetteTotalCompleted",
              Name: "ClearCassetteTotalCompleted",
              Detail: "ERROR",
              ErrorCode: null,
              ErrorTitle: null,
              ErrorDescription: null,
              Device: "CashManage",
            }),
          );
        }, 1000);
      }

      if (requestName === "ClearDayTotal") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "ClearDayTotalCompleted",
              Name: "ClearDayTotalCompleted",
              Detail: "OK",
              ErrorCode: null,
              ErrorTitle: null,
              ErrorDescription: null,
              Device: "CashManage",
            }),
          );
        }, 1000);
      }

      if (requestName === "CassetteDetails") {
        // Optional: echo command ready
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "CassetteDetailsResponse",
              Name: "CassetteDetailsResponse",
              Detail: "OK",
              Data: {
                currentBalance: 25840.0, // Total current balance in currency units
                availableBalance: 22500.0, // Available balance for dispensing
                dpcBalance: 3340.0, // DPC (Deposit Processing Center) balance
                cassetteInfo: [
                  {
                    cassetteId: "1", // Unique cassette identifier
                    denom: 5, // Denomination value (e.g., $20 bills)
                    count: 0, // Number of bills/notes in cassette
                  },
                  {
                    cassetteId: "2",
                    denom: 50,
                    count: 120,
                  },
                  {
                    cassetteId: "REJ",
                    denom: 0,
                    count: 0,
                  },
                  {
                    cassetteId: "DPC",
                    denom: 0,
                    count: 8,
                  },
                ],
              },
              ErrorCode: "0000", // Error code if operation failed
              ErrorTitle: null, // Error title if operation failed
              ErrorDescription: "no desc", // Error description if operation failed
              Device: "CashManage",
            }),
          );
        }, 1000);
      }

      if (requestName === "SettlementAddCash") {
        // Optional: echo command ready
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "SettlementAddCashCompleted",
              Name: "SettlementAddCashCompleted",
              Detail: "OK",
              Data: [
                {
                  cassetteId: "1", // Cassette ID that received cash
                  denom: 5, // Denomination of notes added
                  count: 0, // Number of notes actually added
                },
                {
                  cassetteId: "2",
                  denom: 50,
                  count: 30,
                },
                {
                  cassetteId: "3",
                  denom: 100,
                  count: 50,
                },
                {
                  cassetteId: "REJ",
                  denom: 0,
                  count: 0,
                },
                {
                  cassetteId: "DPC",
                  denom: 0,
                  count: 8,
                },
              ],
              ErrorCode: null, // Error code if operation failed
              ErrorTitle: null, // Error title if operation failed
              ErrorDescription: null, // Error description if operation failed
              Device: "CashManage",
            }),
          );
        }, 2000);
      }

      if (requestName === "TransactionStartMessage") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "TransactionStartResponse",
              Name: "TransactionStartResponse",
              JournalId: "1234567890",
              Detail: "OK",
              ErrorCode: "0000",
              Device: "TransactionCycle",
              TransactionType: "Withdrawal",
            }),
          );
        }, 2000);
      }

      if (requestName === "TransactionEndMessage") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "TransactionEndResponse",
              Name: "TransactionEndResponse",
              Detail: "ERROR",
              ErrorCode: "tsrls ",
              Device: "TransactionCycle",
              TransactionType: "Withdrawal",
            }),
          );
        }, 2000);
      }

      if (
        requestName === "GetCassetteCount" ||
        requestName === "getCassetteCount"
      ) {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Device: "CashManage",
              ResponseData: {
                CassetteCount: 4,
                Name: "CassetteCountResponse",
                Type: "CassetteCountResponse",
                Detail: "OK",
                ErrorCode: null,
                ErrorTitle: null,
                ErrorDescription: null,
              },
            }),
          );
        }, 500);
      }

      if (requestName === "SetConfig" || requestName === "setConfig") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Device: "BillDispenser",
              ResponseData: {
                CassetteCount: 3,
                Name: "SetConfigCompleted",
                Type: "SetConfigCompleted",
                Detail: "OK",
                ErrorCode: "0000",
                ErrorTitle: null,
                ErrorDescription: null,
              },
            }),
          );
        }, 500);
      }

      if (requestName === "SetDenomination") {
        setTimeout(() => {
          ws.send(
            JSON.stringify({
              Type: "SetDenominationResponse",
              Name: "SetDenominationResponse",
              Device: "KioskCore",
              Detail: "OK",
              ErrorCode: null,
              Data: [
                {
                  cassetteId: "1",
                  denom: 20000,
                  count: 100,
                },
                {
                  cassetteId: "2",
                  denom: 50,
                  count: 50,
                },
                {
                  cassetteId: "3",
                  denom: 100,
                  count: 25,
                },
              ],
            }),
          );
        }, 2000);
      }
    } catch (err) {
      console.error(`❗ JSON parsing error from client #${ws.id}:`, err);
      ws.send(
        JSON.stringify({
          Name: "Error",
          Payload: "Invalid JSON format",
          Device: "Unknown",
        }),
      );
    }
  });

  ws.on("close", () => {
    console.log(`❌ Client #${ws.id} disconnected`);
  });
});
