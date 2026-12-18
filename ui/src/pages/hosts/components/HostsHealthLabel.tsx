import type { FC } from "react";

import type { Host } from "@/gen/functions/v1/host_pb";

import StatusLabel from "@/components/StatusLabel";

import {
  HOSTS_HEALTH_TO_LABEL_MAP,
  HOSTS_HEALTH_TO_REASON_MAP,
  HOSTS_HEALTH_TO_TONE_MAP,
} from "@/pages/hosts/constants";
import { getHostsHealth } from "@/pages/hosts/utils";

interface HostsHealthLabelProps {
  host: Host;
}

const HostsHealthLabel: FC<HostsHealthLabelProps> = ({ host }) => {
  const health = getHostsHealth(host);

  return (
    <StatusLabel
      tone={HOSTS_HEALTH_TO_TONE_MAP[health]}
      label={HOSTS_HEALTH_TO_LABEL_MAP[health]}
      reason={HOSTS_HEALTH_TO_REASON_MAP[health]}
    />
  );
};

export default HostsHealthLabel;
