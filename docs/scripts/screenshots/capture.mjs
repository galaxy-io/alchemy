// Captures the Alchemy docs screenshots at 2x from a running local Alchemy.
//
//   cd docs/scripts/screenshots
//   npm install && npx playwright install chromium
//   node capture.mjs                 every shot
//   node capture.mjs hosts wb-enrich only the named shots
//
// Start Alchemy first (just infra, just vm, just dev). The demo functions
// (greet, enrich-company, score-lead, parse-invoice, github-releases) and a
// running sandboxes named "dev" and "opencode" must exist. Nothing is created or deleted here
// except invocations from the two Workbench runs and commands typed in the
// sandboxes. The hosts shot stops the "opencode" sandbox.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "playwright";

const BASE = process.env.ALCHEMY_URL ?? "http://localhost:5174";
const OUT =
  process.env.OUT ??
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../images/screenshots");
const VIEWPORT = { width: 1440, height: 840 };
const only = process.argv.slice(2);

mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: VIEWPORT,
  deviceScaleFactor: 2,
  colorScheme: "light",
  reducedMotion: "reduce",
});
const page = await context.newPage();
page.setDefaultTimeout(15_000);

const rpc = async (service, method, body = {}) => {
  const res = await page.request.post(`${BASE}/${service}/${method}`, {
    headers: { "content-type": "application/json" },
    data: body,
  });
  return res.json();
};
const FN = "functions.v1.FunctionsService";
const SB = "sandboxes.v1.SandboxesService";

const { functions = [] } = await rpc(FN, "ListFunctions");
const fn = (name) => {
  const found = functions.find((f) => f.name === name);
  if (!found) throw new Error(`function ${name} not found`);
  return found.id;
};
const { sandboxes = [] } = await rpc(SB, "ListSandboxes");
const sandbox = (name) => {
  const found = sandboxes.find((s) => s.name === name && s.status === "SANDBOX_STATUS_RUNNING");
  if (!found) throw new Error(`no running sandbox named ${name}`);
  return found.id;
};
const { invocations = [] } = await rpc(FN, "ListInvocations");
const invocation = (name, status) => {
  const found = invocations.find(
    (i) => i.functionId === fn(name) && i.status === `INVOCATION_STATUS_${status}`,
  );
  if (!found) throw new Error(`no ${status} invocation of ${name}`);
  return found.id;
};

const settle = async (ms = 900) => {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(ms);
};
const go = async (url) => {
  await page.goto(BASE + url);
  await settle();
};
const dialog = () => page.getByRole("dialog");
const next = async () => {
  await dialog().getByRole("button", { name: /^Next/ }).click();
  await page.waitForTimeout(500);
};
// Replaces the content of a CodeMirror editor. insertText skips key events,
// so the editor does not auto-close brackets or re-indent.
const fill = async (editor, text) => {
  await editor.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(text);
};
const wizard = async (query = "") => {
  await go(`/functions?flow=CREATE_FUNCTION${query}`);
  await dialog().waitFor();
};
const blur = async () => {
  await page.evaluate(() => document.activeElement?.blur?.());
  await page.mouse.move(VIEWPORT.width - 2, VIEWPORT.height - 2);
  await page.waitForTimeout(300);
};

const JSON_INPUT = `{
  "type": "object",
  "properties": {
    "name": {
      "type": "string"
    }
  },
  "required": [
    "name"
  ]
}`;
const JSON_OUTPUT = `{
  "type": "object",
  "properties": {
    "greeting": {
      "type": "string"
    }
  },
  "required": [
    "greeting"
  ]
}`;

const runWorkbench = async (name, input) => {
  await go(`/functions/${fn(name)}/workbench`);
  await fill(page.locator(".cm-content").first(), input);
  await page.getByRole("button", { name: /^Run/ }).click();
  await page.getByText(/Succeeded in/).waitFor({ timeout: 120_000 });
  await settle(1200);
};

const codeStep = async (runtime) => {
  await wizard(`&runtime=${runtime}`);
  await next();
  await dialog().getByRole("radio", { name: "JSON Schema" }).click();
  await next();
};

