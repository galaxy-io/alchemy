-- +goose Up

-- host_metrics is what a live host reported, sampled on an interval. Hosts
-- belong to the cluster, as ListHosts does, so there is no tenant.
CREATE TABLE host_metrics (
  host               TEXT        NOT NULL,
  sampled_at         TIMESTAMPTZ NOT NULL,
  started_at         TIMESTAMPTZ NOT NULL,
  vcpus              BIGINT      NOT NULL,
  vcpus_busy         BIGINT      NOT NULL,
  memory_mib         BIGINT      NOT NULL,
  memory_mib_busy    BIGINT      NOT NULL,
  slots              INTEGER     NOT NULL,
  function_slots     INTEGER     NOT NULL,
  sandbox_slots      INTEGER     NOT NULL,
  rootfs_cache_bytes BIGINT      NOT NULL,
  -- Of the busy vCPUs and memory, what sandboxes hold.
  sandbox_vcpus      BIGINT      NOT NULL,
  sandbox_memory_mib BIGINT      NOT NULL,
  PRIMARY KEY (host, sampled_at)
);

CREATE INDEX host_metrics_sampled_at ON host_metrics (sampled_at);

-- Where a sandbox ran and what it held, so samples add up across sandboxes.
ALTER TABLE sandbox_metrics
  ADD COLUMN host       TEXT    NOT NULL DEFAULT '',
  ADD COLUMN vcpus      INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN memory_mib INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN disk_mib   INTEGER NOT NULL DEFAULT 0;

-- +goose Down

ALTER TABLE sandbox_metrics
  DROP COLUMN host,
  DROP COLUMN vcpus,
  DROP COLUMN memory_mib,
  DROP COLUMN disk_mib;
DROP TABLE host_metrics;
