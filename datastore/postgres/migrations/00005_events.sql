-- +goose Up

-- events is what happened to functions, sandboxes and hosts. Invocations
-- are events too, and stay in their own table.
CREATE TABLE events (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  -- tenant_id is null for a host's own events, which every tenant sees.
  tenant_id   UUID        REFERENCES tenants (id),
  -- kind is a functions.v1.EventKind.
  kind        INTEGER     NOT NULL,
  host        TEXT        NOT NULL DEFAULT '',
  function_id UUID        REFERENCES functions (id) ON DELETE CASCADE,
  version     BIGINT      NOT NULL DEFAULT 0,
  sandbox_id  UUID        REFERENCES sandboxes (id) ON DELETE CASCADE,
  start_kind  start_kind,
  duration_us BIGINT      NOT NULL DEFAULT 0,
  detail      TEXT        NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX events_created_idx ON events (created_at DESC, id DESC);

-- +goose Down

DROP TABLE events;
