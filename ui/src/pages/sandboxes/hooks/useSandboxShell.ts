import { useEffect, useRef, useState } from "react";

import type { TerminalDimensions, TerminalHandle } from "@galaxy-io/dls/terminal/Terminal";

import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import { type SandboxShellState, SandboxShellStatus } from "@/pages/sandboxes/types";

import { useSandboxesClient } from "@/api/queries/sandboxes";

import { getErrorMessage } from "@/utils/errors";

const ENCODER = new TextEncoder();

const UNSIZED_ATTEMPT = 0;
const FIRST_ATTEMPT = 1;

const DEFAULT_STATE: SandboxShellState = { status: SandboxShellStatus.CONNECTING };

interface SandboxShellSession {
  id?: string;
  dimensions?: TerminalDimensions;
  writes: Promise<unknown>;
}

export const useSandboxShell = (sandboxId: Sandbox["id"]) => {
  const client = useSandboxesClient();
  const handleRef = useRef<TerminalHandle>(null);
  const sessionRef = useRef<SandboxShellSession>({ writes: Promise.resolve() });
  const [state, setState] = useState<SandboxShellState>(DEFAULT_STATE);
  const [attempt, setAttempt] = useState(UNSIZED_ATTEMPT);

  useEffect(() => {
    if (attempt === UNSIZED_ATTEMPT) return;
    const controller = new AbortController();
    const session = sessionRef.current;
    session.id = undefined;
    session.writes = Promise.resolve();
    setState(DEFAULT_STATE);

    const run = async () => {
      const opened = session.dimensions;
      const stream = client.openShell(
        { sandboxId, rows: opened?.rows ?? 0, cols: opened?.cols ?? 0 },
        { signal: controller.signal },
      );
      for await (const { event } of stream) {
        if (event.case === "started") {
          session.id = event.value.sessionId;
          setState({ status: SandboxShellStatus.OPEN });
          const current = session.dimensions;
          if (current && (current.rows !== opened?.rows || current.cols !== opened?.cols)) {
            void client
              .resizeShell({ sandboxId, sessionId: session.id, ...current })
              .catch(() => undefined);
          }
          handleRef.current?.focus();
        } else if (event.case === "output") {
          handleRef.current?.write(event.value);
        } else if (event.case === "result") {
          session.id = undefined;
          setState({ status: SandboxShellStatus.CLOSED, exitCode: event.value.exitCode });
        }
      }
      if (session.id !== undefined) {
        session.id = undefined;
        setState({ status: SandboxShellStatus.CLOSED });
      }
    };

    run().catch((error: unknown) => {
      if (controller.signal.aborted) return;
      session.id = undefined;
      setState({
        status: SandboxShellStatus.FAILED,
        message: getErrorMessage(error, "Failed to open a shell"),
      });
    });

    return () => controller.abort();
  }, [client, sandboxId, attempt]);

  const handleData = (data: string) => {
    const session = sessionRef.current;
    const sessionId = session.id;
    if (sessionId === undefined) return;
    session.writes = session.writes
      .then(() => client.writeShell({ sandboxId, sessionId, data: ENCODER.encode(data) }))
      .catch(() => undefined);
  };

  const handleResize = (dimensions: TerminalDimensions) => {
    const session = sessionRef.current;
    session.dimensions = dimensions;
    setAttempt((prev) => Math.max(prev, FIRST_ATTEMPT));
    if (session.id === undefined) return;
    void client
      .resizeShell({ sandboxId, sessionId: session.id, ...dimensions })
      .catch(() => undefined);
  };

  const handleReconnect = () => {
    handleRef.current?.clear();
    setAttempt((prev) => prev + 1);
  };

  return { handleRef, state, handleData, handleResize, handleReconnect };
};
