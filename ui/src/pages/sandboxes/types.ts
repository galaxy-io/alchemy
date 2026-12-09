export enum SandboxShellStatus {
  CONNECTING = "CONNECTING",
  OPEN = "OPEN",
  CLOSED = "CLOSED",
  FAILED = "FAILED",
}

export type SandboxShellState =
  | { status: SandboxShellStatus.CONNECTING }
  | { status: SandboxShellStatus.OPEN }
  | { status: SandboxShellStatus.CLOSED; exitCode?: number }
  | { status: SandboxShellStatus.FAILED; message: string };

export enum SandboxPageTab {
  OVERVIEW = "OVERVIEW",
  METRICS = "METRICS",
  COST = "COST",
  MOUNTS = "MOUNTS",
}
