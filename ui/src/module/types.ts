export enum Flow {
  CREATE_FUNCTION = "CREATE_FUNCTION",
  CREATE_FUNCTION_VERSION = "CREATE_FUNCTION_VERSION",
  CREATE_SANDBOX = "CREATE_SANDBOX",
  INVOKE_FUNCTION = "INVOKE_FUNCTION",
}

declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    alchemy?: boolean;
  }
}

export enum AlchemyNavItem {
  HOSTS = "HOSTS",
  FUNCTIONS_OVERVIEW = "FUNCTIONS_OVERVIEW",
  FUNCTIONS = "FUNCTIONS",
  FUNCTIONS_EVENTS = "FUNCTIONS_EVENTS",
  SANDBOXES_OVERVIEW = "SANDBOXES_OVERVIEW",
  SANDBOXES = "SANDBOXES",
}

export enum AlchemyNavGroup {
  FUNCTIONS = "FUNCTIONS",
  SANDBOXES = "SANDBOXES",
}

export enum GalaxyProduct {
  ALCHEMY = "alchemy",
  FILAMENT = "filament",
}

export type GalaxyProductUrls = Partial<Record<GalaxyProduct, string>>;

export type GetSocketUrl = (path: string) => string;
