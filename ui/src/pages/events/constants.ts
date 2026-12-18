import { create } from "@bufbuild/protobuf";

import { ListFunctionsRequestSchema } from "@/gen/functions/v1/functions_pb";

const EVENTS_FUNCTIONS_PAGE_SIZE = 200;

export const EVENTS_FUNCTIONS_INPUT = create(ListFunctionsRequestSchema, {
  pagination: { pageSize: EVENTS_FUNCTIONS_PAGE_SIZE },
});
