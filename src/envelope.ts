import {
  FeeBumpTransaction,
  TransactionBuilder,
  Transaction,
  MuxedAccount,
  Keypair,
  StrKey,
  xdr,
} from "@stellar/stellar-sdk";
import { MAX_XDR_BASE64_LENGTH } from "./limits.js";
import { WarningCode } from "./errors.js";
import { EnvelopePreconditions } from "./types.js";

export interface EnvelopeWarning {
  code: WarningCode;
  message: string;
}

export type ParseResult =
  | {
      success: true;
      envelope: {
        source: string;
        sequence: string;
        fee: string;
        feeBump?: { feeSource: string; fee: string };
        memo?: { type: string; value: string };
        timeBounds?: { min: string; max: string };
        preconditions?: EnvelopePreconditions;
        operations: { type: string; decoded: boolean; raw: unknown }[];
      };
      innerTransaction: Transaction;
      warnings: EnvelopeWarning[];
      signatureBound: boolean;
    }
  | {
      success: false;
      error: EnvelopeWarning;
    };

export interface ParseEnvelopeOptions {
  now?: (() => number) | number | undefined;
}

function getSignatureBytes(val: unknown): Uint8Array {
  if (!val) return new Uint8Array(0);
  let current: unknown = val;
  if (typeof current === "function") current = (current as () => unknown)();
  if (
    current &&
    typeof current === "object" &&
    "value" in current &&
    (current as { value: unknown }).value !== undefined
  ) {
    current = (current as { value: unknown }).value;
  }
  if (current instanceof Uint8Array) {
    return current;
  }
  if (typeof current === "string") {
    return Buffer.from(current, "utf8");
  }
  return new Uint8Array(0);
}

function areBytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function getBaseAccountId(address: string): string {
  if (address.startsWith("M")) {
    try {
      const muxed = MuxedAccount.fromAddress(address, "0");
      return muxed.baseAccount().accountId();
    } catch {
      // ignore
    }
  }
  return address;
}

function verifySignaturesForAccount(
  accountPublicKey: string,
  signatures: xdr.DecoratedSignature[] | undefined,
  hash: Buffer,
): { checked: boolean; valid: boolean } {
  if (!signatures || signatures.length === 0) {
    return { checked: false, valid: true };
  }

  let kp: Keypair;
  try {
    const baseAccount = getBaseAccountId(accountPublicKey);
    kp = Keypair.fromPublicKey(baseAccount);
  } catch {
    return { checked: false, valid: true };
  }

  const hint = kp.signatureHint();
  const matching: xdr.DecoratedSignature[] = [];
  for (let i = 0; i < signatures.length; i++) {
    const s = signatures[i]!;
    const sHint = getSignatureBytes(s.hint);
    if (areBytesEqual(sHint, hint)) {
      matching.push(s);
    }
  }

  if (matching.length === 0) {
    return { checked: false, valid: true };
  }

  for (let i = 0; i < matching.length; i++) {
    const s = matching[i]!;
    const rawSig = getSignatureBytes(s.signature);
    if (!kp.verify(hash, rawSig as Buffer)) {
      return { checked: true, valid: false };
    }
  }

  return { checked: true, valid: true };
}

function decodeExtraSigner(raw: string): string {
  if (/^[GTXP][A-Z2-7]{55,}$/.test(raw)) {
    return raw;
  }
  try {
    const buf = Buffer.from(raw, "base64");
    if (buf.length >= 36) {
      const discriminant = buf.readInt32BE(0);
      if (discriminant === 0 && buf.length === 36) {
        return StrKey.encodeEd25519PublicKey(buf.subarray(4, 36));
      }
      if (discriminant === 1 && buf.length === 36) {
        return StrKey.encodePreAuthTx(buf.subarray(4, 36));
      }
      if (discriminant === 2 && buf.length === 36) {
        return StrKey.encodeSha256Hash(buf.subarray(4, 36));
      }
      if (discriminant === 3 && buf.length >= 40) {
        return StrKey.encodeSignedPayload(buf.subarray(4));
      }
    }
  } catch {
    // Fallback to raw string if unrecognized
  }
  return raw;
}

