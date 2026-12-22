import { BookOpenTextIcon, GithubLogoIcon, SlackLogoIcon } from "@phosphor-icons/react";

import GalaxyAlchemyWordmark from "@galaxy-io/dls/brand/GalaxyAlchemyWordmark";
import type { IdentityConfig } from "@galaxy-io/identity-ui/types";

import { DOCUMENTATION_URL, SLACK_COMMUNITY_URL } from "@/host/constants";

import { GITHUB_REPO_URL } from "@/constants";

export const IDENTITY_SETTINGS_BASE = "/settings";

export const IDENTITY_CONFIG: IdentityConfig = {
  product: { name: "Alchemy", wordmark: GalaxyAlchemyWordmark },
  links: [
    {
      icon: BookOpenTextIcon,
      label: "Documentation",
      description: "Guides, API and deployment",
      url: DOCUMENTATION_URL,
    },
    {
      icon: GithubLogoIcon,
      label: "GitHub",
      description: "Read the source, open an issue",
      url: GITHUB_REPO_URL,
    },
    {
      icon: SlackLogoIcon,
      label: "Slack community",
      description: "Ask questions, share what you build",
      url: SLACK_COMMUNITY_URL,
    },
  ],
  cli: {
    formatLoginCommand: (clientId, origin) =>
      `alchemy auth login --server ${origin} --client-id ${clientId}`,
  },
};
