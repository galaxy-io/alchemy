import type { SandboxesOverviewSearch } from "@/module/schemas";

export type SandboxesOverviewGroupParam = keyof Pick<
  SandboxesOverviewSearch,
  "runningGroup" | "vcpuGroup" | "memoryGroup" | "diskGroup"
>;
