#!/usr/bin/env node
import { parseArgs } from "node:util";
import { Networks } from "@stellar/stellar-sdk";
import {
  buildPreview,
  computeRisk,
  decodeClassicOperations,
  decodeFootprintOperations,
  decodeInvocation,
  evaluatePolicy,
  formatClassicOperation,
  formatFootprintOperation,
  parseEnvelope,
  resolveLocale,
  WARNING_SEVERITY,
} from "../dist/index.js";

const HELP_TEXT = `Usage: clearsign [options] <xdr>

Decode and inspect a Stellar/Soroban base64 transaction envelope.
If <xdr> is omitted, input is read from stdin.

Options:
  -n, --network <testnet|public>  Network preset (default: testnet)
      --rpc <url>                 Optional Soroban RPC URL for live simulation
      --policy                    Evaluate built-in security policy rules
      --locale <en|es|fr>         Summary language (default: en)
      --json                      Output machine-readable JSON
  -h, --help                      Show this help message
`;

async function readStdin() {
  if (process.stdin.isTTY) return "";
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  return Buffer.concat(chunks).toString("utf8").trim();
}

function resolveNetwork(name) {
  const normalized = (name || "testnet").toLowerCase();
  if (normalized === "public" || normalized === "mainnet") {
    return Networks.PUBLIC;
  }
  if (normalized === "testnet") {
    return Networks.TESTNET;
  }
  return name;
}

