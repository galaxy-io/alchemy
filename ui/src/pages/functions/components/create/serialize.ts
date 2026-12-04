import { create, type JsonObject } from "@bufbuild/protobuf";

import { type Contract, ContractSchema, InvocationProtocol } from "@/gen/functions/v1/common_pb";
import {
  type Function as AlchemyFunction,
  CreateFunctionRequestSchema,
  CreateFunctionVersionRequestSchema,
  type FunctionSpec,
  FunctionSpecSchema,
} from "@/gen/functions/v1/functions_pb";

import type { CreateFunctionModalState } from "@/pages/functions/components/create/types";
import { getCreateFunctionModalRuntime } from "@/pages/functions/components/create/utils";
import { FunctionContractSide, FunctionSourceKind } from "@/pages/functions/types";
import {
  createFunctionSource,
  encodeFunctionArrowFields,
  serializeFunctionEnv,
} from "@/pages/functions/utils";

type CreateFunctionModalContractState = Pick<
  CreateFunctionModalState,
  "contractKind" | "schemaTexts" | "arrowFields"
>;

const mapCreateFunctionModalStateToInputContract = (
  state: CreateFunctionModalContractState,
): Contract =>
  state.contractKind === "jsonSchema"
    ? create(ContractSchema, {
        kind: {
          case: "jsonSchema",
          value: {
            input: JSON.parse(state.schemaTexts[FunctionContractSide.INPUT]) as JsonObject,
          },
        },
      })
    : create(ContractSchema, {
        kind: {
          case: "arrow",
          value: {
            inputSchema: encodeFunctionArrowFields(state.arrowFields[FunctionContractSide.INPUT]),
          },
        },
      });

export const mapCreateFunctionModalStateToContract = (
  state: CreateFunctionModalContractState,
): Contract =>
  state.contractKind === "jsonSchema"
    ? create(ContractSchema, {
        kind: {
          case: "jsonSchema",
          value: {
            input: JSON.parse(state.schemaTexts[FunctionContractSide.INPUT]) as JsonObject,
            output: JSON.parse(state.schemaTexts[FunctionContractSide.OUTPUT]) as JsonObject,
          },
        },
      })
    : create(ContractSchema, {
        kind: {
          case: "arrow",
          value: {
            inputSchema: encodeFunctionArrowFields(state.arrowFields[FunctionContractSide.INPUT]),
            outputSchema: encodeFunctionArrowFields(state.arrowFields[FunctionContractSide.OUTPUT]),
          },
        },
      });

export const getCreateFunctionModalInputContract = (
  state: CreateFunctionModalContractState,
): Contract | undefined => {
  try {
    return mapCreateFunctionModalStateToInputContract(state);
  } catch {
    return undefined;
  }
};

const createCreateFunctionModalSpec = (state: CreateFunctionModalState, contract: Contract) => {
  const isSource = state.sourceKind !== FunctionSourceKind.IMAGE;
  const { env, secrets } = serializeFunctionEnv(state);
  return create(FunctionSpecSchema, {
    image: isSource ? (getCreateFunctionModalRuntime(state)?.image ?? "") : state.image.trim(),
    source: isSource ? createFunctionSource(state.sourceFiles) : undefined,
    command: state.command,
    env,
    secrets,
    protocol: InvocationProtocol.EXEC,
    contract,
  });
};

export const mapCreateFunctionModalStateToSpec = (
  state: CreateFunctionModalState,
): FunctionSpec | undefined => {
  try {
    return createCreateFunctionModalSpec(state, mapCreateFunctionModalStateToContract(state));
  } catch {
    return undefined;
  }
};

export const mapCreateFunctionModalStateToRequest = (
  state: CreateFunctionModalState,
  spec: FunctionSpec,
) =>
  create(CreateFunctionRequestSchema, {
    name: state.name.trim(),
    description: state.description.trim(),
    spec,
    secretValues: serializeFunctionEnv(state).secretValues,
    timeoutMs: BigInt(Math.round(state.timeoutMs)),
    maxConcurrency: state.maxConcurrency ?? 0,
    retries: state.retries,
    network: state.network,
    resources: { vcpus: state.vcpus, memoryMib: state.memoryMib },
  });

export const mapCreateFunctionModalStateToVersionRequest = (
  state: CreateFunctionModalState,
  functionId: AlchemyFunction["id"],
  spec: FunctionSpec,
) =>
  create(CreateFunctionVersionRequestSchema, {
    functionId,
    spec,
    secretValues: serializeFunctionEnv(state).secretValues,
  });
