import type { FC } from "react";

import { styled } from "@linaria/react";

import Flex, { AlignItems, FlexDirection } from "@galaxy-io/dls/layout/Flex";
import { HAIRLINE_BORDER, HAIRLINE_WIDTH, REDUCED_MOTION } from "@galaxy-io/dls/styles/mixins";
import Text, { TextSize, TextVariant } from "@galaxy-io/dls/text/Text";
import { FontFamily } from "@galaxy-io/dls/theme/enums";
import { t } from "@galaxy-io/dls/theme/tokens/t";

import {
  SANDBOX_TERMINAL_EMPTY_BAR_HEIGHT,
  SANDBOX_TERMINAL_EMPTY_BLINK_DURATION,
  SANDBOX_TERMINAL_EMPTY_CURSOR_HEIGHT,
  SANDBOX_TERMINAL_EMPTY_CURSOR_WIDTH,
  SANDBOX_TERMINAL_EMPTY_LINES,
  SANDBOX_TERMINAL_EMPTY_WIDTH,
} from "@/pages/sandboxes/constants";

const SandboxPageTerminalEmptyGraphicWindow = styled.div`
  width: ${SANDBOX_TERMINAL_EMPTY_WIDTH}px;
  max-width: 100%;

  display: flex;
  flex-direction: column;

  background-color: ${t.color.background.primary};

  ${HAIRLINE_BORDER}
  border-radius: ${t.radius.lg};

  mask-image: linear-gradient(180deg, black 60%, transparent 100%);
  -webkit-mask-image: linear-gradient(180deg, black 60%, transparent 100%);
`;

const SandboxPageTerminalEmptyGraphicTitleBar = styled.div`
  display: flex;
  align-items: center;
  gap: ${t.space[4]};
  padding: ${t.space[8]} ${t.space[12]};

  border-bottom: ${HAIRLINE_WIDTH} solid ${t.color.border.primary};
`;

const SandboxPageTerminalEmptyGraphicDot = styled.div`
  width: ${SANDBOX_TERMINAL_EMPTY_BAR_HEIGHT}px;
  height: ${SANDBOX_TERMINAL_EMPTY_BAR_HEIGHT}px;

  background-color: ${t.color.background.tertiary};

  border-radius: ${t.radius.pill};
`;

const SandboxPageTerminalEmptyGraphicBar = styled.div<{ $width: number }>`
  width: ${({ $width }) => $width}px;
  max-width: 100%;
  height: ${SANDBOX_TERMINAL_EMPTY_BAR_HEIGHT}px;

  background-color: ${t.color.background.secondary};

  border-radius: ${t.radius.sm};
`;

const SandboxPageTerminalEmptyGraphicCursor = styled.div`
  width: ${SANDBOX_TERMINAL_EMPTY_CURSOR_WIDTH}px;
  height: ${SANDBOX_TERMINAL_EMPTY_CURSOR_HEIGHT}px;

  background-color: ${t.color.text.tertiary};

  animation: sandbox-terminal-empty-blink ${SANDBOX_TERMINAL_EMPTY_BLINK_DURATION} steps(1, end)
    infinite;

  @keyframes sandbox-terminal-empty-blink {
    0%,
    100% {
      opacity: 1;
    }
    50% {
      opacity: 0;
    }
  }

  ${REDUCED_MOTION}
`;

const SandboxPageTerminalEmptyGraphic: FC = () => (
  <SandboxPageTerminalEmptyGraphicWindow aria-hidden>
    <SandboxPageTerminalEmptyGraphicTitleBar>
      <SandboxPageTerminalEmptyGraphicDot />
      <SandboxPageTerminalEmptyGraphicDot />
      <SandboxPageTerminalEmptyGraphicDot />
    </SandboxPageTerminalEmptyGraphicTitleBar>
    <Flex direction={FlexDirection.COLUMN} gap={8} padding={12}>
      {SANDBOX_TERMINAL_EMPTY_LINES.map((line) => (
        <Flex key={line.id} alignItems={AlignItems.CENTER} gap={8}>
          {line.isPrompt && (
            <Text size={TextSize.BODY_SM} family={FontFamily.MONO} variant={TextVariant.TERTIARY}>
              $
            </Text>
          )}
          <SandboxPageTerminalEmptyGraphicBar $width={line.width} />
          {line.isPrompt && <SandboxPageTerminalEmptyGraphicCursor />}
        </Flex>
      ))}
    </Flex>
  </SandboxPageTerminalEmptyGraphicWindow>
);

export default SandboxPageTerminalEmptyGraphic;
