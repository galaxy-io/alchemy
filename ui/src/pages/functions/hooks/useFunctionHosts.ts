import { useMemo } from "react";

import type { Function as AlchemyFunction } from "@/gen/functions/v1/functions_pb";
import type { Host } from "@/gen/functions/v1/host_pb";

import { useListInstancesQuery } from "@/api/queries/instances";

export const useFunctionHosts = () => {
  const { data } = useListInstancesQuery();

  return useMemo(() => {
    const hostsById = new Map<AlchemyFunction["id"], Host["hostname"][]>();
    for (const { functionId, host } of data?.instances ?? []) {
      const hosts = hostsById.get(functionId) ?? [];
      if (!hosts.includes(host)) hostsById.set(functionId, [...hosts, host].sort());
    }
    return hostsById;
  }, [data]);
};
