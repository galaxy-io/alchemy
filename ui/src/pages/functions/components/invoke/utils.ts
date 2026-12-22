import type { JsonObject, JsonValue } from "@bufbuild/protobuf";
import type { Schema } from "apache-arrow";

import type { Contract } from "@/gen/functions/v1/common_pb";

import {
  INVOKE_FUNCTION_MODAL_DEFAULT_INPUT,
  INVOKE_FUNCTION_MODAL_LOOKUP_DELAY_MS,
} from "@/pages/functions/components/invoke/constants";

import {
  createArrowSampleRows,
  decodeArrowRows,
  decodeArrowSchema,
  encodeArrowRows,
} from "@/utils/arrow";
import { decodeJson, encodeJson, isJsonObject } from "@/utils/json";
import { createJsonSchemaSample } from "@/utils/jsonSchema";

export const getInvokeFunctionModalArrowSchema = (contract: Contract | undefined) =>
  contract?.kind.case === "arrow" ? decodeArrowSchema(contract.kind.value.inputSchema) : undefined;

export const createInvokeFunctionModalInput = (
  contract: Contract | undefined,
  arrowSchema: Schema | undefined,
): JsonValue => {
  if (arrowSchema) return createArrowSampleRows(arrowSchema);
  if (contract?.kind.case === "jsonSchema") {
    return createJsonSchemaSample(contract.kind.value.input) ?? INVOKE_FUNCTION_MODAL_DEFAULT_INPUT;
  }
  return INVOKE_FUNCTION_MODAL_DEFAULT_INPUT;
};

export const getInvokeFunctionModalInputError = (
  value: JsonValue | undefined,
  arrowSchema: Schema | undefined,
) =>
  arrowSchema && !(Array.isArray(value) && value.every(isJsonObject))
    ? "Enter an array of rows"
    : undefined;

export const encodeInvokeFunctionModalInput = (
  value: JsonValue,
  arrowSchema: Schema | undefined,
) => (arrowSchema ? encodeArrowRows(arrowSchema, value as JsonObject[]) : encodeJson(value));

export const decodeInvokeFunctionModalOutput = (
  bytes: Uint8Array,
  contract: Contract | undefined,
) => (contract?.kind.case === "arrow" ? decodeArrowRows(bytes) : decodeJson(bytes));

export const createInvokeFunctionModalIdempotencyKey = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

export const waitForInvokeFunctionModalLookup = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, INVOKE_FUNCTION_MODAL_LOOKUP_DELAY_MS);
  });
