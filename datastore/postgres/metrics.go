package postgres

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	metricsv1 "github.com/galaxy-io/alchemy/api/metrics/v1"
)

// Metrics queries aggregate invocations or sandbox samples by metric and
// dimension. The SQL is assembled from vetted fragments only; every user
// value is a bound parameter.

// metricSource is the table a kind of metric is aggregated from.
type metricSource struct {
	table string
	// tenantColumn scopes rows to the caller, "" for cluster-wide rows.
	tenantColumn string
	// timeColumn places a row in the window and in a bucket.
	timeColumn string
	// columns are what the aggregates read.
	columns    string
	dimensions map[metricsv1.MetricDimension]string
}

var invocationSource = &metricSource{
	table:        "invocations",
	tenantColumn: "tenant_id",
	timeColumn:   "created_at",
	columns:      "acquire_us, run_us, total_us, input_bytes, output_bytes, status",
	dimensions: map[metricsv1.MetricDimension]string{
		metricsv1.MetricDimension_METRIC_DIMENSION_TENANT_ID:   "tenant_id",
		metricsv1.MetricDimension_METRIC_DIMENSION_FUNCTION_ID: "function_id",
		metricsv1.MetricDimension_METRIC_DIMENSION_STATUS:      "status",
		metricsv1.MetricDimension_METRIC_DIMENSION_START_KIND:  "start_kind",
		metricsv1.MetricDimension_METRIC_DIMENSION_HOST:        "host",
		metricsv1.MetricDimension_METRIC_DIMENSION_INSTANCE_ID: "instance_id",
	},
}

var sandboxSource = &metricSource{
	table:        "sandbox_metrics",
	tenantColumn: "tenant_id",
	timeColumn:   "sampled_at",
	columns:      "cpu_usage, memory_used_bytes, memory_total_bytes, disk_used_bytes, disk_total_bytes, sampled_at, vcpus, memory_mib, disk_mib",
	dimensions: map[metricsv1.MetricDimension]string{
		metricsv1.MetricDimension_METRIC_DIMENSION_TENANT_ID:  "tenant_id",
		metricsv1.MetricDimension_METRIC_DIMENSION_SANDBOX_ID: "sandbox_id",
		metricsv1.MetricDimension_METRIC_DIMENSION_HOST:       "host",
	},
}

var hostSource = &metricSource{
	table:      "host_metrics",
	timeColumn: "sampled_at",
	columns:    "sampled_at, started_at, vcpus, vcpus_busy, memory_mib, memory_mib_busy, slots, function_slots, sandbox_slots, rootfs_cache_bytes, sandbox_vcpus, sandbox_memory_mib",
	dimensions: map[metricsv1.MetricDimension]string{
		metricsv1.MetricDimension_METRIC_DIMENSION_HOST: "host",
	},
}

// gauge is the mean over a bucket of an expression's total across the hosts
// sampled at each moment.
func gauge(col string) string {
	return fmt.Sprintf("sum(%s)::float8 / nullif(count(DISTINCT sampled_at), 0)", col)
}

// SandboxSampleInterval is how often every running sandbox is sampled.
const SandboxSampleInterval = 30 * time.Second

// samples stands for how many sample moments a bucket or window spans.
const samples = "@samples"

// sandboxGauge is gauge for sandboxes, where a moment with none has no rows.
func sandboxGauge(col string) string {
	return fmt.Sprintf("sum(%s)::float8 / nullif(%s, 0)", col, samples)
}

// sampleCount is how many sandbox sample moments lie in [from, to).
func sampleCount(from, to string) string {
	every := int(SandboxSampleInterval / time.Second)
	return fmt.Sprintf("(ceil(extract(epoch FROM %s) / %d) - ceil(extract(epoch FROM %s) / %d))", to, every, from, every)
}

// withSamples fills in the sample count of the gauges that divide by it.
func withSamples(exprs []string, count func() string) []string {
	var filled string
	for i, e := range exprs {
		if !strings.Contains(e, samples) {
			continue
		}
		if filled == "" {
			filled = count()
		}
		exprs[i] = strings.ReplaceAll(e, samples, filled)
	}
	return exprs
}

// totalPercentile is a percentile of the total duration, in milliseconds.
func totalPercentile(p float64) string {
	return fmt.Sprintf("percentile_cont(%g) WITHIN GROUP (ORDER BY nullif(total_us, 0)) / 1000", p)
}

