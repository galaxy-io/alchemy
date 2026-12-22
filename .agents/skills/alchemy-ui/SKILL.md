---
name: alchemy-ui
description: Design and build Alchemy's web UI (ui/). Who uses Alchemy, its core flows and screens, the conventions every file follows, the module surface (AlchemyLayout, AlchemyPath, route options, URL hooks), the query layer over FunctionsService and MetricsService, and the gates. Use whenever someone designs, builds or reviews anything under ui/, adds a screen, route, search param, query hook, mutation, form, table, dashboard panel, drawer, modal or settings section, wires a new RPC into the UI, or writes Alchemy UI copy. Load the galaxy-ui skill alongside it for the Galaxy app architecture and @galaxy-io/dls.
---

# Building Alchemy UI

Alchemy's `ui/` is a Galaxy app: the architecture the org's `galaxy-ui` skill describes, with Alchemy's domain in it. One source tree builds the standalone app and the `@galaxy-io/alchemy-ui` module a Galaxy host mounts. When a question is not answered here, find the nearest existing file in `ui/src` and copy its shape.

## The rulebook

1. **`galaxy-ui`** owns the Galaxy app architecture (stack, file contract, routing, data, screens, forms, modules, workflow) and `@galaxy-io/dls` (components, tokens, UX patterns).
2. **This skill** records Alchemy's product, screens, names and conventions. Where it says something, it wins for Alchemy.

## The product

| | |
|---|---|
| What | A runtime for typed functions. A function is an OCI image plus a contract (JSON Schema or Arrow). Every version is built into a root filesystem and every invocation runs in its own Firecracker microVM |
| Users | Engineers deploy functions and call them from code. Ops watch latency, failures and host capacity |
| Feel | Fast, calm, safe, in that order. Minimal: one header, one primary action, few columns, no explanatory prose |
| Core flows | Create a function from an image, ship a new version, edit its code in the workbench, invoke it, triage a failed invocation, watch latency and cold starts, check host capacity |

## Screens

The design reference is the `feat/examples` proof of concept: same screens, same density, same copy. The entity is a "function" in code and in the UI. A function runs from an OCI image of its own or from source files on a runtime image (`python:3.13`, `node:24`, `go:1.27`, `rust:1.99`, the last two compiled on a host first), and "image" in copy means the OCI image only.

**Entity cards carry an icon.** Metric cards have none. Entity cards reuse their nav item's icon (function cards `FunctionIcon`, or the runtime's logo beside the name when the current version is built from source, host cards `CpuIcon`). The same logo leads a function's name wherever it is shown: `FunctionName` (invocation tables and the drawer), the function page heading (for the selected version) and the command palette. Settings sections have none. Counts beside a section label are a `TERTIARY` `SMALL` `Chip` through `SectionHeader`.

**The sidebar is hosts first.** `module/nav.ts` holds top-level `ALCHEMY_NAV_ITEMS` (Hosts), then `ALCHEMY_NAV_GROUPS`, each a collapsible `MainLayoutSidebarGroup`, open by default and a single icon to its `ALCHEMY_NAV_GROUP_TO_MAIN_ITEM_MAP` page when the sidebar is collapsed: Functions (Overview, Functions, Events) and Sandboxes (Overview, Sandboxes). The active item is the most specific path that matches (`ALCHEMY_NAV_ITEMS_BY_SPECIFICITY`), so Overview wins over Functions on `./functions/overview`. The command palette lists every item with its `ALCHEMY_NAV_ITEM_TO_COMMAND_LABEL_MAP` label. A page inside a group heads itself with `NavHeading`: an `IconTile` of the group's icon in its `ALCHEMY_NAV_GROUP_TO_COLOR_MAP` color, then the page's name alone. The root redirects to Hosts.

**Never join values with a middle dot (`·`) in UI copy.** Give each value its own slot: a table column, a `Stat`, a second row under a `Divider`, a second line in a tooltip, an Alert header over its body. A label that needs a qualifier is reworded ("Last 24 hours"). Grep `·` in `src/` before handing over.

