import type { FC } from "react";

import ChartGroupProvider from "@galaxy-io/dls/charts/ChartGroupProvider";
import Grid from "@galaxy-io/dls/layout/Grid";
import PageLayout from "@galaxy-io/dls/layout/PageLayout";

import { METRIC_CARD_COLUMNS } from "@/components/metrics/constants";
import NavHeading from "@/components/NavHeading";
import ScrollTakeover from "@/components/scroll/ScrollTakeover";

import ObservabilityHistoryWidget from "@/pages/functions/observability/components/history/ObservabilityHistoryWidget";
import ObservabilityInvocationsWidget from "@/pages/functions/observability/components/invocations/ObservabilityInvocationsWidget";
import ObservabilityLatencyWidget from "@/pages/functions/observability/components/latency/ObservabilityLatencyWidget";
import ObservabilityPageActions from "@/pages/functions/observability/components/ObservabilityPageActions";
import ObservabilityTrafficWidget from "@/pages/functions/observability/components/traffic/ObservabilityTrafficWidget";

import { AlchemyNavGroup, AlchemyNavItem } from "@/module/types";

const FunctionsOverviewPage: FC = () => (
  <PageLayout
    header={
      <NavHeading group={AlchemyNavGroup.FUNCTIONS} item={AlchemyNavItem.FUNCTIONS_OVERVIEW} />
    }
    actions={<ObservabilityPageActions />}
  >
    <ChartGroupProvider>
      <ScrollTakeover
        lead={
          <Grid columns={METRIC_CARD_COLUMNS} gap={12} padding={16}>
            <ObservabilityInvocationsWidget />
            <ObservabilityLatencyWidget />
            <ObservabilityTrafficWidget />
          </Grid>
        }
      >
        <ObservabilityHistoryWidget />
      </ScrollTakeover>
    </ChartGroupProvider>
  </PageLayout>
);

export default FunctionsOverviewPage;