var metricSources = map[metricsv1.Metric]*metricSource{
	metricsv1.Metric_METRIC_INVOCATION_COUNT:              invocationSource,
	metricsv1.Metric_METRIC_INVOCATION_ACQUIRE_DURATION:   invocationSource,
	metricsv1.Metric_METRIC_INVOCATION_RUN_DURATION:       invocationSource,
	metricsv1.Metric_METRIC_INVOCATION_TOTAL_DURATION:     invocationSource,
	metricsv1.Metric_METRIC_INVOCATION_INPUT_BYTES:        invocationSource,
	metricsv1.Metric_METRIC_INVOCATION_OUTPUT_BYTES:       invocationSource,
	metricsv1.Metric_METRIC_SANDBOX_CPU_USAGE:             sandboxSource,
	metricsv1.Metric_METRIC_SANDBOX_MEMORY_USED_BYTES:     sandboxSource,
	metricsv1.Metric_METRIC_SANDBOX_MEMORY_TOTAL_BYTES:    sandboxSource,
	metricsv1.Metric_METRIC_SANDBOX_DISK_USED_BYTES:       sandboxSource,
	metricsv1.Metric_METRIC_SANDBOX_DISK_TOTAL_BYTES:      sandboxSource,
	metricsv1.Metric_METRIC_HOST_VCPUS:                    hostSource,
	metricsv1.Metric_METRIC_HOST_VCPUS_BUSY:               hostSource,
	metricsv1.Metric_METRIC_HOST_MEMORY_MIB:               hostSource,
	metricsv1.Metric_METRIC_HOST_MEMORY_MIB_BUSY:          hostSource,
	metricsv1.Metric_METRIC_HOST_SLOTS:                    hostSource,
	metricsv1.Metric_METRIC_HOST_FUNCTION_SLOTS:           hostSource,
	metricsv1.Metric_METRIC_HOST_SANDBOX_SLOTS:            hostSource,
	metricsv1.Metric_METRIC_HOST_ROOTFS_CACHE_BYTES:       hostSource,
	metricsv1.Metric_METRIC_HOST_SAMPLES:                  hostSource,
	metricsv1.Metric_METRIC_HOST_STARTS:                   hostSource,
	metricsv1.Metric_METRIC_HOST_FUNCTION_VCPUS:           hostSource,
	metricsv1.Metric_METRIC_HOST_SANDBOX_VCPUS:            hostSource,
	metricsv1.Metric_METRIC_HOST_FUNCTION_MEMORY_MIB:      hostSource,
	metricsv1.Metric_METRIC_HOST_SANDBOX_MEMORY_MIB:       hostSource,
	metricsv1.Metric_METRIC_INVOCATION_TOTAL_DURATION_P50: invocationSource,
	metricsv1.Metric_METRIC_INVOCATION_TOTAL_DURATION_P95: invocationSource,
	metricsv1.Metric_METRIC_INVOCATION_SUCCESS_RATE:       invocationSource,
	metricsv1.Metric_METRIC_SANDBOX_COUNT:                 sandboxSource,
	metricsv1.Metric_METRIC_SANDBOX_VCPUS:                 sandboxSource,
	metricsv1.Metric_METRIC_SANDBOX_MEMORY_MIB:            sandboxSource,
	metricsv1.Metric_METRIC_SANDBOX_DISK_MIB:              sandboxSource,
}

