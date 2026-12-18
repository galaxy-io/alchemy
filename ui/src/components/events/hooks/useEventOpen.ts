import { type Event, EventKind } from "@/gen/functions/v1/events_pb";

import { useAlchemyNavigate, useAlchemySearchUpdate } from "@/module/hooks";
import { AlchemyPath } from "@/module/paths";
import type { AlchemyLayoutSearch } from "@/module/schemas";

export const useEventOpen = () => {
  const navigate = useAlchemyNavigate();
  const updateSearch = useAlchemySearchUpdate<AlchemyLayoutSearch>();

  return (event: Event) => {
    if (event.kind === EventKind.INVOCATION) {
      void updateSearch((prev) => ({
        ...prev,
        flow: undefined,
        invocationId: event.id,
        invocationAttempt: undefined,
      }));
      return;
    }
    if (event.functionId) {
      void navigate({ to: AlchemyPath.FUNCTION, params: { id: event.functionId } });
      return;
    }
    if (event.sandboxId) {
      void navigate({ to: AlchemyPath.SANDBOX, params: { id: event.sandboxId } });
      return;
    }
    if (event.host) {
      void navigate({ to: AlchemyPath.HOST, params: { id: event.host } });
    }
  };
};
