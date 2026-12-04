import type { JsonObject } from "@bufbuild/protobuf";
import {
  CodeIcon,
  CubeIcon,
  HammerIcon,
  type Icon,
  PlusIcon,
  SquaresFourIcon,
} from "@phosphor-icons/react";

import { AlertVariant } from "@galaxy-io/dls/feedback/Alert";

import { Network } from "@/gen/functions/v1/common_pb";

import {
  type CreateFunctionModalArrowField,
  CreateFunctionModalMode,
  type CreateFunctionModalState,
  CreateFunctionModalStep,
  type CreateFunctionModalTest,
  CreateFunctionModalTestOutcome,
  CreateFunctionModalTestStatus,
} from "@/pages/functions/components/create/types";
import type { FunctionContractKind } from "@/pages/functions/types";
import { FunctionContractSide, FunctionSourceKind } from "@/pages/functions/types";

import { formatMemory } from "@/utils/format";
import { formatJson } from "@/utils/json";

export const CREATE_FUNCTION_MODAL_RESOURCES_MAX_WIDTH = 560;
export const CREATE_FUNCTION_MODAL_ARROW_TYPE_WIDTH = 180;
export const CREATE_FUNCTION_MODAL_DESCRIPTION_MIN_ROWS = 12;
export const CREATE_FUNCTION_MODAL_SOURCE_TOOLTIP_MAX_WIDTH = 320;

export const CREATE_FUNCTION_MODAL_STEPS: CreateFunctionModalStep[] = [
  CreateFunctionModalStep.SOURCE,
  CreateFunctionModalStep.INPUT,
  CreateFunctionModalStep.CODE,
  CreateFunctionModalStep.OUTPUT,
  CreateFunctionModalStep.RESOURCES,
  CreateFunctionModalStep.DETAILS,
];

export const CREATE_FUNCTION_MODAL_MODE_TO_SKIPPED_STEPS_MAP: Record<
  CreateFunctionModalMode,
  CreateFunctionModalStep[]
> = {
  [CreateFunctionModalMode.FUNCTION]: [],
  [CreateFunctionModalMode.VERSION]: [
    CreateFunctionModalStep.RESOURCES,
    CreateFunctionModalStep.DETAILS,
  ],
};

export const CREATE_FUNCTION_MODAL_SOURCE_KIND_TO_SKIPPED_STEPS_MAP: Record<
  FunctionSourceKind,
  CreateFunctionModalStep[]
> = {
  [FunctionSourceKind.SOURCE]: [],
  [FunctionSourceKind.TEMPLATE]: [],
  [FunctionSourceKind.IMAGE]: [CreateFunctionModalStep.CODE],
};

export const CREATE_FUNCTION_MODAL_SOURCE_KIND_TO_ICON_MAP: Record<FunctionSourceKind, Icon> = {
  [FunctionSourceKind.SOURCE]: CodeIcon,
  [FunctionSourceKind.TEMPLATE]: SquaresFourIcon,
  [FunctionSourceKind.IMAGE]: CubeIcon,
};

export const CREATE_FUNCTION_MODAL_SOURCE_KIND_TO_DESCRIPTION_MAP: Record<
  FunctionSourceKind,
  string
> = {
  [FunctionSourceKind.SOURCE]: "Write it here and Alchemy builds it",
  [FunctionSourceKind.TEMPLATE]: "Start from one and shape it with an input",
  [FunctionSourceKind.IMAGE]: "Run an OCI image you build",
};

export const CREATE_FUNCTION_MODAL_SOURCE_KIND_TO_DETAILS_MAP: Record<FunctionSourceKind, string> =
  {
    [FunctionSourceKind.SOURCE]:
      "Write the handler here. It lands on a runtime image with the language and Arrow in it, and Alchemy builds the version from it.",
    [FunctionSourceKind.TEMPLATE]:
      "Pick a template, then describe the input. The template's code reads it, and a test reads the output back from the code. The code stays yours to edit.",
    [FunctionSourceKind.IMAGE]:
      "Point at an OCI image you build and push yourself. Its entrypoint reads input on stdin and writes output on stdout.",
  };

