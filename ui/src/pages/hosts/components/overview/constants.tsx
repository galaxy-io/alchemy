import { TerminalWindowIcon } from "@phosphor-icons/react";
import { match } from "ts-pattern";

import Icon, { IconVariant } from "@galaxy-io/dls/icons/Icon";
import type { ToggleOption } from "@galaxy-io/dls/inputs/ToggleInput";
import Flex, { AlignItems } from "@galaxy-io/dls/layout/Flex";
import type { TableColumn } from "@galaxy-io/dls/table/types";
import Text, { TextSize, TextVariant } from "@galaxy-io/dls/text/Text";

import FunctionName from "@/components/functions/FunctionName";
import InvocationStartKind from "@/components/invocations/InvocationStartKind";
import MonoText from "@/components/MonoText";
import RelativeTime from "@/components/RelativeTime";
import StatusLabel from "@/components/StatusLabel";
import SandboxStatusLabel from "@/components/sandboxes/SandboxStatusLabel";
import { formatSandboxImageLabel, getSandboxLabel } from "@/components/sandboxes/utils";

import {
  HOSTS_SLOT_KIND_TO_COLOR_MAP,
  HOSTS_SLOT_KIND_TO_LABEL_MAP,
} from "@/pages/hosts/constants";
import { HostsSlotKind, type HostsWorkload, HostsWorkloadFilter } from "@/pages/hosts/types";

import { formatCount, formatMemory, formatVersion } from "@/utils/format";

const HOST_WORKLOADS_TABLE_COLUMN_WIDTH_TYPE = 116;
const HOST_WORKLOADS_TABLE_COLUMN_MIN_WIDTH_WORKLOAD = 200;
const HOST_WORKLOADS_TABLE_COLUMN_WIDTH_VERSION = 180;
const HOST_WORKLOADS_TABLE_COLUMN_WIDTH_STATE = 130;
const HOST_WORKLOADS_TABLE_COLUMN_WIDTH_VCPUS = 70;
const HOST_WORKLOADS_TABLE_COLUMN_WIDTH_MEMORY = 100;
const HOST_WORKLOADS_TABLE_COLUMN_WIDTH_AGE = 170;
const HOST_WORKLOADS_TABLE_ICON_SIZE = 16;

export const HOST_WORKLOADS_FILTER_OPTIONS: ToggleOption<HostsWorkloadFilter>[] = [
  { id: HostsWorkloadFilter.ALL, label: "All" },
  { id: HostsWorkloadFilter.FUNCTIONS, label: "Functions" },
  { id: HostsWorkloadFilter.SANDBOXES, label: "Sandboxes" },
];

export const HOST_WORKLOADS_TABLE_COLUMNS: TableColumn<HostsWorkload>[] = [
  {
    id: "type",
    header: "Type",
    width: HOST_WORKLOADS_TABLE_COLUMN_WIDTH_TYPE,
    cell: ({ row }) => (
      <StatusLabel
        tone={{ color: HOSTS_SLOT_KIND_TO_COLOR_MAP[row.kind] }}
        label={HOSTS_SLOT_KIND_TO_LABEL_MAP[row.kind]}
      />
    ),
  },
  {
    id: "workload",
    header: "Workload",
    minWidth: HOST_WORKLOADS_TABLE_COLUMN_MIN_WIDTH_WORKLOAD,
    isRowHeader: true,
    cell: ({ row }) =>
      match(row)
        .with({ kind: HostsSlotKind.FUNCTION }, ({ instance }) => (
          <FunctionName functionId={instance.functionId} />
        ))
        .with({ kind: HostsSlotKind.SANDBOX }, ({ sandbox }) => (
          <Flex alignItems={AlignItems.CENTER} gap={8} minWidth={0}>
            <Icon
              component={TerminalWindowIcon}
              size={HOST_WORKLOADS_TABLE_ICON_SIZE}
              variant={IconVariant.SECONDARY}
            />
            <Text size={TextSize.BODY_MD} lineClamp={1}>
              {getSandboxLabel(sandbox)}
            </Text>
          </Flex>
        ))
        .exhaustive(),
  },
  {
    id: "version",
    header: "Version or image",
    width: HOST_WORKLOADS_TABLE_COLUMN_WIDTH_VERSION,
    cell: ({ row }) =>
      match(row)
        .with({ kind: HostsSlotKind.FUNCTION }, ({ instance }) => (
          <Text size={TextSize.BODY_MD}>{formatVersion(instance.version)}</Text>
        ))
        .with({ kind: HostsSlotKind.SANDBOX }, ({ sandbox }) => (
          <MonoText
            value={formatSandboxImageLabel(sandbox.image)}
            variant={TextVariant.SECONDARY}
          />
        ))
        .exhaustive(),
  },
  {
    id: "state",
    header: "State",
    width: HOST_WORKLOADS_TABLE_COLUMN_WIDTH_STATE,
    cell: ({ row }) =>
      match(row)
        .with({ kind: HostsSlotKind.FUNCTION }, ({ instance }) => (
          <InvocationStartKind startKind={instance.startKind} />
        ))
        .with({ kind: HostsSlotKind.SANDBOX }, ({ sandbox }) => (
          <SandboxStatusLabel status={sandbox.status} message={sandbox.statusMessage} />
        ))
        .exhaustive(),
  },
  {
    id: "vcpus",
    header: "vCPU",
    align: "right",
    width: HOST_WORKLOADS_TABLE_COLUMN_WIDTH_VCPUS,
    cell: ({ row }) => <MonoText value={formatCount(row.vcpus)} />,
  },
  {
    id: "memory",
    header: "Memory",
    align: "right",
    width: HOST_WORKLOADS_TABLE_COLUMN_WIDTH_MEMORY,
    cell: ({ row }) => <MonoText value={formatMemory(row.memoryMib)} />,
  },
  {
    id: "age",
    header: "Age",
    align: "right",
    width: HOST_WORKLOADS_TABLE_COLUMN_WIDTH_AGE,
    cell: ({ row }) => <RelativeTime unixMillis={row.startedAt} />,
  },
];
