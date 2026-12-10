import type { FC } from "react";

import { ArrowLeftIcon } from "@phosphor-icons/react";

import Button, { ButtonVariant } from "@galaxy-io/dls/buttons/Button";
import Flex, { AlignItems } from "@galaxy-io/dls/layout/Flex";
import FlexItem from "@galaxy-io/dls/layout/FlexItem";
import Text, { TextSize, TextWeight } from "@galaxy-io/dls/text/Text";

import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import RouterLink from "@/components/RouterLink";

import SandboxStatusBeacon from "@/pages/sandboxes/components/SandboxStatusBeacon";
import { getSandboxLabel } from "@/pages/sandboxes/utils";

import { AlchemyPath, createAlchemyHref } from "@/module/paths";

interface SandboxPageHeadingProps {
  sandbox: Sandbox;
}

const SandboxPageHeading: FC<SandboxPageHeadingProps> = ({ sandbox }) => (
  <Flex alignItems={AlignItems.CENTER} gap={12} minWidth={0}>
    <Button
      icon={ArrowLeftIcon}
      variant={ButtonVariant.TERTIARY}
      ariaLabel="All sandboxes"
      tooltip="All sandboxes"
      href={createAlchemyHref(AlchemyPath.SANDBOXES)}
      as={RouterLink}
    />
    <FlexItem minWidth={0}>
      <Text as="h1" size={TextSize.HEADING_MD} weight={TextWeight.MEDIUM} lineClamp={1}>
        {getSandboxLabel(sandbox)}
      </Text>
    </FlexItem>
    <FlexItem shrink={0}>
      <SandboxStatusBeacon status={sandbox.status} />
    </FlexItem>
  </Flex>
);

export default SandboxPageHeading;
