import { type FC, useMemo, useState } from "react";

import { create } from "@bufbuild/protobuf";
import { CodeIcon, HammerIcon } from "@phosphor-icons/react";

import Button, { ButtonSize, ButtonVariant } from "@galaxy-io/dls/buttons/Button";
import Divider from "@galaxy-io/dls/layout/Divider";
import EmptyLayout from "@galaxy-io/dls/layout/EmptyLayout";
import ErrorLayout from "@galaxy-io/dls/layout/ErrorLayout";
import Flex, { AlignItems, FlexDirection, JustifyContent } from "@galaxy-io/dls/layout/Flex";
import PendingLayout from "@galaxy-io/dls/layout/PendingLayout";
import { ToastVariant } from "@galaxy-io/dls/toast/Toast";
import { useToast } from "@galaxy-io/dls/toast/useToast";

import {
  type Function as AlchemyFunction,
  CreateFunctionVersionRequestSchema,
  type FunctionVersion,
} from "@/gen/functions/v1/functions_pb";

import { useFunctionVersionRuntime } from "@/components/functions/hooks/useFunctionVersionRuntime";

import FunctionSourceEditor from "@/pages/functions/components/FunctionSourceEditor";
import FunctionSourceTabs from "@/pages/functions/components/FunctionSourceTabs";
import type { FunctionSourceFile } from "@/pages/functions/types";
import { createFunctionSourceSpec, decodeFunctionSourceFiles } from "@/pages/functions/utils";

import { useAlchemySearchUpdate, useFunctionWorkbenchSearch } from "@/module/hooks";
import type { FunctionSearch, FunctionWorkbenchSearch } from "@/module/schemas";

import {
  createGetFunctionVersionInput,
  useCreateFunctionVersionMutation,
  useGetFunctionVersionQuery,
} from "@/api/queries/function_versions";

import { getErrorMessage } from "@/utils/errors";
import { formatVersion } from "@/utils/format";

interface FunctionWorkbenchProps {
  functionId: AlchemyFunction["id"];
  version: FunctionVersion | undefined;
}

const FunctionWorkbench: FC<FunctionWorkbenchProps> = ({ functionId, version }) => {
  const { toast } = useToast();
  const updateSearch = useAlchemySearchUpdate<FunctionWorkbenchSearch & FunctionSearch>();
  const { file: selectedPath } = useFunctionWorkbenchSearch();
  const runtime = useFunctionVersionRuntime(version);
  const { mutate: createVersion, isPending: isBuilding } = useCreateFunctionVersionMutation();
  const hasSource = !!version?.spec?.source;
  const { data, isError } = useGetFunctionVersionQuery({
    input: createGetFunctionVersionInput(functionId, version?.version ?? 0n),
    options: { enabled: hasSource },
  });
  const [edits, setEdits] = useState<Record<FunctionSourceFile["path"], string>>({});

  const spec = data?.version?.spec;
  const originals = useMemo(() => decodeFunctionSourceFiles(spec?.source?.files ?? []), [spec]);
  const files = originals.map(({ path, content }) => ({ path, content: edits[path] ?? content }));
  const file =
    files.find(({ path }) => path === selectedPath) ??
    files.find(({ path }) => path === runtime?.handlerPath) ??
    files[0];
  const isDirty = files.some(({ content }, index) => content !== originals[index]?.content);

  const handleBuild = () => {
    if (!spec) return;
    createVersion(
      create(CreateFunctionVersionRequestSchema, {
        functionId,
        spec: createFunctionSourceSpec(spec, files),
      }),
      {
        onSuccess: ({ version: built }) => {
          toast({
            header: `${formatVersion(built?.version)} building`,
            variant: ToastVariant.SUCCESS,
          });
          void updateSearch((prev) => ({ ...prev, version: built?.version }), { replace: true });
        },
        onError: (error) => {
          toast({
            header: "Build failed",
            description: getErrorMessage(error, "Failed to start build"),
            variant: ToastVariant.ERROR,
          });
        },
      },
    );
  };

  if (isError) {
    return <ErrorLayout header="Failed to load code" />;
  }

  if (hasSource && !data) {
    return <PendingLayout />;
  }

  if (!file) {
    return (
      <EmptyLayout
        icon={CodeIcon}
        header="No code to edit"
        description="This version runs a prebuilt image"
      />
    );
  }

  return (
    <Flex direction={FlexDirection.COLUMN} height="100%" minHeight={0}>
      <Flex
        alignItems={AlignItems.CENTER}
        justifyContent={JustifyContent.SPACE_BETWEEN}
        gap={8}
        padding={[8, 16]}
        shrink={0}
      >
        <Flex grow={1} minWidth={0}>
          <FunctionSourceTabs
            files={files}
            value={file.path}
            onChange={(path) =>
              void updateSearch((prev) => ({ ...prev, file: path }), { replace: true })
            }
          />
        </Flex>
        <Button
          label="Build"
          icon={HammerIcon}
          size={ButtonSize.SMALL}
          variant={ButtonVariant.SECONDARY}
          isDisabled={!isDirty}
          isLoading={isBuilding}
          tooltip={isDirty ? undefined : "Edit the code to build a new version"}
          onClick={handleBuild}
        />
      </Flex>
      <Divider />
      <FunctionSourceEditor
        file={file}
        onChange={(content) => setEdits((prev) => ({ ...prev, [file.path]: content }))}
      />
    </Flex>
  );
};

export default FunctionWorkbench;
