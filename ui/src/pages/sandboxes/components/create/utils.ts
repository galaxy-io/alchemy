import { CREATE_SANDBOX_MODAL_MIB_PER_GIB } from "@/pages/sandboxes/components/create/constants";

import { formatMemory } from "@/utils/format";

export const getCreateSandboxModalDiskMib = (gib: number) => gib * CREATE_SANDBOX_MODAL_MIB_PER_GIB;

export const formatCreateSandboxModalDisk = (gib: number) =>
  formatMemory(getCreateSandboxModalDiskMib(gib));