// metricExprs maps each metric onto its aggregate. Durations average the
// phases that happened: nullif routes zero (phase never ran) through avg()'s
// NULL-ignoring path.
var metricExprs = map[metricsv1.Metric]string{
	metricsv1.Metric_METRIC_INVOCATION_COUNT:              "count(*)",
	metricsv1.Metric_METRIC_INVOCATION_ACQUIRE_DURATION:   "avg(nullif(acquire_us, 0)) / 1000",
	metricsv1.Metric_METRIC_INVOCATION_RUN_DURATION:       "avg(nullif(run_us, 0)) / 1000",
	metricsv1.Metric_METRIC_INVOCATION_TOTAL_DURATION:     "avg(nullif(total_us, 0)) / 1000",
	metricsv1.Metric_METRIC_INVOCATION_INPUT_BYTES:        "sum(input_bytes)",
	metricsv1.Metric_METRIC_INVOCATION_OUTPUT_BYTES:       "sum(output_bytes)",
	metricsv1.Metric_METRIC_SANDBOX_CPU_USAGE:             "avg(cpu_usage)",
	metricsv1.Metric_METRIC_SANDBOX_MEMORY_USED_BYTES:     "avg(memory_used_bytes)",
	metricsv1.Metric_METRIC_SANDBOX_MEMORY_TOTAL_BYTES:    "max(memory_total_bytes)",
	metricsv1.Metric_METRIC_SANDBOX_DISK_USED_BYTES:       "avg(disk_used_bytes)",
	metricsv1.Metric_METRIC_SANDBOX_DISK_TOTAL_BYTES:      "max(disk_total_bytes)",
	metricsv1.Metric_METRIC_HOST_VCPUS:                    gauge("vcpus"),
	metricsv1.Metric_METRIC_HOST_VCPUS_BUSY:               gauge("vcpus_busy"),
	metricsv1.Metric_METRIC_HOST_MEMORY_MIB:               gauge("memory_mib"),
	metricsv1.Metric_METRIC_HOST_MEMORY_MIB_BUSY:          gauge("memory_mib_busy"),
	metricsv1.Metric_METRIC_HOST_SLOTS:                    gauge("slots"),
	metricsv1.Metric_METRIC_HOST_FUNCTION_SLOTS:           gauge("function_slots"),
	metricsv1.Metric_METRIC_HOST_SANDBOX_SLOTS:            gauge("sandbox_slots"),
	metricsv1.Metric_METRIC_HOST_ROOTFS_CACHE_BYTES:       gauge("rootfs_cache_bytes"),
	metricsv1.Metric_METRIC_HOST_SAMPLES:                  "count(*)",
	metricsv1.Metric_METRIC_HOST_STARTS:                   "count(DISTINCT started_at)",
	metricsv1.Metric_METRIC_HOST_FUNCTION_VCPUS:           gauge("vcpus_busy - sandbox_vcpus"),
	metricsv1.Metric_METRIC_HOST_SANDBOX_VCPUS:            gauge("sandbox_vcpus"),
	metricsv1.Metric_METRIC_HOST_FUNCTION_MEMORY_MIB:      gauge("memory_mib_busy - sandbox_memory_mib"),
	metricsv1.Metric_METRIC_HOST_SANDBOX_MEMORY_MIB:       gauge("sandbox_memory_mib"),
	metricsv1.Metric_METRIC_INVOCATION_TOTAL_DURATION_P50: totalPercentile(0.5),
	metricsv1.Metric_METRIC_INVOCATION_TOTAL_DURATION_P95: totalPercentile(0.95),
	metricsv1.Metric_METRIC_INVOCATION_SUCCESS_RATE:       "avg(CASE WHEN status = 'succeeded' THEN 1 ELSE 0 END)::float8",
	metricsv1.Metric_METRIC_SANDBOX_COUNT:                 sandboxGauge("1"),
	metricsv1.Metric_METRIC_SANDBOX_VCPUS:                 sandboxGauge("vcpus"),
	metricsv1.Metric_METRIC_SANDBOX_MEMORY_MIB:            sandboxGauge("memory_mib"),
	metricsv1.Metric_METRIC_SANDBOX_DISK_MIB:              sandboxGauge("disk_mib"),
}

var granularityUnits = map[metricsv1.MetricGranularity]string{
	metricsv1.MetricGranularity_METRIC_GRANULARITY_MINUTE: "minute",
	metricsv1.MetricGranularity_METRIC_GRANULARITY_HOUR:   "hour",
	metricsv1.MetricGranularity_METRIC_GRANULARITY_DAY:    "day",
}

// MetricsQuery is the window and shape shared by both query kinds.
type MetricsQuery struct {
	Tenant  string
	Metrics []metricsv1.Metric
	Since   time.Time
	Until   time.Time
	GroupBy metricsv1.MetricDimension
	Filters []*metricsv1.MetricFilter
}

// TimeseriesQuery adds bucketing to a MetricsQuery.
type TimeseriesQuery struct {
	MetricsQuery
	Granularity     metricsv1.MetricGranularity
	TZOffsetMinutes int32
}

type queryBuilder struct {
	args []any
}

func (b *queryBuilder) arg(v any) string {
	b.args = append(b.args, v)
	return fmt.Sprintf("$%d", len(b.args))
}