const shell = async (lines, wait = 2500) => {
  const term = page.locator(".xterm").first();
  await term.waitFor({ timeout: 60_000 });
  await term.click();
  for (const line of lines) {
    await page.keyboard.type(line, { delay: 12 });
    await page.keyboard.press("Enter");
    await page.waitForTimeout(wait);
  }
};

const shots = {
  // A sandbox that takes all of a local host's memory marks the host as
  // degraded, so the "opencode" sandbox is stopped first. Run this shot after
  // sandbox-opencode.
  hosts: async () => {
    const big = sandboxes.find((s) => s.name === "opencode" && s.status === "SANDBOX_STATUS_RUNNING");
    if (big) {
      await rpc(SB, "StopSandbox", { id: big.id });
      await page.waitForTimeout(15_000);
    }
    await go("/hosts");
  },
  "host-overview": () => go("/hosts/host-1"),
  functions: () => go("/functions"),
  observability: () => go("/functions/overview"),
  "fn-overview": () => go(`/functions/${fn("enrich-company")}`),
  "fn-contract": () => go(`/functions/${fn("enrich-company")}/contract`),
  "fn-versions": () => go(`/functions/${fn("enrich-company")}/versions`),
  "fn-invocations": () => go(`/functions/${fn("enrich-company")}/invocations`),
  "fn-invocation-open": () =>
    go(
      `/functions/${fn("enrich-company")}/invocations?invocationId=${invocation("enrich-company", "SUCCEEDED")}`,
    ),
  "invocations-all": async () => {
    await go("/functions/events");
    await page.getByRole("combobox", { name: "Events" }).click();
    await page.getByRole("option", { name: "Invocation", exact: true }).click();
    await page.keyboard.press("Escape");
    await settle();
  },
  "invocations-failed": async () => {
    await go("/functions/events");
    await page.getByRole("combobox", { name: "Status" }).click();
    await page.getByRole("option", { name: "Failed" }).click();
    await page.keyboard.press("Escape");
    await settle();
  },
  "invocation-failed-open": () =>
    go(`/functions/events?invocationId=${invocation("parse-invoice", "FAILED")}`),
  "wb-enrich": () => runWorkbench("enrich-company", '{\n  "domain": "acme.io"\n}'),
  "wb-github": () => runWorkbench("github-releases", '[\n  {\n    "repo": "galaxy-io/filament"\n  }\n]'),
  sandboxes: () => go("/sandboxes"),
  "sandboxes-overview": () => go("/sandboxes/overview"),
  "sandbox-shell": async () => {
    await go(`/sandboxes/${sandbox("dev")}`);
    await shell(["clear"], 800);
    await shell(["git clone --depth 1 https://github.com/galaxy-io/alchemy.git"], 12_000);
    await shell(["cd alchemy && ls", "git log --oneline -1"]);
  },
  "sandbox-usage": async () => {
    await go(`/sandboxes/${sandbox("dev")}`);
    await shell(["clear"], 800);
    await shell(["timeout 100 sh -c 'while :; do :; done'"], 75_000);
    await settle();
  },
  "sandbox-opencode": async () => {
    await go(`/sandboxes/${sandbox("opencode")}`);
    await shell(["cd && rm -rf ~/.opencode && clear"], 1500);
    await shell(["curl -fsSL https://opencode.ai/install | bash"], 80_000);
    // The terminal repaints the installer's last lines on the next key.
    await page.keyboard.press("Enter");
    await page.waitForTimeout(3000);
  },
  "sandbox-new": async () => {
    await go("/sandboxes?flow=CREATE_SANDBOX");
    await dialog().getByPlaceholder("Enter sandbox name...").fill("dev");
    await blur();
  },
  "sandbox-new-configured": async () => {
    await go("/sandboxes?flow=CREATE_SANDBOX");
    await dialog().getByPlaceholder("Enter sandbox name...").fill("agent-workspace");
    await dialog().getByPlaceholder("Default sandbox image").fill("ghcr.io/acme/agent-tools:1");
    const sliders = dialog().getByRole("slider");
    for (const [index, presses] of [[0, 1], [1, 3], [2, 3]]) {
      await sliders.nth(index).focus();
      for (let i = 0; i < presses; i++) await page.keyboard.press("ArrowRight");
    }
    await dialog().getByRole("radio", { name: "Internet" }).click();
    await blur();
  },
  "wizard-source": () => wizard(),
  "wizard-environment": async () => {
    await wizard();
    await dialog().locator("button[aria-expanded]").first().click();
    const add = dialog().getByRole("button", { name: "Add", exact: true });
    await add.nth(0).click();
    await dialog().getByLabel("Key 1").nth(0).fill("LOG_LEVEL");
    await dialog().getByLabel("Value 1").nth(0).fill("info");
    await add.nth(1).click();
    await dialog().getByLabel("Key 1").nth(1).fill("ENRICH_API_KEY");
    await blur();
  },
  "wizard-image": async () => {
    await wizard();
    await dialog().getByRole("radio", { name: "Image" }).check({ force: true });
    await dialog().getByPlaceholder("ghcr.io/acme/enrich:1.4.0").fill("ghcr.io/acme/enrich:1.4.0");
    await blur();
  },
  "wizard-templates": async () => {
    await wizard();
    await dialog().getByRole("radio", { name: "Template" }).check({ force: true });
    await settle(600);
    await blur();
  },
  "wizard-templates-enrich": async () => {
    await wizard();
    await dialog().getByRole("radio", { name: "Template" }).check({ force: true });
    await dialog().getByRole("button", { name: "Enrich with web search" }).click();
    await settle(600);
    await blur();
  },
  "wizard-arrow": async () => {
    await wizard();
    await next();
    await dialog().getByRole("radio", { name: "Arrow" }).click();
    const names = dialog().getByLabel("Field name");
    await names.nth(0).fill("repo");
    const add = dialog().getByRole("button", { name: "Add field" });
    const output = [["id", "int64"], ["tag", "utf8"], ["name", "utf8"], ["published_at", "utf8"]];
    for (let i = 0; i < output.length; i++) {
      const [name, type] = output[i];
      if (i > 0) await add.nth(1).click();
      await names.nth(i + 1).fill(name);
      if (type !== "utf8") {
        await dialog().getByRole("combobox", { name: `${name} type` }).click();
        await page.getByRole("option", { name: type, exact: true }).click();
      }
    }
    await blur();
  },
  "wizard-contract-json": async () => {
    await wizard();
    await next();
    await dialog().getByRole("radio", { name: "JSON Schema" }).click();
    await fill(dialog().getByRole("textbox", { name: "Input schema" }), JSON_INPUT);
    await fill(dialog().getByRole("textbox", { name: "Output schema" }), JSON_OUTPUT);
    await blur();
  },
  "wizard-python": () => codeStep("python"),
  "wizard-typescript": () => codeStep("node"),
  "wizard-go": () => codeStep("go"),
  "wizard-rust": () => codeStep("rust"),
  "wizard-resources": async () => {
    await codeStep("python");
    await next();
  },
  "wizard-name": async () => {
    await codeStep("python");
    await next();
    await next();
    await dialog().getByPlaceholder("Enter function name...").fill("github-releases");
    await dialog()
      .getByPlaceholder("Enter an optional description...")
      .fill("Loads a GitHub repository's releases as rows");
    await blur();
  },
};

const names = only.length ? only : Object.keys(shots);
const failed = [];
for (const name of names) {
  if (!shots[name]) {
    failed.push([name, "unknown shot"]);
    continue;
  }
  try {
    await shots[name]();
    await page.mouse.move(VIEWPORT.width - 2, VIEWPORT.height - 2);
    await page.screenshot({ path: path.join(OUT, `${name}.png`) });
    console.log(`ok    ${name}`);
  } catch (error) {
    failed.push([name, String(error.message).split("\n")[0]]);
    await page.screenshot({ path: path.join(OUT, `_failed-${name}.png`) }).catch(() => {});
    console.log(`FAIL  ${name}`);
  }
}
await browser.close();

if (failed.length) {
  console.log("\nFailed:");
  for (const [name, reason] of failed) console.log(`  ${name}: ${reason}`);
  process.exitCode = 1;
}
