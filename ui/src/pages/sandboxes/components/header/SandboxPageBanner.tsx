import type { FC } from "react";

import { match } from "ts-pattern";

import Alert, { AlertVariant } from "@galaxy-io/dls/feedback/Alert";

import { type Sandbox, SandboxStatus } from "@/gen/sandboxes/v1/sandboxes_pb";

interface SandboxPageBannerProps {
  sandbox: Sandbox;
}

const SandboxPageBanner: FC<SandboxPageBannerProps> = ({ sandbox }) =>
  match(sandbox.status)
    .with(SandboxStatus.FAILED, () => (
      <Alert isBanner variant={AlertVariant.ERROR} header="Sandbox failed to start" isTruncated>
        {sandbox.statusMessage}
      </Alert>
    ))
    .with(SandboxStatus.LOST, () => (
      <Alert isBanner variant={AlertVariant.ERROR} header="Sandbox lost with its host" isTruncated>
        {sandbox.statusMessage}
      </Alert>
    ))
    .otherwise(() => null);

export default SandboxPageBanner;
