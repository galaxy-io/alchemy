import type { TableColumn } from "@galaxy-io/dls/table/types";
import Text, { TextSize, TextVariant } from "@galaxy-io/dls/text/Text";

import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import MonoText from "@/components/MonoText";
import RelativeTime from "@/components/RelativeTime";
import SandboxCpuSparkline from "@/components/sandboxes/SandboxCpuSparkline";
import SandboxStatusLabel from "@/components/sandboxes/SandboxStatusLabel";
import { SandboxesTableVariant } from "@/components/sandboxes/table/types";
import { formatSandboxImageLabel, getSandboxLabel } from "@/components/sandboxes/utils";

import { formatCount, formatMemory } from "@/utils/format";

const SANDBOXES_TABLE_COLUMN_WIDTH_STATUS = 130;
const SANDBOXES_TABLE_COLUMN_WIDTH_NAME = 220;
const SANDBOXES_TABLE_COLUMN_MIN_WIDTH_IMAGE = 240;
const SANDBOXES_TABLE_COLUMN_WIDTH_VCPUS = 80;
const SANDBOXES_TABLE_COLUMN_WIDTH_MEMORY = 100;
const SANDBOXES_TABLE_COLUMN_WIDTH_DISK = 100;
const SANDBOXES_TABLE_COLUMN_WIDTH_HOST = 130;
const SANDBOXES_TABLE_COLUMN_WIDTH_AGE = 100;
const SANDBOXES_TABLE_COLUMN_WIDTH_CPU = 160;

export const SANDBOXES_TABLE_GROUP_HEADER_HEIGHT = 32;

const SANDBOXES_TABLE_STATUS_COLUMN: TableColumn<Sandbox> = {
  id: "status",
  header: "Status",
  width: SANDBOXES_TABLE_COLUMN_WIDTH_STATUS,
  cell: ({ row }) => <SandboxStatusLabel status={row.status} message={row.statusMessage} />,
};

const SANDBOXES_TABLE_NAME_COLUMN: TableColumn<Sandbox> = {
  id: "name",
  header: "Sandbox",
  width: SANDBOXES_TABLE_COLUMN_WIDTH_NAME,
  isRowHeader: true,
  cell: ({ row }) => (
    <Text size={TextSize.BODY_MD} lineClamp={1}>
      {getSandboxLabel(row)}
    </Text>
  ),
};

const SANDBOXES_TABLE_IMAGE_COLUMN: TableColumn<Sandbox> = {
  id: "image",
  header: "Image",
  minWidth: SANDBOXES_TABLE_COLUMN_MIN_WIDTH_IMAGE,
  cell: ({ row }) => <MonoText value={row.image} variant={TextVariant.SECONDARY} />,
};

const SANDBOXES_TABLE_VCPUS_COLUMN: TableColumn<Sandbox> = {
  id: "vcpus",
  header: "vCPU",
  align: "right",
  width: SANDBOXES_TABLE_COLUMN_WIDTH_VCPUS,
  cell: ({ row }) => <MonoText value={formatCount(row.resources?.vcpus)} />,
};

const SANDBOXES_TABLE_MEMORY_COLUMN: TableColumn<Sandbox> = {
  id: "memory",
  header: "Memory",
  align: "right",
  width: SANDBOXES_TABLE_COLUMN_WIDTH_MEMORY,
  cell: ({ row }) => <MonoText value={formatMemory(row.resources?.memoryMib ?? 0)} />,
};

const SANDBOXES_TABLE_DISK_COLUMN: TableColumn<Sandbox> = {
  id: "disk",
  header: "Disk",
  align: "right",
  width: SANDBOXES_TABLE_COLUMN_WIDTH_DISK,
  cell: ({ row }) => <MonoText value={formatMemory(row.diskMib)} />,
};

const SANDBOXES_TABLE_HOST_COLUMN: TableColumn<Sandbox> = {
  id: "host",
  header: "Host",
  width: SANDBOXES_TABLE_COLUMN_WIDTH_HOST,
  cell: ({ row }) => <MonoText value={row.host} />,
};

const SANDBOXES_TABLE_AGE_COLUMN: TableColumn<Sandbox> = {
  id: "age",
  header: "Age",
  width: SANDBOXES_TABLE_COLUMN_WIDTH_AGE,
  align: "right",
  cell: ({ row }) => <RelativeTime unixMillis={row.createdAt} />,
};

const SANDBOXES_TABLE_IMAGE_LABEL_COLUMN: TableColumn<Sandbox> = {
  ...SANDBOXES_TABLE_IMAGE_COLUMN,
  cell: ({ row }) => (
    <MonoText value={formatSandboxImageLabel(row.image)} variant={TextVariant.SECONDARY} />
  ),
};

const SANDBOXES_TABLE_CPU_COLUMN: TableColumn<Sandbox> = {
  id: "cpu",
  header: "CPU, last hour",
  width: SANDBOXES_TABLE_COLUMN_WIDTH_CPU,
  cell: ({ row }) => <SandboxCpuSparkline sandbox={row} />,
};

export const SANDBOXES_TABLE_VARIANT_TO_COLUMNS_MAP: Record<
  SandboxesTableVariant,
  TableColumn<Sandbox>[]
> = {
  [SandboxesTableVariant.LIST]: [
    SANDBOXES_TABLE_STATUS_COLUMN,
    SANDBOXES_TABLE_NAME_COLUMN,
    SANDBOXES_TABLE_IMAGE_COLUMN,
    SANDBOXES_TABLE_VCPUS_COLUMN,
    SANDBOXES_TABLE_MEMORY_COLUMN,
    SANDBOXES_TABLE_DISK_COLUMN,
    SANDBOXES_TABLE_HOST_COLUMN,
    SANDBOXES_TABLE_AGE_COLUMN,
  ],
  [SandboxesTableVariant.OVERVIEW]: [
    SANDBOXES_TABLE_STATUS_COLUMN,
    SANDBOXES_TABLE_NAME_COLUMN,
    SANDBOXES_TABLE_IMAGE_LABEL_COLUMN,
    SANDBOXES_TABLE_VCPUS_COLUMN,
    SANDBOXES_TABLE_MEMORY_COLUMN,
    SANDBOXES_TABLE_DISK_COLUMN,
    SANDBOXES_TABLE_HOST_COLUMN,
    SANDBOXES_TABLE_AGE_COLUMN,
  ],
  [SandboxesTableVariant.HOST]: [
    SANDBOXES_TABLE_STATUS_COLUMN,
    SANDBOXES_TABLE_NAME_COLUMN,
    SANDBOXES_TABLE_IMAGE_LABEL_COLUMN,
    SANDBOXES_TABLE_VCPUS_COLUMN,
    SANDBOXES_TABLE_MEMORY_COLUMN,
    SANDBOXES_TABLE_DISK_COLUMN,
    SANDBOXES_TABLE_CPU_COLUMN,
    SANDBOXES_TABLE_AGE_COLUMN,
  ],
};
