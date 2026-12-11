import type { TableColumn } from "@galaxy-io/dls/table/types";
import Text, { TextSize } from "@galaxy-io/dls/text/Text";
import { FontFamily } from "@galaxy-io/dls/theme/enums";

import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import RelativeTime from "@/components/RelativeTime";

import SandboxStatusLabel from "@/pages/sandboxes/components/SandboxStatusLabel";
import { getSandboxLabel } from "@/pages/sandboxes/utils";

import { formatCount, formatMemory } from "@/utils/format";

const SANDBOXES_TABLE_COLUMN_WIDTH_STATUS = 130;
const SANDBOXES_TABLE_COLUMN_MIN_WIDTH_NAME = 180;
const SANDBOXES_TABLE_COLUMN_MIN_WIDTH_IMAGE = 240;
const SANDBOXES_TABLE_COLUMN_WIDTH_VCPUS = 80;
const SANDBOXES_TABLE_COLUMN_WIDTH_MEMORY = 100;
const SANDBOXES_TABLE_COLUMN_WIDTH_DISK = 100;
const SANDBOXES_TABLE_COLUMN_WIDTH_HOST = 140;
const SANDBOXES_TABLE_COLUMN_WIDTH_AGE = 100;

const renderMono = (value: string) => (
  <Text size={TextSize.BODY_SM} family={FontFamily.MONO} isTabular lineClamp={1}>
    {value}
  </Text>
);

export const SANDBOXES_TABLE_COLUMNS: TableColumn<Sandbox>[] = [
  {
    id: "status",
    header: "Status",
    width: SANDBOXES_TABLE_COLUMN_WIDTH_STATUS,
    cell: ({ row }) => <SandboxStatusLabel status={row.status} message={row.statusMessage} />,
  },
  {
    id: "name",
    header: "Sandbox",
    minWidth: SANDBOXES_TABLE_COLUMN_MIN_WIDTH_NAME,
    isRowHeader: true,
    cell: ({ row }) => (
      <Text size={TextSize.BODY_SM} lineClamp={1}>
        {getSandboxLabel(row)}
      </Text>
    ),
  },
  {
    id: "image",
    header: "Image",
    minWidth: SANDBOXES_TABLE_COLUMN_MIN_WIDTH_IMAGE,
    cell: ({ row }) => renderMono(row.image),
  },
  {
    id: "vcpus",
    header: "vCPU",
    align: "right",
    width: SANDBOXES_TABLE_COLUMN_WIDTH_VCPUS,
    cell: ({ row }) => renderMono(formatCount(row.resources?.vcpus)),
  },
  {
    id: "memory",
    header: "Memory",
    align: "right",
    width: SANDBOXES_TABLE_COLUMN_WIDTH_MEMORY,
    cell: ({ row }) => renderMono(formatMemory(row.resources?.memoryMib ?? 0)),
  },
  {
    id: "disk",
    header: "Disk",
    align: "right",
    width: SANDBOXES_TABLE_COLUMN_WIDTH_DISK,
    cell: ({ row }) => renderMono(formatMemory(row.diskMib)),
  },
  {
    id: "host",
    header: "Host",
    width: SANDBOXES_TABLE_COLUMN_WIDTH_HOST,
    cell: ({ row }) => renderMono(row.host),
  },
  {
    id: "age",
    header: "Age",
    width: SANDBOXES_TABLE_COLUMN_WIDTH_AGE,
    align: "right",
    cell: ({ row }) => <RelativeTime unixMillis={row.createdAt} />,
  },
];
