import { describe, it, expect } from "vitest";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { Networks, xdr } from "@stellar/stellar-sdk";
import { parseEnvelope } from "../../src/envelope.js";
import { decodeInvocation } from "../../src/invocation.js";
import { decodeAuthEntries } from "../../src/auth.js";
import { decodeEvent } from "../../src/events.js";

interface ContractFixtureManifest {
  schema_version: string;
  files: Record<
    string,
    {
      sha256: string;
      scenario_id: string;
      risk_level: string;
    }
  >;
}

interface ContractFixture {
  schema_version: string;
  scenario_id: string;
  title: string;
  tx_envelope_xdr: string;
  auth_entries: { entry_xdr: string }[];
  expected_events: { event_xdr: string }[];
  expected_summary: {
    intent: string;
    risk_level: string;
    warnings: string[];
  };
}

const FIXTURES_DIR = path.join(__dirname, "../fixtures/scsk-contract");
const MANIFEST_PATH = path.join(FIXTURES_DIR, "manifest.json");
const manifest = JSON.parse(
  fs.readFileSync(MANIFEST_PATH, "utf8"),
) as ContractFixtureManifest;

const OFFLINE_SPEC_OPTS = {
  rpcUrl: "",
  networkPassphrase: Networks.TESTNET,
};

describe("scsk-contract v0.4.0 deterministic fixture bundle (26 scenarios)", () => {
  const filenames = Object.keys(manifest.files).sort();

  it("includes all 26 fixtures with matching SHA-256 digests", () => {
    expect(manifest.schema_version).toBe("1.0.0");
    expect(filenames).toHaveLength(26);

    for (const filename of filenames) {
      const raw = fs.readFileSync(path.join(FIXTURES_DIR, filename));
      const actualSha = crypto.createHash("sha256").update(raw).digest("hex");
      expect(actualSha).toBe(manifest.files[filename]?.sha256);
    }
  });

  for (const filename of filenames) {
    it(`decodes envelope, invocation, auth trees, and events for ${filename}`, async () => {
      const fixture = JSON.parse(
        fs.readFileSync(path.join(FIXTURES_DIR, filename), "utf8"),
      ) as ContractFixture;

      // 1. Parse Stellar TransactionEnvelope (V1 or FeeBump)
      const parsed = parseEnvelope(fixture.tx_envelope_xdr, Networks.TESTNET);
      expect(parsed.success).toBe(true);
      if (!parsed.success) return;

      expect(parsed.innerTransaction.operations.length).toBeGreaterThan(0);

      // 2. Decode operations (Soroban invokeHostFunction or classic multi-op)
      if (fixture.scenario_id === "25_envelope_multi_op_classic") {
        expect(parsed.innerTransaction.operations).toHaveLength(2);
        expect(parsed.innerTransaction.operations[0]?.type).toBe("changeTrust");
        expect(parsed.innerTransaction.operations[1]?.type).toBe("payment");
      } else {
        const op = parsed.innerTransaction.operations[0];
        expect(op?.type).toBe("invokeHostFunction");
        const decoded = await decodeInvocation(op, OFFLINE_SPEC_OPTS);
        expect(decoded.invocation.contractId).toMatch(/^C[A-Z2-7]{55}$/);
        expect(decoded.invocation.functionName.length).toBeGreaterThan(0);
      }

      // 3. Envelope-specific assertions for v0.3/v0.4 protocol fixtures
      if (fixture.scenario_id === "17_envelope_fee_bump") {
        expect(parsed.envelope.feeBump).toBeDefined();
      }
      if (fixture.scenario_id === "18_envelope_expired_timebounds") {
        expect(parsed.envelope.timeBounds).toBeDefined();
      }
      if (fixture.scenario_id === "19_envelope_muxed_source_and_memo") {
        expect(parsed.envelope.source.startsWith("M")).toBe(true);
        expect(parsed.envelope.memo).toEqual({
          type: "text",
          value: "SCSK-clear-sign-memo",
        });
      }
      if (fixture.scenario_id === "26_envelope_preconditions_v2") {
        expect(parsed.envelope.timeBounds).toBeDefined();
        expect(parsed.envelope.preconditions).toEqual({
          ledgerBounds: { minLedger: 100, maxLedger: 2000 },
          minAccountSequence: "1",
        });
      }

      // 4. Decode every SorobanAuthorizationEntry through @clearsign/core
      if (fixture.auth_entries.length > 0) {
        const xdrEntries = fixture.auth_entries.map((entry) =>
          xdr.SorobanAuthorizationEntry.fromXDR(entry.entry_xdr, "base64"),
        );
        const decodedAuth = await decodeAuthEntries(
          xdrEntries,
          100,
          OFFLINE_SPEC_OPTS,
        );
        expect(decodedAuth.auth).toHaveLength(fixture.auth_entries.length);
      }

      // 5. Decode every ContractEvent through @clearsign/core
      for (const ev of fixture.expected_events) {
        const xdrEvent = xdr.ContractEvent.fromXDR(ev.event_xdr, "base64");
        const decodedEvent = await decodeEvent(xdrEvent, OFFLINE_SPEC_OPTS);
        expect(decodedEvent.topics.length).toBeGreaterThan(0);
      }
    });
  }
});
