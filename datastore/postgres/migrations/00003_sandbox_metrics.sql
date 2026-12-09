-- +goose Up

-- sandbox_metrics is what a running sandbox used, sampled on an interval.
CREATE TABLE sandbox_metrics (
  sandbox_id         UUID             NOT NULL REFERENCES sandboxes (id) ON DELETE CASCADE,
  tenant_id          UUID             NOT NULL REFERENCES tenants (id),
  sampled_at         TIMESTAMPTZ      NOT NULL,
  -- cpu_usage is the share of every vCPU that was busy, from 0 to 1.
  cpu_usage          DOUBLE PRECISION NOT NULL,
  memory_used_bytes  BIGINT           NOT NULL,
  memory_total_bytes BIGINT           NOT NULL,
  disk_used_bytes    BIGINT           NOT NULL,
  disk_total_bytes   BIGINT           NOT NULL,
  PRIMARY KEY (sandbox_id, sampled_at)
);

CREATE INDEX sandbox_metrics_sampled_at ON sandbox_metrics (sampled_at);

-- +goose Down

DROP TABLE sandbox_metrics;
