import { describe, it, expect } from "vitest";
import {
  Account,
  Address,
  Keypair,
  Networks,
  Operation,
  SorobanDataBuilder,
  TransactionBuilder,
  xdr,
} from "@stellar/stellar-sdk";
import {
  decodeFootprintOperation,
  decodeFootprintOperations,
  formatFootprintOperation,
} from "../../src/footprint.js";
import { parseEnvelope } from "../../src/envelope.js";
import { generateSummary } from "../../src/summary.js";

describe("Soroban footprint operations (extendFootprintTtl & restoreFootprint)", () => {
  const source = Keypair.random();
  const account = new Account(source.publicKey(), "1");
  const contractId = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4";

  const instanceKey = xdr.LedgerKey.contractData(
    new xdr.LedgerKeyContractData({
      contract: Address.fromString(contractId).toScAddress(),
      key: xdr.ScVal.scvLedgerKeyContractInstance(),
      durability: xdr.ContractDataDurability.persistent,
    }),
  );

  const codeKey = xdr.LedgerKey.contractCode(
    new xdr.LedgerKeyContractCode({
      hash: Buffer.alloc(32, 0xab),
    }),
  );

  it("decodes extendFootprintTtl without emitting CLASSIC_OP_NOT_DECODED", () => {
    const sorobanData = new SorobanDataBuilder()
      .setReadOnly([instanceKey, codeKey])
      .build();

    const tx = new TransactionBuilder(account, {
      fee: "100",
      networkPassphrase: Networks.TESTNET,
    })
      .addOperation(
        Operation.extendFootprintTtl({
          extendTo: 500000,
          source: source.publicKey(),
        }),
      )
      .setSorobanData(sorobanData)
      .setTimeout(0)
      .build();

    const parsed = parseEnvelope(tx.toXDR(), Networks.TESTNET);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    expect(
      parsed.warnings.some((w) => w.code === "CLASSIC_OP_NOT_DECODED"),
    ).toBe(false);
    expect(parsed.envelope.operations[0]).toMatchObject({
      type: "extendFootprintTtl",
      decoded: true,
    });

    const decoded = decodeFootprintOperations(
      parsed.innerTransaction.operations,
      parsed.innerTransaction,
    );
    expect(decoded).toHaveLength(1);
    expect(decoded[0]).toEqual({
      type: "extendFootprintTtl",
      extendTo: 500000,
      readOnlyKeys: [
        `contract_data:${contractId}`,
        `contract_code:${"ab".repeat(32)}`,
      ],
      source: source.publicKey(),
    });
    expect(formatFootprintOperation(decoded[0]!)).toBe(
      "Extend TTL to 500000 ledgers for 2 ledger entries",
    );
  });

  it("decodes restoreFootprint and generates summary lines", () => {
    const sorobanData = new SorobanDataBuilder()
      .setReadWrite([instanceKey])
      .build();

    const tx = new TransactionBuilder(account, {
      fee: "100",
      networkPassphrase: Networks.TESTNET,
    })
      .addOperation(Operation.restoreFootprint({}))
      .setSorobanData(sorobanData)
      .setTimeout(0)
      .build();

    const parsed = parseEnvelope(tx.toXDR(), Networks.TESTNET);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    expect(
      parsed.warnings.some((w) => w.code === "CLASSIC_OP_NOT_DECODED"),
    ).toBe(false);

    const decoded = decodeFootprintOperations(
      parsed.innerTransaction.operations,
      parsed.innerTransaction,
    );
    expect(decoded).toEqual([
      {
        type: "restoreFootprint",
        readWriteKeys: [`contract_data:${contractId}`],
      },
    ]);

    const summary = generateSummary(
      undefined,
      [],
      [],
      { status: "skipped", warnings: [] },
      undefined,
      undefined,
      undefined,
      decoded,
    );
    expect(summary).toEqual(["Restore 1 archived ledger entry"]);
  });

  it("handles missing or malformed sorobanData safely without throwing", () => {
    expect(decodeFootprintOperation(null)).toBeNull();
    expect(decodeFootprintOperation({ type: "payment" })).toBeNull();
    expect(decodeFootprintOperation({ type: "extendFootprintTtl" })).toBeNull();
    expect(
      decodeFootprintOperation(
        { type: "extendFootprintTtl", extendTo: "1234" },
        "not-valid-xdr",
      ),
    ).toEqual({
      type: "extendFootprintTtl",
      extendTo: 1234,
      readOnlyKeys: [],
    });
    expect(
      decodeFootprintOperation({ type: "restoreFootprint" }, undefined),
    ).toEqual({
      type: "restoreFootprint",
      readWriteKeys: [],
    });
  });
});