export const CREATE_FUNCTION_MODAL_STEP_TO_TITLE_MAP: Record<CreateFunctionModalStep, string> = {
  [CreateFunctionModalStep.SOURCE]: "Choose source",
  [CreateFunctionModalStep.INPUT]: "Define input",
  [CreateFunctionModalStep.CODE]: "Write code",
  [CreateFunctionModalStep.OUTPUT]: "Define output",
  [CreateFunctionModalStep.RESOURCES]: "Set resources",
  [CreateFunctionModalStep.DETAILS]: "Name function",
};

export const CREATE_FUNCTION_MODAL_STEP_TO_DESCRIPTION_MAP: Record<
  CreateFunctionModalStep,
  string
> = {
  [CreateFunctionModalStep.SOURCE]:
    "Write the function here and Alchemy builds it, or point at an OCI image you already ship.",
  [CreateFunctionModalStep.INPUT]:
    "Describe what the function takes. Every invocation's input is checked against it.",
  [CreateFunctionModalStep.CODE]:
    "Start from the handler your input generated. It reads one input on stdin and writes one output on stdout.",
  [CreateFunctionModalStep.OUTPUT]:
    "Run a test to read the output the function writes, or define it by hand. A test builds the function and runs it once, and nothing is kept.",
  [CreateFunctionModalStep.RESOURCES]: "Size the microVM each invocation runs in.",
  [CreateFunctionModalStep.DETAILS]:
    "Name your function and add an optional description so your team knows what it does.",
};

export const CREATE_FUNCTION_MODAL_STEP_TO_HINT_MAP: Record<CreateFunctionModalStep, string> = {
  [CreateFunctionModalStep.SOURCE]: "Choose a source",
  [CreateFunctionModalStep.INPUT]: "Fix the input",
  [CreateFunctionModalStep.CODE]: "Write the handler",
  [CreateFunctionModalStep.OUTPUT]: "Fix the output",
  [CreateFunctionModalStep.RESOURCES]: "Fix the limits",
  [CreateFunctionModalStep.DETAILS]: "Enter a valid function name",
};

export const CREATE_FUNCTION_MODAL_STEP_TO_IS_PADDED_MAP: Record<CreateFunctionModalStep, boolean> =
  {
    [CreateFunctionModalStep.SOURCE]: true,
    [CreateFunctionModalStep.INPUT]: false,
    [CreateFunctionModalStep.CODE]: false,
    [CreateFunctionModalStep.OUTPUT]: false,
    [CreateFunctionModalStep.RESOURCES]: true,
    [CreateFunctionModalStep.DETAILS]: true,
  };

export const CREATE_FUNCTION_MODAL_MODE_TO_HEADER_MAP: Record<CreateFunctionModalMode, string> = {
  [CreateFunctionModalMode.FUNCTION]: "New function",
  [CreateFunctionModalMode.VERSION]: "New version",
};

export const CREATE_FUNCTION_MODAL_MODE_TO_SUBMIT_LABEL_MAP: Record<
  CreateFunctionModalMode,
  string
> = {
  [CreateFunctionModalMode.FUNCTION]: "Create function",
  [CreateFunctionModalMode.VERSION]: "Build version",
};

export const CREATE_FUNCTION_MODAL_MODE_TO_SUBMIT_ICON_MAP: Record<CreateFunctionModalMode, Icon> =
  {
    [CreateFunctionModalMode.FUNCTION]: PlusIcon,
    [CreateFunctionModalMode.VERSION]: HammerIcon,
  };

export const CREATE_FUNCTION_MODAL_CONTRACT_DEFAULT_CALLER = "the calling app";
export const CREATE_FUNCTION_MODAL_INPUT_CALLER_NOTE =
  "It sends this input and gets back the output your function writes";

export const CREATE_FUNCTION_MODAL_TEST_DEFAULT: CreateFunctionModalTest = {
  status: CreateFunctionModalTestStatus.IDLE,
  runId: undefined,
  controller: undefined,
  output: undefined,
  key: undefined,
  response: undefined,
  error: undefined,
  isSuperseded: false,
};

