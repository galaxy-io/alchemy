import type { LineChartPointDatum } from "@galaxy-io/dls/charts/LineChart";
import type { ChartSeriesStyle } from "@galaxy-io/dls/charts/types";

export enum MetricGroup {
  NONE = "NONE",
  HOST = "HOST",
  TYPE = "TYPE",
  STATUS = "STATUS",
  FUNCTION = "FUNCTION",
  START_KIND = "START_KIND",
}

export interface MetricSeries extends ChartSeriesStyle {
  key: string;
  points: LineChartPointDatum[];
}
