import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import {
  Account,
  Asset,
  Keypair,
  Networks,
  Operation,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import {
  decodeClassicOperation,
  decodeClassicOperations,
  formatClassicOperation,
} from "../../src/classic.js";
import { parseEnvelope } from "../../src/envelope.js";
import { generateSummary } from "../../src/summary.js";

describe("Classic Stellar operation decoding (payment & changeTrust)", () => {
  const source = Keypair.random();
  const dest = Keypair.random();
  const issuer = Keypair.random();
  const account = new Account(source.publicKey(), "1");
  const usdc = new Asset("USDC", issuer.publicKey());

  it("decodes native XLM payment and formats human-readable summary", () => {
    const tx = new TransactionBuilder(account, {
      fee: "100",
      networkPassphrase: Networks.TESTNET,
    })
      .addOperation(
        Operation.payment({
          destination: dest.publicKey(),
          asset: Asset.native(),
          amount: "25.5",
        }),
      )
      .setTimeout(0)
      .build();

    const parsed = parseEnvelope(tx.toXDR(), Networks.TESTNET);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const decoded = decodeClassicOperations(parsed.innerTransaction.operations);
    expect(decoded).toEqual([
      {
        type: "payment",
        destination: dest.publicKey(),
        asset: "XLM",
        amount: "25.5000000",
      },
    ]);
    expect(formatClassicOperation(decoded[0]!)).toBe(
      `Send 25.5000000 XLM to ${dest.publicKey()}`,
    );
  });

  it("decodes issued-asset payment and changeTrust (grant + revocation)", () => {
    const tx = new TransactionBuilder(account, {
      fee: "100",
      networkPassphrase: Networks.TESTNET,
    })
      .addOperation(
        Operation.changeTrust({
          asset: usdc,
          limit: "1000",
          source: source.publicKey(),
        }),
      )
      .addOperation(
        Operation.changeTrust({
          asset: usdc,
          limit: "0",
        }),
      )
      .addOperation(
        Operation.payment({
          destination: dest.publicKey(),
          asset: usdc,
          amount: "50",
        }),
      )
      .setTimeout(0)
      .build();

    const parsed = parseEnvelope(tx.toXDR(), Networks.TESTNET);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const decoded = decodeClassicOperations(parsed.innerTransaction.operations);
    expect(decoded).toHaveLength(3);
    expect(decoded[0]).toMatchObject({
      type: "changeTrust",
      asset: `USDC:${issuer.publicKey()}`,
      limit: "1000.0000000",
      isRevocation: false,
      source: source.publicKey(),
    });
    expect(decoded[1]).toMatchObject({
      type: "changeTrust",
      asset: `USDC:${issuer.publicKey()}`,
      limit: "0.0000000",
      isRevocation: true,
    });
    expect(decoded[2]).toMatchObject({
      type: "payment",
      asset: `USDC:${issuer.publicKey()}`,
      amount: "50.0000000",
      destination: dest.publicKey(),
    });

    expect(formatClassicOperation(decoded[0]!)).toBe(
      `Set trustline for USDC:${issuer.publicKey()} (limit 1000.0000000)`,
    );
    expect(formatClassicOperation(decoded[1]!)).toBe(
      `Remove trustline for USDC:${issuer.publicKey()}`,
    );

    const summary = generateSummary(
      undefined,
      [],
      [],
      { status: "skipped", warnings: [] },
      undefined,
      undefined,
      decoded,
    );
    expect(summary).toHaveLength(3);
    expect(summary[0]).toContain("Set trustline");
    expect(summary[1]).toContain("Remove trustline");
    expect(summary[2]).toContain("Send 50.0000000 USDC:");
  });

  it("decodes multi-op classic fixture 25_envelope_multi_op_classic.json", () => {
    const fixture = JSON.parse(
      fs.readFileSync(
        path.join(
          __dirname,
          "../fixtures/scsk-contract/25_envelope_multi_op_classic.json",
        ),
        "utf8",
      ),
    );
    const parsed = parseEnvelope(fixture.tx_envelope_xdr, Networks.TESTNET);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const decoded = decodeClassicOperations(parsed.innerTransaction.operations);
    expect(decoded).toHaveLength(2);
    expect(decoded[0]?.type).toBe("changeTrust");
    expect(decoded[1]?.type).toBe("payment");
  });

  it("returns null for unsupported or malformed operations", () => {
    expect(decodeClassicOperation(null)).toBeNull();
    expect(decodeClassicOperation({ type: "manageSellOffer" })).toBeNull();
    expect(decodeClassicOperation({ type: "payment" })).toBeNull();
    expect(decodeClassicOperation({ type: "changeTrust" })).toBeNull();
    expect(
      decodeClassicOperation({
        type: "payment",
        destination: dest.publicKey(),
        amount: "10",
        asset: "XLM",
      }),
    ).toEqual({
      type: "payment",
      destination: dest.publicKey(),
      amount: "10",
      asset: "XLM",
    });
    expect(
      decodeClassicOperation({
        type: "changeTrust",
        asset: { type: "native" },
      }),
    ).toMatchObject({
      type: "changeTrust",
      asset: "XLM",
      isRevocation: false,
    });
    expect(
      decodeClassicOperation({
        type: "payment",
        destination: dest.publicKey(),
        amount: "5",
        asset: { code: "EURC" },
      }),
    ).toMatchObject({
      type: "payment",
      asset: "EURC",
    });
  });
});