export const CREATE_FUNCTION_MODAL_TEST_LABEL = "Run test";
export const CREATE_FUNCTION_MODAL_TEST_INPUT_LABEL = "Sample input";
export const CREATE_FUNCTION_MODAL_TEST_INPUT_CAPTION = "JSON";
export const CREATE_FUNCTION_MODAL_TEST_RUNNING_HINT = "Wait for the test to finish, or cancel it";
export const CREATE_FUNCTION_MODAL_TEST_ERROR_FALLBACK = "The test could not run";
export const CREATE_FUNCTION_MODAL_TEST_SECTION_MAX_HEIGHT = 200;

export const CREATE_FUNCTION_MODAL_CONTRACT_KIND_TO_TEST_NOTE_MAP: Record<
  FunctionContractKind,
  string
> = {
  jsonSchema: "A test runs the sample input once",
  arrow: "A test sends the input schema with no rows",
};

export const CREATE_FUNCTION_MODAL_TEST_STATUS_TO_SUMMARY_MAP: Record<
  CreateFunctionModalTestStatus,
  string
> = {
  [CreateFunctionModalTestStatus.IDLE]: "Not tested",
  [CreateFunctionModalTestStatus.RUNNING]: "Testing",
  [CreateFunctionModalTestStatus.PASSED]: "Tested",
  [CreateFunctionModalTestStatus.FAILED]: "Test failed",
};

export const CREATE_FUNCTION_MODAL_TEST_OUTCOME_TO_CONFIG_MAP: Record<
  CreateFunctionModalTestOutcome,
  { variant: AlertVariant; header: string; note: string }
> = {
  [CreateFunctionModalTestOutcome.RUNNING]: {
    variant: AlertVariant.PRIMARY,
    header: "Building and running",
    note: "The first build of new code can take a minute",
  },
  [CreateFunctionModalTestOutcome.STALE]: {
    variant: AlertVariant.WARNING,
    header: "Changed since the last test",
    note: "Run the test again to read the output",
  },
  [CreateFunctionModalTestOutcome.PASSED]: {
    variant: AlertVariant.SUCCESS,
    header: "Output read from the test",
    note: "",
  },
  [CreateFunctionModalTestOutcome.BUILD_FAILED]: {
    variant: AlertVariant.ERROR,
    header: "Build failed",
    note: "",
  },
  [CreateFunctionModalTestOutcome.FUNCTION_FAILED]: {
    variant: AlertVariant.ERROR,
    header: "Function failed",
    note: "",
  },
  [CreateFunctionModalTestOutcome.UNAVAILABLE]: {
    variant: AlertVariant.ERROR,
    header: "Test could not run",
    note: "",
  },
};

export const CREATE_FUNCTION_MODAL_CONTRACT_SIDE_TO_LABEL_MAP: Record<
  FunctionContractSide,
  string
> = {
  [FunctionContractSide.INPUT]: "Input",
  [FunctionContractSide.OUTPUT]: "Output",
};

export const CREATE_FUNCTION_MODAL_CONTRACT_KINDS: FunctionContractKind[] = ["jsonSchema", "arrow"];

export const CREATE_FUNCTION_MODAL_IMAGE_PATTERN =
  /^[a-z0-9.\-_/]+(:[\w.-]+)?(@sha256:[a-f0-9]{64})?$/;

export const CREATE_FUNCTION_MODAL_VCPUS_MIN = 1;
export const CREATE_FUNCTION_MODAL_VCPUS_MAX = 8;
export const CREATE_FUNCTION_MODAL_VCPUS_MARKS = [1, 2, 4, 8];
export const CREATE_FUNCTION_MODAL_MEMORY_MIB_MIN = 64;
export const CREATE_FUNCTION_MODAL_MEMORY_MIB_MAX = 8192;
export const CREATE_FUNCTION_MODAL_MEMORY_MIB_STEP = 64;
export const CREATE_FUNCTION_MODAL_MEMORY_MIB_MARKS = [64, 2048, 4096, 8192];
export const CREATE_FUNCTION_MODAL_TIMEOUT_MIN_MS = 1_000;
export const CREATE_FUNCTION_MODAL_TIMEOUT_MAX_MS = 300_000;

export const CREATE_FUNCTION_MODAL_DEFAULT_ARROW_TYPE = "utf8";

