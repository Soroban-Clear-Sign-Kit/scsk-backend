import type { ParseResult } from "./envelope.js";
import type { SimulationSummary } from "./simulate.js";
import { extractSorobanData } from "./footprint.js";
import { unwrap } from "./accessors.js";

/** Default Soroban per-transaction CPU instruction budget (100M instructions). */
export const SOROBAN_MAX_TX_INSTRUCTIONS = 100_000_000;

export type ResourceRiskFlag =
  | "FEE_UNDER_ALLOCATED"
  | "CPU_UNDER_ALLOCATED"
  | "READ_BYTES_UNDER_ALLOCATED"
  | "WRITE_BYTES_UNDER_ALLOCATED"
  | "HIGH_CPU_UTILIZATION";

export interface ResourceBreakdown {
  instructions: number;
  readBytes: number;
  writeBytes: number;
}

export interface ResourceEstimate {
  declaredFee: string;
  simulatedMinResourceFee?: string;
  feeCushionStroops?: string;
  feeRatio?: number;
  declared?: ResourceBreakdown;
  simulated?: ResourceBreakdown;
  cpuRatio?: number;
  cpuLimitUtilization?: number;
  flags: ResourceRiskFlag[];
}

function extractDeclaredResources(tx: unknown): ResourceBreakdown | undefined {
  const sorobanData = extractSorobanData(tx);
  if (!sorobanData || typeof sorobanData !== "object") return undefined;

  const obj = unwrap<Record<string, unknown>>(sorobanData);
  if (!obj || typeof obj !== "object") return undefined;

  const inner =
    unwrap<Record<string, unknown>>(obj._data) ??
    unwrap<Record<string, unknown>>(obj._attributes) ??
    obj;
  const resources = unwrap<Record<string, unknown>>(inner.resources);
  if (!resources || typeof resources !== "object") return undefined;

  const instructions = Number(unwrap(resources.instructions) ?? 0);
  const readBytes = Number(
    unwrap(
      resources.readBytes ??
        resources.diskReadBytes ??
        resources.disk_read_bytes ??
        resources.read_bytes,
    ) ?? 0,
  );
  const writeBytes = Number(
    unwrap(resources.writeBytes ?? resources.write_bytes) ?? 0,
  );

  return { instructions, readBytes, writeBytes };
}

/**
 * Pure, synchronous, offline helper that compares envelope-declared Soroban
 * resources and fees against a `SimulationSummary` to compute fee cushions,
 * overhead ratios, and under-allocation / high-utilization risk flags.
 */
export function estimateTransactionResources(
  parsed: Extract<ParseResult, { success: true }>,
  simulation?: SimulationSummary,
): ResourceEstimate {
  const declaredFee = parsed.envelope.feeBump?.fee ?? parsed.envelope.fee;
  const flags: ResourceRiskFlag[] = [];

  let simulatedMinResourceFee: string | undefined;
  let feeCushionStroops: string | undefined;
  let feeRatio: number | undefined;

  if (
    simulation?.minResourceFee !== undefined &&
    /^\d+$/.test(simulation.minResourceFee)
  ) {
    simulatedMinResourceFee = simulation.minResourceFee;
    try {
      const dec = BigInt(declaredFee);
      const sim = BigInt(simulatedMinResourceFee);
      const cushion = dec - sim;
      feeCushionStroops = cushion.toString();
      if (sim > 0n) {
        feeRatio = Number((dec * 1000n) / sim) / 1000;
      }
      if (cushion < 0n) {
        flags.push("FEE_UNDER_ALLOCATED");
      }
    } catch {
      // ignore non-numeric declared fee
    }
  }

  const declared = extractDeclaredResources(parsed.innerTransaction);
  const simulated: ResourceBreakdown | undefined = simulation?.resources
    ? {
        instructions: simulation.resources.instructions,
        readBytes: simulation.resources.readBytes,
        writeBytes: simulation.resources.writeBytes,
      }
    : undefined;

  let cpuRatio: number | undefined;
  let cpuLimitUtilization: number | undefined;

  if (simulated) {
    cpuLimitUtilization =
      Math.round(
        (simulated.instructions / SOROBAN_MAX_TX_INSTRUCTIONS) * 10000,
      ) / 100;
    if (cpuLimitUtilization >= 80) {
      flags.push("HIGH_CPU_UTILIZATION");
    }

    if (declared) {
      if (simulated.instructions > 0) {
        cpuRatio =
          Math.round((declared.instructions / simulated.instructions) * 1000) /
          1000;
      }
      if (declared.instructions < simulated.instructions) {
        flags.push("CPU_UNDER_ALLOCATED");
      }
      if (declared.readBytes < simulated.readBytes) {
        flags.push("READ_BYTES_UNDER_ALLOCATED");
      }
      if (declared.writeBytes < simulated.writeBytes) {
        flags.push("WRITE_BYTES_UNDER_ALLOCATED");
      }
    }
  }

  return {
    declaredFee,
    ...(simulatedMinResourceFee !== undefined
      ? { simulatedMinResourceFee }
      : {}),
    ...(feeCushionStroops !== undefined ? { feeCushionStroops } : {}),
    ...(feeRatio !== undefined ? { feeRatio } : {}),
    ...(declared !== undefined ? { declared } : {}),
    ...(simulated !== undefined ? { simulated } : {}),
    ...(cpuRatio !== undefined ? { cpuRatio } : {}),
    ...(cpuLimitUtilization !== undefined ? { cpuLimitUtilization } : {}),
    flags,
  };
}
