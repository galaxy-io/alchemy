import type { Instance } from "@/gen/functions/v1/host_pb";
import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

export enum HostsSlotKind {
  FUNCTION = "FUNCTION",
  SANDBOX = "SANDBOX",
}

export enum HostsWorkloadFilter {
  ALL = "ALL",
  FUNCTIONS = "FUNCTIONS",
  SANDBOXES = "SANDBOXES",
}

export enum HostsActivityFilter {
  ALL = "ALL",
  RUNNING = "RUNNING",
  IDLE = "IDLE",
}

export enum HostsHealth {
  HEALTHY = "HEALTHY",
  DEGRADED = "DEGRADED",
}

export enum HostsUptimeState {
  UP = "UP",
  RESTARTED = "RESTARTED",
  DOWN = "DOWN",
}

export interface HostsUptimeHour {
  bucket: string;
  state: HostsUptimeState;
}

interface HostsWorkloadBase {
  id: string;
  vcpus: number;
  memoryMib: number;
  startedAt: bigint;
}

export type HostsWorkload =
  | (HostsWorkloadBase & { kind: HostsSlotKind.FUNCTION; instance: Instance })
  | (HostsWorkloadBase & { kind: HostsSlotKind.SANDBOX; sandbox: Sandbox });

export interface HostsInstanceRow {
  instance: Instance;
  invocations: number;
  p50Ms: number | undefined;
}

export type HostsEmptyCopy = {
  header: string;
  description: string;
};

export enum HostsEmptyGraphicState {
  BLANK = "BLANK",
  STOPPED = "STOPPED",
  STARTING = "STARTING",
}

export interface HostsEmptyCard {
  name: string;
  labelWidth: number;
  statusWidth: number;
}

export interface HostsEmptyCardRow {
  id: string;
  labelWidth: number;
  valueWidth: number;
}