| Route (module-relative) | Page | Job |
|---|---|---|
| `./functions/overview` | `FunctionsOverviewPage` | `NavHeading`, timeframe, host filter and New function (`Flow.CREATE_FUNCTION`). Its widgets live in `pages/functions/observability/` and keep the `Observability` prefix: three `MetricCard`s (invocations by status, latency, traffic) in `METRIC_CARD_COLUMNS`, each with a clearable Group by, then a flush infinite invocations table filtered by the chart selection (`invocationsBucket`, plus `invocationsStatus` or `invocationsFunction`) with "View all events". `ScrollTakeover` (`components/scroll/`) gives the table the page's full height once it is scrolled into view, as host Workloads does too |
| `./functions` | `FunctionsPage` | Cards: current version, invocations in the last 24 hours, success, mean duration, last ten statuses. New function (`Flow.CREATE_FUNCTION`) |
| `./functions/$id` | `FunctionPage` + `FunctionOverviewPage` | Heading with version select, build banner, New version (`Flow.CREATE_FUNCTION_VERSION`) and Invoke (`Flow.INVOKE_FUNCTION`, for the selected version when it is READY). Overview: 24h KPIs and the function's invocations |
| `./functions/$id/workbench` | `FunctionWorkbenchPage` | The version's source and nothing else: `FunctionSourceTabs` (one runtime-logo pill per file, the runtime's `handlerPath` first selected, `?file=<path>`) over a full-height `FunctionSourceEditor`, both shared with the create wizard. Build ships the edits as a new version and selects it. A version with no source shows an empty state. Running lives in the Invoke modal |
| `./functions/$id/contract` | `FunctionContractPage` | Input and output islands, each a read-only TypeScript-highlighted type signature (`name?: type`, descriptions as `//` comments, nested objects indented; JSON Schema and Arrow render the same way) with a copy button for the source schema |
| `./functions/$id/versions` | `FunctionVersionsPage` | Version + current chip, status, image, vCPU, memory, build time, created. The expanded row sits on `background.primary`: a one-line strip of `Stat`s, label above value, each on one line, truncated with the full value in a tooltip except the digest (digest always in full, contract, files each with its runtime logo, command, timeout, rootfs right-aligned; the short ones size to content, files and command share the rest), and no build log. Row actions: open in workbench (READY), view contract, retry build (FAILED) |
| `./functions/$id/invocations` | `FunctionInvocationsPage` | The function's invocations, filtered by status and timeframe |
| `./functions/$id/settings` | `FunctionSettingsPage` | General, Runtime (spec as JSON), Danger zone |
| `./functions/events` | `EventsPage` | Invocations together with what changed around them, from `ListEvents`: versions deployed or failed, functions created or deleted, settings updated. Filters for events, functions, hosts and statuses (a status leaves only invocations), search by id, and timeframe. An invocation row opens the drawer, the others their function |
| `./sandboxes` | `SandboxesPage` | A flush, searchable table of sandboxes (status, name or the start of the id, image, vCPU, memory, disk, host, age) whose rows open the sandbox and whose row menu starts a stopped or failed one, stops a running one, and deletes behind a typed confirm. New sandbox (`Flow.CREATE_SANDBOX`) is a medium `Modal`: name, image (empty takes the server's default), vCPUs, memory, disk and outbound access. `CreateSandbox` returns while the sandbox starts, so the modal closes at once and opens the new sandbox's page, which shows it starting. The nav item and empty state use `TerminalIcon` |
| `./sandboxes/$id` | `SandboxPage` | Heading with a back button, a `TerminalIcon` `IconTile` at its default size and the name or the start of the id. Actions at the default size, like the function page's: the status label, 16px before the buttons (8px apart), then Stop (`ButtonVariant.ERROR`) on a running one or `SandboxStartButton` on a stopped or failed one (Start and Stop are keyed mutations, so every button for a sandbox reads one pending state through `useSandboxPendingActions`, held until `GetSandbox` has refetched), then a secondary, tooltip-less `DotsThreeIcon` `Menu` holding Delete sandbox (`MenuItemVariant.ERROR`) behind the typed confirm. A failed or lost sandbox shows its status message in the banner. No tabs and no logs. The body is `ResizablePanels` with dividers: the terminal panel first, a column of the terminal (a DLS `Terminal` on a shell session: `useSandboxShell` opens a shell at the terminal's first size through `pages/sandboxes/shell.ts`, over one WebSocket at the URL `AlchemyLayout`'s required `getSocketUrl` gives its path, with a banner and Reconnect when the session ends or drops) or, when not running, an `EmptyLayout` whose `graphic` is `SandboxTerminalEmptyGraphic` (a ghost terminal window: title-bar dots, one `$` command with a blinking cursor over three output bars, faded out at the bottom by a mask), "Sandbox is not running" and `SandboxStartButton` on a stopped or failed one, ("Sandbox is starting…" from a Start click through `STARTING`), over the lifecycle strip: a `Divider`, then one `FlexVariant.PRIMARY` row a small control tall plus 8px above and below and 12px at the sides, label and value pairs 24px apart, every moment a `RelativeTime` (running: Created, Started, Uptime as an `isPill` `ChipVariant.INHERIT` clock `Chip` ticking `HH:MM:SS` through `useNow`; stopped: Created, Last started, Stopped, Ran for in the same clock `Chip`, still; failed or lost: Created, then Failed or Lost). Then the side panel (440px, 420 to 560, `alchemy:sandbox-panels`), one primary-filled column that scrolls only when it must: Details first (a `DescriptionList` with `hasDividers`: copyable id, image with the full reference in a tooltip and copyable, host, outbound, then resources as three small chips: vCPU, memory, disk), Environment when it has rows, then Usage: a header row with "Usage" and the small timeframe toggle (`timeframe`), then CPU, Memory and Disk from `QueryTimeseries` filtered by `SANDBOX_ID` (queried, and polled every 30 seconds, only while running), each its label over the latest value and " / limit", over a `LineChart` that grows to share the height left (64px at least) with `valueAxis={ChartValueAxisMode.MAX}`, `grid={ChartGrid.BOUNDS}`, a domain of 0 to the limit, and `hasCategoryAxis` on Disk only, CPU purple, Memory teal and Disk orange (`ChartPalette`), all three in one `ChartGroupProvider` so hovering one shows the cursor in the others, each chart drawn with `isLoading` from a Start click (`useSandboxPendingActions`) through `STARTING` and for up to a minute after it starts until the first samples arrive, and otherwise showing its own "No data available" when there are no samples (the value then a dash, the limit from the configured resources), and one small `EmptyLayout` only when the query fails |
| `./hosts` | `HostsPage` | Three `MetricCard`s (vCPU, memory, workloads), then a strip of host cards as wide as those (`HOSTS_CARD_WIDTH`), each the slot map, vCPU and memory bars, uptime and rootfs cache by image, then `HostsEvents`: the latest host and sandbox events, expanded in place by "View all" (`allEvents`). The whole page scrolls. With no hosts, a `LARGE` `EmptyLayout` whose `graphic` is `HostsEmptyGraphic` (ghost host cards in the shared `EmptyGraphic` frame: blank, stopped, or one starting with pulsing slots, by `HostDemand`), a one-line description, and `HostsEmptyActions` unless a host is starting: New function and New sandbox, both `PRIMARY` with a vertical OR divider between them, the one exception to one primary per view, since either starts a host |
| `./hosts/$id` | `HostPage` + `HostOverviewPage` | `$id` is the hostname, read through `GetHost`, which answers NotFound once the host stops sending heartbeats. Heading with a back button, a `CpuIcon` `IconTile`, the hostname and its health. Tabs: Overview, Functions, Sandboxes, Events. Actions: the timeframe on Overview only. Health is Healthy or Degraded |
| `./hosts/$id/events` | `HostEventsPage` | The host's events and invocations, filtered by event, workload type, timeframe and search |
| `./hosts/$id/functions` | `HostFunctionsPage` | The metrics, then the host's cached images as a flush, collapsible `Widget`, closed by default, with the count `Chip` in its `actions`, so it is reachable without scrolling past the instances. Below it, the function instances (`HOST_INSTANCES_TABLE_COLUMNS`) as a full-width table under a `SectionHeader` with the count and the activity filter |
| `./hosts/$id/sandboxes` | `HostSandboxesPage` | The host's sandboxes (`SandboxesTable` over `ListSandboxes` with `host`). Empty, the ghost terminal (`SandboxTerminalEmptyGraphic`) and New sandbox |
| layout param `invocationId` | `InvocationDrawer` | Under a header divider, `InvocationLogsSplit`: `InvocationOutcome` (the outcome header, then on a failure the reason in mono (`platform_error` or the function error's message) with one line per contract violation, path then message, then the phase bar) and facts scroll on top, the logs are a resizable bottom strip whose height persists, with no copy button |

The create wizard (`flow=CREATE_FUNCTION`, `components/create/`) is a fullscreen, flush Modal with the Stepper in the Modal's `sidebar`: steps Choose source (three cards, Code, Template or Image, each led by a `RadioInput` left of its icon in one named group, the whole card clickable: Code picks a language, Template shows a four-column `Grid` of template cards with a shared minimum height from `ListTemplates` (the runtime's logo tile, the label with "via" and the service's lockup, the description, and a coming-soon template greyed and not selectable), and picking one seeds both contract kinds, env, secrets, egress and the `handler.py` for the chosen kind (refreshed on entering Write code until edited), Image takes a reference; leaving Template removes what the template seeded), Define contract, Write code (Code and Template: file tabs, each with its runtime logo, over a full-height editor, seeded with a handler generated from the contract kind until the author edits it), Set resources, then Name function last (no review step); the sidebar is the Stepper widget over the current step's description; padded steps sit in a `ScrollArea` with 16px padding; the name step is an autofocused Name and a 12-row auto-growing Description. `flow=CREATE_FUNCTION_VERSION` drops the name step.

The invoke modal (`flow=INVOKE_FUNCTION` with `functionId` and `functionVersion`, `pages/functions/components/invoke/`) shows the function (runtime tile, name, description, version chip) over one JSON input seeded from the contract and kept per function until a reload. Run (⌘↵) sends `Invoke` with an idempotency key and, after `INVOKE_FUNCTION_MODAL_LOOKUP_DELAY_MS`, finds the invocation by that key in the `TailInvocations` replay (looking any sooner can miss it, since the server takes the replay before it subscribes), so a longer run swaps the modal for the live invocation drawer while it runs. A run that ends sooner opens the drawer finished, and one that fails sooner keeps the modal open with a toast. The modal can always be closed, the run goes on, and the drawer opens only if the modal is still open. A server without a logs bucket refuses the key, so the run is sent again without one and the modal waits. Only the `Invoke` response carries the output, so `AlchemyLayout` holds outputs by invocation id until a reload and passes them to the drawer, which shows it above the facts. A drawer opened any other way has no output.

**Other products open the wizard by URL.** `createAlchemyFlowSearch(flow, seed)` in `module/paths.ts` resets every flow key and applies the seed, and `useAlchemyFlowOpen` and the command palette go through it. The seed keys are `functionName`, `functionDescription`, `runtime`, `contract` (Arrow fields, or JSON Schema text per side), `returnTo` and `returnLabel`. The wizard reads them once per open and edits stay in memory. A seeded contract is the caller's, so Define contract shows it read-only under a banner naming `returnLabel`. Under a caller's Arrow contract a template keeps the input and puts its own fields after it in the output, replacing a column of the same name, which is what the Arrow handlers return. A caller's JSON Schema contract hides Template. A contract that does not parse is dropped whole and the wizard opens unlocked. `returnTo` is a path or a full URL, resolved by `resolveAlchemyReturnUrl` in `module/utils.ts` against the app's own origin and the origins of `AlchemyLayout`'s `productUrls`. Anything else is ignored. The standalone host reads `products` from the `alchemy-runtime-config` JSON script the server writes into `index.html` from `GALAXY_<PRODUCT>_URL`. Other products build the link with `createAlchemyFunctionHref` and read the result with `parseAlchemyReturnSearch`, both in `module/links.ts` (the `./links` export), so the link format has one owner. Keep `./links` free of components. With a `returnTo` that resolves, cancel goes back there and create goes back with `alchemyFunctionId` and `alchemyFunctionVersion` (`AlchemyReturnSearch`), through `useAlchemyReturn`. It moves within the router on the same origin and loads the page on another. Never put config, env values or secrets in a seed.

**Galaxy handoffs.** Products send people to each other with the same shape. The callee owns its link format in a component-free `./links` export, the seed rides in `flow` plus seed keys, `returnTo` and `returnLabel` say where to go back and who asked, and the result comes back as search keys prefixed with the callee's name (`alchemyFunctionId`). Every layout takes the same `productUrls` (`GalaxyProductUrls`, keyed by `GalaxyProduct`), the standalone server fills it from `GALAXY_<PRODUCT>_URL`, and a callee sends people back only to its own origin or a product origin in it. A new product adds itself to `GalaxyProduct`, to `products` in `ui/config.go` and to `galaxy.productUrls` in the chart, in every product.

`?version=` on a function page selects the version the heading, workbench, contract and runtime show, and expands that row on Versions.

**Environment is one widget with two sections.** On the Choose source step, under the source, a collapsible Environment `Widget` (`CreateFunctionModalEnv`) with a count `Chip` in its `actions`, open by default only when it has rows. Inside it, two DLS `KeyValueInput`s at their default MEDIUM size: Variables, then Secrets, each label carrying its one-line description as a `labelTooltip`. Each owns its rows and its Add button, and `.env` paste comes with the component. Variables go to `spec.env`, secrets with a value to the request's `secret_values`; on a new version, and in the Settings Environment section, each stored secret is a row of its read-only name and a `PasswordInput` with the placeholder "Leave blank to keep current value" (a blank one sends only its reference), above the Secrets `KeyValueInput` for new ones. Both places render `FunctionEnvInputs`. Settings saves the environment as a new version. Names are unique across both sections. A secret's value is never shown anywhere after it is entered: the Versions details do not mention secrets, and the spec JSON on Settings holds references only. Advanced below it holds Command alone. Never hand-roll rows beyond the stored-secret ones, and never add a per-row secret toggle.

## The module surface

| What | Names |
|---|---|
| Package | `@galaxy-io/alchemy-ui`, class prefix `alchemy` |
| Shell and paths | `AlchemyLayout`, `AlchemyPath`, `createAlchemyHref` |
| URL hooks | `useAlchemyNavigate`, `useAlchemySearchUpdate`, `useAlchemyFlowOpen`, `useAlchemyMatchRoute`, `useAlchemyBase`, plus one typed search hook per page |
| Route options | `alchemyLayoutRouteOptions`, `alchemyNotFoundRouteOptions`, one `*RouteOptions` per page (`functionRouteOptions`, `hostsRouteOptions`, ...) with `staticData: { alchemy: true }` |
| Error and pending | `AlchemyErrorComponent`, `AlchemyPendingComponent`, `AlchemyFunctionErrorComponent`, `AlchemySandboxErrorComponent` |
| Command palette | `useAlchemyCommandItems({ base, transport })` |

## Conventions

- **Files.** One default export per file, filename equals the export, `FC`-typed components, feature prefix on every name, per-folder `constants.ts` / `types.ts` / `utils.ts`, no `index.ts`, no comments, `@/` imports only. A folder's JSX column definitions live in `constants.tsx`.
- **Types.** From the protos: `Function["id"]`, exhaustive `Record<ProtoEnum, ...>` maps in `constants.ts`, `UNSPECIFIED` handled by behaviour, `bigint` for int64. Branch per member with `match(...).exhaustive()`, never ternary chains. A component that takes `color` or `variant` gets one `Record<Status, { color } | { variant }>` spread onto it.
- **State.** One state object or a reducer provider for forms and wizards. No `useEffect` in `.tsx`. Derived values are computed at render.
- **URL.** Shared view state lives in search params declared in `module/schemas.ts` and read through `module/hooks.ts`. Defaults are written as `undefined`: one param through `useAlchemySearchParamChange<Search, "param">`, a multi-select through `useAlchemySearchListChange`, several at once through `useAlchemySearchUpdate`. Library code never calls `useSearch`, `useParams` or `useNavigate` and never uses absolute paths.
- **Empty tables.** An empty state is centered in the space left under the page's lead. A page that scrolls a lead with its table uses `ScrollFill` (`components/scroll/`), or `ScrollTakeover` when the table takes the full height once scrolled to (its `emptyState` then sits in `ScrollTakeoverEmpty`, which keeps the table from taking that height), never a bare `ScrollArea`.
- **Tables.** Every page table closes with a border: `className={TABLE_END_BORDER_CSS}` from `components/table/constants.ts`. Leave it off only when a `SectionHeader` or group header follows, since that draws its own top divider.
- **Data.** Every RPC goes through `src/api/queries/<resource>.ts`. Pages use suspense hooks, overlays and dashboard panels use plain hooks, invalidation lives in the mutation hook, toasts at the call site.
- **Styling.** DLS components and layout props first. A `styled` component only for what props cannot express, with `t` tokens, never raw px or hex.

## Alchemy specifics

| Topic | Rule |
|---|---|
| Auth | Standalone only, from `@galaxy-io/identity-ui`, a dev dependency that library code never imports. `host/identity/` holds its config and `createIdentityRoutes`. The root loads the auth config, `_app` requires a session, `/login`, `/register`, `/invite/$token` and `/settings/{team,service-accounts}` spread its route options, and `AppLayoutAccountMenu` is `AlchemyLayout`'s `sidebarFooter`. Its screens and copy change in that package, never here. With auth off or behind a proxy there is no login and no account menu. The theme is also in the command palette |
| Refused calls | Actions are never hidden by role. A `PermissionDenied` reads as `ACCESS_DENIED_MESSAGE`, through `getErrorMessage` in toasts and `mapAccessDeniedError` for an error handed to `useConfirm`. A browser hides why a WebSocket was refused, so `runSandboxShell` asks the shell path over plain HTTP |
| The `Function` message | Always imported as `type Function as AlchemyFunction`, and variables are `alchemyFunction`, never `fn`, so the global `Function` is never shadowed |
| Sorting | No sorting RPC. `listSearchParamsSchema` is `{ q }` |
| Versions | `createGetFunctionInput` always sets `includeVersions`, and `GetFunction` polls while a version is `BUILDING` |
| Metrics keys | The server groups `STATUS` and `START_KIND` by lowercase wire tokens (`"succeeded"`). Map them with `INVOCATION_STATUS_TO_WIRE_TOKEN_MAP` and `mapWireTokenToInvocationStatus` |
| Protocol | Only `INVOCATION_PROTOCOL_EXEC` is implemented server-side, so the wizard has no protocol field and always sends `EXEC` |
| Arrow contracts | Encoded and decoded with `apache-arrow` in `utils/arrow.ts`. Types are pyarrow tokens (`utf8`, `fixed_size_list<float32>[384]`) |
| Status marks | Every status is a `Square` beside its label through `StatusLabel` (a `StatusTone` from `src/types.ts`, read from the status's `*_STATUS_TO_TONE_MAP` and spread onto the `Square`, the label, an info icon for the reason): `InvocationStatus`, `FunctionVersionStatusLabel`, `SandboxStatusLabel`, `HostsInstanceStatus`. Never a circle: no `Beacon`, no `Chip` `hasDot`, no pulse, and every chart sets `swatch={ChartSwatch.SQUARE}` |
| Timeframes | `InvocationsTimeframe` (1 hour, 24 hours, 7 days) in `components/invocations`, shared by Functions overview and both invocation lists. Lists send it as `sinceMs`, rounded to the minute by `useInvocationsTimeframeSince` on the shared `useNow` clock |
| Metrics | Never compute stats from a page of invocations in the browser |
| Branching on a proto enum | `ts-pattern` cannot prove a numeric proto enum exhaustive. Give the view its own string enum (`ObservabilityInvocationsGroup`), match on that with `.exhaustive()`, and map it to the proto enum with a `Record` in `constants.ts` |

## The layout of `ui/src`

```
src
├── host/        main · App · RootErrorComponent (server unreachable) · router · routes/ · api/ (transport, queryClient) · identity/ (config, routes) · layouts/app/ (command palette, account menu)
├── module/      AlchemyLayout · paths · routes · schemas · hooks · commands · nav · types · constants · error/pending components
├── layouts/main MainLayout (DLS AppFrame) · MainLayoutSidebar · MainLayoutSidebarProvider (whether it is collapsed)
├── pages/       functions/ (components/{card,header,contract,create,invoke}, observability/, overview/, workbench/, contract/, versions/, settings/) · events/ · invocations/ (components/drawer) · sandboxes/ (components/{create,header,lifecycle,panel,terminal}, hooks/) · hosts/ (components/{card,header,table})
├── components/  RouterLink · MonoText · SectionHeader · NavHeading · EmptyGraphic(GhostBar) (the frame and bars of ghost graphics) · scroll/ (ScrollFill, ScrollTakeover, ScrollTakeoverEmpty) · metrics/ (MetricCard, group by) · events/ (labels, filters, table/ with `EventsTableVariant`) · ListSearch · KeyValueList(Row) · RelativeTime (ticks each minute through the DLS `useNow`, "less than a minute ago" under a minute, the full date in a tooltip) · StatusLabel · IconTile · Stat · functions/FunctionName · sandboxes/ (status label, delete dialog, table/, hooks/useSandboxActions, shared with host detail) · invocations/ (status, start kind, phase bar, outcome, logs, empty state, filters, timeframe, table/ with `InvocationsTableVariant`, hooks/ useInvocationsFilters · useInvocationMetrics · useInvocationsTimeframeSince)
├── api/         utils · queries/{functions,function_versions,invocations,sandboxes,hosts,instances,metrics,constants}
├── utils/       arrow · download · errors · format · json · select · sum
├── constants · types  RELATIVE_TIME_* · StatusTone
└── gen/         generated from ../protos, never edited
```

## Gates

From `ui/`, with pnpm: `pnpm check` (typecheck, typecheck:lib, lint, format, build, build:lib, check:package, check:host), then `git diff --exit-code src/host/routeTree.gen.ts`. From the root, `just ui-check` runs all of it, as CI does.

Then run these from `ui/src`. Each prints nothing when the code is clean.

```bash
rg -n 'class\*="gx-' --glob '!gen/**' .
rg -n 'as never|as unknown as|@ts-ignore' --glob '!gen/**' --glob '!module/hooks.ts' .
rg -n '(^|\s)(//|/\*|\{/\*)' -g '*.{ts,tsx,css}' --glob '!gen/**' --glob '!**/routeTree.gen.ts' . | rg -v 'biome-ignore|https?://|"[^"]*//[^"]*"|`[^`]*//[^`]*`'
rg -n '^const [A-Z]\w* = memo\(|^(export )?(default )?function [A-Z]|React\.FC' -g '*.{ts,tsx}' --glob '!gen/**' .
rg -n 'BigInt\.prototype' --glob '!gen/**' .
rg -n 'useSearch\(|useParams\(|useNavigate\(' --glob '!host/**' --glob '!module/**' --glob '!gen/**' .
rg -n 'from: "/_app|to: "/' --glob '!host/**' --glob '!gen/**' .
rg -n '"\./(functions|hosts|sandboxes)' --glob '!module/paths.ts' --glob '!host/**' --glob '!gen/**' .
for f in events functions invocations hosts sandboxes; do rg -n --pcre2 "from \"@/pages/(?!$f/)" "pages/$f"; done
rg -n 'from "@/pages/' api components layouts hooks utils
rg -n 'from "@/pages/[^"]*Page"' module/routes.tsx | rg -v 'FunctionNotFoundPage|SandboxNotFoundPage|HostNotFoundPage'
rg -n 'use(Layout)?Effect\(' -g '*.tsx' --glob '!gen/**' .
rg -n '^\s+[a-z-]+: [^$]*\b[0-9]+px' -g '*.tsx' --glob '!gen/**' .
rg -n '·' --glob '!gen/**' .
```

## Verify

`.agents/launch.json` names `alchemy-ui` (5174), `alchemy-ui-verify` (5175, its own Vite cache) and `alchemy-host-fixture` (5176, after `pnpm build:lib`). Verify against a real server (`just dev`), never a mock. Check Dark and Light, 1024px wide, every empty, filtered-empty, error and not-found state, and the URL after every interaction.

## Before you hand it over

- [ ] The screen copies an existing Alchemy shape and serves one of the core flows above.
- [ ] Every component is `FC`, one default export per file, feature prefix on every name, no barrels, no comments, no `useEffect` in `.tsx`.
- [ ] Types come from the protos, enum maps are exhaustive `Record`s in `constants.ts`, `UNSPECIFIED` handled by behaviour.
- [ ] View state is in the URL through `module/schemas.ts` and `module/hooks.ts`. No absolute paths in library code.
- [ ] Data goes through `src/api/queries`, invalidation lives in the mutation hook, overlays use plain queries.
- [ ] `pnpm check` passes, the greps print nothing, `src/host/routeTree.gen.ts` and `src/gen/` are committed.
