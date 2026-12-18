import {
  EMPTY_VALUE,
  formatBytes,
  formatDuration,
  formatNumber,
  formatPercent,
} from "@galaxy-io/dls/utils/format";

const MICROS_PER_MILLI = 1_000;
const BYTES_PER_MIB = 1024 * 1024;

export const formatVersion = (version: bigint | number | undefined) =>
  version ? `Version ${version}` : EMPTY_VALUE;

export const formatMicros = (micros: bigint | number | null | undefined) =>
  formatDuration(
    micros === null || micros === undefined ? micros : Number(micros) / MICROS_PER_MILLI,
    { style: "decimal" },
  );

export const formatMillis = (millis: bigint | number | null | undefined) =>
  formatDuration(millis, { style: "decimal" });

export const formatCount = (value: number | null | undefined) =>
  formatNumber(value, { precision: 0 });

export const formatRatio = (ratio: number | null | undefined, precision = 1) =>
  formatPercent(ratio, { precision });

export const formatMemory = (mib: bigint | number) =>
  formatBytes(Number(mib) * BYTES_PER_MIB, { binary: true });

export const formatBinaryBytes = (bytes: bigint | number) => formatBytes(bytes, { binary: true });

export const formatServerVersion = (version: string) =>
  /^\d/.test(version) ? `v${version}` : version;

export const formatMemoryUsage = (used: number, budget: number) => {
  const [value, unit] = formatMemory(used).split(" ");
  const total = formatMemory(budget);
  return total.endsWith(` ${unit}`) ? `${value} / ${total}` : `${formatMemory(used)} / ${total}`;
};