// metricList returns each metric's aggregate and the one source they share.
func metricList(ms []metricsv1.Metric) ([]string, *metricSource, error) {
	if len(ms) == 0 {
		return nil, nil, fmt.Errorf("metrics: at least one metric is required")
	}
	exprs := make([]string, len(ms))
	var src *metricSource
	for i, m := range ms {
		expr, ok := metricExprs[m]
		if !ok {
			return nil, nil, fmt.Errorf("metrics: unsupported metric %s", m)
		}
		if src != nil && metricSources[m] != src {
			return nil, nil, fmt.Errorf("metrics: metrics of different kinds cannot share a query")
		}
		src = metricSources[m]
		exprs[i] = expr
	}
	return exprs, src, nil
}

// where scopes by tenant and window and applies dimension filters. Enum
// columns are compared as text so wire tokens match without a cast.
func (b *queryBuilder) where(q MetricsQuery, src *metricSource) string {
	var s strings.Builder
	fmt.Fprintf(&s, "WHERE %s >= %s AND %s < %s", src.timeColumn, b.arg(q.Since), src.timeColumn, b.arg(q.Until))
	if src.tenantColumn != "" {
		fmt.Fprintf(&s, " AND %s = %s", src.tenantColumn, b.arg(q.Tenant))
	}
	for _, f := range q.Filters {
		col, ok := src.dimensions[f.GetDimension()]
		if !ok || len(f.GetValues()) == 0 {
			continue
		}
		fmt.Fprintf(&s, " AND %s::text = ANY(%s::text[])", col, b.arg(f.GetValues()))
	}
	return s.String()
}

// keyExpr is the group key. A nullable dimension (start_kind before the
// instance is acquired) groups under ” rather than failing the scan.
func keyExpr(dim metricsv1.MetricDimension, src *metricSource) (expr string, grouped bool) {
	col, ok := src.dimensions[dim]
	if !ok {
		return "''", false
	}
	return fmt.Sprintf("coalesce(%s::text, '')", col), true
}

// groupKeys returns the series the caller asked for explicitly: when a
// filter covers the group-by dimension, its values fix which series exist
// and their order, so an empty one still comes back zero-filled.
func groupKeys(q MetricsQuery) []string {
	for _, f := range q.Filters {
		if f.GetDimension() == q.GroupBy && len(f.GetValues()) > 0 {
			return f.GetValues()
		}
	}
	return nil
}

// QueryAggregate returns one row per group over the window.
func (s *Store) QueryAggregate(ctx context.Context, q MetricsQuery) ([]*metricsv1.AggregateRow, error) {
	exprs, src, err := metricList(q.Metrics)
	if err != nil {
		return nil, err
	}
	b := &queryBuilder{}
	where := b.where(q, src)
	exprs = withSamples(exprs, func() string {
		return sampleCount(b.arg(q.Since)+"::timestamptz", fmt.Sprintf("least(%s::timestamptz, now())", b.arg(q.Until)))
	})
	key, grouped := keyExpr(q.GroupBy, src)
	sql := fmt.Sprintf("SELECT %s AS key, %s FROM %s %s", key, strings.Join(exprs, ", "), src.table, where)
	if grouped {
		sql += " GROUP BY key ORDER BY key"
	}

	rows, err := s.pool.Query(ctx, sql, b.args...)
	if err != nil {
		return nil, fmt.Errorf("metrics: aggregate: %w", err)
	}
	defer rows.Close()

	var out []*metricsv1.AggregateRow
	for rows.Next() {
		var row metricsv1.AggregateRow
		values := make([]*float64, len(exprs))
		if err := rows.Scan(scanTargets(&row.Key, values)...); err != nil {
			return nil, fmt.Errorf("metrics: scan aggregate: %w", err)
		}
		row.Values = valuesOrZero(values)
		out = append(out, &row)
	}
	return out, rows.Err()
}

