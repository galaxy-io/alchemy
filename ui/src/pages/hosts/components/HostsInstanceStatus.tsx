import type { FC } from "react";

import type { InstanceStatus } from "@/gen/functions/v1/host_pb";

import StatusLabel from "@/components/StatusLabel";

import {
  HOSTS_INSTANCE_STATUS_TO_LABEL_MAP,
  HOSTS_INSTANCE_STATUS_TO_TONE_MAP,
} from "@/pages/hosts/constants";

interface HostsInstanceStatusProps {
  status: InstanceStatus;
}

const HostsInstanceStatus: FC<HostsInstanceStatusProps> = ({ status }) => (
  <StatusLabel
    tone={HOSTS_INSTANCE_STATUS_TO_TONE_MAP[status]}
    label={HOSTS_INSTANCE_STATUS_TO_LABEL_MAP[status]}
  />
);

export default HostsInstanceStatus;
