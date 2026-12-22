import { create, fromJsonString, toJsonString } from "@bufbuild/protobuf";

import {
  OpenShellResponseSchema,
  ResizeShellRequestSchema,
  type Sandbox,
} from "@/gen/sandboxes/v1/sandboxes_pb";

import {
  SANDBOX_SHELL_NORMAL_CLOSE_CODE,
  SANDBOX_SHELL_REFUSED_STATUS,
  SANDBOX_SHELL_REFUSED_TIMEOUT,
  SANDBOX_SHELL_WRITE_MAX_BYTES,
} from "@/pages/sandboxes/constants";
import type { SandboxShellOptions } from "@/pages/sandboxes/types";

import { ACCESS_DENIED_MESSAGE } from "@/constants";

export const createSandboxShellPath = (sandboxId: Sandbox["id"]) =>
  `/sandboxes/${encodeURIComponent(sandboxId)}/shell`;

const createSandboxShellUrl = ({
  url,
  dimensions,
}: Pick<SandboxShellOptions, "url" | "dimensions">) => {
  const socketUrl = new URL(url, window.location.href);
  socketUrl.protocol = socketUrl.protocol.replace("http", "ws");
  if (dimensions) {
    socketUrl.searchParams.set("rows", String(dimensions.rows));
    socketUrl.searchParams.set("cols", String(dimensions.cols));
  }
  return socketUrl;
};

const isSandboxShellRefused = async (url: SandboxShellOptions["url"]) => {
  try {
    const { status } = await fetch(url, {
      signal: AbortSignal.timeout(SANDBOX_SHELL_REFUSED_TIMEOUT),
    });
    return status === SANDBOX_SHELL_REFUSED_STATUS;
  } catch {
    return false;
  }
};

export const runSandboxShell = ({
  url,
  dimensions,
  signal,
  onStarted,
  onEvent,
}: SandboxShellOptions) =>
  new Promise<void>((resolve, reject) => {
    const socket = new WebSocket(createSandboxShellUrl({ url, dimensions }));
    socket.binaryType = "arraybuffer";
    let hasOpened = false;
    socket.onopen = () => {
      hasOpened = true;
    };
    signal.addEventListener("abort", () => socket.close(), { once: true });

    socket.onmessage = ({ data }: MessageEvent<ArrayBuffer | string>) => {
      if (signal.aborted) return;
      if (typeof data !== "string") {
        onEvent({ case: "output", value: new Uint8Array(data) });
        return;
      }
      const { event } = fromJsonString(OpenShellResponseSchema, data, {
        ignoreUnknownFields: true,
      });
      if (event.case === "started") {
        onStarted({
          write: (input) => {
            for (let start = 0; start < input.length; start += SANDBOX_SHELL_WRITE_MAX_BYTES) {
              socket.send(input.subarray(start, start + SANDBOX_SHELL_WRITE_MAX_BYTES));
            }
          },
          resize: (next) =>
            socket.send(
              toJsonString(ResizeShellRequestSchema, create(ResizeShellRequestSchema, { ...next })),
            ),
        });
      }
      onEvent(event);
    };

    socket.onclose = async ({ code, reason }) => {
      if (code === SANDBOX_SHELL_NORMAL_CLOSE_CODE) {
        resolve();
        return;
      }
      const isRefused = !hasOpened && !signal.aborted && (await isSandboxShellRefused(url));
      reject(new Error(isRefused ? ACCESS_DENIED_MESSAGE : reason || "The connection was lost"));
    };
  });
