import { Network } from "@/gen/functions/v1/common_pb";

import type { CreateSandboxModalState } from "@/pages/sandboxes/components/create/types";

import { formatMemory } from "@/utils/format";

export const CREATE_SANDBOX_MODAL_MIB_PER_GIB = 1024;

export const CREATE_SANDBOX_MODAL_VCPUS_MIN = 1;
export const CREATE_SANDBOX_MODAL_VCPUS_MAX = 8;
const CREATE_SANDBOX_MODAL_VCPUS_MARKS = [1, 2, 4, 8];
export const CREATE_SANDBOX_MODAL_MEMORY_MIB_MIN = 128;
export const CREATE_SANDBOX_MODAL_MEMORY_MIB_MAX = 8192;
export const CREATE_SANDBOX_MODAL_MEMORY_MIB_STEP = 128;
const CREATE_SANDBOX_MODAL_MEMORY_MIB_MARKS = [128, 2048, 4096, 8192];
export const CREATE_SANDBOX_MODAL_DISK_GIB_MIN = 1;
export const CREATE_SANDBOX_MODAL_DISK_GIB_MAX = 100;
const CREATE_SANDBOX_MODAL_DISK_GIB_MARKS = [1, 25, 50, 100];

export const CREATE_SANDBOX_MODAL_VCPUS_SLIDER_MARKS = CREATE_SANDBOX_MODAL_VCPUS_MARKS.map(
  (value) => ({ value, label: String(value) }),
);

export const CREATE_SANDBOX_MODAL_MEMORY_SLIDER_MARKS = CREATE_SANDBOX_MODAL_MEMORY_MIB_MARKS.map(
  (value) => ({ value, label: formatMemory(value) }),
);

export const CREATE_SANDBOX_MODAL_DISK_SLIDER_MARKS = CREATE_SANDBOX_MODAL_DISK_GIB_MARKS.map(
  (value) => ({ value, label: formatMemory(value * CREATE_SANDBOX_MODAL_MIB_PER_GIB) }),
);

export const CREATE_SANDBOX_MODAL_DEFAULT_STATE: CreateSandboxModalState = {
  name: "",
  image: "",
  vcpus: 1,
  memoryMib: 512,
  diskGib: 10,
  network: Network.NONE,
};
