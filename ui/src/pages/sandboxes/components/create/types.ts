import type { Network } from "@/gen/functions/v1/common_pb";

export interface CreateSandboxModalState {
  name: string;
  image: string;
  vcpus: number;
  memoryMib: number;
  diskGib: number;
  network: Network;
}
