import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

// Alert rules, slice 2 of OBS-US-2 (documentation/concepts/observability.md §16, M6 thresholds and
// M9 alert rule; §17): the rule "High error rate" is a template in the repository, the start
// script of the metric store fills in its two thresholds (since #184 it replaces the configuration
// step), and the rendered file is tested offline with `promtool test rules` against the series of
// example 5 (OBS-T-33, OBS-T-38). The started-stack test OBS-T-10 sent request metrics over OTLP;
// the scope cut (#184) removed the OTLP receiver, so it returns once the units expose /metrics.

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const obs = join(root, "docker", "observability");
const script = join(obs, "prometheus-start.sh");
const templatePath = join(obs, "alert-rules.template.yml");
const ruleTestPath = join(
  root,
  "tests",
  "data",
  "observability",
  "alert-error-rate.test.yml",
);

type Rule = {
  alert?: string;
  record?: string;
  expr: string;
  for?: string;
  labels?: Record<string, string>;
  annotations?: Record<string, string>;
};
type Group = { name: string; interval?: string; rules: Rule[] };
type Compose = {
  services: Record<string, { image?: string; entrypoint?: string[] }>;
};

function readText(path: string): string {
  return readFileSync(join(root, path), "utf8");
}

function render(env: Record<string, string>, out: string) {
  return spawnSync("sh", [script], {
    env: {
      PATH: process.env.PATH ?? "",
      OBS_RENDER_ONLY: "1",
      OBS_GENERATED_DIR: out,
      OBS_TEMPLATE_DIR: obs,
      ...env,
    },
    encoding: "utf8",
  });
}

/** The start script needs a POSIX shell with sed, grep, and awk (BusyBox in the image). */
const shellSkip =
  spawnSync(
    "sh",
    ["-c", "command -v sed && command -v awk && command -v grep"],
    {
      encoding: "utf8",
    },
  ).status === 0
    ? false
    : "start script: no POSIX shell with sed, grep, and awk on this machine (the job test of the pipeline and the job rule-test run it)";

function rulesOf(file: string): Rule[] {
  const document = parse(readFileSync(file, "utf8")) as { groups: Group[] };
  return document.groups.flatMap((group) => group.rules);
}

function errorRateAlert(file: string): Rule {
  const alert = rulesOf(file).find((rule) => rule.alert === "High error rate");
  assert.ok(alert, "the alert rule 'High error rate' exists");
  return alert;
}

const prometheusImage = (parse(readText("docker-compose.yml")) as Compose)
  .services.prometheus.image as string;

const localPromtool =
  spawnSync("promtool", ["--version"], { encoding: "utf8" }).status === 0;
const dockerImage =
  !localPromtool &&
  spawnSync("docker", ["image", "inspect", prometheusImage], {
    encoding: "utf8",
  }).status === 0;
const ruleToolSkip =
  shellSkip !== false
    ? shellSkip
    : localPromtool || dockerImage
      ? false
      : "offline rule test: neither promtool nor the pinned metric store image is available locally (OBS-T-33 runs where one of them is, §17; the pipeline job `rule-test` runs it on the pinned image)";

/**
 * The offline rule test of OBS-C-3: a local `promtool`, or the pinned image of the metric store
 * through Docker.
 */
