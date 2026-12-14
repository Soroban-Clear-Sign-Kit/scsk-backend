# Soroban Clear-Sign Kit - Core Backend Engine (`@clearsign/core`)

The Core Engine of the **Soroban Clear-Sign Kit (SCSK)** provides robust, fail-closed XDR parsing, invocation decoding, argument AST extraction, diagnostic event resolution, and state override simulations for Stellar / Soroban transactions.

## Features

- **Envelope Parsing (`parseEnvelope`)**: Secure decoding of standard and fee-bump transaction envelopes with size bounds, time-bounds validation, Stellar `Preconditions::V2` (`ledgerBounds`, `minAccountSequence`, `minAccountSequenceAge`, `minAccountSequenceLedgerGap`, `extraSigners`), network passphrase matching, and muxed account unwrapping.
- **Contract Invocation Inspection (`decodeInvocation`)**: Parses `invokeHostFunction` operations against contract specifications (`contract.Spec`), including native support for built-in SEP-41 Stellar Asset Contracts (SAC) and arbitrary Soroban Wasm contracts.
- **ScVal AST Parser (`scval.ts`)**: Recursive conversion of Soroban `ScVal` representations into rich, human-readable `DisplayValue` structures with recursion depth limits to prevent stack exhaustion.
- **Event Decoder (`decodeEvent`)**: Decodes contract diagnostic and emission events against contract specs and raw fallback formatting.
- **State Overrides (`decodeLedgerEntry`)**: Analyzes `LedgerEntry` mutations (such as `contractData`) to provide clear visual diffs of state changes before transaction signing.
- **Security-First Architecture**: Strictly follows a "fail-closed" security policy where unsupported or malformed payloads produce clear `review` or `blocked` warnings rather than misleading approvals.

## Quick Start

### 1. Offline Transaction Decoding

Decode any base64 transaction envelope and its Soroban host function invocation completely offline:

```ts
import { parseEnvelope, decodeInvocation } from "@clearsign/core";
import { Networks } from "@stellar/stellar-sdk";

const xdr =
  "AAAAAgAAAACKHGoJlvcC+kPnIKPhQhxFVRDWaCjhBF0UQT9QsWnc9QAAJxAATaEeAAAADQAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAGAAAAAAAAAABAiMW1feUd3ZLcRjgE9iehksTK/dzffBv3Dfe+pgGyKUAAAAIdHJhbnNmZXIAAAADAAAAEgAAAAAAAAAAihxqCZb3AvpD5yCj4UIcRVUQ1mgo4QRdFEE/ULFp3PUAAAASAAAAAAAAAADkiCqJKF1eXt6Ug4Q+fYUVV4ccUdbV7BLYkoV8MT5LSQAAAAoAAAAAAAAAAAAAAAAAAABkAAAAAAAAAAAAAAAA";

// 1. Parse envelope (checks bounds, network passphrase, muxed accounts)
const parsed = parseEnvelope(xdr, Networks.TESTNET);
if (!parsed.success) {
  throw new Error(`Parse failed: ${parsed.error.message}`);
}

console.log("Source Account :", parsed.envelope.source);
console.log("Sequence Number:", parsed.envelope.sequence);
console.log("Fee (stroops)  :", parsed.envelope.fee);

// 2. Decode the invocation against built-in SEP-41 SAC specs offline
const op = parsed.innerTransaction.operations[0];
const decoded = await decodeInvocation(op, {
  networkPassphrase: Networks.TESTNET,
});

console.log("Function Name  :", decoded.invocation.functionName); // "transfer"
console.log("Arguments Count:", decoded.invocation.args.length); // 3
for (const arg of decoded.invocation.args) {
  console.log(`- ${arg.name ?? "arg"}:`, arg.value);
}
```

### 2. Full Simulation Preview & Risk Analysis

Run the complete clear-sign pipeline against a Soroban RPC node with fail-closed security guarantees:

```ts
import { buildPreview } from "@clearsign/core";
import { Networks } from "@stellar/stellar-sdk";

const preview = await buildPreview({
  xdr, // base64 transaction or fee-bump envelope
  rpcUrl: "https://soroban-testnet.stellar.org",
  networkPassphrase: Networks.TESTNET,
  signerAddress: "GCFBY2QJS33QF6SD44QKHYKCDRCVKEGWNAUOCBC5CRAT6UFRNHOPK34B",
  policy: true, // run built-in security policy rules (unlimited approval, admin change, etc.)
});

console.log("Overall Risk:", preview.risk); // "ok" | "review" | "blocked"
console.log("Summary:", preview.summary.join("\n"));

if (preview.risk === "blocked") {
  console.warn(
    "Blocked reasons:",
    preview.warnings.map((w) => w.message),
  );
  // Refuse or disable the signing button
}
```

See [docs/API.md](docs/API.md) for full parameter docs and run `pnpm run docs:api` for the generated TypeDoc HTML reference.

## Architecture Overview

`buildPreview()` runs a deterministic, fail-closed pipeline where every stage appends typed `Warning` codes (`review` or `blocked`) and never throws uncaught exceptions on malformed or hostile input:

```text
Base64 XDR Envelope
  │
  ├─► 1. parseEnvelope()       Size bounds, Base64/XDR decode, FeeBump unwrap,
  │                            timeBounds, Preconditions::V2, muxed source, sig check
  ├─► 2. decodeInvocation()    invokeHostFunction decode via SAC built-in, injected Wasm,
  │                            or bounded RPC spec fetch (timeout + MAX_WASM_BYTES)
  ├─► 3. simulateTransaction() Soroban RPC simulation, fee-multiplier & restore checks
  ├─► 4. extractTokenEffects() Balance deltas from successful diagnostic events + metadata
  ├─► 5. decodeAuthEntries()   Recursive SorobanAuthorizationEntry tree + depth/nonce checks
  ├─► 6. evaluatePolicy()      Optional built-in & custom policy rules (unlimited approval, etc.)
  ├─► 7. verifyIntent()        Cross-check decoded call, spend cap & allowed contracts vs dApp intent
  └─► 8. computeRisk() +       Derive ok | review | blocked + strip control/bidi chars
         sanitizeRecursive()   ─► ClearSignPreview (validated by ClearSignPreviewSchema)
```

## Examples

The repository includes runnable scripts in `examples/` backed by real Stellar Testnet fixtures (see [examples/README.md](examples/README.md) for documented expected output):

- **`examples/clear-sign-demo.js`**: Full end-to-end wallet demo running `buildPreview`, Zod schema validation, intent mismatch blocking, and policy checks offline (or live with `--rpc https://soroban-testnet.stellar.org`).
- **`examples/decode-envelope.js`**: Decodes a raw transaction envelope and its host function arguments offline.
- **`examples/summarize-simulation.js`**: Normalizes a simulation payload, resource usage, and contract events offline.
- **`examples/evaluate-policy.js`**: Runs policy checks for unlimited approvals and unknown spenders.

Run all examples anytime with:

```bash
pnpm run build && pnpm run test:examples
```

## Installation

Install directly from GitHub release tag `v0.2.0` (or from npm once `@clearsign/core` is published to the npm registry) alongside the peer dependency `@stellar/stellar-sdk`:

```bash
# Install from GitHub release tag (works today)
pnpm add github:Soroban-Clear-Sign-Kit/scsk-backend#v0.2.0 @stellar/stellar-sdk

# Or via npm (once published to npmjs.com)
npm install @clearsign/core @stellar/stellar-sdk
```

The package provides dual ESM and CommonJS exports with full TypeScript typings out of the box:

```ts
// ESM
import { buildPreview, parseEnvelope, computeRisk } from "@clearsign/core";

// CommonJS
const { buildPreview, parseEnvelope, computeRisk } = require("@clearsign/core");
```

## Local Development

```bash
pnpm install
```

## Building

```bash
pnpm run build
```

## Documentation

- **[docs/API.md](docs/API.md)**: Handwritten architectural and API design documentation.
- **TypeDoc API Reference**: Generate full HTML API documentation by running `pnpm run docs:api` (outputs to `docs/api/`).
- **[SECURITY-MODEL.md](SECURITY-MODEL.md)**: Security claims catalog (`SM-01` through `SM-10`) and test mappings.
- **[docs/RULES.md](docs/RULES.md)**: Policy engine built-in rules, severity levels, and configuration.
- **[docs/WARNINGS.md](docs/WARNINGS.md)**: Exhaustive list of all 36 ClearSign warning codes and triggers.
- **[docs/FIXTURES.md](docs/FIXTURES.md)**: Guide to recorded fixtures and recording script.

## Known Limitations

- **Single Soroban invocation per transaction**: Transactions containing more than one `invokeHostFunction` operation fail closed with `ENVELOPE_MALFORMED`.
- **Classic Stellar operations**: Non-Soroban operations (`payment`, `changeTrust`, `manageSellOffer`, etc.) are listed in `envelope.operations` and flagged `CLASSIC_OP_NOT_DECODED` (`review`), rather than decoded into structured human summaries.
- **Soroban footprint operations**: `extendFootprintTtl` and `restoreFootprint` operations are currently treated as non-invocation operations (`CLASSIC_OP_NOT_DECODED`) rather than decoded with dedicated summaries.
- **RPC trust boundary**: Contract specs (`contractspecv0`) and simulation results returned by a Soroban RPC node are unauthenticated presentation hints. High-assurance wallets should pin trusted RPC origins via `allowlist` or inject audited Wasm bytes via `specs` alongside `Intent` verification (see [SECURITY-MODEL.md](SECURITY-MODEL.md)).
- **Localization**: Built-in summary strings currently ship in English (`en`) only; custom `LocaleStrings` can be passed via `options.localeStrings`.

## Testing & Quality Checks

```bash
# Run unit test suite
pnpm run test

# Run offline examples
pnpm run test:examples

# Run full quality check (types, lint, format, security claims, packaging, tests)
pnpm run check

# Generate typedoc API reference
pnpm run docs:api
```
