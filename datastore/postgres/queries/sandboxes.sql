-- name: CreateSandbox :one
INSERT INTO sandboxes (tenant_id, name, image, vcpus, memory_mib, disk_mib, network, env, idle_timeout_ms)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
RETURNING *;

-- name: GetSandbox :one
SELECT * FROM sandboxes WHERE tenant_id = $1 AND id = $2 AND NOT is_deleted;

-- name: IsSandboxDeleted :one
SELECT is_deleted FROM sandboxes WHERE tenant_id = $1 AND id = $2;

-- name: ListSandboxesDeletedSince :many
SELECT tenant_id, id FROM sandboxes WHERE is_deleted AND deleted_at >= $1;

-- name: ListSandboxes :many
SELECT * FROM sandboxes
WHERE tenant_id = $1 AND NOT is_deleted AND (sqlc.arg('search')::text = '' OR name ILIKE '%' || sqlc.arg('search') || '%')
  AND (sqlc.arg('host')::text = '' OR host = sqlc.arg('host'))
ORDER BY created_at, id
LIMIT sqlc.arg('row_limit') OFFSET sqlc.arg('row_offset');

-- name: CountSandboxes :one
SELECT count(*) FROM sandboxes
WHERE tenant_id = $1 AND NOT is_deleted AND (sqlc.arg('search')::text = '' OR name ILIKE '%' || sqlc.arg('search') || '%')
  AND (sqlc.arg('host')::text = '' OR host = sqlc.arg('host'));

-- name: ClaimSandboxStart :one
-- Moves a stopped or failed sandbox to starting, so one caller starts it.
UPDATE sandboxes
SET status = 'starting', status_message = '', updated_at = now()
WHERE tenant_id = $1 AND id = $2 AND NOT is_deleted AND status IN ('stopped', 'failed')
RETURNING *;

-- name: SetSandboxHost :exec
-- Records the host a start is about to ask, so a later start finds its copy.
UPDATE sandboxes
SET host = $2, updated_at = now()
WHERE id = $1 AND status = 'starting';

-- name: SetSandboxRunning :one
-- Skips a sandbox deleted while it started, so its start can undo itself.
UPDATE sandboxes
SET status = 'running', status_message = '', host = $2, image_digest = $3, started_at = now(), stopped_at = NULL, updated_at = now()
WHERE id = $1 AND NOT is_deleted AND status = 'starting'
RETURNING *;

-- name: SetSandboxFailed :one
-- Keeps the host a failed start reached, since the disk may be there.
UPDATE sandboxes
SET status = 'failed', status_message = $2, host = CASE WHEN sqlc.arg('host')::text = '' THEN host ELSE sqlc.arg('host') END, updated_at = now()
WHERE id = $1 AND status = 'starting'
RETURNING *;

-- name: SetSandboxStopped :one
-- Matches the run that was stopped, so a late stop leaves a restart alone.
UPDATE sandboxes
SET status = 'stopped', stopped_at = now(), updated_at = now()
WHERE id = $1 AND status = 'running' AND started_at IS NOT DISTINCT FROM sqlc.narg('started_at')
RETURNING *;

-- name: SetSandboxBackedUp :exec
-- A late report of an older backup changes nothing.
UPDATE sandboxes
SET backed_up_at = sqlc.arg('backed_up_at')
WHERE id = $1 AND tenant_id = $2 AND (backed_up_at IS NULL OR backed_up_at < sqlc.arg('backed_up_at'));

-- name: SetSandboxHostGone :one
-- Leaves a sandbox with a backup stopped on no host, so its next start restores it anywhere.
UPDATE sandboxes
SET status = CASE WHEN status = 'running' THEN 'stopped'::sandbox_status ELSE status END,
    stopped_at = CASE WHEN status = 'running' THEN now() ELSE stopped_at END,
    host = '', backed_up_at = sqlc.arg('backed_up_at'), updated_at = now()
WHERE id = $1 AND status = sqlc.arg('was')::sandbox_status AND host = sqlc.arg('host')
RETURNING *;

-- name: ReviveLostSandbox :one
-- A backup that lands after its host was given up on makes the sandbox startable again.
UPDATE sandboxes
SET status = 'stopped', status_message = '', host = '', stopped_at = COALESCE(stopped_at, now()), updated_at = now()
WHERE id = $1 AND tenant_id = $2 AND NOT is_deleted AND status = 'lost'
RETURNING *;

-- name: SetSandboxLost :execrows
UPDATE sandboxes
SET status = 'lost', status_message = $2, updated_at = now()
WHERE id = $1 AND status = sqlc.arg('was')::sandbox_status AND host = sqlc.arg('host');

-- name: DeleteSandbox :one
-- Returns the host, which a start may have set since the caller read it.
UPDATE sandboxes
SET is_deleted = true, deleted_at = now(), updated_at = now()
WHERE tenant_id = $1 AND id = $2 AND NOT is_deleted
RETURNING host;

-- name: ListPlacedSandboxes :many
-- Every live sandbox a host should hold or a server is starting.
SELECT * FROM sandboxes
WHERE NOT is_deleted AND status IN ('starting', 'running', 'stopped', 'failed');

-- name: CountRunningSandboxes :one
SELECT count(*) FROM sandboxes WHERE NOT is_deleted AND status IN ('starting', 'running');

-- name: InsertSandboxMetrics :exec
-- One sample per sandbox and moment, whichever server took it.
INSERT INTO sandbox_metrics (
  sandbox_id, tenant_id, sampled_at, cpu_usage,
  memory_used_bytes, memory_total_bytes, disk_used_bytes, disk_total_bytes,
  host, vcpus, memory_mib, disk_mib
)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
ON CONFLICT (sandbox_id, sampled_at) DO NOTHING;

-- name: DeleteSandboxMetricsBefore :exec
DELETE FROM sandbox_metrics WHERE sampled_at < $1;
