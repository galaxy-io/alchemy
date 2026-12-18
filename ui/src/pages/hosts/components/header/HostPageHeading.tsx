import type { FC } from "react";

import { ArrowLeftIcon, CpuIcon } from "@phosphor-icons/react";

import Button, { ButtonVariant } from "@galaxy-io/dls/buttons/Button";
import Flex, { AlignItems } from "@galaxy-io/dls/layout/Flex";
import FlexItem from "@galaxy-io/dls/layout/FlexItem";
import Text, { TextSize, TextWeight } from "@galaxy-io/dls/text/Text";

import type { Host } from "@/gen/functions/v1/host_pb";

import IconTile from "@/components/IconTile";
import RouterLink from "@/components/RouterLink";

import HostsHealthLabel from "@/pages/hosts/components/HostsHealthLabel";

import { AlchemyPath, createAlchemyHref } from "@/module/paths";

interface HostPageHeadingProps {
  host: Host;
}

const HostPageHeading: FC<HostPageHeadingProps> = ({ host }) => (
  <Flex alignItems={AlignItems.CENTER} gap={12} minWidth={0}>
    <Button
      icon={ArrowLeftIcon}
      variant={ButtonVariant.TERTIARY}
      ariaLabel="All hosts"
      tooltip="All hosts"
      href={createAlchemyHref(AlchemyPath.HOSTS)}
      as={RouterLink}
    />
    <FlexItem shrink={0}>
      <IconTile icon={CpuIcon} />
    </FlexItem>
    <FlexItem minWidth={0}>
      <Text as="h1" size={TextSize.HEADING_MD} weight={TextWeight.MEDIUM} lineClamp={1}>
        {host.hostname}
      </Text>
    </FlexItem>
    <HostsHealthLabel host={host} />
  </Flex>
);

export default HostPageHeading;
