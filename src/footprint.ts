import { xdr } from "@stellar/stellar-sdk";
import {
  unwrap,
  getSwitchName,
  getArray,
  toContractId,
  toBuffer,
} from "./accessors.js";
import { en, LocaleStrings } from "./locales/en.js";

export type FootprintOperationSummary =
  | {
      type: "extendFootprintTtl";
      extendTo: number;
      readOnlyKeys: string[];
      source?: string;
    }
  | {
      type: "restoreFootprint";
      readWriteKeys: string[];
      source?: string;
    };

function formatLedgerKey(key: unknown): string {
  if (!key) return "unknown";
  if (typeof key === "string") return key;
  const kObj = unwrap<Record<string, unknown>>(key);
  if (!kObj || typeof kObj !== "object") return String(key);

  if (typeof (kObj as { toXDR?: unknown }).toXDR === "function") {
    const sw = getSwitchName(kObj);
    if (sw === "contractData") {
      const cd = unwrap<Record<string, unknown>>(kObj.contractData);
      const cid = cd ? toContractId(cd.contract) : null;
      if (cid) return `contract_data:${cid}`;
    } else if (sw === "contractCode") {
      const cc =
        unwrap<Record<string, unknown>>(kObj.contractCode) ??
        unwrap<Record<string, unknown>>(kObj._value);
      const ccAttrs = unwrap<Record<string, unknown>>(cc?._attributes) ?? cc;
      const rawHash = unwrap<Record<string, unknown>>(ccAttrs?.hash);
      const hashBuf = toBuffer(rawHash?.value ?? rawHash);
      if (hashBuf) {
        return `contract_code:${hashBuf.toString("hex")}`;
      }
    }
    return (kObj as { toXDR: (fmt: string) => string }).toXDR("base64");
  }
  return JSON.stringify(kObj);
}

/**
 * Safely extracts `SorobanTransactionData` from a `Transaction` object (or returns it directly if already passed).
 */
export function extractSorobanData(txOrData: unknown): unknown {
  if (!txOrData || typeof txOrData !== "object") return txOrData;
  const obj = txOrData as Record<string, unknown>;
  if ("sorobanData" in obj && obj.sorobanData !== undefined) {
    return unwrap(obj.sorobanData);
  }
  const innerTx = unwrap<Record<string, unknown>>(obj.tx);
  const ext = innerTx
    ? unwrap<Record<string, unknown>>(innerTx.ext)
    : undefined;
  if (ext && typeof ext === "object") {
    const sw = getSwitchName(ext);
    if (sw === "1" || sw === "sorobanData" || "sorobanData" in ext) {
      return unwrap(ext.sorobanData) ?? unwrap(ext._value) ?? unwrap(ext.value);
    }
    const val = unwrap(ext.value);
    if (val && typeof val === "object") return val;
  }
  return txOrData;
}

function extractFootprintKeys(sorobanData: unknown): {
  readOnly: string[];
  readWrite: string[];
} {
  if (!sorobanData) return { readOnly: [], readWrite: [] };

  let data: unknown = extractSorobanData(sorobanData);
  if (typeof data === "string") {
    try {
      data = xdr.SorobanTransactionData.fromXDR(data, "base64");
    } catch {
      return { readOnly: [], readWrite: [] };
    }
  }

  const obj = unwrap<Record<string, unknown>>(data);
  if (!obj || typeof obj !== "object") return { readOnly: [], readWrite: [] };

  const inner =
    unwrap<Record<string, unknown>>(obj._data) ??
    unwrap<Record<string, unknown>>(obj._attributes) ??
    obj;
  const resources = unwrap<Record<string, unknown>>(inner.resources);
  const footprint = unwrap<Record<string, unknown>>(resources?.footprint);
  if (!footprint) return { readOnly: [], readWrite: [] };

  const readOnly = getArray(footprint.readOnly ?? footprint.read_only).map(
    formatLedgerKey,
  );
  const readWrite = getArray(footprint.readWrite ?? footprint.read_write).map(
    formatLedgerKey,
  );
  return { readOnly, readWrite };
}

/**
 * Decodes Soroban `extendFootprintTtl` and `restoreFootprint` operations.
 * Returns `null` for other operations or malformed input.
 */
export function decodeFootprintOperation(
  op: unknown,
  sorobanData?: unknown,
): FootprintOperationSummary | null {
  if (!op || typeof op !== "object") return null;
  const rec = op as Record<string, unknown>;
  const opType = typeof rec.type === "string" ? rec.type : "";
  const source =
    typeof rec.source === "string" && rec.source.length > 0
      ? rec.source
      : undefined;

  if (opType === "extendFootprintTtl") {
    const rawExtendTo = rec.extendTo;
    const extendTo =
      typeof rawExtendTo === "number" && Number.isFinite(rawExtendTo)
        ? rawExtendTo
        : typeof rawExtendTo === "string" && /^\d+$/.test(rawExtendTo)
          ? parseInt(rawExtendTo, 10)
          : null;
    if (extendTo === null) return null;
    const { readOnly } = extractFootprintKeys(sorobanData);
    return {
      type: "extendFootprintTtl",
      extendTo,
      readOnlyKeys: readOnly,
      ...(source ? { source } : {}),
    };
  }

  if (opType === "restoreFootprint") {
    const { readWrite } = extractFootprintKeys(sorobanData);
    return {
      type: "restoreFootprint",
      readWriteKeys: readWrite,
      ...(source ? { source } : {}),
    };
  }

  return null;
}

/**
 * Decodes all Soroban footprint operations in a transaction's operations list.
 */
export function decodeFootprintOperations(
  operations: ReadonlyArray<unknown>,
  sorobanData?: unknown,
): FootprintOperationSummary[] {
  const results: FootprintOperationSummary[] = [];
  for (const op of operations) {
    const decoded = decodeFootprintOperation(op, sorobanData);
    if (decoded) results.push(decoded);
  }
  return results;
}

/**
 * Formats a decoded Soroban footprint operation into a human-readable summary line.
 */
export function formatFootprintOperation(
  op: FootprintOperationSummary,
  locales: LocaleStrings = en,
): string {
  if (op.type === "extendFootprintTtl") {
    return locales.extendFootprintTtl(op.extendTo, op.readOnlyKeys.length);
  }
  return locales.restoreFootprint(op.readWriteKeys.length);
}
