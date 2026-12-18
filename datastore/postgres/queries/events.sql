-- name: InsertEvent :exec
INSERT INTO events (tenant_id, kind, host, function_id, version, sandbox_id, start_kind, duration_us, detail, created_at)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10);

-- name: DeleteEventsBefore :exec
DELETE FROM events WHERE created_at < $1;

-- name: ListEvents :many
-- Stored events and invocations in one order. Each side stops at the last
-- row the page could need. has_invocations is whether kinds covers them.
WITH stored AS (
  SELECT e.id, e.kind, e.created_at, e.host, COALESCE(e.function_id::text, '')::text AS function_id, e.version,
         COALESCE(e.sandbox_id::text, '')::text AS sandbox_id, COALESCE(split_part(f.name, '__deleted__', 1), NULLIF(s.name, ''), left(s.id::text, 8), '')::text AS workload,
         ''::text AS status, COALESCE(e.start_kind::text, '')::text AS start_kind, e.duration_us, e.detail,
         COALESCE(e.tenant_id::text, '')::text AS tenant_id
  FROM events e
  LEFT JOIN functions f ON f.id = e.function_id
  LEFT JOIN sandboxes s ON s.id = e.sandbox_id
  WHERE (e.tenant_id = sqlc.arg('tenant_id') OR e.tenant_id IS NULL)
    AND cardinality(sqlc.arg('statuses')::text[]) = 0
    AND (cardinality(sqlc.arg('kinds')::integer[]) = 0 OR e.kind = ANY(sqlc.arg('kinds')::integer[]))
    AND (cardinality(sqlc.arg('hosts')::text[]) = 0 OR e.host = ANY(sqlc.arg('hosts')::text[]))
    AND (cardinality(sqlc.arg('function_ids')::uuid[]) = 0 OR e.function_id = ANY(sqlc.arg('function_ids')::uuid[]))
    AND (sqlc.narg('since')::timestamptz IS NULL OR e.created_at >= sqlc.narg('since'))
    AND (sqlc.arg('search')::text = '' OR starts_with(e.id::text, lower(sqlc.arg('search')))
      OR strpos(lower(concat_ws(' ', f.name, s.name, e.host, e.detail)), lower(sqlc.arg('search'))) > 0)
  ORDER BY e.created_at DESC, e.id DESC
  LIMIT sqlc.arg('row_limit')::integer + sqlc.arg('row_offset')::integer
), invoked AS (
  SELECT i.id, sqlc.arg('invocation_kind')::integer AS kind, i.created_at, i.host, i.function_id::text AS function_id, i.version,
         ''::text AS sandbox_id, split_part(f.name, '__deleted__', 1) AS workload,
         i.status::text AS status, COALESCE(i.start_kind::text, '')::text AS start_kind, i.total_us AS duration_us,
         COALESCE(i.error->>'message', i.platform_error)::text AS detail, i.tenant_id::text AS tenant_id
  FROM invocations i
  JOIN functions f ON f.id = i.function_id
  WHERE i.tenant_id = sqlc.arg('tenant_id') AND sqlc.arg('has_invocations')::boolean
    AND (cardinality(sqlc.arg('statuses')::text[]) = 0 OR i.status::text = ANY(sqlc.arg('statuses')::text[]))
    AND (cardinality(sqlc.arg('hosts')::text[]) = 0 OR i.host = ANY(sqlc.arg('hosts')::text[]))
    AND (cardinality(sqlc.arg('function_ids')::uuid[]) = 0 OR i.function_id = ANY(sqlc.arg('function_ids')::uuid[]))
    AND (sqlc.narg('since')::timestamptz IS NULL OR i.created_at >= sqlc.narg('since'))
    AND (sqlc.arg('search')::text = '' OR starts_with(i.id::text, lower(sqlc.arg('search')))
      OR strpos(lower(concat_ws(' ', f.name, i.host, i.error->>'message', i.platform_error)), lower(sqlc.arg('search'))) > 0)
  ORDER BY i.created_at DESC, i.id DESC
  LIMIT sqlc.arg('row_limit')::integer + sqlc.arg('row_offset')::integer
)
SELECT * FROM stored
UNION ALL
SELECT * FROM invoked
ORDER BY created_at DESC, id DESC
LIMIT sqlc.arg('row_limit')::integer OFFSET sqlc.arg('row_offset')::integer;

-- name: CountEvents :one
SELECT ((
  SELECT count(*)
  FROM events e
  LEFT JOIN functions f ON f.id = e.function_id
  LEFT JOIN sandboxes s ON s.id = e.sandbox_id
  WHERE (e.tenant_id = sqlc.arg('tenant_id') OR e.tenant_id IS NULL)
    AND cardinality(sqlc.arg('statuses')::text[]) = 0
    AND (cardinality(sqlc.arg('kinds')::integer[]) = 0 OR e.kind = ANY(sqlc.arg('kinds')::integer[]))
    AND (cardinality(sqlc.arg('hosts')::text[]) = 0 OR e.host = ANY(sqlc.arg('hosts')::text[]))
    AND (cardinality(sqlc.arg('function_ids')::uuid[]) = 0 OR e.function_id = ANY(sqlc.arg('function_ids')::uuid[]))
    AND (sqlc.narg('since')::timestamptz IS NULL OR e.created_at >= sqlc.narg('since'))
    AND (sqlc.arg('search')::text = '' OR starts_with(e.id::text, lower(sqlc.arg('search')))
      OR strpos(lower(concat_ws(' ', f.name, s.name, e.host, e.detail)), lower(sqlc.arg('search'))) > 0)
) + (
  SELECT count(*)
  FROM invocations i
  JOIN functions f ON f.id = i.function_id
  WHERE i.tenant_id = sqlc.arg('tenant_id') AND sqlc.arg('has_invocations')::boolean
    AND (cardinality(sqlc.arg('statuses')::text[]) = 0 OR i.status::text = ANY(sqlc.arg('statuses')::text[]))
    AND (cardinality(sqlc.arg('hosts')::text[]) = 0 OR i.host = ANY(sqlc.arg('hosts')::text[]))
    AND (cardinality(sqlc.arg('function_ids')::uuid[]) = 0 OR i.function_id = ANY(sqlc.arg('function_ids')::uuid[]))
    AND (sqlc.narg('since')::timestamptz IS NULL OR i.created_at >= sqlc.narg('since'))
    AND (sqlc.arg('search')::text = '' OR starts_with(i.id::text, lower(sqlc.arg('search')))
      OR strpos(lower(concat_ws(' ', f.name, i.host, i.error->>'message', i.platform_error)), lower(sqlc.arg('search'))) > 0)
))::bigint AS total;
