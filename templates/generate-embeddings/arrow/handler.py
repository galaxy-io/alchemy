"""Generate embeddings: embeds each row's text into a vector, or null when it has none."""

import json
import os
import sys
import urllib.error
import urllib.request

import pyarrow as pa

EMBEDDINGS_URL = "https://openrouter.ai/api/v1/embeddings"
TIMEOUT_S = 30
# The vector's length; it must match the output contract's embedding size.
DIMENSIONS = 512
# The input fields embedded, each as "name: value".
FIELDS = ("title", "body")
# Texts sent to the model per request.
BATCH = 256
# The fields added to each row; the output contract is the input's fields, then these.
ADDED = pa.schema([pa.field("embedding", pa.list_(pa.float32(), DIMENSIONS))])


def post(url: str, body: dict) -> dict:
    request = urllib.request.Request(
        url,
        data=json.dumps(body).encode(),
        headers={
            "Authorization": f"Bearer {os.environ['OPENROUTER_API_KEY']}",
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_S) as response:
            return json.load(response)
    except urllib.error.HTTPError as e:
        raise RuntimeError(
            f"OpenRouter returned {e.code}: {e.read().decode(errors='replace')[:500]}"
        ) from None


def text(record: dict) -> str:
    return "\n".join(f"{name}: {record[name]}" for name in FIELDS if record.get(name))


def embed(texts: list[str]) -> list[list[float]]:
    body = {
        "model": os.environ["EMBEDDING_MODEL"],
        "input": texts,
        "dimensions": DIMENSIONS,
    }
    data = post(EMBEDDINGS_URL, body)["data"]
    if sorted(item["index"] for item in data) != list(range(len(texts))):
        raise RuntimeError(
            f"embeddings came back for indexes other than 0 to {len(texts) - 1}"
        )
    return [item["embedding"] for item in sorted(data, key=lambda item: item["index"])]


def extend(batch: pa.RecordBatch, rows: list[dict]) -> pa.RecordBatch:
    added = pa.RecordBatch.from_pylist(rows, schema=ADDED)
    kept = [i for i, name in enumerate(batch.schema.names) if name not in ADDED.names]
    return pa.RecordBatch.from_arrays(
        [*(batch.column(i) for i in kept), *added.columns],
        schema=pa.schema([*(batch.schema.field(i) for i in kept), *ADDED]),
    )


batch = pa.ipc.open_stream(sys.stdin.buffer).read_next_batch()
missing = [name for name in FIELDS if name not in batch.schema.names]
if missing:
    raise ValueError(f"the input has no {missing} to embed; edit FIELDS")
records = batch.to_pylist()
texts = [text(record) for record in records]
# Rows with no text get a null embedding; the rest are embedded BATCH at a time.
filled = [i for i, content in enumerate(texts) if content]
vectors = {}
for start in range(0, len(filled), BATCH):
    chunk = filled[start : start + BATCH]
    vectors.update(zip(chunk, embed([texts[i] for i in chunk]), strict=True))
rows = [{"embedding": vectors.get(i)} for i in range(len(records))]
output = extend(batch, rows)
with pa.ipc.new_stream(sys.stdout.buffer, output.schema) as writer:
    writer.write_batch(output)
