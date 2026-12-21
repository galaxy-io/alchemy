-- +goose Up

-- idle_timeout_ms stops a sandbox idle this long. 0 is never.
ALTER TABLE sandboxes ADD COLUMN idle_timeout_ms BIGINT NOT NULL DEFAULT 0;

-- +goose Down
ALTER TABLE sandboxes DROP COLUMN idle_timeout_ms;