async function main() {
  let parsedArgs;
  try {
    parsedArgs = parseArgs({
      allowPositionals: true,
      options: {
        network: { type: "string", short: "n", default: "testnet" },
        rpc: { type: "string" },
        policy: { type: "boolean", default: false },
        locale: { type: "string", default: "en" },
        json: { type: "boolean", default: false },
        help: { type: "boolean", short: "h", default: false },
      },
    });
  } catch (err) {
    console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
    console.error(HELP_TEXT);
    process.exit(1);
  }

  const { values, positionals } = parsedArgs;
  if (values.help) {
    console.log(HELP_TEXT);
    process.exit(0);
  }

  const xdrInput = (positionals[0] || (await readStdin())).trim();
  if (!xdrInput) {
    console.error("Error: No transaction envelope XDR provided.");
    console.error(HELP_TEXT);
    process.exit(1);
  }

  const networkPassphrase = resolveNetwork(values.network);

  // Live RPC mode: run full buildPreview pipeline
  if (values.rpc) {
    const preview = await buildPreview({
      xdr: xdrInput,
      rpcUrl: values.rpc,
      networkPassphrase,
      policy: values.policy,
      options: { locale: values.locale },
    });

    if (values.json) {
      console.log(JSON.stringify(preview, null, 2));
    } else {
      console.log("=== Soroban Clear-Sign Preview (Live RPC) ===");
      console.log(`Risk       : ${preview.risk.toUpperCase()}`);
      console.log(`Source     : ${preview.envelope.source}`);
      console.log(`Fee        : ${preview.envelope.fee} stroops`);
      console.log(`Simulation : ${preview.simulation.status}`);
      if (preview.invocation) {
        console.log(
          `Invocation : ${preview.invocation.functionName} (${preview.invocation.contractId})`,
        );
      }
      if (preview.summary.length > 0) {
        console.log("Summary    :");
        for (const line of preview.summary) {
          console.log(`  - ${line}`);
        }
      }
      if (preview.warnings.length > 0) {
        console.log("Warnings   :");
        for (const w of preview.warnings) {
          console.log(
            `  - [${w.severity.toUpperCase()}] ${w.code}: ${w.message}`,
          );
        }
      }
    }

    process.exit(preview.risk === "blocked" ? 1 : 0);
  }

  // Offline mode: parseEnvelope + decodeInvocation + classic/footprint ops
  const parsed = parseEnvelope(xdrInput, networkPassphrase);
  if (!parsed.success) {
    if (values.json) {
      console.log(
        JSON.stringify({ risk: "blocked", error: parsed.error }, null, 2),
      );
    } else {
      console.error(`Error [${parsed.error.code}]: ${parsed.error.message}`);
    }
    process.exit(1);
  }

  const warnings = parsed.warnings.map((w) => ({
    ...w,
    severity: WARNING_SEVERITY[w.code] ?? "blocked",
  }));

  const firstOp = parsed.innerTransaction.operations[0];
  let invocation;
  if (firstOp && firstOp.type === "invokeHostFunction") {
    const decoded = await decodeInvocation(firstOp, {
      rpcUrl: "",
      networkPassphrase,
    });
    invocation = decoded.invocation;
    for (const w of decoded.warnings) {
      warnings.push({
        ...w,
        severity: WARNING_SEVERITY[w.code] ?? "review",
      });
    }
  }

  const classicOperations = decodeClassicOperations(
    parsed.innerTransaction.operations,
  );
  const footprintOperations = decodeFootprintOperations(
    parsed.innerTransaction.operations,
    parsed.innerTransaction,
  );

  if (values.policy && invocation) {
    const policyWarnings = evaluatePolicy({ invocation });
    for (const pw of policyWarnings) {
      if (
        pw.code === "SPEC_UNAVAILABLE" &&
        warnings.some((w) => w.code === "SPEC_UNAVAILABLE")
      ) {
        continue;
      }
      warnings.push(pw);
    }
  }

  const risk = computeRisk(warnings, false);
  const locales = resolveLocale(values.locale);
  const summaryLines = [
    ...classicOperations.map((op) => formatClassicOperation(op, locales)),
    ...footprintOperations.map((op) => formatFootprintOperation(op, locales)),
  ];

  const outputObj = {
    mode: "offline",
    risk,
    envelope: {
      source: parsed.envelope.source,
      sequence: parsed.envelope.sequence,
      fee: parsed.envelope.fee,
      ...(parsed.envelope.feeBump ? { feeBump: parsed.envelope.feeBump } : {}),
      ...(parsed.envelope.memo ? { memo: parsed.envelope.memo } : {}),
      ...(parsed.envelope.timeBounds
        ? { timeBounds: parsed.envelope.timeBounds }
        : {}),
      ...(parsed.envelope.preconditions
        ? { preconditions: parsed.envelope.preconditions }
        : {}),
      operations: parsed.envelope.operations.map((o) => ({
        type: o.type,
        decoded: o.decoded,
      })),
    },
    ...(invocation ? { invocation } : {}),
    ...(classicOperations.length > 0 ? { classicOperations } : {}),
    ...(footprintOperations.length > 0 ? { footprintOperations } : {}),
    summary: summaryLines,
    warnings,
  };

  if (values.json) {
    console.log(JSON.stringify(outputObj, null, 2));
  } else {
    console.log("=== Soroban Clear-Sign Preview (Offline) ===");
    console.log(`Risk       : ${risk.toUpperCase()}`);
    console.log(`Source     : ${parsed.envelope.source}`);
    console.log(`Sequence   : ${parsed.envelope.sequence}`);
    console.log(`Fee        : ${parsed.envelope.fee} stroops`);
    if (parsed.envelope.preconditions) {
      console.log(
        `Precond V2 : ${JSON.stringify(parsed.envelope.preconditions)}`,
      );
    }
    if (invocation) {
      console.log(`Contract   : ${invocation.contractId}`);
      console.log(`Function   : ${invocation.functionName}`);
      console.log(`Args (${invocation.args.length})   :`);
      for (const [idx, arg] of invocation.args.entries()) {
        console.log(
          `  [${idx}] ${arg.name ?? "arg"}: ${JSON.stringify(arg.value)}`,
        );
      }
    }
    if (summaryLines.length > 0) {
      console.log("Summary    :");
      for (const line of summaryLines) {
        console.log(`  - ${line}`);
      }
    }
    if (warnings.length > 0) {
      console.log("Warnings   :");
      for (const w of warnings) {
        console.log(
          `  - [${w.severity.toUpperCase()}] ${w.code}: ${w.message}`,
        );
      }
    }
  }

  process.exit(risk === "blocked" ? 1 : 0);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
