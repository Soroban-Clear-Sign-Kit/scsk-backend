# ClearSign Core Examples

This directory contains standalone runnable scripts illustrating key clear-signing workflows using real Stellar Testnet fixtures (and optional live Testnet RPC).

> **Note:** Run `pnpm run build` once before running the scripts directly so `@clearsign/core` resolves to `dist/`.

## End-to-End Wallet Demo (< 5 Minutes)

### `examples/clear-sign-demo.js`

Demonstrates the full wallet clear-signing pipeline (`buildPreview`, `ClearSignPreviewSchema`, `Intent` verification, and `evaluatePolicy`) across three realistic scenarios:

1. **Verified SAC Transfer (`ok`)**: Parses a Soroban transaction envelope, simulates it, validates the preview with the exported Zod schema, and verifies dApp intent.
2. **Intent Mismatch Attack (`blocked`)**: Same signed XDR envelope, but the dApp claims a read-only `balance()` call instead of `transfer()` — flagged `INTENT_MISMATCH` (`blocked`).
3. **Unlimited Token Approval (`review`)**: Policy engine flags `UNLIMITED_APPROVAL` (`i128::MAX`) and `APPROVAL_NEW_SPENDER`.

**Run offline (default, zero network required):**

```bash
node examples/clear-sign-demo.js
```

**Run live against Stellar Testnet RPC:**

```bash
node examples/clear-sign-demo.js --rpc https://soroban-testnet.stellar.org
```

**Expected output (offline mode):**

```text
=== Soroban Clear-Sign Kit: End-to-End Wallet Demo ===

Mode: Offline (local JSON-RPC replay of Testnet fixture)

--- Scenario 1: Verified SAC Transfer ---
Risk Level  : ok
Network OK  : true
Simulation  : success
Invocation  : transfer()
Warnings    : 2
Summary     : Call transfer on contract CABCGFWV66KHO5SLOEMOAE6YT2DEWEZL65ZX34DP3Q3556UYA3EKKTYF
Summary     : You authorize 1 call across 1 contract

--- Scenario 2: Intent Mismatch Attack ---
Risk Level  : blocked
Warning     : [REVIEW] SPEC_UNAVAILABLE - Failed to fetch or parse contract spec: Could not obtain contract instance from server
Warning     : [REVIEW] SPEC_UNAVAILABLE - Failed to fetch or parse contract spec: Could not obtain contract instance from server
Warning     : [BLOCKED] INTENT_MISMATCH - Function name mismatch
Wallet Action: SIGNING BLOCKED

--- Scenario 3: Policy Check (Unlimited Approval) ---
Policy Warnings: 2
Warning     : [REVIEW] UNLIMITED_APPROVAL - Approval amount (170141183460469231731687303715884105727) is at the i128 maximum (unlimited allowance)
Warning     : [REVIEW] APPROVAL_NEW_SPENDER - Approval granted to unrecognized spender GDSIQKUJFBOV4XW6SSBYIPT5QUKVPBY4KHLNL3AS3CJIK7BRHZFUSQK2

[SUCCESS] End-to-end ClearSign demo completed!
```

---

## Focused Offline Examples

### 1. `examples/decode-envelope.js`

Demonstrates offline parsing of a raw base64 Soroban transaction envelope and decoding its contract invocation (`invokeHostFunction` operation, contract ID, function name, and structured arguments) without making network calls.

```bash
node examples/decode-envelope.js
```

### 2. `examples/summarize-simulation.js`

Demonstrates normalizing a Soroban RPC transaction simulation payload into a structured `SimulationSummary`, inspecting CPU/read/write resource usage and fees, and decoding contract diagnostic events offline.

```bash
node examples/summarize-simulation.js
```

### 3. `examples/evaluate-policy.js`

Demonstrates running ClearSign's pluggable policy engine with built-in security rules against contract invocations. Compares a safe token transfer (passes with 0 warnings) against a high-risk unlimited allowance approval to an unrecognized spender (triggers `UNLIMITED_APPROVAL` and `APPROVAL_NEW_SPENDER` review warnings).

```bash
node examples/evaluate-policy.js
```

## Running All Examples

You can run all examples in sequence via:

```bash
pnpm run test:examples
```
