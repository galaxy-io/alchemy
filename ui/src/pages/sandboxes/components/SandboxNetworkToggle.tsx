import type { FC } from "react";

import ToggleInput, { type ToggleOption } from "@galaxy-io/dls/inputs/ToggleInput";

import { Network } from "@/gen/functions/v1/common_pb";

import { SANDBOX_NETWORK_TO_LABEL_MAP, SANDBOX_NETWORKS } from "@/pages/sandboxes/constants";

const SANDBOX_NETWORK_OPTIONS: ToggleOption[] = SANDBOX_NETWORKS.map((network) => ({
  id: Network[network],
  label: SANDBOX_NETWORK_TO_LABEL_MAP[network],
}));

interface SandboxNetworkToggleProps {
  network: Network;
  onChange: (network: Network) => void;
}

const SandboxNetworkToggle: FC<SandboxNetworkToggleProps> = ({ network, onChange }) => (
  <ToggleInput
    label="Outbound access"
    labelTooltip="Internet only, never private or cluster addresses"
    options={SANDBOX_NETWORK_OPTIONS}
    value={Network[network || Network.NONE]}
    onChange={(id) => onChange(Network[id as keyof typeof Network])}
  />
);

export default SandboxNetworkToggle;
