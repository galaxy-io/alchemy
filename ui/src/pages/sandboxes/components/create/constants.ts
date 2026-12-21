import type { SelectOption } from "@galaxy-io/dls/inputs/SelectInput";

import { Network } from "@/gen/functions/v1/common_pb";

import {
  CreateSandboxModalIdle,
  type CreateSandboxModalState,
} from "@/pages/sandboxes/components/create/types";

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
export const CREATE_SANDBOX_MODAL_DISK_GIB_MAX = 10;
const CREATE_SANDBOX_MODAL_DISK_GIB_MARKS = [1, 2, 5, 10];

export const CREATE_SANDBOX_MODAL_VCPUS_SLIDER_MARKS = CREATE_SANDBOX_MODAL_VCPUS_MARKS.map(
  (value) => ({ value, label: String(value) }),
);

export const CREATE_SANDBOX_MODAL_MEMORY_SLIDER_MARKS = CREATE_SANDBOX_MODAL_MEMORY_MIB_MARKS.map(
  (value) => ({ value, label: formatMemory(value) }),
);

export const CREATE_SANDBOX_MODAL_DISK_SLIDER_MARKS = CREATE_SANDBOX_MODAL_DISK_GIB_MARKS.map(
  (value) => ({ value, label: formatMemory(value * CREATE_SANDBOX_MODAL_MIB_PER_GIB) }),
);

const CREATE_SANDBOX_MODAL_MS_PER_MINUTE = 60_000;
const CREATE_SANDBOX_MODAL_MINUTES_PER_HOUR = 60;
const CREATE_SANDBOX_MODAL_IDLE_NEVER_MS = -1;

export const CREATE_SANDBOX_MODAL_IDLE_TO_TIMEOUT_MS_MAP: Record<CreateSandboxModalIdle, bigint> = {
  [CreateSandboxModalIdle.MINUTES_5]: BigInt(5 * CREATE_SANDBOX_MODAL_MS_PER_MINUTE),
  [CreateSandboxModalIdle.MINUTES_15]: BigInt(15 * CREATE_SANDBOX_MODAL_MS_PER_MINUTE),
  [CreateSandboxModalIdle.MINUTES_30]: BigInt(30 * CREATE_SANDBOX_MODAL_MS_PER_MINUTE),
  [CreateSandboxModalIdle.HOURS_1]: BigInt(
    CREATE_SANDBOX_MODAL_MINUTES_PER_HOUR * CREATE_SANDBOX_MODAL_MS_PER_MINUTE,
  ),
  [CreateSandboxModalIdle.HOURS_4]: BigInt(
    4 * CREATE_SANDBOX_MODAL_MINUTES_PER_HOUR * CREATE_SANDBOX_MODAL_MS_PER_MINUTE,
  ),
  [CreateSandboxModalIdle.NEVER]: BigInt(CREATE_SANDBOX_MODAL_IDLE_NEVER_MS),
};

const CREATE_SANDBOX_MODAL_IDLE_TO_LABEL_MAP: Record<CreateSandboxModalIdle, string> = {
  [CreateSandboxModalIdle.MINUTES_5]: "After 5 minutes",
  [CreateSandboxModalIdle.MINUTES_15]: "After 15 minutes",
  [CreateSandboxModalIdle.MINUTES_30]: "After 30 minutes",
  [CreateSandboxModalIdle.HOURS_1]: "After 1 hour",
  [CreateSandboxModalIdle.HOURS_4]: "After 4 hours",
  [CreateSandboxModalIdle.NEVER]: "Never",
};

export const CREATE_SANDBOX_MODAL_IDLE_OPTIONS: SelectOption<CreateSandboxModalIdle>[] =
  Object.values(CreateSandboxModalIdle).map((id) => ({
    id,
    label: CREATE_SANDBOX_MODAL_IDLE_TO_LABEL_MAP[id],
  }));

export const CREATE_SANDBOX_MODAL_DEFAULT_STATE: CreateSandboxModalState = {
  name: "",
  image: "",
  vcpus: 1,
  memoryMib: 512,
  diskGib: 2,
  network: Network.NONE,
  idle: CreateSandboxModalIdle.MINUTES_15,
};
