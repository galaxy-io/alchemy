import z from "zod";

import { EventKind } from "@/gen/functions/v1/events_pb";
import { InvocationStatus } from "@/gen/functions/v1/invocations_pb";

import { EventWorkloadFilter } from "@/components/events/types";
import { InvocationsTimeframe } from "@/components/invocations/types";
import { MetricGroup } from "@/components/metrics/types";

import { ObservabilityTrafficFill } from "@/pages/functions/observability/types";
import type { FunctionContractKind } from "@/pages/functions/types";
import { HostsActivityFilter, HostsWorkloadFilter } from "@/pages/hosts/types";

import { Flow } from "@/module/types";

export const listSearchParamsSchema = z.object({
  q: z.string().optional().catch(undefined),
});

export type ListSearchParams = z.infer<typeof listSearchParamsSchema>;

const flowContractArrowFieldsSchema = z.array(
  z.object({ name: z.string().min(1), type: z.string().min(1), nullable: z.boolean() }),
);

const flowContractSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("arrow" satisfies FunctionContractKind),
    input: flowContractArrowFieldsSchema,
    output: flowContractArrowFieldsSchema,
  }),
  z.object({
    kind: z.literal("jsonSchema" satisfies FunctionContractKind),
    input: z.string(),
    output: z.string(),
  }),
]);

export type AlchemyFlowContract = z.infer<typeof flowContractSchema>;

export const alchemyLayoutSearchSchema = z.object({
  flow: z.enum(Flow).optional().catch(undefined),
  functionId: z.string().optional().catch(undefined),
  functionVersion: z.coerce.bigint().positive().optional().catch(undefined),
  functionName: z.string().optional().catch(undefined),
  functionDescription: z.string().optional().catch(undefined),
  runtime: z.string().optional().catch(undefined),
  contract: flowContractSchema.optional().catch(undefined),
  returnTo: z.string().optional().catch(undefined),
  returnLabel: z.string().optional().catch(undefined),
  invocationId: z.string().optional().catch(undefined),
  invocationAttempt: z.coerce.number().int().positive().optional().catch(undefined),
});

export type AlchemyLayoutSearch = z.infer<typeof alchemyLayoutSearchSchema>;

export type AlchemyFlowSeed = Omit<
  AlchemyLayoutSearch,
  "flow" | "invocationId" | "invocationAttempt"
>;

export const observabilitySearchSchema = z.object({
  timeframe: z.enum(InvocationsTimeframe).optional().catch(undefined),
  traffic: z.enum(ObservabilityTrafficFill).optional().catch(undefined),
  latencyGroup: z.enum(MetricGroup).optional().catch(undefined),
  host: z.string().min(1).optional().catch(undefined),
  invocationsBucket: z.coerce.bigint().positive().optional().catch(undefined),
  invocationsStatus: z.enum(InvocationStatus).optional().catch(undefined),
  invocationsGroup: z.enum(MetricGroup).optional().catch(undefined),
  invocationsFunction: z.string().min(1).optional().catch(undefined),
});

export type ObservabilitySearch = z.infer<typeof observabilitySearchSchema>;

export const functionsSearchSchema = listSearchParamsSchema;

export const functionParamsSchema = z.object({ id: z.string() });

export const functionSearchSchema = z.object({
  version: z.coerce.bigint().positive().optional().catch(undefined),
});

export type FunctionSearch = z.infer<typeof functionSearchSchema>;

export const sandboxesSearchSchema = listSearchParamsSchema;

export const sandboxParamsSchema = z.object({ id: z.string() });

export const hostParamsSchema = z.object({ id: z.string() });

export const hostsSearchSchema = z.object({
  timeframe: z.enum(InvocationsTimeframe).optional().catch(undefined),
  vcpuGroup: z.enum(MetricGroup).optional().catch(undefined),
  memoryGroup: z.enum(MetricGroup).optional().catch(undefined),
  workloadsGroup: z.enum(MetricGroup).optional().catch(undefined),
  allEvents: z.boolean().optional().catch(undefined),
});

export type HostsSearch = z.infer<typeof hostsSearchSchema>;

export const hostOverviewSearchSchema = z.object({
  timeframe: z.enum(InvocationsTimeframe).optional().catch(undefined),
  vcpuGroup: z.enum(MetricGroup).optional().catch(undefined),
  memoryGroup: z.enum(MetricGroup).optional().catch(undefined),
  slotsGroup: z.enum(MetricGroup).optional().catch(undefined),
  workload: z.enum(HostsWorkloadFilter).optional().catch(undefined),
});

export type HostOverviewSearch = z.infer<typeof hostOverviewSearchSchema>;

export const hostFunctionsSearchSchema = z.object({
  activity: z.enum(HostsActivityFilter).optional().catch(undefined),
});

export type HostFunctionsSearch = z.infer<typeof hostFunctionsSearchSchema>;

export const sandboxesOverviewSearchSchema = listSearchParamsSchema.extend({
  timeframe: z.enum(InvocationsTimeframe).optional().catch(undefined),
  runningGroup: z.enum(MetricGroup).optional().catch(undefined),
  vcpuGroup: z.enum(MetricGroup).optional().catch(undefined),
  memoryGroup: z.enum(MetricGroup).optional().catch(undefined),
  diskGroup: z.enum(MetricGroup).optional().catch(undefined),
});

export type SandboxesOverviewSearch = z.infer<typeof sandboxesOverviewSearchSchema>;

export const sandboxSearchSchema = z.object({
  timeframe: z.enum(InvocationsTimeframe).optional().catch(undefined),
});

export type SandboxSearch = z.infer<typeof sandboxSearchSchema>;

export const invocationsSearchSchema = z.object({
  timeframe: z.enum(InvocationsTimeframe).optional().catch(undefined),
  statuses: z.array(z.enum(InvocationStatus)).optional().catch(undefined),
});

export type InvocationsSearch = z.infer<typeof invocationsSearchSchema>;

export const eventsSearchSchema = listSearchParamsSchema.extend({
  timeframe: z.enum(InvocationsTimeframe).optional().catch(undefined),
  kinds: z.array(z.enum(EventKind)).optional().catch(undefined),
  functions: z.array(z.string().min(1)).optional().catch(undefined),
  hosts: z.array(z.string().min(1)).optional().catch(undefined),
  statuses: z.array(z.enum(InvocationStatus)).optional().catch(undefined),
});

export type EventsSearch = z.infer<typeof eventsSearchSchema>;

export const hostEventsSearchSchema = listSearchParamsSchema.extend({
  timeframe: z.enum(InvocationsTimeframe).optional().catch(undefined),
  kinds: z.array(z.enum(EventKind)).optional().catch(undefined),
  workload: z.enum(EventWorkloadFilter).optional().catch(undefined),
});

export type HostEventsSearch = z.infer<typeof hostEventsSearchSchema>;

export const functionWorkbenchSearchSchema = z.object({
  file: z.string().optional().catch(undefined),
});

export type FunctionWorkbenchSearch = z.infer<typeof functionWorkbenchSearchSchema>;

export const alchemyReturnSearchSchema = z.object({
  alchemyFunctionId: z.string().min(1),
  alchemyFunctionVersion: z.coerce.bigint().positive(),
});

export type AlchemyReturnSearch = z.infer<typeof alchemyReturnSearchSchema>;
