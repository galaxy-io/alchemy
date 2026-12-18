import type { ToggleOption } from "@galaxy-io/dls/inputs/ToggleInput";
import Flex, { AlignItems } from "@galaxy-io/dls/layout/Flex";
import Square from "@galaxy-io/dls/shapes/Square";
import type { TableColumn } from "@galaxy-io/dls/table/types";
import Text, { TextSize, TextVariant } from "@galaxy-io/dls/text/Text";

import type { HostImage } from "@/gen/functions/v1/host_pb";

import FunctionName from "@/components/functions/FunctionName";
import InvocationStartKind from "@/components/invocations/InvocationStartKind";
import MonoText from "@/components/MonoText";
import RelativeTime from "@/components/RelativeTime";
import StatusLabel from "@/components/StatusLabel";

import HostsImageSwatch from "@/pages/hosts/components/HostsImageSwatch";
import {
  HOSTS_IMAGE_KIND_TO_TONE_MAP,
  HOSTS_INSTANCE_STATUS_TO_LABEL_MAP,
  HOSTS_INSTANCE_STATUS_TO_TONE_MAP,
} from "@/pages/hosts/constants";
import { HostsActivityFilter, type HostsInstanceRow } from "@/pages/hosts/types";
import { getHostsImageName, isHostsImageUnused } from "@/pages/hosts/utils";

import {
  formatBinaryBytes,
  formatCount,
  formatMemory,
  formatMillis,
  formatVersion,
} from "@/utils/format";

const HOST_INSTANCES_TABLE_COLUMN_MIN_WIDTH_FUNCTION = 200;
const HOST_INSTANCES_TABLE_COLUMN_WIDTH_VERSION = 120;
const HOST_INSTANCES_TABLE_COLUMN_WIDTH_START = 130;
const HOST_INSTANCES_TABLE_COLUMN_WIDTH_ACTIVITY = 110;
const HOST_INSTANCES_TABLE_COLUMN_WIDTH_INVOCATIONS = 110;
const HOST_INSTANCES_TABLE_COLUMN_WIDTH_P50 = 80;
const HOST_INSTANCES_TABLE_COLUMN_WIDTH_MEMORY = 96;
const HOST_INSTANCES_TABLE_COLUMN_WIDTH_STARTED = 180;
const HOST_IMAGES_TABLE_COLUMN_MIN_WIDTH_IMAGE = 160;
const HOST_IMAGES_TABLE_COLUMN_MIN_WIDTH_REFERENCE = 420;
const HOST_IMAGES_TABLE_COLUMN_WIDTH_SIZE = 96;
const HOST_IMAGES_TABLE_COLUMN_WIDTH_USED_BY = 300;
const HOST_IMAGES_TABLE_COLUMN_WIDTH_LAST_USED = 180;

export const HOST_ACTIVITY_FILTER_OPTIONS: ToggleOption<HostsActivityFilter>[] = [
  { id: HostsActivityFilter.ALL, label: "All" },
  { id: HostsActivityFilter.RUNNING, label: "Running" },
  { id: HostsActivityFilter.IDLE, label: "Idle" },
];

export const HOST_INSTANCES_TABLE_COLUMNS: TableColumn<HostsInstanceRow>[] = [
  {
    id: "function",
    header: "Function",
    minWidth: HOST_INSTANCES_TABLE_COLUMN_MIN_WIDTH_FUNCTION,
    isRowHeader: true,
    cell: ({ row }) => <FunctionName functionId={row.instance.functionId} />,
  },
  {
    id: "version",
    header: "Version",
    width: HOST_INSTANCES_TABLE_COLUMN_WIDTH_VERSION,
    cell: ({ row }) => <Text size={TextSize.BODY_MD}>{formatVersion(row.instance.version)}</Text>,
  },
  {
    id: "start",
    header: "Start",
    width: HOST_INSTANCES_TABLE_COLUMN_WIDTH_START,
    cell: ({ row }) => <InvocationStartKind startKind={row.instance.startKind} />,
  },
  {
    id: "activity",
    header: "Activity",
    width: HOST_INSTANCES_TABLE_COLUMN_WIDTH_ACTIVITY,
    cell: ({ row }) => (
      <StatusLabel
        tone={HOSTS_INSTANCE_STATUS_TO_TONE_MAP[row.instance.status]}
        label={HOSTS_INSTANCE_STATUS_TO_LABEL_MAP[row.instance.status]}
      />
    ),
  },
  {
    id: "invocations",
    header: "Invocations",
    align: "right",
    width: HOST_INSTANCES_TABLE_COLUMN_WIDTH_INVOCATIONS,
    cell: ({ row }) => <MonoText value={formatCount(row.invocations)} />,
  },
  {
    id: "p50",
    header: "p50",
    align: "right",
    width: HOST_INSTANCES_TABLE_COLUMN_WIDTH_P50,
    cell: ({ row }) => <MonoText value={formatMillis(row.p50Ms)} />,
  },
  {
    id: "memory",
    header: "Memory",
    align: "right",
    width: HOST_INSTANCES_TABLE_COLUMN_WIDTH_MEMORY,
    cell: ({ row }) => <MonoText value={formatMemory(row.instance.memoryMib)} />,
  },
  {
    id: "started",
    header: "Started",
    align: "right",
    width: HOST_INSTANCES_TABLE_COLUMN_WIDTH_STARTED,
    cell: ({ row }) => <RelativeTime unixMillis={row.instance.startedAt} />,
  },
];

export const HOST_IMAGES_TABLE_COLUMNS: TableColumn<HostImage>[] = [
  {
    id: "image",
    header: "Image",
    minWidth: HOST_IMAGES_TABLE_COLUMN_MIN_WIDTH_IMAGE,
    isRowHeader: true,
    cell: ({ row }) => (
      <Flex alignItems={AlignItems.CENTER} gap={8} minWidth={0}>
        <HostsImageSwatch data-unused={isHostsImageUnused(row)}>
          <Square {...HOSTS_IMAGE_KIND_TO_TONE_MAP[row.kind]} />
        </HostsImageSwatch>
        <Text size={TextSize.BODY_MD} lineClamp={1}>
          {getHostsImageName(row)}
        </Text>
      </Flex>
    ),
  },
  {
    id: "reference",
    header: "Reference",
    minWidth: HOST_IMAGES_TABLE_COLUMN_MIN_WIDTH_REFERENCE,
    cell: ({ row }) => <MonoText value={row.image || row.digest} variant={TextVariant.SECONDARY} />,
  },
  {
    id: "size",
    header: "Size",
    align: "right",
    width: HOST_IMAGES_TABLE_COLUMN_WIDTH_SIZE,
    cell: ({ row }) => <MonoText value={formatBinaryBytes(row.sizeBytes)} />,
  },
  {
    id: "usedBy",
    header: "Used by",
    width: HOST_IMAGES_TABLE_COLUMN_WIDTH_USED_BY,
    cell: ({ row }) => (
      <Text
        size={TextSize.BODY_MD}
        variant={TextVariant.SECONDARY}
        lineClamp={1}
        shouldTooltipOnOverflow
      >
        {row.usedBy.length ? row.usedBy.join(", ") : "None on this host"}
      </Text>
    ),
  },
  {
    id: "lastUsed",
    header: "Last used",
    align: "right",
    width: HOST_IMAGES_TABLE_COLUMN_WIDTH_LAST_USED,
    cell: ({ row }) => <RelativeTime unixMillis={row.lastUsedAt} />,
  },
];
