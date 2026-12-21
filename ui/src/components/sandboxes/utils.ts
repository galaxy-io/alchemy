import { formatDuration } from "@galaxy-io/dls/utils/format";

import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import {
  SANDBOX_ACTIVE_STATUSES,
  SANDBOX_ID_PREFIX_LENGTH,
  SANDBOX_IDLE_STOP_NEVER_LABEL,
  SANDBOX_RUNTIME_IMAGE_PATH,
} from "@/components/sandboxes/constants";

import { sumBy } from "@/utils/sum";

export const getSandboxLabel = (sandbox: Sandbox) =>
  sandbox.name || sandbox.id.slice(0, SANDBOX_ID_PREFIX_LENGTH);

export const formatSandboxImage = (image: Sandbox["image"]) => {
  const [reference = image] = image.split("@");
  return reference.slice(reference.lastIndexOf("/") + 1);
};

export const formatSandboxImageLabel = (image: Sandbox["image"]) =>
  image.includes(SANDBOX_RUNTIME_IMAGE_PATH) ? formatSandboxImage(image) : image;

export const formatSandboxIdleStop = (idleTimeoutMs: Sandbox["idleTimeoutMs"]) =>
  idleTimeoutMs > 0n
    ? `After ${formatDuration(idleTimeoutMs, { style: "long" })}`
    : SANDBOX_IDLE_STOP_NEVER_LABEL;

export const isSandboxActive = (sandbox: Sandbox) => SANDBOX_ACTIVE_STATUSES.has(sandbox.status);

export const sumSandboxDiskMib = (sandboxes: Sandbox[]) =>
  sumBy(sandboxes, (sandbox) => Number(sandbox.diskMib));

export const sumSandboxVcpus = (sandboxes: Sandbox[]) =>
  sumBy(sandboxes, (sandbox) => sandbox.resources?.vcpus ?? 0);

export const sumSandboxMemoryMib = (sandboxes: Sandbox[]) =>
  sumBy(sandboxes, (sandbox) => sandbox.resources?.memoryMib ?? 0);