function promtool(dir: string, testFile: string) {
  const result = localPromtool
    ? spawnSync("promtool", ["test", "rules", testFile], {
        cwd: dir,
        encoding: "utf8",
      })
    : spawnSync(
        "docker",
        [
          "run",
          "--rm",
          "--entrypoint",
          "promtool",
          "-v",
          `${dir}:/work`,
          "-w",
          "/work",
          prometheusImage,
          "test",
          "rules",
          testFile,
        ],
        { encoding: "utf8" },
      );
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

describe("OBS-AC-2.3 Alert rule file, template (OBS-F-17, OBS-F-8, OBS-U-4)", () => {
  it("OBS-AC-2.3 keeps the alert rule 'High error rate' as a template with the placeholders of its two thresholds (OBS-F-17, OBS-F-28)", () => {
    assert.equal(existsSync(templatePath), true);
    const text = readFileSync(templatePath, "utf8");
    assert.match(text, /__OBS_ALERT_ERROR_RATE_PERCENT__/);
    assert.match(text, /__OBS_ALERT_MIN_REQUESTS__/);
    const alerts = rulesOf(templatePath).filter((rule) => rule.alert);
    assert.deepEqual(
      alerts.map((rule) => rule.alert),
      ["High error rate"],
    );
  });

  it("OBS-AC-2.3 evaluates the rules every 60 seconds and fires at the first evaluation at which the condition holds, without a pending period (OBS-F-8, OBS-F-17)", () => {
    const document = parse(readFileSync(templatePath, "utf8")) as {
      groups: Group[];
    };
    for (const group of document.groups) {
      assert.equal(group.interval, "60s", group.name);
    }
    assert.equal(errorRateAlert(templatePath).for, undefined);
  });

  it("OBS-AC-2.3 counts only status codes from 500 to 599 and compares the share and the request count with the two thresholds (OBS-F-17)", () => {
    const text = readFileSync(templatePath, "utf8");
    assert.match(text, /http_server_request_duration_seconds_count/);
    assert.match(text, /http_response_status_code=~"5\.\."/);
    const { expr } = errorRateAlert(templatePath);
    assert.match(expr, /> __OBS_ALERT_ERROR_RATE_PERCENT__/);
    assert.match(expr, />= __OBS_ALERT_MIN_REQUESTS__/);
  });

  it("OBS-AC-2.3 names the unit in the alert and gives it the summary text of the concept with its values filled in (OBS-F-8, OBS-U-4)", () => {
    const summary = errorRateAlert(templatePath).annotations?.summary ?? "";
    assert.match(summary, /^Unit \{\{ \$labels\.service_name \}\}: /);
    assert.match(summary, /printf "%\.1f"/);
    assert.match(summary, / requests failed in the last 5 minutes\.$/);
  });

  it("OBS-AC-2.3 sends the alert to no address: no alertmanager is configured and the rule file names no receiver (OBS-F-8)", () => {
    const prometheus = readText("docker/observability/prometheus.template.yml");
    assert.doesNotMatch(prometheus, /alertmanagers?:/);
    assert.doesNotMatch(readFileSync(templatePath, "utf8"), /webhook|mailto/i);
  });
});

describe(
  "OBS-AC-2.3 Start script writes the thresholds into the alert rule file (OBS-F-28, OBS-T-38)",
  {
    skip: shellSkip,
  },
  () => {
    let out = "";
    before(() => {
      out = mkdtempSync(join(tmpdir(), "obs-alerts-"));
    });
    after(() => rmSync(out, { recursive: true, force: true }));

    it("OBS-AC-2.3 writes the rule file with the defaults 5 and 20 and leaves no placeholder (OBS-F-28)", () => {
      const result = render({}, out);
      assert.equal(result.status, 0, result.stdout);
      const file = join(out, "alert-rules.yml");
      assert.doesNotMatch(readFileSync(file, "utf8"), /__OBS_/);
      const { expr } = errorRateAlert(file);
      assert.match(expr, /> 5\b/);
      assert.match(expr, />= 20\b/);
    });

    it("OBS-AC-2.3 holds 7.5 as the threshold of 'High error rate' when OBS_ALERT_ERROR_RATE_PERCENT=7.5 and the other threshold at its default (OBS-T-38)", () => {
      const result = render({ OBS_ALERT_ERROR_RATE_PERCENT: "7.5" }, out);
      assert.equal(result.status, 0, result.stdout);
      const { expr } = errorRateAlert(join(out, "alert-rules.yml"));
      assert.match(expr, /> 7\.5\b/);
      assert.match(expr, />= 20\b/);
    });

    it("OBS-AC-2.3 writes a threshold with a leading zero as the number it means, never as an octal literal of PromQL (OBS-F-28, OBS-E-4)", () => {
      const result = render(
        { OBS_ALERT_ERROR_RATE_PERCENT: "010", OBS_ALERT_MIN_REQUESTS: "020" },
        out,
      );
      assert.equal(result.status, 0, result.stdout);
      const { expr } = errorRateAlert(join(out, "alert-rules.yml"));
      assert.match(expr, /> 10\b/);
      assert.match(expr, />= 20\b/);
      assert.doesNotMatch(expr, /\b0\d/);
    });

    it("OBS-AC-2.3 writes no rule file when a variable is invalid (OBS-E-4)", () => {
      const empty = mkdtempSync(join(tmpdir(), "obs-alerts-bad-"));
      try {
        const result = render({ OBS_ALERT_MIN_REQUESTS: "0" }, empty);
        assert.equal(result.status, 1);
        assert.equal(existsSync(join(empty, "alert-rules.yml")), false);
      } finally {
        rmSync(empty, { recursive: true, force: true });
      }
    });
  },
);

describe("OBS-AC-2.3 Rules reach the metric store and the alert list (OBS-F-8, OBS-F-9, OBS-C-3)", () => {
  const composeFile = parse(readText("docker-compose.yml")) as Compose;

  it("OBS-AC-2.3 lets the metric store load the rule file that its start script writes next to its configuration (OBS-F-28)", () => {
    const prometheus = parse(
      readText("docker/observability/prometheus.template.yml"),
    ) as { rule_files?: string[] };
    assert.deepEqual(prometheus.rule_files, ["alert-rules.yml"]);
    const start = readText("docker/observability/prometheus-start.sh");
    assert.match(start, /fill alert-rules\.template\.yml alert-rules\.yml/);
    assert.match(start, /fill prometheus\.template\.yml prometheus\.yml/);
    assert.match(start, /--config\.file="\$output_dir\/prometheus\.yml"/);
    assert.deepEqual(composeFile.services.prometheus.entrypoint, [
      "/bin/sh",
      "/obs/prometheus-start.sh",
    ]);
  });

  it("OBS-AC-2.3 shows the rules of the metric store in the alert list of the dashboard tool without a manual step (OBS-F-8, OBS-F-9)", () => {
    const sources = parse(
      readText(
        "docker/observability/grafana/provisioning/datasources/datasources.yaml",
      ),
    ) as {
      datasources: { uid: string; jsonData?: { manageAlerts?: boolean } }[];
    };
    const metrics = sources.datasources.find((s) => s.uid === "prometheus");
    assert.equal(metrics?.jsonData?.manageAlerts, true);
  });
});

describe(
  "OBS-AC-2.3 Offline rule test (OBS-T-33, OBS-C-3)",
  { skip: ruleToolSkip },
  () => {
    let dir = "";
    before(() => {
      dir = mkdtempSync(join(tmpdir(), "obs-rule-test-"));
      const result = render({}, dir);
      assert.equal(result.status, 0, result.stdout);
      copyFileSync(ruleTestPath, join(dir, "alert-error-rate.test.yml"));
    });
    after(() => rmSync(dir, { recursive: true, force: true }));

    it("OBS-AC-2.3 shows the states and the summary text of the five rows of example 5 with promtool test rules (OBS-F-17, OBS-F-8, OBS-U-4, OBS-T-33)", () => {
      const check = promtool(dir, "alert-error-rate.test.yml");
      assert.equal(check.status, 0, check.output);
      assert.match(check.output, /SUCCESS/);
    });
  },
);

// ---------------------------------------------------------------------------------------------
// Pipeline job `rule-test` (#164, OBS-T-33): the CI job `test` has neither promtool nor Docker,
// so the job `rule-test` runs the rule test on the pinned image of the metric store.
// ---------------------------------------------------------------------------------------------

type CiJob = {
  image?: string | { name: string; entrypoint?: string[] };
  stage?: string;
  needs?: (string | { job: string; artifacts?: boolean })[];
  variables?: Record<string, string>;
  script?: string[];
  allow_failure?: unknown;
};

describe("OBS-AC-2.3 Pipeline job rule-test (OBS-T-33, OBS-C-3)", () => {
  const ci = parse(readText(".gitlab-ci.yml")) as Record<
    string,
    CiJob | undefined
  >;
  const job = ci["rule-test"];

  it("OBS-AC-2.3 has a pipeline job rule-test on the image of the metric store pinned in the stack definition (OBS-T-33)", () => {
    assert.ok(job, "the job rule-test exists");
    const image = typeof job.image === "string" ? job.image : job.image?.name;
    assert.equal(image, prometheusImage);
    assert.equal(prometheusImage, "prom/prometheus:v3.15.1");
    assert.equal(job.stage, "test");
    assert.notEqual(job.allow_failure, true);
  });

  it("OBS-AC-2.3 runs promtool test rules in the job against the data file of example 5 and the rendered rule file (OBS-T-33)", () => {
    assert.ok(job, "the job rule-test exists");
    const script = (job.script ?? []).join("\n");
    assert.match(script, /promtool test rules/);
    assert.match(script, /alert-error-rate\.test\.yml/);
    // The start script writes alert-rules.yml into the folder of the data file, which names it.
    assert.equal(job.variables?.OBS_GENERATED_DIR, "tests/data/observability");
    assert.match(script, /cd tests\/data\/observability/);
    assert.match(readFileSync(ruleTestPath, "utf8"), /- alert-rules\.yml/);
  });

  it("OBS-AC-2.3 renders the rule file with the start script of the metric store before the rule test, in the same job (OBS-F-28, OBS-T-33)", () => {
    assert.ok(job, "the job rule-test exists");
    const script = job.script ?? [];
    const render = script.findIndex((line) =>
      /prometheus-start\.sh/.test(line),
    );
    const test = script.findIndex((line) => /promtool test rules/.test(line));
    assert.ok(render >= 0 && render < test, script.join("\n"));
    assert.equal(job.variables?.OBS_RENDER_ONLY, "1");
    assert.match(script.join("\n"), /promtool check config/);
  });

  it("OBS-AC-2.3 names the job rule-test in section 17 of the concept as the place where the rule test runs (OBS-T-33)", () => {
    const concept = readText("gam-ai-knowledge/concepts/observability.md");
    assert.match(concept, /runs them in the job `rule-test`/);
    assert.doesNotMatch(concept, /until the job `rule-test`/);
  });
});