// QueryTimeseries returns one dense, zero-filled, ascending series per
// group, bucketed at q.Granularity over [Since, Until).
func (s *Store) QueryTimeseries(ctx context.Context, q TimeseriesQuery) ([]*metricsv1.Timeseries, error) {
	exprs, src, err := metricList(q.Metrics)
	if err != nil {
		return nil, err
	}
	unit, ok := granularityUnits[q.Granularity]
	if !ok {
		return nil, fmt.Errorf("metrics: granularity is required")
	}
	b := &queryBuilder{}
	where := b.where(q.MetricsQuery, src)
	key, grouped := keyExpr(q.GroupBy, src)

	// Buckets are computed in the viewer's offset so DAY lines up with their
	// calendar day; `to` backs off a microsecond so an exclusive end that
	// lands on a boundary does not add a bucket.
	tz := fmt.Sprintf("(%s * interval '1 minute')", b.arg(q.TZOffsetMinutes))
	bucketExpr := fmt.Sprintf("date_trunc('%s', %s + %s) - %s", unit, src.timeColumn, tz, tz)
	bucketFrom := fmt.Sprintf("date_trunc('%s', %s::timestamptz + %s) - %s", unit, b.arg(q.Since), tz, tz)
	bucketTo := fmt.Sprintf("date_trunc('%s', (%s::timestamptz - interval '1 microsecond') + %s) - %s", unit, b.arg(q.Until), tz, tz)

	exprs = withSamples(exprs, func() string {
		from := fmt.Sprintf("greatest(bucket, %s::timestamptz)", b.arg(q.Since))
		to := fmt.Sprintf("least(bucket + interval '1 %s', %s::timestamptz, now())", unit, b.arg(q.Until))
		return sampleCount(from, to)
	})
	aggSelect := make([]string, len(exprs))
	aggCols := make([]string, len(exprs))
	for i, e := range exprs {
		aggSelect[i] = fmt.Sprintf("%s AS m%d", e, i)
		aggCols[i] = fmt.Sprintf("agg.m%d", i)
	}

	groupsSQL := "SELECT key, row_number() OVER (ORDER BY key) AS ord FROM (SELECT DISTINCT key FROM filtered"
	if !grouped {
		groupsSQL += " UNION SELECT ''"
	}
	groupsSQL += ") d"
	if keys := groupKeys(q.MetricsQuery); len(keys) > 0 {
		groupsSQL = fmt.Sprintf("SELECT key, ord FROM unnest(%s::text[]) WITH ORDINALITY AS g(key, ord)", b.arg(keys))
	}

	sql := fmt.Sprintf(`
WITH filtered AS (
  SELECT %s AS key, %s AS bucket, %s
  FROM %s %s
),
buckets AS (SELECT generate_series(%s, %s, interval '1 %s') AS bucket),
groups AS (%s),
spine AS (SELECT buckets.bucket, groups.key, groups.ord FROM buckets CROSS JOIN groups),
agg AS (SELECT key, bucket, %s FROM filtered GROUP BY key, bucket)
SELECT spine.key, spine.bucket, %s
FROM spine LEFT JOIN agg ON agg.key = spine.key AND agg.bucket = spine.bucket
ORDER BY spine.ord, spine.bucket`,
		key, bucketExpr, src.columns, src.table, where, bucketFrom, bucketTo, unit, groupsSQL,
		strings.Join(aggSelect, ", "), strings.Join(aggCols, ", "))

	rows, err := s.pool.Query(ctx, sql, b.args...)
	if err != nil {
		return nil, fmt.Errorf("metrics: timeseries: %w", err)
	}
	defer rows.Close()
	return scanTimeseries(rows, len(exprs))
}

func scanTimeseries(rows pgx.Rows, numMetrics int) ([]*metricsv1.Timeseries, error) {
	byKey := map[string]*metricsv1.Timeseries{}
	var out []*metricsv1.Timeseries
	for rows.Next() {
		var key string
		var bucket time.Time
		values := make([]*float64, numMetrics)
		if err := rows.Scan(append([]any{&key, &bucket}, scanTargets(nil, values)[1:]...)...); err != nil {
			return nil, fmt.Errorf("metrics: scan timeseries: %w", err)
		}
		ts, ok := byKey[key]
		if !ok {
			ts = &metricsv1.Timeseries{Key: key}
			byKey[key] = ts
			out = append(out, ts)
		}
		ts.Points = append(ts.Points, &metricsv1.TimeseriesPoint{
			BucketStartMs: bucket.UnixMilli(),
			Values:        valuesOrZero(values),
		})
	}
	return out, rows.Err()
}

// scanTargets returns Scan destinations: the key, then one nullable target
// per metric (avg() over an empty group is NULL).
func scanTargets(key *string, values []*float64) []any {
	targets := make([]any, 0, len(values)+1)
	targets = append(targets, key)
	for i := range values {
		targets = append(targets, &values[i])
	}
	return targets
}

func valuesOrZero(nullable []*float64) []float64 {
	out := make([]float64, len(nullable))
	for i, v := range nullable {
		if v != nil {
			out[i] = *v
		}
	}
	return out
}
