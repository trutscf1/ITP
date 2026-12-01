# Guard reasons

Each line gives the reason for one loosening the floor guard reports (`gam-engineering/tools/floor-guard.mjs`): `- <path>: <move> - <reason>`.

- apps/identity/src/bot-check.test.ts: suppression - `nosemgrep: nextjs-ssrf-fetch` on the fetch to the local bot-check stub at 127.0.0.1; the URL is built by the test, not by user input (IDN-T-5)
- gam-engineering/pipeline.json: loosened - limits: exclude packages/contracts/src/identity/common-passwords.ts, a data list of 10,014 lines without logic (exempt by #174)
- apps/identity/src/register.test.ts: fewer-assertions - 38 assertion lines moved unchanged to register-answers.test.ts, register-bot-check.test.ts, and register-closed.test.ts (#174 split the file that exceeded the size limit; the assertions still run)
- apps/cms/src/boot.test.ts: deleted-test - test of the removed unit cms (scope cut of 2026-12-01, #184: Strapi and its database left the stack; the legal pages come from Markdown files in apps/web and are tested in apps/web/src/public-content)
- apps/cms/src/cms-health.test.ts: deleted-test - test of the removed unit cms (scope cut of 2026-12-01, #184: Strapi and its database left the stack; the legal pages come from Markdown files in apps/web and are tested in apps/web/src/public-content)
- apps/cms/src/content-interface.test.ts: deleted-test - test of the removed unit cms (scope cut of 2026-12-01, #184: Strapi and its database left the stack; the legal pages come from Markdown files in apps/web and are tested in apps/web/src/public-content)
- apps/cms/src/content-seed.test.ts: deleted-test - test of the removed unit cms (scope cut of 2026-12-01, #184: Strapi and its database left the stack; the legal pages come from Markdown files in apps/web and are tested in apps/web/src/public-content)
- apps/cms/src/content-types.test.ts: deleted-test - test of the removed unit cms (scope cut of 2026-12-01, #184: Strapi and its database left the stack; the legal pages come from Markdown files in apps/web and are tested in apps/web/src/public-content)
- apps/cms/src/health-middleware.test.ts: deleted-test - test of the removed unit cms (scope cut of 2026-12-01, #184: Strapi and its database left the stack; the legal pages come from Markdown files in apps/web and are tested in apps/web/src/public-content)
- packages/telemetry/src/config.test.ts: deleted-test - test of the removed package telemetry, which only the removed unit cms used (scope cut, #184: no collector, metrics are scraped by Prometheus)
- packages/telemetry/src/export-buffer.test.ts: deleted-test - test of the removed package telemetry, which only the removed unit cms used (scope cut, #184: no collector, metrics are scraped by Prometheus)
- packages/telemetry/src/job-trace.test.ts: deleted-test - test of the removed package telemetry, which only the removed unit cms used (scope cut, #184: no collector, metrics are scraped by Prometheus)
- packages/telemetry/src/logger.test.ts: deleted-test - test of the removed package telemetry, which only the removed unit cms used (scope cut, #184: no collector, metrics are scraped by Prometheus)
- packages/telemetry/src/redactor.test.ts: deleted-test - test of the removed package telemetry, which only the removed unit cms used (scope cut, #184: no collector, metrics are scraped by Prometheus)
- packages/telemetry/src/start.test.ts: deleted-test - test of the removed package telemetry, which only the removed unit cms used (scope cut, #184: no collector, metrics are scraped by Prometheus)
- tests/cms-stack.test.ts: deleted-test - tested the containers cms and cms-db and the route /cms/health, all removed by the scope cut (#184)
- tests/observability-cms-start.test.ts: deleted-test - tested that cms reports to the collector and the log store, both removed by the scope cut (#184)
- apps/web/src/config/config.test.ts: fewer-assertions - the removed variables CONTENT_ACCESS_TOKEN, CONTENT_TIMEOUT_MS, CMS_INTERNAL_URL, and the health URLs of storage, worker, and cms are no longer checked; CONTENT_DIRECTORY is checked instead (#184)
- tests/docker-compose.test.ts: fewer-assertions - the virus scanner and its variable CLAMAV_NO_FRESHCLAMD left the stack (#184); the exact service list of the reduced stack is checked instead
- tests/observability-alerts.test.ts: fewer-assertions - the started-stack test OBS-T-10 sent request metrics over OTLP, and the scope cut (#184) removed the OTLP receiver; it returns once web and identity expose /metrics
- tests/observability-dashboards.test.ts: fewer-assertions - the log and trace stores, their data sources, and the links from the panels to log entries and traces were removed by the scope cut (#184, metrics only)
- tests/observability-stack.test.ts: fewer-assertions - the profile, the collector with its routing and redaction, the log and trace stores, and the configuration step container were removed by the scope cut (#184); the start script of Prometheus and its scrape targets are tested instead
