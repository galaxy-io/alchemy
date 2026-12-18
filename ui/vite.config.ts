import path from "node:path";

import { tanstackRouter } from "@tanstack/router-plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

import { GalaxyTheme } from "@galaxy-io/dls/theme/enums";
import { galaxyDls } from "@galaxy-io/dls/vite";

export const CLASS_PREFIX = "alchemy";
const API_PROXY_TARGET = process.env.API_PROXY_TARGET ?? "http://localhost:8780";
const API_SERVICE_PATHS = [
  "/functions.v1.FunctionsService",
  "/metrics.v1.MetricsService",
  "/sandboxes.v1.SandboxesService",
  "/auth.v1.AuthService",
];

const SANDBOX_SHELL_PATH = "^/sandboxes/[^/]+/shell";

export const API_PROXY = {
  ...Object.fromEntries(
    API_SERVICE_PATHS.map((servicePath) => [
      servicePath,
      { target: API_PROXY_TARGET, changeOrigin: true },
    ]),
  ),
  [SANDBOX_SHELL_PATH]: { target: API_PROXY_TARGET, ws: true },
};
const DEV_PRODUCT_URLS = {
  alchemy: process.env.GALAXY_ALCHEMY_URL ?? "http://localhost:5174",
  filament: process.env.GALAXY_FILAMENT_URL ?? "http://localhost:5173",
};

const devRuntimeConfig = (): Plugin => ({
  name: "alchemy-dev-runtime-config",
  apply: "serve",
  transformIndexHtml: () => [
    {
      tag: "script",
      attrs: { type: "application/json", id: "alchemy-runtime-config" },
      children: JSON.stringify({ products: DEV_PRODUCT_URLS }),
      injectTo: "head-prepend",
    },
  ],
});

const VERIFY_MODE = "verify";
const VERIFY_CACHE_DIR = "node_modules/.vite-verify";

export default defineConfig(({ mode }) => ({
  cacheDir: mode === VERIFY_MODE ? VERIFY_CACHE_DIR : undefined,
  plugins: [
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
      routesDirectory: "./src/host/routes",
      generatedRouteTree: "./src/host/routeTree.gen.ts",
    }),
    viteReact(),
    galaxyDls({ prefix: CLASS_PREFIX, theme: GalaxyTheme.SYSTEM }),
    devRuntimeConfig(),
  ],
  server: {
    port: 5174,
    strictPort: true,
    proxy: API_PROXY,
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  build: {
    outDir: "build",
    target: "esnext",
    rolldownOptions: {
      onwarn(warning, warn) {
        if (
          warning.code === "PURE_COMMENT_POSITION" ||
          warning.message?.includes("contains an annotation that Rollup cannot interpret")
        ) {
          return;
        }
        warn(warning);
      },
    },
  },
}));
