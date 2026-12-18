import type { FC } from "react";

import Button, { ButtonVariant } from "@galaxy-io/dls/buttons/Button";
import { ToastVariant } from "@galaxy-io/dls/toast/Toast";
import { useToast } from "@galaxy-io/dls/toast/useToast";

import { EVENTS_EXPORT_FILENAME } from "@/components/events/constants";
import { createEventsCsv } from "@/components/events/utils";

import { useExportEventsMutation } from "@/api/queries/events";

import { downloadText } from "@/utils/download";
import { getErrorMessage } from "@/utils/errors";
import { formatCount } from "@/utils/format";

interface EventsExportButtonProps {
  input: Parameters<ReturnType<typeof useExportEventsMutation>["mutate"]>[0];
}

const EventsExportButton: FC<EventsExportButtonProps> = ({ input }) => {
  const { toast } = useToast();
  const { mutate, isPending } = useExportEventsMutation({
    onSuccess: ({ events, isTruncated }) => {
      downloadText(EVENTS_EXPORT_FILENAME, createEventsCsv(events), "text/csv");
      if (isTruncated) {
        toast({
          header: "Events exported",
          description: `Only the latest ${formatCount(events.length)} are in the file. Narrow the filters to export the rest`,
          variant: ToastVariant.WARNING,
        });
      }
    },
    onError: (error) => {
      toast({
        header: "Export failed",
        description: getErrorMessage(error, "Failed to export events"),
        variant: ToastVariant.ERROR,
      });
    },
  });

  return (
    <Button
      label="Export"
      variant={ButtonVariant.SECONDARY}
      isLoading={isPending}
      onClick={() => mutate(input)}
    />
  );
};

export default EventsExportButton;
