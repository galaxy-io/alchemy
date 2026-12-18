import { useEffect, useRef, useState } from "react";

import type { TerminalDimensions, TerminalHandle } from "@galaxy-io/dls/terminal/Terminal";

import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import { createSandboxShellPath, runSandboxShell } from "@/pages/sandboxes/shell";
import {
  type SandboxShellConnection,
  type SandboxShellState,
  SandboxShellStatus,
} from "@/pages/sandboxes/types";

import { useAlchemySocketUrl } from "@/module/AlchemySocketProvider";

import { getErrorMessage } from "@/utils/errors";

const ENCODER = new TextEncoder();

const UNSIZED_ATTEMPT = 0;
const FIRST_ATTEMPT = 1;

const DEFAULT_STATE: SandboxShellState = { status: SandboxShellStatus.CONNECTING };

interface SandboxShellSession {
  connection?: SandboxShellConnection;
  dimensions?: TerminalDimensions;
}

export const useSandboxShell = (sandboxId: Sandbox["id"]) => {
  const url = useAlchemySocketUrl()(createSandboxShellPath(sandboxId));
  const handleRef = useRef<TerminalHandle>(null);
  const sessionRef = useRef<SandboxShellSession>({});
  const [state, setState] = useState<SandboxShellState>(DEFAULT_STATE);
  const [attempt, setAttempt] = useState(UNSIZED_ATTEMPT);

  useEffect(() => {
    if (attempt === UNSIZED_ATTEMPT) return;
    const controller = new AbortController();
    const session = sessionRef.current;
    const opened = session.dimensions;
    let hasExited = false;
    session.connection = undefined;
    setState(DEFAULT_STATE);

    const run = async () => {
      await runSandboxShell({
        url,
        dimensions: opened,
        signal: controller.signal,
        onStarted: (connection) => {
          session.connection = connection;
          setState({ status: SandboxShellStatus.OPEN });
          const current = session.dimensions;
          if (current && (current.rows !== opened?.rows || current.cols !== opened?.cols)) {
            connection.resize(current);
          }
          handleRef.current?.focus();
        },
        onEvent: (event) => {
          if (event.case === "output") {
            handleRef.current?.write(event.value);
          } else if (event.case === "result") {
            hasExited = true;
            session.connection = undefined;
            setState({ status: SandboxShellStatus.CLOSED, exitCode: event.value.exitCode });
          }
        },
      });
      if (controller.signal.aborted || hasExited) return;
      session.connection = undefined;
      setState({ status: SandboxShellStatus.CLOSED });
    };

    run().catch((error: unknown) => {
      if (controller.signal.aborted) return;
      session.connection = undefined;
      setState({
        status: SandboxShellStatus.FAILED,
        message: getErrorMessage(error, "Failed to open a shell"),
      });
    });

    return () => controller.abort();
  }, [url, attempt]);

  const handleData = (data: string) => sessionRef.current.connection?.write(ENCODER.encode(data));

  const handleResize = (dimensions: TerminalDimensions) => {
    const session = sessionRef.current;
    session.dimensions = dimensions;
    setAttempt((prev) => Math.max(prev, FIRST_ATTEMPT));
    session.connection?.resize(dimensions);
  };

  const handleReconnect = () => {
    handleRef.current?.clear();
    setAttempt((prev) => prev + 1);
  };

  return { handleRef, state, handleData, handleResize, handleReconnect };
};