export const CREATE_FUNCTION_MODAL_ARROW_TYPES = [
  "utf8",
  "int32",
  "int64",
  "float32",
  "float64",
  "bool",
  "json",
  "uuid",
  "timestamp[us]",
  "timestamp[us, tz=UTC]",
  "date32",
  "time64[us]",
  "decimal128(38, 9)",
  "binary",
  "list<utf8>",
  "fixed_size_list<float32>[384]",
];

const CREATE_FUNCTION_MODAL_DEFAULT_SCHEMA: JsonObject = {
  type: "object",
  properties: { id: { type: "string" } },
  required: ["id"],
};

const CREATE_FUNCTION_MODAL_DEFAULT_ARROW_FIELDS: Record<
  FunctionContractSide,
  CreateFunctionModalArrowField[]
> = {
  [FunctionContractSide.INPUT]: [{ id: "in_id", name: "id", type: "utf8", nullable: false }],
  [FunctionContractSide.OUTPUT]: [{ id: "out_id", name: "id", type: "utf8", nullable: false }],
};

export const CREATE_FUNCTION_MODAL_DEFAULT_STATE: CreateFunctionModalState = {
  mode: CreateFunctionModalMode.FUNCTION,
  functionId: undefined,
  step: CreateFunctionModalStep.SOURCE,
  name: "",
  isNameTouched: false,
  description: "",
  sourceKind: FunctionSourceKind.SOURCE,
  image: "",
  runtimes: [],
  limits: undefined,
  templates: [],
  template: "",
  runtime: "",
  sourceFiles: [],
  sourceFile: "",
  isSourceTouched: false,
  sourceContractKind: "jsonSchema",
  beforeTemplate: undefined,
  templateEnvKeys: [],
  functionNetwork: undefined,
  command: [],
  variables: [],
  stored: [],
  secrets: [],
  secretNames: {},
  contractKind: "jsonSchema",
  contractCaller: undefined,
  schemaTexts: {
    [FunctionContractSide.INPUT]: formatJson(CREATE_FUNCTION_MODAL_DEFAULT_SCHEMA),
    [FunctionContractSide.OUTPUT]: formatJson(CREATE_FUNCTION_MODAL_DEFAULT_SCHEMA),
  },
  arrowFields: CREATE_FUNCTION_MODAL_DEFAULT_ARROW_FIELDS,
  test: CREATE_FUNCTION_MODAL_TEST_DEFAULT,
  testInput: "",
  isTestInputTouched: false,
  vcpus: 1,
  memoryMib: 256,
  timeoutMs: 30_000,
  maxConcurrency: null,
  retries: 2,
  network: Network.NONE,
  isSubmitting: false,
};

export const CREATE_FUNCTION_MODAL_SOURCE_KIND_NAME = "create-function-source-kind";
export const CREATE_FUNCTION_MODAL_TEMPLATE_GRID_COLUMNS = "repeat(4, minmax(0, 1fr))";
export const CREATE_FUNCTION_MODAL_TEMPLATE_CARD_MIN_HEIGHT = 120;
export const CREATE_FUNCTION_MODAL_TEMPLATE_TILE_SIZE = 40;
export const CREATE_FUNCTION_MODAL_TEMPLATE_ICON_SIZE = 24;
export const CREATE_FUNCTION_MODAL_TEMPLATE_LOCKUP_HEIGHT = 13;
export const CREATE_FUNCTION_MODAL_TEMPLATE_GATEWAY_LABEL = "OpenRouter";

export const CREATE_FUNCTION_MODAL_COMMAND_SEPARATORS = [" ", ","];

export const CREATE_FUNCTION_MODAL_VCPUS_SLIDER_MARKS = CREATE_FUNCTION_MODAL_VCPUS_MARKS.map(
  (value) => ({
    value,
    label: String(value),
  }),
);

export const CREATE_FUNCTION_MODAL_MEMORY_SLIDER_MARKS = CREATE_FUNCTION_MODAL_MEMORY_MIB_MARKS.map(
  (value) => ({ value, label: formatMemory(value) }),
);

export const CREATE_FUNCTION_MODAL_RETRIES_MIN = 0;
export const CREATE_FUNCTION_MODAL_RETRIES_MAX = 10;
