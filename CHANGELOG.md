# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.3.0] - 2026-12-14

### Added

- Classic Stellar `payment` and `changeTrust` operation decoder (`decodeClassicOperation`, `decodeClassicOperations`, `formatClassicOperation` in `src/classic.ts`) wired into `buildPreview` and `ClearSignPreviewSchema`.
- Soroban `extendFootprintTtl` and `restoreFootprint` operation decoder (`decodeFootprintOperation`, `decodeFootprintOperations`, `formatFootprintOperation`, `extractSorobanData` in `src/footprint.ts`) without spurious `CLASSIC_OP_NOT_DECODED` warnings.
- Built-in Spanish (`esLocale`) and French (`frLocale`) summary localization tables and `resolveLocale` helper in `src/locales/`.
- Recorded Soroban DEX AMM multi-token liquidity swap fixture (`test/fixtures/dex_liquidity_swap.json`) and reviewed regression lock (`dex_liquidity_swap.expected.json`).
- Offline Soroban resource consumption & fee-cushion estimator (`estimateTransactionResources` in `src/resources.ts`).
- Built-in `FLASH_LOAN_CALLBACK` (`flash-loan-callback`) policy rule in `src/policy.ts` and `WarningCodeEnum` in `src/errors.ts`.
- Zero-dependency interactive CLI tool (`bin/clearsign.js`, exposed as `clearsign` bin) supporting positional XDR, `stdin`, `--network`, `--rpc`, `--policy`, `--locale`, and `--json`.

### Fixed

- Prevented `npm_config_dry_run=true` env leakage during `npm publish --dry-run` in `prepublishOnly` and `test/unit/consumer-packaging.test.ts`, and guarded live `npm publish` in `.github/workflows/publish.yml` when `NPM_TOKEN` is unset.

## [0.2.0] - 2026-12-14

### Added

- End-to-end wallet clear-sign demo (`examples/clear-sign-demo.js`) with offline JSON-RPC replay and optional live Stellar Testnet (`--rpc`) mode, plus documented expected output in `examples/README.md`.
- Stellar `Preconditions::V2` parsing (`ledgerBounds`, `minAccountSequence`, `minAccountSequenceAge`, `minAccountSequenceLedgerGap`, and StrKey-decoded `extraSigners`) on `parseEnvelope`, `ClearSignPreview`, and `ClearSignPreviewSchema`.
- Optional `policy` (`PolicyConfig | boolean`) and `knownSpenders` integration directly in `buildPreview`, plus forwarding `options.rpcTimeoutMs` to invocation, simulation, and auth decoding.
- Property-based `fast-check` fuzz suites for `extractContractSpecSection` (hostile/corrupted Wasm binaries) and `summarizeSimulation` (hostile RPC JSON/objects).
- Live Testnet integration tests for `resolveContractSpec` (native XLM SAC and undeployed contract IDs).
- Architecture overview and Known Limitations section in `README.md`.
- Node 20 and Node 22 CI testing matrix in `.github/workflows/ci.yml`.
- Multi-version `@stellar/stellar-sdk` matrix job testing compatibility across oldest (`17.1.0`) and newest (`17.4.0`) supported SDK releases.
- Automated dependency update configuration via `.github/dependabot.yml` targeting npm dependencies and GitHub Actions weekly.
- Code coverage thresholds enforcing minimum 91% line/statement, 100% function, and 80% branch coverage in `vitest.config.ts`.
- Expanded `engines.node` specification (`>=20`) and `peerDependencies` range for `@stellar/stellar-sdk` (`>=17.1.0 <=17.4.0`) in `package.json`.
- Self-contained, offline runnable examples in `examples/`:
  - `examples/decode-envelope.js`: Parses a raw transaction envelope and decodes contract invocation arguments against SEP-41 SAC specs offline.
  - `examples/summarize-simulation.js`: Normalizes simulation RPC responses and decodes contract events offline.
  - `examples/evaluate-policy.js`: Evaluates built-in security policies against token transfer and approval scenarios offline.