export function parseEnvelope(
  xdrInput: string,
  networkPassphrase?: string,
  rpcPassphrase?: string,
  options?: ParseEnvelopeOptions,
): ParseResult {
  const xdr = (xdrInput || "").trim();

  if (!xdr) {
    return {
      success: false,
      error: { code: "ENVELOPE_MALFORMED", message: "Empty XDR" },
    };
  }

  if (xdr.length > MAX_XDR_BASE64_LENGTH) {
    return {
      success: false,
      error: {
        code: "ENVELOPE_TOO_LARGE",
        message: "XDR exceeds maximum length",
      },
    };
  }

  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(xdr) || xdr.length % 4 !== 0) {
    return {
      success: false,
      error: { code: "ENVELOPE_MALFORMED", message: "Invalid base64 encoding" },
    };
  }

  let tx: Transaction | FeeBumpTransaction;
  try {
    tx = TransactionBuilder.fromXDR(xdr, networkPassphrase ?? "") as
      Transaction | FeeBumpTransaction;
  } catch (e: unknown) {
    return {
      success: false,
      error: { code: "ENVELOPE_MALFORMED", message: "Failed to parse XDR" },
    };
  }

  if (
    networkPassphrase &&
    rpcPassphrase &&
    networkPassphrase !== rpcPassphrase
  ) {
    return {
      success: false,
      error: {
        code: "NETWORK_MISMATCH",
        message: "RPC network does not match configured network",
      },
    };
  }

  let feeBump: { feeSource: string; fee: string } | undefined;
  let innerTransaction: Transaction;

  if (tx instanceof FeeBumpTransaction) {
    feeBump = {
      feeSource: tx.feeSource,
      fee: tx.fee,
    };
    innerTransaction = tx.innerTransaction;
  } else {
    innerTransaction = tx;
  }

  const warnings: EnvelopeWarning[] = [];

  const timeBounds = innerTransaction.timeBounds;
  let parsedTimeBounds: { min: string; max: string } | undefined;
  if (timeBounds) {
    parsedTimeBounds = { min: timeBounds.minTime, max: timeBounds.maxTime };
    if (timeBounds.maxTime !== "0") {
      const maxTimeMs = parseInt(timeBounds.maxTime, 10) * 1000;
      const getNow =
        typeof options?.now === "function"
          ? options.now
          : options?.now !== undefined
            ? () => options.now as number
            : Date.now;
      if (maxTimeMs < getNow()) {
        warnings.push({
          code: "TX_EXPIRED",
          message: "Time bounds have already expired",
        });
      }
    }
  }

  const memo = innerTransaction.memo;
  let parsedMemo: { type: string; value: string } | undefined;
  if (memo && memo.type !== "none") {
    let value = "";
    if (memo.type === "text")
      value =
        memo.value instanceof Uint8Array
          ? Buffer.from(memo.value).toString("utf8")
          : memo.value
            ? String(memo.value)
            : "";
    else if (memo.type === "id")
      value = memo.value ? memo.value.toString() : "";
    else if (memo.type === "hash" || memo.type === "return")
      value =
        memo.value instanceof Uint8Array
          ? Buffer.from(memo.value).toString("hex")
          : memo.value
            ? String(memo.value)
            : "";
    parsedMemo = { type: memo.type, value };
  }

  const operations = innerTransaction.operations;
  if (operations.length === 0) {
    return {
      success: false,
      error: {
        code: "ENVELOPE_MALFORMED",
        message: "Transaction has no operations",
      },
    };
  }

  let invokeCount = 0;
  const parsedOperations = operations.map((op) => {
    const isInvoke = op.type === "invokeHostFunction";
    const isFootprint =
      op.type === "extendFootprintTtl" || op.type === "restoreFootprint";
    if (isInvoke) invokeCount++;
    if (!isInvoke && !isFootprint) {
      warnings.push({
        code: "CLASSIC_OP_NOT_DECODED",
        message: `Classic operation ${op.type} not decoded`,
      });
    }
    return {
      type: op.type,
      decoded: isInvoke || isFootprint,
      raw: op,
    };
  });

  if (invokeCount > 1) {
    return {
      success: false,
      error: {
        code: "ENVELOPE_MALFORMED",
        message: "Multiple invokeHostFunction operations not supported",
      },
    };
  }

  // Handle Muxed source account
  let sourceString = innerTransaction.source;
  if (sourceString.startsWith("M")) {
    try {
      const muxed = MuxedAccount.fromAddress(sourceString, "0");
      const gAddress = muxed.baseAccount().accountId();
      sourceString = `${sourceString} (${gAddress})`;
    } catch (e) {
      // ignore
    }
  }

  const preconditions: EnvelopePreconditions = {};
  if (innerTransaction.ledgerBounds) {
    preconditions.ledgerBounds = {
      minLedger: Number(innerTransaction.ledgerBounds.minLedger),
      maxLedger: Number(innerTransaction.ledgerBounds.maxLedger),
    };
  }
  if (innerTransaction.minAccountSequence !== undefined) {
    preconditions.minAccountSequence = String(
      innerTransaction.minAccountSequence,
    );
  }
  if (
    innerTransaction.minAccountSequenceAge !== undefined &&
    String(innerTransaction.minAccountSequenceAge) !== "0"
  ) {
    preconditions.minAccountSequenceAge = String(
      innerTransaction.minAccountSequenceAge,
    );
  }
  if (
    innerTransaction.minAccountSequenceLedgerGap !== undefined &&
    Number(innerTransaction.minAccountSequenceLedgerGap) > 0
  ) {
    preconditions.minAccountSequenceLedgerGap = Number(
      innerTransaction.minAccountSequenceLedgerGap,
    );
  }
  if (
    Array.isArray(innerTransaction.extraSigners) &&
    innerTransaction.extraSigners.length > 0
  ) {
    preconditions.extraSigners = innerTransaction.extraSigners.map((s) =>
      decodeExtraSigner(String(s)),
    );
  }
  const hasPreconditions = Object.keys(preconditions).length > 0;

  const resultEnvelope = {
    source: sourceString,
    sequence: innerTransaction.sequence,
    fee: innerTransaction.fee,
    operations: parsedOperations,
    ...(feeBump ? { feeBump } : {}),
    ...(parsedMemo ? { memo: parsedMemo } : {}),
    ...(parsedTimeBounds ? { timeBounds: parsedTimeBounds } : {}),
    ...(hasPreconditions ? { preconditions } : {}),
  };

  let signatureBound = false;
  let signatureInvalid = false;

  if (tx instanceof FeeBumpTransaction) {
    const feeRes = verifySignaturesForAccount(
      tx.feeSource,
      tx.signatures,
      Buffer.from(tx.hash()),
    );
    const innerRes = verifySignaturesForAccount(
      tx.innerTransaction.source,
      tx.innerTransaction.signatures,
      Buffer.from(tx.innerTransaction.hash()),
    );

    if (!feeRes.valid || !innerRes.valid) {
      signatureInvalid = true;
    } else if (feeRes.checked || innerRes.checked) {
      signatureBound = true;
    }
  } else {
    const res = verifySignaturesForAccount(
      tx.source,
      tx.signatures,
      Buffer.from(tx.hash()),
    );
    if (!res.valid) {
      signatureInvalid = true;
    } else if (res.checked) {
      signatureBound = true;
    }
  }

  if (signatureInvalid) {
    warnings.push({
      code: "SIGNATURE_INVALID",
      message: "Envelope signature is invalid for the specified network or key",
    });
    signatureBound = false;
  }

  return {
    success: true,
    envelope: resultEnvelope,
    innerTransaction,
    warnings,
    signatureBound,
  };
}
