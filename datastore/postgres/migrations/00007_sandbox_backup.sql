-- +goose Up

-- backed_up_at is when a host last copied the disk to the artifacts bucket.
ALTER TABLE sandboxes ADD COLUMN backed_up_at TIMESTAMPTZ;

-- +goose Down
ALTER TABLE sandboxes DROP COLUMN backed_up_at;
