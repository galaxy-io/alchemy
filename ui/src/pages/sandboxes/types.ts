import type { TerminalDimensions } from "@galaxy-io/dls/terminal/Terminal";

import type { OpenShellResponse } from "@/gen/sandboxes/v1/sandboxes_pb";

export interface SandboxShellConnection {
  write: (data: Uint8Array<ArrayBuffer>) => void;
  resize: (dimensions: TerminalDimensions) => void;
}

export interface SandboxShellOptions {
  url: string;
  dimensions?: TerminalDimensions;
  signal: AbortSignal;
  onStarted: (connection: SandboxShellConnection) => void;
  onEvent: (event: OpenShellResponse["event"]) => void;
}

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
