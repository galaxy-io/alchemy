import type { Network } from "@/gen/functions/v1/common_pb";

export enum CreateSandboxModalIdle {
  MINUTES_5 = "MINUTES_5",
  MINUTES_15 = "MINUTES_15",
  MINUTES_30 = "MINUTES_30",
  HOURS_1 = "HOURS_1",
  HOURS_4 = "HOURS_4",
  NEVER = "NEVER",
}

export interface CreateSandboxModalState {
  name: string;
  image: string;
  vcpus: number;
  memoryMib: number;
  diskGib: number;
  network: Network;
  idle: CreateSandboxModalIdle;
}
