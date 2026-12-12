// Config jetable de l'audit design du 02/11/2026 : les specs de captures sur les cinq dispositions.
import base from "./playwright.config";

const config = {
  ...base,
  testMatch: /audit-design-captures(-2)?\.spec\.ts/,
  retries: 0,
  projects: (base.projects ?? []).map((p) => ({ ...p, testMatch: /audit-design-captures(-2)?\.spec\.ts/ })),
};

export default config;
