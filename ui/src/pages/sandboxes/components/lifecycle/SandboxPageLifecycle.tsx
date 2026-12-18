import type { FC, ReactNode } from "react";

import { match } from "ts-pattern";

import Divider from "@galaxy-io/dls/layout/Divider";
import Flex, { AlignItems, FlexDirection, FlexVariant, FlexWrap } from "@galaxy-io/dls/layout/Flex";

import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import RelativeTime from "@/components/RelativeTime";
import { SANDBOX_STATUS_TO_LABEL_MAP } from "@/components/sandboxes/constants";

import SandboxPageDurationChip from "@/pages/sandboxes/components/lifecycle/SandboxPageDurationChip";
import SandboxPageLifecycleItem from "@/pages/sandboxes/components/lifecycle/SandboxPageLifecycleItem";
import SandboxPageUptime from "@/pages/sandboxes/components/lifecycle/SandboxPageUptime";
import {
  SANDBOX_PAGE_LIFECYCLE_MIN_HEIGHT,
  SANDBOX_STATUS_TO_LIFECYCLE_STATE_MAP,
} from "@/pages/sandboxes/constants";
import { SandboxPageLifecycleState } from "@/pages/sandboxes/types";

interface SandboxPageLifecycleEntry {
  label: string;
  value: ReactNode;
  isShown: boolean;
}

interface SandboxPageLifecycleProps {
  sandbox: Sandbox;
}

const SandboxPageLifecycle: FC<SandboxPageLifecycleProps> = ({ sandbox }) => {
  const { createdAt, startedAt, stoppedAt, updatedAt } = sandbox;
  const hasStarted = startedAt > 0n;

  const entries: SandboxPageLifecycleEntry[] = [
    {
      label: "Created",
      value: <RelativeTime unixMillis={createdAt} />,
      isShown: createdAt > 0n,
    },
    ...match(SANDBOX_STATUS_TO_LIFECYCLE_STATE_MAP[sandbox.status])
      .with(SandboxPageLifecycleState.RUNNING, () => [
        {
          label: "Started",
          value: <RelativeTime unixMillis={startedAt} />,
          isShown: hasStarted,
        },
        {
          label: "Uptime",
          value: <SandboxPageUptime startedAt={startedAt} />,
          isShown: hasStarted,
        },
      ])
      .with(SandboxPageLifecycleState.STOPPED, () => [
        {
          label: "Last started",
          value: <RelativeTime unixMillis={startedAt} />,
          isShown: hasStarted,
        },
        {
          label: "Stopped",
          value: <RelativeTime unixMillis={stoppedAt} />,
          isShown: stoppedAt > 0n,
        },
        {
          label: "Ran for",
          value: <SandboxPageDurationChip millis={Number(stoppedAt - startedAt)} />,
          isShown: hasStarted && stoppedAt > startedAt,
        },
      ])
      .with(SandboxPageLifecycleState.ENDED, () => [
        {
          label: SANDBOX_STATUS_TO_LABEL_MAP[sandbox.status],
          value: <RelativeTime unixMillis={updatedAt} />,
          isShown: updatedAt > 0n,
        },
      ])
      .with(SandboxPageLifecycleState.PENDING, () => [])
      .exhaustive(),
  ];

  return (
    <Flex direction={FlexDirection.COLUMN} shrink={0}>
      <Divider />
      <Flex
        variant={FlexVariant.PRIMARY}
        alignItems={AlignItems.CENTER}
        gap={[4, 24]}
        wrap={FlexWrap.WRAP}
        padding={[8, 12]}
        minHeight={SANDBOX_PAGE_LIFECYCLE_MIN_HEIGHT}
      >
        {entries
          .filter((entry) => entry.isShown)
          .map((entry) => (
            <SandboxPageLifecycleItem key={entry.label} label={entry.label} value={entry.value} />
          ))}
      </Flex>
    </Flex>
  );
};

export default SandboxPageLifecycle;
