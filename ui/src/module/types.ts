export enum Flow {
  CREATE_FUNCTION = "CREATE_FUNCTION",
  CREATE_FUNCTION_VERSION = "CREATE_FUNCTION_VERSION",
  CREATE_SANDBOX = "CREATE_SANDBOX",
}

declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    alchemy?: boolean;
  }
}

export enum AlchemyNavItem {
  OBSERVABILITY = "OBSERVABILITY",
  FUNCTIONS = "FUNCTIONS",
  SANDBOXES = "SANDBOXES",
  HOSTS = "HOSTS",
  INVOCATIONS = "INVOCATIONS",
}

export enum GalaxyProduct {
  ALCHEMY = "alchemy",
  FILAMENT = "filament",
}

export type GalaxyProductUrls = Partial<Record<GalaxyProduct, string>>;

export type GetSandboxShellUrl = (sandboxId: string) => string;
