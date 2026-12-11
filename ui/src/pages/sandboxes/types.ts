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

export enum SandboxPageLifecycleState {
  PENDING = "PENDING",
  RUNNING = "RUNNING",
  STOPPED = "STOPPED",
  ENDED = "ENDED",
}

export interface SandboxTerminalEmptyLine {
  id: string;
  isPrompt: boolean;
  width: number;
}
