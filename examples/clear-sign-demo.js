import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildPreview,
  evaluatePolicy,
  ClearSignPreviewSchema,
  I128_MAX,
} from "@clearsign/core";
import { Networks } from "@stellar/stellar-sdk";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixturePath = path.resolve(
  __dirname,
  "../test/fixtures/sac_transfer.json",
);
const fixture = JSON.parse(fs.readFileSync(fixturePath, "utf8"));

// Parse optional --rpc <url> flag for live Stellar Testnet execution
const rpcFlagIndex = process.argv.indexOf("--rpc");
const liveRpcUrl =
  rpcFlagIndex !== -1 && process.argv[rpcFlagIndex + 1]
    ? process.argv[rpcFlagIndex + 1]
    : null;

/**
 * Starts a minimal local Soroban JSON-RPC replay server backed by the recorded
 * testnet fixture so `buildPreview()` exercises the full network pipeline offline.
 */
function startFixtureRpcServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let body = "";
      req.on("data", (chunk) => {
        body += chunk;
      });
      req.on("end", () => {
        const rpcReq = JSON.parse(body || "{}");
        const id = rpcReq.id ?? 1;
        let result = {};

        if (rpcReq.method === "getNetwork") {
          result = {
            passphrase: Networks.TESTNET,
            protocolVersion: 22,
          };
        } else if (rpcReq.method === "getLatestLedger") {
          result = {
            id: "0".repeat(64),
            protocolVersion: 22,
            sequence: fixture.sim.latestLedger ?? 5088282,
          };
        } else if (rpcReq.method === "simulateTransaction") {
          result = fixture.sim;
        } else if (rpcReq.method === "getLedgerEntries") {
          result = {
            entries: [],
            latestLedger: fixture.sim.latestLedger ?? 5088282,
          };
        }

        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ jsonrpc: "2.0", id, result }));
      });
    });

    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({
        server,
        url: `http://127.0.0.1:${addr.port}`,
      });
    });
  });
}

async function main() {
  console.log("=== Soroban Clear-Sign Kit: End-to-End Wallet Demo ===\n");

  let localServer = null;
  let rpcUrl = liveRpcUrl;

  if (!rpcUrl) {
    const started = await startFixtureRpcServer();
    localServer = started.server;
    rpcUrl = started.url;
    console.log("Mode: Offline (local JSON-RPC replay of Testnet fixture)");
  } else {
    console.log(`Mode: Live RPC (${rpcUrl})`);
  }

  const signerAddress =
    "GCFBY2QJS33QF6SD44QKHYKCDRCVKEGWNAUOCBC5CRAT6UFRNHOPK34B";
  const recipientAddress =
    "GDSIQKUJFBOV4XW6SSBYIPT5QUKVPBY4KHLNL3AS3CJIK7BRHZFUSQK2";
  const tokenContractId =
    "CABCGFWV66KHO5SLOEMOAE6YT2DEWEZL65ZX34DP3Q3556UYA3EKKTYF";

  try {
    // -------------------------------------------------------------------------
    // Scenario 1: Legitimate SAC transfer with matching dApp intent + policy
    // -------------------------------------------------------------------------
    console.log("\n--- Scenario 1: Verified SAC Transfer ---");
    const safePreview = await buildPreview({
      xdr: fixture.xdr,
      rpcUrl,
      networkPassphrase: Networks.TESTNET,
      signerAddress,
      policy: true,
      intent: {
        contractId: tokenContractId,
        functionName: "transfer",
      },
      options: {
        now: 1700000000000,
      },
    });

    // Validate output contract with exported Zod schema
    ClearSignPreviewSchema.parse(safePreview);

    console.log(`Risk Level  : ${safePreview.risk}`);
    console.log(`Network OK  : ${safePreview.network.rpcMatches}`);
    console.log(`Simulation  : ${safePreview.simulation.status}`);
    console.log(`Invocation  : ${safePreview.invocation?.functionName}()`);
    console.log(`Warnings    : ${safePreview.warnings.length}`);
    for (const line of safePreview.summary) {
      console.log(`Summary     : ${line}`);
    }

    // -------------------------------------------------------------------------
    // Scenario 2: Phishing / Intent Mismatch (dApp lies about target function)
    // -------------------------------------------------------------------------
    console.log("\n--- Scenario 2: Intent Mismatch Attack ---");
    const phishingPreview = await buildPreview({
      xdr: fixture.xdr,
      rpcUrl,
      networkPassphrase: Networks.TESTNET,
      signerAddress,
      policy: true,
      intent: {
        contractId: tokenContractId,
        functionName: "balance", // dApp claims read-only balance(), XDR is transfer()
      },
      options: {
        now: 1700000000000,
      },
    });

    console.log(`Risk Level  : ${phishingPreview.risk}`);
    for (const w of phishingPreview.warnings) {
      console.log(
        `Warning     : [${w.severity.toUpperCase()}] ${w.code} - ${w.message}`,
      );
    }
    if (phishingPreview.risk === "blocked") {
      console.log("Wallet Action: SIGNING BLOCKED");
    }

    // -------------------------------------------------------------------------
    // Scenario 3: Policy Engine catches unlimited allowance to unknown spender
    // -------------------------------------------------------------------------
    console.log("\n--- Scenario 3: Policy Check (Unlimited Approval) ---");
    const policyWarnings = evaluatePolicy({
      invocation: {
        contractId: tokenContractId,
        functionName: "approve",
        args: [
          {
            name: "from",
            typeName: "Address",
            value: {
              kind: "address",
              value: signerAddress,
              addressType: "account",
            },
          },
          {
            name: "spender",
            typeName: "Address",
            value: {
              kind: "address",
              value: recipientAddress,
              addressType: "account",
            },
          },
          {
            name: "amount",
            typeName: "I128",
            value: { kind: "int", type: "i128", value: I128_MAX.toString() },
          },
        ],
        specSource: "sac-builtin",
      },
      knownSpenders: [],
    });

    console.log(`Policy Warnings: ${policyWarnings.length}`);
    for (const w of policyWarnings) {
      console.log(
        `Warning     : [${w.severity.toUpperCase()}] ${w.code} - ${w.message}`,
      );
    }

    console.log("\n[SUCCESS] End-to-end ClearSign demo completed!");
  } finally {
    if (localServer) {
      localServer.closeAllConnections?.();
      localServer.close();
    }
  }
}

main().catch((err) => {
  console.error("Demo failed:", err);
  process.exit(1);
});
