import { describe, it, expect } from "vitest";
import {
  Account,
  Asset,
  Keypair,
  Networks,
  Operation,
  SorobanDataBuilder,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import { parseEnvelope } from "../../src/envelope.js";
import {
  estimateTransactionResources,
  SOROBAN_MAX_TX_INSTRUCTIONS,
} from "../../src/resources.js";
import type { SimulationSummary } from "../../src/simulate.js";

describe("estimateTransactionResources", () => {
  const source = Keypair.random();
  const account = new Account(source.publicKey(), "1");

  it("computes fee cushion, ratios, and flags for healthy Soroban transaction", () => {
    const sorobanData = new SorobanDataBuilder()
      .setResources(500_000, 1024, 512)
      .setResourceFee(20_000)
      .build();

    const tx = new TransactionBuilder(account, {
      fee: "30000",
      networkPassphrase: Networks.TESTNET,
    })
      .addOperation(Operation.restoreFootprint({}))
      .setSorobanData(sorobanData)
      .setTimeout(0)
      .build();

    const parsed = parseEnvelope(tx.toXDR(), Networks.TESTNET);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const sim: SimulationSummary = {
      status: "success",
      risk: "ok",
      minResourceFee: "20000",
      resources: {
        instructions: 250_000,
        readBytes: 512,
        writeBytes: 256,
        readEntries: 1,
        writeEntries: 1,
        footprint: { readOnly: [], readWrite: [] },
      },
      auth: [],
      events: [],
      diagnosticEvents: [],
      stateChanges: [],
      warnings: [],
    };

    const est = estimateTransactionResources(parsed, sim);
    expect(est.declaredFee).toBe("50000");
    expect(est.simulatedMinResourceFee).toBe("20000");
    expect(est.feeCushionStroops).toBe("30000");
    expect(est.feeRatio).toBe(2.5);
    expect(est.cpuRatio).toBe(2);
    expect(est.flags).toEqual([]);
  });

  it("flags under-allocated fees/resources and high CPU utilization", () => {
    const sorobanData = new SorobanDataBuilder()
      .setResources(100_000, 100, 50)
      .setResourceFee(10_000)
      .build();

    const tx = new TransactionBuilder(account, {
      fee: "5000",
      networkPassphrase: Networks.TESTNET,
    })
      .addOperation(Operation.restoreFootprint({}))
      .setSorobanData(sorobanData)
      .setTimeout(0)
      .build();

    const parsed = parseEnvelope(tx.toXDR(), Networks.TESTNET);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const sim: SimulationSummary = {
      status: "success",
      risk: "ok",
      minResourceFee: "25000",
      resources: {
        instructions: Math.floor(SOROBAN_MAX_TX_INSTRUCTIONS * 0.85),
        readBytes: 2048,
        writeBytes: 1024,
        readEntries: 1,
        writeEntries: 1,
        footprint: { readOnly: [], readWrite: [] },
      },
      auth: [],
      events: [],
      diagnosticEvents: [],
      stateChanges: [],
      warnings: [],
    };

    const est = estimateTransactionResources(parsed, sim);
    expect(est.feeCushionStroops).toBe("-10000");
    expect(est.flags).toEqual(
      expect.arrayContaining([
        "FEE_UNDER_ALLOCATED",
        "HIGH_CPU_UTILIZATION",
        "CPU_UNDER_ALLOCATED",
        "READ_BYTES_UNDER_ALLOCATED",
        "WRITE_BYTES_UNDER_ALLOCATED",
      ]),
    );
  });

  it("handles classic transactions without sorobanData or simulation gracefully", () => {
    const tx = new TransactionBuilder(account, {
      fee: "100",
      networkPassphrase: Networks.TESTNET,
    })
      .addOperation(
        Operation.payment({
          destination: source.publicKey(),
          asset: Asset.native(),
          amount: "1",
        }),
      )
      .setTimeout(0)
      .build();

    const parsed = parseEnvelope(tx.toXDR(), Networks.TESTNET);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const est = estimateTransactionResources(parsed);
    expect(est).toEqual({
      declaredFee: "100",
      flags: [],
    });
  });
});
