import { useMemo } from "react";

import type { Instance } from "@/gen/functions/v1/host_pb";

import { INVOCATIONS_MINUTE_MS } from "@/components/invocations/constants";

import type { HostsInstanceRow } from "@/pages/hosts/types";

import { createInstanceMetricsInput, useQueryAggregateQuery } from "@/api/queries/metrics";

export const useHostInstanceRows = (
  hostname: string,
  instances: Instance[],
): HostsInstanceRow[] => {
  const oldestMs = instances.reduce(
    (oldest, instance) => Math.min(oldest, Number(instance.startedAt)),
    Number.POSITIVE_INFINITY,
  );
  const sinceMs = Number.isFinite(oldestMs)
    ? BigInt(oldestMs - (oldestMs % INVOCATIONS_MINUTE_MS))
    : 0n;
  const { data } = useQueryAggregateQuery({
    input: createInstanceMetricsInput(hostname, sinceMs),
    options: { enabled: instances.length > 0 },
  });

  return useMemo(() => {
    const valuesById = new Map((data?.rows ?? []).map((row) => [row.key, row.values]));
    return instances.map((instance) => {
      const [invocations = 0, p50Ms] = valuesById.get(instance.id) ?? [];
      return { instance, invocations, p50Ms: invocations ? p50Ms : undefined };
    });
  }, [data, instances]);
};
