# Reference
<details><summary><code>client.<a href="src/alchemy/client.py">get_version</a>(...) -> FunctionsV1GetVersionResponse</code></summary>
<dl>
<dd>

#### 📝 Description

<dl>
<dd>

<dl>
<dd>

The build the server runs.
</dd>
</dl>
</dd>
</dl>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.get_version(
    connect_timeout_ms=1000,
    request={
        "key": "value"
    },
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**request:** `FunctionsV1GetVersionRequest` 
    
</dd>
</dl>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

## Function
<details><summary><code>client.function.<a href="src/alchemy/function/client.py">create</a>(...) -> FunctionsV1CreateFunctionResponse</code></summary>
<dl>
<dd>

#### 📝 Description

<dl>
<dd>

<dl>
<dd>

Functions; the stable handle callers invoke.
</dd>
</dl>
</dd>
</dl>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.function.create(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**name:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**description:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**spec:** `typing.Optional[FunctionsV1FunctionSpec]` 
    
</dd>
</dl>

<dl>
<dd>

**secret_values:** `typing.Optional[typing.Dict[str, str]]` 

secret_values are secrets to create for this version, variable name to
 value. Each is stored under the tenant as a new secret of its own, so a
 later version never changes what this one reads, and named in
 spec.secrets.
    
</dd>
</dl>

<dl>
<dd>

**timeout_ms:** `typing.Optional[str]` 

timeout_ms, max_concurrency and resources are as on Function. Zero
 values take the server defaults.
    
</dd>
</dl>

<dl>
<dd>

**max_concurrency:** `typing.Optional[int]` 
    
</dd>
</dl>

<dl>
<dd>

**resources:** `typing.Optional[FunctionsV1Resources]` 
    
</dd>
</dl>

<dl>
<dd>

**retries:** `typing.Optional[int]` — retries is as on Function. Unset takes the default of 2.
    
</dd>
</dl>

<dl>
<dd>

**network:** `typing.Optional[FunctionsV1Network]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.function.<a href="src/alchemy/function/client.py">delete</a>(...) -> FunctionsV1DeleteFunctionResponse</code></summary>
<dl>
<dd>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.function.delete(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**id:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.function.<a href="src/alchemy/function/client.py">get</a>(...) -> FunctionsV1GetFunctionResponse</code></summary>
<dl>
<dd>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.function.get(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**id:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**include_versions:** `typing.Optional[bool]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.function.<a href="src/alchemy/function/client.py">list</a>(...) -> FunctionsV1ListFunctionsResponse</code></summary>
<dl>
<dd>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.function.list(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**pagination:** `typing.Optional[FunctionsV1PaginationRequest]` 
    
</dd>
</dl>

<dl>
<dd>

**search:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.function.<a href="src/alchemy/function/client.py">update</a>(...) -> FunctionsV1UpdateFunctionResponse</code></summary>
<dl>
<dd>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.function.update(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**function_id:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**name:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**description:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**timeout_ms:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**max_concurrency:** `typing.Optional[int]` 
    
</dd>
</dl>

<dl>
<dd>

**resources:** `typing.Optional[FunctionsV1Resources]` 
    
</dd>
</dl>

<dl>
<dd>

**retries:** `typing.Optional[int]` 
    
</dd>
</dl>

<dl>
<dd>

**network:** `typing.Optional[FunctionsV1Network]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.function.<a href="src/alchemy/function/client.py">invoke</a>(...) -> typing.Any</code></summary>
<dl>
<dd>

#### 📝 Description

<dl>
<dd>

<dl>
<dd>

Runs a function that has a JSON Schema contract. The request body is the input and the response body is the output, with no envelope.
</dd>
</dl>
</dd>
</dl>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.function.invoke(
    function="function",
    request={"key": "value"},
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**function:** `str` — The function id.
    
</dd>
</dl>

<dl>
<dd>

**request:** `typing.Any` 
    
</dd>
</dl>

<dl>
<dd>

**version:** `typing.Optional[int]` — Pins a version. Absent runs the function's current version.
    
</dd>
</dl>

<dl>
<dd>

**idempotency_key:** `typing.Optional[str]` — Makes the call safe to retry.
    
</dd>
</dl>

<dl>
<dd>

**retries:** `typing.Optional[int]` — This call's retries instead of the function's.
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

## Host
<details><summary><code>client.host.<a href="src/alchemy/host/client.py">get</a>(...) -> FunctionsV1GetHostResponse</code></summary>
<dl>
<dd>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.host.get(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**hostname:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.host.<a href="src/alchemy/host/client.py">list</a>(...) -> FunctionsV1ListHostsResponse</code></summary>
<dl>
<dd>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.host.list(
    connect_timeout_ms=1000,
    request={
        "key": "value"
    },
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**request:** `FunctionsV1ListHostsRequest` 
    
</dd>
</dl>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

## Invocation
<details><summary><code>client.invocation.<a href="src/alchemy/invocation/client.py">get</a>(...) -> FunctionsV1GetInvocationResponse</code></summary>
<dl>
<dd>

#### 📝 Description

<dl>
<dd>

<dl>
<dd>

Invocations; the persisted record of every Invoke, newest first.
</dd>
</dl>
</dd>
</dl>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.invocation.get(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**id:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.invocation.<a href="src/alchemy/invocation/client.py">invoke</a>(...) -> FunctionsV1InvokeResponse</code></summary>
<dl>
<dd>

#### 📝 Description

<dl>
<dd>

<dl>
<dd>

Invocation; validate input, run one version against it, validate output.
 An RPC error means the function did not produce a result: the request was
 rejected (unknown function, input violates the contract, no capacity) or
 the platform failed. Input violations are INVALID_ARGUMENT with one
 ContractViolation error detail each. If the function ran, the RPC
 succeeds and the response carries its output or a FunctionError. A
 function that raised, crashed or timed out, or a platform that could
 not run it, runs again up to the call's or the function's retries, with
 exponential backoff, while the call's deadline leaves room. An input
 that violates the contract never runs again.
</dd>
</dl>
</dd>
</dl>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.invocation.invoke(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**function_id:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**version:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**input:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**idempotency_key:** `typing.Optional[str]` 

idempotency_key makes the call safe to retry. Within the server's
 idempotency window, every call to the same function with the same key
 returns the invocation the first call started, with its output or
 error, instead of running again. The key is released, so that a retry
 runs, only when the platform never sent the invocation to a host. A
 call a host took but never reported on has an unknown outcome and holds
 the key: a retry gets ABORTED, and a new key runs again.
    
</dd>
</dl>

<dl>
<dd>

**retries:** `typing.Optional[int]` 

retries, when set, is how many more times this call runs after a failed
 attempt instead of the function's retries.
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.invocation.<a href="src/alchemy/invocation/client.py">invoke_async</a>(...) -> FunctionsV1InvokeAsyncResponse</code></summary>
<dl>
<dd>

#### 📝 Description

<dl>
<dd>

<dl>
<dd>

InvokeAsync queues the invocation and returns its id without waiting.
 The output is dropped. It retries as Invoke does. An idempotency_key
 seen within the window returns the invocation it queued.
</dd>
</dl>
</dd>
</dl>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.invocation.invoke_async(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**function_id:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**version:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**input:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**idempotency_key:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**retries:** `typing.Optional[int]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.invocation.<a href="src/alchemy/invocation/client.py">list</a>(...) -> FunctionsV1ListInvocationsResponse</code></summary>
<dl>
<dd>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.invocation.list(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**function_ids:** `typing.Optional[typing.List[str]]` — Empty lists match everything.
    
</dd>
</dl>

<dl>
<dd>

**statuses:** `typing.Optional[typing.List[FunctionsV1InvocationStatus]]` 
    
</dd>
</dl>

<dl>
<dd>

**start_kinds:** `typing.Optional[typing.List[FunctionsV1StartKind]]` 
    
</dd>
</dl>

<dl>
<dd>

**pagination:** `typing.Optional[FunctionsV1PaginationRequest]` 
    
</dd>
</dl>

<dl>
<dd>

**since_ms:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**until_ms:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**hosts:** `typing.Optional[typing.List[str]]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

## Event
<details><summary><code>client.event.<a href="src/alchemy/event/client.py">list</a>(...) -> FunctionsV1ListEventsResponse</code></summary>
<dl>
<dd>

#### 📝 Description

<dl>
<dd>

<dl>
<dd>

Events, and invocations together with what changed around them. Sandbox and
 host events are left out for a caller who may not read those kinds.
</dd>
</dl>
</dd>
</dl>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.event.list(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**kinds:** `typing.Optional[typing.List[FunctionsV1EventKind]]` — Empty lists match everything. statuses leaves only invocations.
    
</dd>
</dl>

<dl>
<dd>

**hosts:** `typing.Optional[typing.List[str]]` 
    
</dd>
</dl>

<dl>
<dd>

**function_ids:** `typing.Optional[typing.List[str]]` 
    
</dd>
</dl>

<dl>
<dd>

**statuses:** `typing.Optional[typing.List[FunctionsV1InvocationStatus]]` 
    
</dd>
</dl>

<dl>
<dd>

**since_ms:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**search:** `typing.Optional[str]` — search matches the start of an id, or part of a workload or detail.
    
</dd>
</dl>

<dl>
<dd>

**pagination:** `typing.Optional[FunctionsV1PaginationRequest]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

## Instance
<details><summary><code>client.instance.<a href="src/alchemy/instance/client.py">list</a>(...) -> FunctionsV1ListInstancesResponse</code></summary>
<dl>
<dd>

#### 📝 Description

<dl>
<dd>

<dl>
<dd>

Host; what the hosts are running right now.
</dd>
</dl>
</dd>
</dl>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.instance.list(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**function_id:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

## Runtime
<details><summary><code>client.runtime.<a href="src/alchemy/runtime/client.py">list</a>(...) -> FunctionsV1ListRuntimesResponse</code></summary>
<dl>
<dd>

#### 📝 Description

<dl>
<dd>

<dl>
<dd>

Runtimes a function can be built from source on, with a starter handler
 for each, and the limits a source is held to.
</dd>
</dl>
</dd>
</dl>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.runtime.list(
    connect_timeout_ms=1000,
    request={
        "key": "value"
    },
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**request:** `FunctionsV1ListRuntimesRequest` 
    
</dd>
</dl>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

## Template
<details><summary><code>client.template.<a href="src/alchemy/template/client.py">list</a>(...) -> FunctionsV1ListTemplatesResponse</code></summary>
<dl>
<dd>

#### 📝 Description

<dl>
<dd>

<dl>
<dd>

Templates a function can be built from, each with a handler and a sample
 contract per contract kind.
</dd>
</dl>
</dd>
</dl>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.template.list(
    connect_timeout_ms=1000,
    request={
        "key": "value"
    },
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**request:** `FunctionsV1ListTemplatesRequest` 
    
</dd>
</dl>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

## Metrics
<details><summary><code>client.metrics.<a href="src/alchemy/metrics/client.py">get_queue</a>(...) -> MetricsV1GetQueueResponse</code></summary>
<dl>
<dd>

#### 📝 Description

<dl>
<dd>

<dl>
<dd>

GetQueue is what is in flight right now, from the queue rather than
 the invocations table: invocations waiting to start, and running.
</dd>
</dl>
</dd>
</dl>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.metrics.get_queue(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**function_ids:** `typing.Optional[typing.List[str]]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.metrics.<a href="src/alchemy/metrics/client.py">query_aggregate</a>(...) -> MetricsV1QueryAggregateResponse</code></summary>
<dl>
<dd>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.metrics.query_aggregate(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**metrics:** `typing.Optional[typing.List[MetricsV1Metric]]` 
    
</dd>
</dl>

<dl>
<dd>

**since_ms:** `typing.Optional[str]` — inclusive
    
</dd>
</dl>

<dl>
<dd>

**until_ms:** `typing.Optional[str]` — exclusive; unset = now
    
</dd>
</dl>

<dl>
<dd>

**group_by:** `typing.Optional[MetricsV1MetricDimension]` — UNSPECIFIED = single total row, key ""
    
</dd>
</dl>

<dl>
<dd>

**filters:** `typing.Optional[typing.List[MetricsV1MetricFilter]]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.metrics.<a href="src/alchemy/metrics/client.py">query_timeseries</a>(...) -> MetricsV1QueryTimeseriesResponse</code></summary>
<dl>
<dd>

#### 📝 Description

<dl>
<dd>

<dl>
<dd>

A query needs read on the kind its metrics measure: invocations, sandboxes
 or hosts. The handler checks it, since it depends on the metrics named.
</dd>
</dl>
</dd>
</dl>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.metrics.query_timeseries(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**metrics:** `typing.Optional[typing.List[MetricsV1Metric]]` 

metrics are computed together per bucket; point values align with this
 order positionally.
    
</dd>
</dl>

<dl>
<dd>

**since_ms:** `typing.Optional[str]` — inclusive
    
</dd>
</dl>

<dl>
<dd>

**until_ms:** `typing.Optional[str]` — exclusive; unset = now
    
</dd>
</dl>

<dl>
<dd>

**granularity:** `typing.Optional[MetricsV1MetricGranularity]` 
    
</dd>
</dl>

<dl>
<dd>

**tz_offset_minutes:** `typing.Optional[int]` 

tz_offset_minutes shifts bucket boundaries east of UTC so DAY buckets
 match the viewer's local calendar day.
    
</dd>
</dl>

<dl>
<dd>

**group_by:** `typing.Optional[MetricsV1MetricDimension]` — UNSPECIFIED = one total series, key ""
    
</dd>
</dl>

<dl>
<dd>

**filters:** `typing.Optional[typing.List[MetricsV1MetricFilter]]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

## sandboxes.v1.SandboxesService
<details><summary><code>client.sandboxes_v1sandboxesservice.<a href="src/alchemy/sandboxes_v1sandboxesservice/client.py">createsandbox</a>(...) -> SandboxesV1CreateSandboxResponse</code></summary>
<dl>
<dd>

#### 📝 Description

<dl>
<dd>

<dl>
<dd>

CreateSandbox returns once the sandbox runs. A first start on a host
 pulls the image, so it can take a while.
</dd>
</dl>
</dd>
</dl>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.sandboxes_v1sandboxesservice.createsandbox(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**name:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**image:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**resources:** `typing.Optional[FunctionsV1Resources]` 
    
</dd>
</dl>

<dl>
<dd>

**disk_mib:** `typing.Optional[int]` 
    
</dd>
</dl>

<dl>
<dd>

**network:** `typing.Optional[FunctionsV1Network]` 
    
</dd>
</dl>

<dl>
<dd>

**env:** `typing.Optional[typing.Dict[str, str]]` 
    
</dd>
</dl>

<dl>
<dd>

**idle_timeout_ms:** `typing.Optional[str]` — idle_timeout_ms stops the sandbox once it has been idle this long. Negative is never.
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.sandboxes_v1sandboxesservice.<a href="src/alchemy/sandboxes_v1sandboxesservice/client.py">deletesandbox</a>(...) -> SandboxesV1DeleteSandboxResponse</code></summary>
<dl>
<dd>

#### 📝 Description

<dl>
<dd>

<dl>
<dd>

DeleteSandbox stops the sandbox and deletes its disk.
</dd>
</dl>
</dd>
</dl>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.sandboxes_v1sandboxesservice.deletesandbox(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**id:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.sandboxes_v1sandboxesservice.<a href="src/alchemy/sandboxes_v1sandboxesservice/client.py">getsandbox</a>(...) -> SandboxesV1GetSandboxResponse</code></summary>
<dl>
<dd>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.sandboxes_v1sandboxesservice.getsandbox(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**id:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.sandboxes_v1sandboxesservice.<a href="src/alchemy/sandboxes_v1sandboxesservice/client.py">listsandboxes</a>(...) -> SandboxesV1ListSandboxesResponse</code></summary>
<dl>
<dd>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.sandboxes_v1sandboxesservice.listsandboxes(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**pagination:** `typing.Optional[FunctionsV1PaginationRequest]` 
    
</dd>
</dl>

<dl>
<dd>

**search:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**host:** `typing.Optional[str]` — Only the sandboxes placed on this host.
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.sandboxes_v1sandboxesservice.<a href="src/alchemy/sandboxes_v1sandboxesservice/client.py">resizeshell</a>(...) -> SandboxesV1ResizeShellResponse</code></summary>
<dl>
<dd>

#### 📝 Description

<dl>
<dd>

<dl>
<dd>

ResizeShell changes an open session's window size.
</dd>
</dl>
</dd>
</dl>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.sandboxes_v1sandboxesservice.resizeshell(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**sandbox_id:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**session_id:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**rows:** `typing.Optional[int]` 
    
</dd>
</dl>

<dl>
<dd>

**cols:** `typing.Optional[int]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.sandboxes_v1sandboxesservice.<a href="src/alchemy/sandboxes_v1sandboxesservice/client.py">startsandbox</a>(...) -> SandboxesV1StartSandboxResponse</code></summary>
<dl>
<dd>

#### 📝 Description

<dl>
<dd>

<dl>
<dd>

StartSandbox boots a stopped or failed sandbox on its disk.
</dd>
</dl>
</dd>
</dl>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.sandboxes_v1sandboxesservice.startsandbox(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**id:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.sandboxes_v1sandboxesservice.<a href="src/alchemy/sandboxes_v1sandboxesservice/client.py">stopsandbox</a>(...) -> SandboxesV1StopSandboxResponse</code></summary>
<dl>
<dd>

#### 📝 Description

<dl>
<dd>

<dl>
<dd>

StopSandbox ends every process in the sandbox and keeps its disk.
</dd>
</dl>
</dd>
</dl>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.sandboxes_v1sandboxesservice.stopsandbox(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**id:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.sandboxes_v1sandboxesservice.<a href="src/alchemy/sandboxes_v1sandboxesservice/client.py">writeshell</a>(...) -> SandboxesV1WriteShellResponse</code></summary>
<dl>
<dd>

#### 📝 Description

<dl>
<dd>

<dl>
<dd>

WriteShell types into an open session.
</dd>
</dl>
</dd>
</dl>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.sandboxes_v1sandboxesservice.writeshell(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**sandbox_id:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**session_id:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**data:** `typing.Optional[str]` — data is what was typed, as a terminal would send it.
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

## Auth
<details><summary><code>client.auth.<a href="src/alchemy/auth/client.py">accept_invite</a>(...) -> AuthV1AcceptInviteResponse</code></summary>
<dl>
<dd>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.auth.accept_invite(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**user_id:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**code:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**password:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.auth.<a href="src/alchemy/auth/client.py">get_config</a>(...) -> AuthV1GetAuthConfigResponse</code></summary>
<dl>
<dd>

#### 📝 Description

<dl>
<dd>

<dl>
<dd>

Session; pre-token, public. An empty issuer means auth is disabled.
</dd>
</dl>
</dd>
</dl>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.auth.get_config(
    connect_timeout_ms=1000,
    request={
        "key": "value"
    },
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**request:** `AuthV1GetAuthConfigRequest` 
    
</dd>
</dl>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.auth.<a href="src/alchemy/auth/client.py">get_session</a>(...) -> AuthV1GetSessionResponse</code></summary>
<dl>
<dd>

#### 📝 Description

<dl>
<dd>

<dl>
<dd>

Session; authenticated. The UI's sign-in check.
</dd>
</dl>
</dd>
</dl>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.auth.get_session(
    connect_timeout_ms=1000,
    request={
        "key": "value"
    },
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**request:** `AuthV1GetSessionRequest` 
    
</dd>
</dl>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.auth.<a href="src/alchemy/auth/client.py">get_token</a>(...) -> AuthV1GetTokenResponse</code></summary>
<dl>
<dd>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.auth.get_token(
    connect_timeout_ms=1000,
    client_id="clientId",
    client_secret="clientSecret",
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**client_id:** `str` 
    
</dd>
</dl>

<dl>
<dd>

**client_secret:** `str` 
    
</dd>
</dl>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.auth.<a href="src/alchemy/auth/client.py">login</a>(...) -> AuthV1LoginResponse</code></summary>
<dl>
<dd>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.auth.login(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**login_name:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**password:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.auth.<a href="src/alchemy/auth/client.py">logout</a>(...) -> AuthV1LogoutResponse</code></summary>
<dl>
<dd>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.auth.logout(
    connect_timeout_ms=1000,
    request={
        "key": "value"
    },
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**request:** `AuthV1LogoutRequest` 
    
</dd>
</dl>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.auth.<a href="src/alchemy/auth/client.py">register</a>(...) -> AuthV1RegisterResponse</code></summary>
<dl>
<dd>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.auth.register(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**org_name:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**given_name:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**family_name:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**email:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**password:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

## ServiceAccount
<details><summary><code>client.service_account.<a href="src/alchemy/service_account/client.py">create</a>(...) -> AuthV1CreateServiceAccountResponse</code></summary>
<dl>
<dd>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.service_account.create(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**name:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**description:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**role:** `typing.Optional[AuthV1Role]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.service_account.<a href="src/alchemy/service_account/client.py">list</a>(...) -> AuthV1ListServiceAccountsResponse</code></summary>
<dl>
<dd>

#### 📝 Description

<dl>
<dd>

<dl>
<dd>

Service accounts; authenticated tenant administration. Secrets are only
 returned by create and rotate and cannot be retrieved later.
</dd>
</dl>
</dd>
</dl>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.service_account.list(
    connect_timeout_ms=1000,
    request={
        "key": "value"
    },
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**request:** `AuthV1ListServiceAccountsRequest` 
    
</dd>
</dl>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.service_account.<a href="src/alchemy/service_account/client.py">remove</a>(...) -> AuthV1RemoveServiceAccountResponse</code></summary>
<dl>
<dd>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.service_account.remove(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**user_id:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.service_account.<a href="src/alchemy/service_account/client.py">rotate_secret</a>(...) -> AuthV1RotateServiceAccountSecretResponse</code></summary>
<dl>
<dd>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.service_account.rotate_secret(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**user_id:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

## Member
<details><summary><code>client.member.<a href="src/alchemy/member/client.py">invite</a>(...) -> AuthV1InviteMemberResponse</code></summary>
<dl>
<dd>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.member.invite(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**email:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**given_name:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**family_name:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**role:** `typing.Optional[AuthV1Role]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.member.<a href="src/alchemy/member/client.py">list</a>(...) -> AuthV1ListMembersResponse</code></summary>
<dl>
<dd>

#### 📝 Description

<dl>
<dd>

<dl>
<dd>

Members; authenticated tenant administration.
</dd>
</dl>
</dd>
</dl>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.member.list(
    connect_timeout_ms=1000,
    request={
        "key": "value"
    },
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**request:** `AuthV1ListMembersRequest` 
    
</dd>
</dl>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.member.<a href="src/alchemy/member/client.py">remove</a>(...) -> AuthV1RemoveMemberResponse</code></summary>
<dl>
<dd>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.member.remove(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**user_id:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.member.<a href="src/alchemy/member/client.py">set_role</a>(...) -> AuthV1SetMemberRoleResponse</code></summary>
<dl>
<dd>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.member.set_role(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**user_id:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**role:** `typing.Optional[AuthV1Role]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

## Function Version
<details><summary><code>client.function.version.<a href="src/alchemy/function/version/client.py">create</a>(...) -> FunctionsV1CreateFunctionVersionResponse</code></summary>
<dl>
<dd>

#### 📝 Description

<dl>
<dd>

<dl>
<dd>

Function versions; immutable image + contract + resources. Builds are
 asynchronous: poll GetFunctionVersion until status leaves BUILDING.
</dd>
</dl>
</dd>
</dl>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.function.version.create(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**function_id:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**spec:** `typing.Optional[FunctionsV1FunctionSpec]` 
    
</dd>
</dl>

<dl>
<dd>

**secret_values:** `typing.Optional[typing.Dict[str, str]]` — secret_values are as in CreateFunctionRequest.
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.function.version.<a href="src/alchemy/function/version/client.py">get</a>(...) -> FunctionsV1GetFunctionVersionResponse</code></summary>
<dl>
<dd>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.function.version.get(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**function_id:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**version:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

<details><summary><code>client.function.version.<a href="src/alchemy/function/version/client.py">list</a>(...) -> FunctionsV1ListFunctionVersionsResponse</code></summary>
<dl>
<dd>

#### 🔌 Usage

<dl>
<dd>

<dl>
<dd>

```python
from alchemy import Alchemy
from alchemy.environment import AlchemyEnvironment

client = Alchemy(
    client_id="<clientId>",
    client_secret="<clientSecret>",
    environment=AlchemyEnvironment.DEFAULT,
)

client.function.version.list(
    connect_timeout_ms=1000,
)

```
</dd>
</dl>
</dd>
</dl>

#### ⚙️ Parameters

<dl>
<dd>

<dl>
<dd>

**connect_timeout_ms:** `typing.Optional[ConnectTimeoutHeader]` — Define the timeout, in ms
    
</dd>
</dl>

<dl>
<dd>

**function_id:** `typing.Optional[str]` 
    
</dd>
</dl>

<dl>
<dd>

**pagination:** `typing.Optional[FunctionsV1PaginationRequest]` 
    
</dd>
</dl>

<dl>
<dd>

**request_options:** `typing.Optional[RequestOptions]` — Request-specific configuration.
    
</dd>
</dl>
</dd>
</dl>


</dd>
</dl>
</details>

