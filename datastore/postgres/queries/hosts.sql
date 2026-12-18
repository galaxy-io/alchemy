-- name: InsertHostMetrics :exec
-- One sample per host and moment, whichever server took it.
INSERT INTO host_metrics (
  host, sampled_at, started_at, vcpus, vcpus_busy, memory_mib, memory_mib_busy,
  slots, function_slots, sandbox_slots, rootfs_cache_bytes, sandbox_vcpus, sandbox_memory_mib
)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
ON CONFLICT (host, sampled_at) DO NOTHING;

-- name: DeleteHostMetricsBefore :exec
DELETE FROM host_metrics WHERE sampled_at < $1;

-- name: ListImageReferences :many
-- What a tenant calls the images behind these digests, and what runs them.
SELECT v.image_digest AS digest, (v.spec->>'image')::text AS image, f.name AS used_by, v.artifact_id AS used_id, false AS is_sandbox
FROM function_versions v
JOIN functions f ON f.id = v.function_id AND NOT f.is_deleted
WHERE v.tenant_id = sqlc.arg('tenant_id') AND v.image_digest = ANY(sqlc.arg('digests')::text[])
UNION ALL
SELECT s.image_digest, s.image, s.name, s.id::text, true
FROM sandboxes s
WHERE s.tenant_id = sqlc.arg('tenant_id') AND NOT s.is_deleted AND s.image_digest = ANY(sqlc.arg('digests')::text[])
ORDER BY used_by, used_id;