- Examples test runner `pnpm run test:examples` and CI verification in `.github/workflows/ci.yml`.
- TypeDoc configuration `typedoc.json` and script `pnpm run docs:api` generating HTML API references in `docs/api/`.
- Expanded `README.md` Quick Start with step-by-step offline transaction decoding and full simulation preview examples.
- Dual ESM and CommonJS exports map in `package.json` with `.d.ts` and `.d.cts` type declarations compatible with `node10`, `node16`, and modern bundlers.
- Packaging verification suite `pnpm run check:packaging` running `publint` and `@arethetypeswrong/cli` (`attw --pack`) in CI.
- Consumer compatibility test suite `test/unit/consumer-packaging.test.ts` verifying that `npm pack` creates a valid tarball and all 31 public functions can be cleanly imported in both ESM and CommonJS consumer projects.
- Release workflow dry-run step (`npm publish --provenance --access public --dry-run`) on tag pushes in `.github/workflows/publish.yml`.
- Package installation guide in `README.md` for `npm`, `pnpm`, and `yarn`.
- Vitest benchmark suite `test/bench/hot-paths.bench.ts` (`pnpm run bench`) profiling `parseEnvelope`, `decodeScVal`, and `decodeLedgerEntry` across small, medium, and large payloads, with report-only execution in CI and baselines recorded in `docs/PERFORMANCE.md`.
- Security model claim verification script `scripts/check-security-model.js` (`pnpm run check:security-model`) and CI enforcement validating that every claim in `SECURITY-MODEL.md` (`SM-01` through `SM-10`) is backed by unit tests and no unknown claim IDs are cited.
- Formal security claim catalog with permanent claim IDs (`SM-01` .. `SM-10`) and clickable test links in `SECURITY-MODEL.md`.
- Companion reviewed `*.expected.json` files beside every testnet and mainnet fixture in `test/fixtures/` and locking test suite `test/unit/recorded-fixtures.test.ts`.
- Fixture re-recording script `scripts/record-fixture.js` (`pnpm run record:fixture`) and capture documentation in `docs/FIXTURES.md`.
- Property-based fuzz testing suite (`test/unit/fuzz.test.ts`) using `fast-check` to verify fail-closed guarantees against hostile input (random byte strings, mutated valid envelopes with bit flips, truncation, repeated chunks, deeply nested `ScVal`s beyond recursion bounds, and oversized strings).
- Runtime Zod validation schemas (`DisplayValueSchema`, `WarningSchema`, `TransactionSummarySchema`, `ClearSignPreviewSchema`, etc.) exported from package entry point.
- `WarningCodeEnum` with all 36 warning codes and corresponding documentation in `docs/WARNINGS.md`.
- Semantic versioning breaking change policy in `CONTRIBUTING.md`.
- `resolveContractSpec(contractId, options)`, `extractContractSpecSection`, and `TtlCache` in `src/spec.ts` to resolve contract specs over RPC (`contractData` instance and `contractCode` ledger entries), extract the `contractspecv0` custom section, short-circuit Stellar Asset Contracts, enforce Wasm size caps, request timeouts, and HTTPS/allowlist rules, and return typed `Result` values without throwing.
- Pluggable policy layer (`evaluatePolicy`, `Rule`, `PolicyConfig`, `BUILTIN_RULES`) in `src/policy.ts` and `docs/RULES.md` with built-in rules for unlimited `i128` approvals (`UNLIMITED_APPROVAL`), approvals to a new spender (`APPROVAL_NEW_SPENDER`), `transfer_from` (`TRANSFER_FROM`), admin changes (`ADMIN_CHANGE`), contract Wasm updates (`CONTRACT_WASM_UPDATE`), and unknown functions with no spec (`SPEC_UNAVAILABLE`).
- `summarizeSimulation(response)` and `SimulationSummary` (plus `SimulationResourceUsage`, `SimulationRestorePreamble`, and `SimulationStateChange`) to normalize RPC simulation responses, resource usage, restore preambles, authorization entries, events, and state changes, with JSON simulation payload support in `decodeEvent` and `decodeLedgerEntry`.
- `network.rpcMatches` and `network.signatureBound` verification flags on `ClearSignPreview`, plus `SIGNATURE_INVALID` warning code for mismatched envelope signatures.
- `options.now` support on `parseEnvelope` and `buildPreview` for deterministic `TX_EXPIRED` checks.
- Typed XDR accessor module (`src/accessors.ts`) for safe navigation of `js-xdr` and parsed simulation payloads.
- Package metadata (`license`, `engines`, `sideEffects`, `keywords`) and `check`, `format`, `lint:fix`, and `prepublishOnly` scripts.
- Seeded PRNG mutation fuzz tests for `parseEnvelope`, fixture-backed `buildPreview` tests, and expanded unit coverage across `accessors`, `auth`, `effects`, `invocation`, and `simulate`.

### Changed

- Moved `@stellar/stellar-sdk` (`17.2.1`) to `peerDependencies` and `devDependencies` to avoid duplicate SDK instances in consumer bundles.
- Internal error stacks in `buildPreview` are logged only when `options.debug` is `true`.
- Live testnet integration suite is gated on `STELLAR_RPC_URL`.

### Fixed

- Fixed CI and `pnpm run check` / `prepublishOnly` build order so `pnpm run build` runs before `check:packaging` (`publint && attw --pack`) on clean clones.
- Isolated `npm pack` cache and tarball destination in `test/unit/consumer-packaging.test.ts` and ensured `dist/` builds on clean clones.
- Fixed Stellar Asset Contract detection in `loadSpec` for `@stellar/stellar-sdk` 17.x (`contractExecutableStellarAsset`), added `rpcTimeoutMs` and `maxWasmBytes` guards, and eliminated `[object Object]` RPC error messages.
- Fixed `examples/summarize-simulation.js` (`summary.resources`), `README.md` Quick Start (`preview.summary.join("\n")`), and replaced hardcoded local links in `SECURITY-MODEL.md` with repository-relative paths.
- Unwrapped `createContract` and `_attributes` payloads in `decodeInvocation` for `hostFunctionTypeCreateContract`.
- Aligned `SECURITY-MODEL.md`, `README.md`, `docs/API.md`, `docs/DECISIONS.md`, and `docs/BACKLOG.md` with the current implementation.

## [0.1.0] - 2026-10-08

### Added

- Initial open-source release of the Soroban Clear-Sign Kit backend engine (`@clearsign/core`).
- Support for safe parsing of Soroban XDR envelopes and fee-bumps.
- AST generation and `DisplayValue` mapping from raw `ScVal`s using Stellar contract specs.
- Secure event and token movement simulation via Soroban RPC.
- Deep nested authorization tree extraction.
- Intent verification and fail-closed risk analysis engine with 30 distinct warning codes.
