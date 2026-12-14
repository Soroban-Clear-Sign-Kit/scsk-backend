import { en, LocaleStrings } from "./locales/en.js";

export type ClassicOperationSummary =
  | {
      type: "payment";
      destination: string;
      asset: string;
      amount: string;
      source?: string;
    }
  | {
      type: "changeTrust";
      asset: string;
      limit: string;
      isRevocation: boolean;
      source?: string;
    };

function formatAsset(rawAsset: unknown): string {
  if (!rawAsset || typeof rawAsset !== "object") {
    return typeof rawAsset === "string" ? rawAsset : "XLM";
  }
  const a = rawAsset as {
    isNative?: () => boolean;
    getCode?: () => string;
    getIssuer?: () => string;
    code?: string;
    issuer?: string;
    type?: string;
  };
  if (typeof a.isNative === "function" && a.isNative()) {
    return "XLM";
  }
  if (a.type === "native") {
    return "XLM";
  }
  const code =
    typeof a.getCode === "function" ? a.getCode() : (a.code ?? "UNKNOWN");
  const issuer =
    typeof a.getIssuer === "function" ? a.getIssuer() : (a.issuer ?? "");
  if (code === "XLM" && !issuer) {
    return "XLM";
  }
  return issuer ? `${code}:${issuer}` : code;
}

/**
 * Decodes supported classic Stellar operations (`payment`, `changeTrust`) into
 * structured summaries. Returns `null` for unsupported or malformed operations.
 */
export function decodeClassicOperation(
  op: unknown,
): ClassicOperationSummary | null {
  if (!op || typeof op !== "object") return null;
  const rec = op as Record<string, unknown>;
  const opType = typeof rec.type === "string" ? rec.type : "";
  const source =
    typeof rec.source === "string" && rec.source.length > 0
      ? rec.source
      : undefined;

  if (opType === "payment") {
    const destination =
      typeof rec.destination === "string" ? rec.destination : "";
    const amount = rec.amount !== undefined ? String(rec.amount) : "";
    if (!destination || !amount) return null;
    return {
      type: "payment",
      destination,
      asset: formatAsset(rec.asset),
      amount,
      ...(source ? { source } : {}),
    };
  }

  if (opType === "changeTrust") {
    const line = rec.line ?? rec.asset;
    if (!line) return null;
    const limit =
      rec.limit !== undefined && rec.limit !== null
        ? String(rec.limit)
        : "922337203685.4775807";
    const isRevocation = limit === "0" || /^0+(\.0+)?$/.test(limit.trim());
    return {
      type: "changeTrust",
      asset: formatAsset(line),
      limit,
      isRevocation,
      ...(source ? { source } : {}),
    };
  }

  return null;
}

/**
 * Decodes all supported classic Stellar operations in an operation list.
 */
export function decodeClassicOperations(
  operations: ReadonlyArray<unknown>,
): ClassicOperationSummary[] {
  const results: ClassicOperationSummary[] = [];
  for (const op of operations) {
    const decoded = decodeClassicOperation(op);
    if (decoded) results.push(decoded);
  }
  return results;
}

/**
 * Formats a decoded classic Stellar operation into a human-readable summary line.
 */
export function formatClassicOperation(
  op: ClassicOperationSummary,
  locales: LocaleStrings = en,
): string {
  if (op.type === "payment") {
    return locales.classicPayment(op.amount, op.asset, op.destination);
  }
  if (op.isRevocation) {
    return locales.classicRevokeTrust(op.asset);
  }
  return locales.classicChangeTrust(op.asset, op.limit);
}
