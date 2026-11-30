# Guard reasons

Each line gives the reason for one loosening the floor guard reports (`gam-engineering/tools/floor-guard.mjs`): `- <path>: <move> - <reason>`.

- apps/identity/src/bot-check.test.ts: suppression - `nosemgrep: nextjs-ssrf-fetch` on the fetch to the local bot-check stub at 127.0.0.1; the URL is built by the test, not by user input (IDN-T-5)
- gam-engineering/pipeline.json: loosened - limits: exclude packages/contracts/src/identity/common-passwords.ts, a data list of 10,014 lines without logic (exempt by #174); apps/cms/src/content-seed/index.ts and strapi-store.ts exceed the limits since !74 and stay excluded until their split (follow-up issue #183, cms: split the content-seed functions over the size limits)
- apps/identity/src/register.test.ts: fewer-assertions - 38 assertion lines moved unchanged to register-answers.test.ts, register-bot-check.test.ts, and register-closed.test.ts (#174 split the file that exceeded the size limit; the assertions still run)
- apps/web/src/public-content/content-source.ts: suppression - `nosemgrep: nextjs-ssrf-fetch` on the CMS fetch; the base is the configured CMS address and the path comes from the closed ContentGroup type, so no request input reaches the URL (story PUB-US-1, release v0.2.0 blockers)
