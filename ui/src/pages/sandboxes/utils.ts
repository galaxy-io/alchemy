import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import { SANDBOX_ID_PREFIX_LENGTH } from "@/pages/sandboxes/constants";

export const getSandboxLabel = (sandbox: Sandbox) =>
  sandbox.name || sandbox.id.slice(0, SANDBOX_ID_PREFIX_LENGTH);
