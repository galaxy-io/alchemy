-- +goose Up

CREATE TYPE sandbox_status AS ENUM ('starting', 'running', 'stopped', 'failed', 'lost');

CREATE TABLE sandboxes (
  id             UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      UUID           NOT NULL REFERENCES tenants (id),
  -- name is optional, and unique among a tenant's live sandboxes when set.
  name           TEXT           NOT NULL DEFAULT '',
  image          TEXT           NOT NULL,
  -- image_digest is what image resolved to on the first start.
  image_digest   TEXT           NOT NULL DEFAULT '',
  vcpus          INTEGER        NOT NULL,
  memory_mib     INTEGER        NOT NULL,
  disk_mib       INTEGER        NOT NULL,
  -- network is a functions.v1.Network.
  network        INTEGER        NOT NULL DEFAULT 1,
  -- env is a JSON object of strings.
  env            JSONB          NOT NULL DEFAULT '{}',
  status         sandbox_status NOT NULL DEFAULT 'starting',
  status_message TEXT           NOT NULL DEFAULT '',
  -- host holds the disk, and the microVM while the sandbox runs.
  host           TEXT           NOT NULL DEFAULT '',
  started_at     TIMESTAMPTZ,
  stopped_at     TIMESTAMPTZ,
  is_deleted     BOOLEAN        NOT NULL DEFAULT false,
  deleted_at     TIMESTAMPTZ,
  created_at     TIMESTAMPTZ    NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ    NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX sandboxes_tenant_name_key ON sandboxes (tenant_id, name) WHERE name <> '' AND NOT is_deleted;
CREATE INDEX sandboxes_tenant_created_idx ON sandboxes (tenant_id, created_at, id) WHERE NOT is_deleted;

-- +goose Down
DROP TABLE sandboxes;
DROP TYPE sandbox_status;
