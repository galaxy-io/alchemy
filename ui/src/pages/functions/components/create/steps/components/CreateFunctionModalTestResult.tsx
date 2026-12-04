import { type FC, Fragment } from "react";

import Button, { ButtonSize, ButtonVariant } from "@galaxy-io/dls/buttons/Button";
import Alert from "@galaxy-io/dls/feedback/Alert";
import Box from "@galaxy-io/dls/layout/Box";
import Divider from "@galaxy-io/dls/layout/Divider";
import Flex, { AlignItems, FlexDirection } from "@galaxy-io/dls/layout/Flex";
import ScrollArea from "@galaxy-io/dls/layout/ScrollArea";
import Text, { TextSize, TextWeight } from "@galaxy-io/dls/text/Text";
import { Orientation } from "@galaxy-io/dls/theme/enums";

import {
  INVOCATION_LOGS_HEADER_HEIGHT,
  INVOCATION_LOGS_INSET,
  INVOCATION_LOGS_LINE_GAP,
} from "@/components/invocations/constants";
import InvocationLogsLine from "@/components/invocations/InvocationLogsLine";

import {
  useCreateFunctionModalActions,
  useCreateFunctionModalState,
} from "@/pages/functions/components/create/CreateFunctionModalProvider";
import {
  CREATE_FUNCTION_MODAL_TEST_OUTCOME_TO_CONFIG_MAP,
  CREATE_FUNCTION_MODAL_TEST_SECTION_MAX_HEIGHT,
} from "@/pages/functions/components/create/constants";
import { CreateFunctionModalTestOutcome } from "@/pages/functions/components/create/types";
import {
  createCreateFunctionModalTestSections,
  getCreateFunctionModalTestMessage,
  getCreateFunctionModalTestOutcome,
} from "@/pages/functions/components/create/utils";

const CreateFunctionModalTestResult: FC = () => {
  const { test, isTestStale, contractKind } = useCreateFunctionModalState();
  const { cancelTest } = useCreateFunctionModalActions();
  const outcome = getCreateFunctionModalTestOutcome({ test, isTestStale });

  if (!outcome) return null;

  const { variant, header, note } = CREATE_FUNCTION_MODAL_TEST_OUTCOME_TO_CONFIG_MAP[outcome];
  const isRunning = outcome === CreateFunctionModalTestOutcome.RUNNING;
  const isCurrent = !isRunning && outcome !== CreateFunctionModalTestOutcome.STALE;
  const sections = isCurrent ? createCreateFunctionModalTestSections(test, contractKind) : [];

  return (
    <Flex direction={FlexDirection.COLUMN} shrink={0} fillWidth>
      <Divider />
      <Alert
        isBanner
        isTruncated
        variant={variant}
        header={header}
        actions={
          isRunning && (
            <Button
              label="Cancel"
              size={ButtonSize.SMALL}
              variant={ButtonVariant.TERTIARY}
              onClick={() => {
                test.controller?.abort();
                cancelTest();
              }}
            />
          )
        }
      >
        {note || (isCurrent && getCreateFunctionModalTestMessage(test))}
      </Alert>
      {sections.length > 0 && (
        <Flex alignItems={AlignItems.STRETCH}>
          {sections.map(({ label, lines }, index) => (
            <Fragment key={label}>
              {index > 0 && <Divider orientation={Orientation.VERTICAL} />}
              <Flex direction={FlexDirection.COLUMN} grow={1} basis={0} minWidth={0}>
                <Flex
                  alignItems={AlignItems.CENTER}
                  padding={[0, INVOCATION_LOGS_INSET]}
                  height={INVOCATION_LOGS_HEADER_HEIGHT}
                  shrink={0}
                >
                  <Text size={TextSize.BODY_SM} weight={TextWeight.MEDIUM}>
                    {label}
                  </Text>
                </Flex>
                <Divider />
                <Box maxHeight={CREATE_FUNCTION_MODAL_TEST_SECTION_MAX_HEIGHT}>
                  <ScrollArea>
                    <Flex
                      direction={FlexDirection.COLUMN}
                      gap={INVOCATION_LOGS_LINE_GAP}
                      padding={[8, INVOCATION_LOGS_INSET]}
                    >
                      {lines.map(({ number, text }) => (
                        <InvocationLogsLine key={number} number={number} line={text} />
                      ))}
                    </Flex>
                  </ScrollArea>
                </Box>
              </Flex>
            </Fragment>
          ))}
        </Flex>
      )}
    </Flex>
  );
};

export default CreateFunctionModalTestResult;
