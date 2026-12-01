import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

// Monitoring of the stack (gam-ai-knowledge/concepts/observability.md §16 and §17), reduced by the
// scope cut of 2026-12-01 (#184) to the metric store and the dashboard tool, metrics only: no
// profile, no collector, no log or trace store, no configuration step container. The file tests
// read the stack definition and the files of docker/observability as data; the start script tests
// run it with a POSIX shell; the stack tests at the end start the real stack and run only with
// STACK_TEST=1 (§17, "CI Test Constraints": until the pipeline offers a container runtime they run
// locally and the result is stated in the merge request).

const root = fileURLToPath(new URL("..", import.meta.url));
const monitoring = ["prometheus", "grafana"];
const obs = join(root, "docker", "observability");
const startScript = join(obs, "prometheus-start.sh");

type Service = {
  image?: string;
  profiles?: string[];
  mem_limit?: string;
  ports?: string[];
  entrypoint?: string[];
  environment?: Record<string, string>;
  volumes?: (string | { type?: string; target?: string })[];
  healthcheck?: { test?: string[] };
  depends_on?: Record<string, { condition?: string }>;
};
type Compose = { services: Record<string, Service> };

/** A compose reference such as ${NAME:-default}, written without a template placeholder. */
function reference(before: string, inside: string, after: string): string {
  return `${before}$\{${inside}}${after}`;
}

function readText(path: string): string {
  return readFileSync(join(root, path), "utf8");
}

function readCompose(): Compose {
  return parse(readText("docker-compose.yml")) as Compose;
}

function memoryInMegabytes(limit: string | undefined): number {
  const match = /^(\d+)([mg])$/.exec(limit ?? "");
  assert.ok(match, `memory limit "${limit}" is not of the form 192m or 1g`);
  return Number(match[1]) * (match[2] === "g" ? 1024 : 1);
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

/** Runs the start script in render-only mode with the given variables. */
function renderStart(env: Record<string, string>, out: string) {
  return spawnSync("sh", [startScript], {
    env: {
      PATH: process.env.PATH ?? "",
      OBS_RENDER_ONLY: "1",
      OBS_TEMPLATE_DIR: obs,
      OBS_GENERATED_DIR: out,
      ...env,
    },
    encoding: "utf8",
  });
}

describe("OBS-AC-1.5 Monitoring in the stack (OBS-F-5, OBS-T-5; scope cut #184)", () => {
  const services = readCompose().services;

  it("OBS-AC-1.5 starts the metric store and the dashboard tool with the stack, without a profile", () => {
    for (const name of monitoring) {
      assert.ok(services[name], `${name} is missing`);
      assert.equal(services[name]?.profiles, undefined, name);
    }
    assert.doesNotMatch(readText(".env.example"), /^COMPOSE_PROFILES=/m);
  });

  it("OBS-AC-1.5 runs no collector, log store, trace store, or configuration step container (#184)", () => {
    for (const name of ["obs-config", "collector", "loki", "tempo"]) {
      assert.equal(services[name], undefined, name);
    }
  });

  it("OBS-AC-1.5 gives both containers a health check (OBS-F-5, SCF-F-20)", () => {
    for (const name of monitoring) {
      assert.ok(
        services[name]?.healthcheck?.test,
        `${name} has no health check`,
      );
    }
  });

  it("OBS-AC-1.5 lets no unit depend on the monitoring, so an invalid configuration stops only the monitoring (OBS-E-4)", () => {
    for (const [name, service] of Object.entries(services)) {
      if (monitoring.includes(name)) continue;
      for (const dependency of Object.keys(service.depends_on ?? {})) {
        assert.equal(
          monitoring.includes(dependency),
          false,
          `${name} depends on ${dependency}`,
        );
      }
    }
  });

  it("OBS-AC-1.5 starts the dashboard tool only after the metric store is healthy (OBS-F-5, OBS-NF-7)", () => {
    assert.deepEqual(services.grafana?.depends_on, {
      prometheus: { condition: "service_healthy" },
    });
  });

  it("OBS-AC-1.5 starts the metric store through its start script and hands it its variables by name, with their defaults (OBS-F-28, OBS-E-4)", () => {
    const prometheus = services.prometheus;
    assert.deepEqual(prometheus?.entrypoint, [
      "/bin/sh",
      "/obs/prometheus-start.sh",
    ]);
    assert.ok(prometheus?.volumes?.includes("./docker/observability:/obs:ro"));
    const env = prometheus?.environment ?? {};
    for (const name of [
      "OBS_METRICS_RETENTION_DAYS",
      "OBS_ALERT_ERROR_RATE_PERCENT",
      "OBS_ALERT_MIN_REQUESTS",
    ]) {
      assert.match(env[name] ?? "", new RegExp(`^\\$\\{${name}:-`), name);
      assert.match(readText(".env.example"), new RegExp(`^${name}=`, "m"));
    }
    assert.match(env.WEB_PORT ?? "", /^\$\{WEB_PORT:\?/);
    // identity has no metrics since ADR-0012, so the metric store needs no port of it.
    assert.equal(env.IDENTITY_PORT, undefined);
  });

  it("OBS-AC-1.5 writes the generated files into a tmpfs that the start script uses by default (OBS-F-28)", () => {
    const tmpfs = (services.prometheus?.volumes ?? []).find(
      (volume) => typeof volume === "object" && volume.type === "tmpfs",
    );
    assert.ok(tmpfs && typeof tmpfs === "object");
    assert.equal(tmpfs.target, "/etc/prometheus/generated");
    assert.match(
      readText("docker/observability/prometheus-start.sh"),
      /OBS_GENERATED_DIR:-\/etc\/prometheus\/generated/,
    );
  });
});

describe("OBS-AC-1.5 Limits, retention, and ports of the monitoring (OBS-NF-4, OBS-NF-7, OBS-NF-8, OBS-F-5, OBS-T-17)", () => {
  const services = readCompose().services;

  it("OBS-AC-1.5 limits the memory of the two containers to 1536 MB together (OBS-NF-8)", () => {
    const total = monitoring
      .map((name) => memoryInMegabytes(services[name]?.mem_limit))
      .reduce((sum, megabytes) => sum + megabytes, 0);
    assert.ok(total <= 1536, `${total} MB are more than 1536 MB`);
  });

  it("OBS-AC-1.5 publishes no host port except the dashboard tool on 127.0.0.1 and OBS_DASHBOARD_PORT (OBS-NF-7)", () => {
    assert.equal(services.prometheus?.ports, undefined);
    assert.deepEqual(services.grafana?.ports, [
      reference("127.0.0.1:", "OBS_DASHBOARD_PORT:-3300", ":3000"),
    ]);
  });

  it("OBS-AC-1.5 takes the retention of the metric store from its variable (OBS-NF-4)", () => {
    assert.match(
      readText("docker/observability/prometheus-start.sh"),
      /--storage\.tsdb\.retention\.time="\$\{OBS_METRICS_RETENTION_DAYS\}d"/,
    );
  });

  it("OBS-AC-1.5 pins both images to a version, never latest (SCF-AC-2.5, SCF-AC-5.3)", () => {
    for (const name of monitoring) {
      assert.match(
        services[name]?.image?.split(":")[1] ?? "",
        /^v?\d+\.\d+/,
        name,
      );
    }
  });

  it("OBS-AC-1.5 switches update checks, usage reporting, plugin downloads, login form, and self-registration of the dashboard tool off (OBS-NF-1, OBS-F-10)", () => {
    const env = services.grafana?.environment ?? {};
    assert.equal(env.GF_ANALYTICS_REPORTING_ENABLED, "false");
    assert.equal(env.GF_ANALYTICS_CHECK_FOR_UPDATES, "false");
    assert.equal(env.GF_ANALYTICS_CHECK_FOR_PLUGIN_UPDATES, "false");
    assert.equal(env.GF_PLUGINS_PREINSTALL_DISABLED, "true");
    assert.equal(env.GF_AUTH_DISABLE_LOGIN_FORM, "true");
    assert.equal(env.GF_USERS_ALLOW_SIGN_UP, "false");
    assert.equal(env.GF_AUTH_ANONYMOUS_ORG_ROLE, "Viewer");
  });
});

describe(
  "OBS-AC-1.5 Start script, check part (OBS-F-28, OBS-E-4, OBS-T-37)",
  {
    skip: shellSkip,
  },
  () => {
    let out = "";
    before(() => {
      out = mkdtempSync(join(tmpdir(), "obs-start-"));
    });
    after(() => rmSync(out, { recursive: true, force: true }));

    it("OBS-AC-1.5 prints one line per invalid variable with name and reason, never the value, and exits with 1 (OBS-E-4, OBS-T-37)", () => {
      const result = renderStart(
        { OBS_METRICS_RETENTION_DAYS: "95", WEB_PORT: "70000" },
        out,
      );
      assert.equal(result.status, 1);
      const printed = `${result.stdout}${result.stderr}`;
      assert.equal(
        printed,
        [
          "Invalid configuration for the observability stack:",
          "  OBS_METRICS_RETENTION_DAYS: expected an integer between 1 and 90",
          "  WEB_PORT: expected an integer between 1 and 65535",
          "",
        ].join("\n"),
      );
      assert.doesNotMatch(printed, /\b95\b|\b70000\b/);
    });

    it("OBS-AC-1.5 names every invalid value of the decimal and integer variables with its range and writes nothing (OBS-E-4)", () => {
      const empty = mkdtempSync(join(tmpdir(), "obs-start-bad-"));
      try {
        const result = renderStart(
          {
            OBS_METRICS_RETENTION_DAYS: "0",
            OBS_ALERT_ERROR_RATE_PERCENT: "abc",
            OBS_ALERT_MIN_REQUESTS: "2.5",
          },
          empty,
        );
        assert.equal(result.status, 1);
        assert.equal(
          result.stdout,
          [
            "Invalid configuration for the observability stack:",
            "  OBS_METRICS_RETENTION_DAYS: expected an integer between 1 and 90",
            "  OBS_ALERT_ERROR_RATE_PERCENT: expected a number between 0.1 and 100",
            "  OBS_ALERT_MIN_REQUESTS: expected an integer between 1 and 100000",
            "",
          ].join("\n"),
        );
        assert.equal(existsSync(join(empty, "prometheus.yml")), false);
        assert.equal(existsSync(join(empty, "alert-rules.yml")), false);
      } finally {
        rmSync(empty, { recursive: true, force: true });
      }
    });

    it("OBS-AC-1.5 exits with 0 for the defaults and writes the scrape configuration and the alert rule file without a placeholder (OBS-F-28)", () => {
      const result = renderStart({}, out);
      assert.equal(result.status, 0, result.stdout + result.stderr);
      assert.equal(result.stdout, "");
      for (const file of ["prometheus.yml", "alert-rules.yml"]) {
        assert.doesNotMatch(
          readFileSync(join(out, file), "utf8"),
          /__[A-Z_]+__/,
        );
      }
    });

    it("OBS-AC-1.5 takes an empty value as missing and uses the default; accepts the limits of the valid range (OBS-F-28)", () => {
      const result = renderStart(
        {
          OBS_METRICS_RETENTION_DAYS: "90",
          OBS_ALERT_MIN_REQUESTS: "",
          OBS_ALERT_ERROR_RATE_PERCENT: "0.1",
          WEB_PORT: "1",
        },
        out,
      );
      assert.equal(result.status, 0, result.stdout + result.stderr);
    });
  },
);

describe(
  "OBS-F-11 Scrape targets: the metric store scrapes web only (#184, ADR-0012)",
  {
    skip: shellSkip,
  },
  () => {
    type ScrapeConfig = {
      job_name: string;
      metrics_path?: string;
      static_configs: { targets: string[]; labels?: Record<string, string> }[];
    };
    let out = "";
    before(() => {
      out = mkdtempSync(join(tmpdir(), "obs-scrape-"));
    });
    after(() => rmSync(out, { recursive: true, force: true }));

    it("OBS-F-11 scrapes /metrics of web on the port of .env and labels it with its unit; identity, which has no metrics, is no target", () => {
      const result = renderStart({ WEB_PORT: "3100" }, out);
      assert.equal(result.status, 0, result.stdout + result.stderr);
      const config = parse(
        readFileSync(join(out, "prometheus.yml"), "utf8"),
      ) as {
        scrape_configs: ScrapeConfig[];
        rule_files: string[];
        otlp?: unknown;
      };
      assert.deepEqual(
        config.scrape_configs.map((scrape) => [
          scrape.job_name,
          scrape.metrics_path,
          scrape.static_configs[0]?.targets,
          scrape.static_configs[0]?.labels?.service_name,
        ]),
        [["web", "/metrics", ["web:3100"], "web"]],
      );
      assert.deepEqual(config.rule_files, ["alert-rules.yml"]);
      assert.equal(config.otlp, undefined);
    });

    it("OBS-F-11 puts the metric store on the network of web", () => {
      const services = readCompose().services as Record<
        string,
        { networks?: string[] }
      >;
      assert.ok(services.web?.networks?.includes("backend"));
      assert.ok(services.prometheus?.networks?.includes("backend"));
    });
  },
);

describe("OBS-NF-7 /metrics of web is internal only (ADR-0012)", () => {
  it("OBS-NF-7 lets the reverse proxy answer /metrics and every path below it with 404 before any route to web", () => {
    const caddyfile = readText("docker/Caddyfile");
    assert.match(caddyfile, /@metrics path \/metrics \/metrics\/\*/);
    const refused = caddyfile.search(/handle @metrics \{\s*respond 404\s*\}/);
    const toWeb = caddyfile.search(/reverse_proxy\s+web:/);
    assert.ok(refused >= 0 && refused < toWeb, caddyfile);
  });

  it("OBS-NF-7 publishes no host port of web, so only the internal network reaches /metrics directly", () => {
    const services = readCompose().services;
    assert.equal(services.web?.ports, undefined);
  });
});

// OBS-F-16 derives from OBS-AC-1.3 (concept §4); the end-to-end proof of that criterion is OBS-T-3
// in slice 7, this test covers the proxy part that slice 1 delivers.
describe("OBS-AC-1.3 Proxy removes outside trace headers (OBS-F-16)", () => {
  it("OBS-AC-1.3 removes traceparent, tracestate, and baggage from every incoming request before forwarding it (OBS-F-16)", () => {
    const caddyfile = readText("docker/Caddyfile");
    for (const header of ["traceparent", "tracestate", "baggage"]) {
      assert.match(
        caddyfile,
        new RegExp(`request_header -${header}\\b`),
        header,
      );
    }
  });
});

// ---------------------------------------------------------------------------------------------
// Stack tests: start the monitoring of the real stack. STACK_TEST=1 switches them on (needs Docker
// with Compose v2 and the images; the first run pulls them).
// ---------------------------------------------------------------------------------------------

const skipReason =
  process.env.STACK_TEST === "1"
    ? false
    : "stack test: set STACK_TEST=1 to start the stack with Docker (OBS-T-5 runs locally until CI offers a container runtime, §17)";
const composeArgs = [
  "compose",
  "-p",
  "stash-obs-test",
  "--env-file",
  ".env.example",
  "-f",
  "docker-compose.yml",
];

function compose(args: string[]): string {
  return execFileSync("docker", [...composeArgs, ...args], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, OBS_DASHBOARD_PORT: "3392" },
    maxBuffer: 32 * 1024 * 1024,
  });
}

describe("OBS-AC-1.5 Started stack (OBS-T-5)", { skip: skipReason }, () => {
  before(() => {
    compose([
      "up",
      "-d",
      "--wait",
      "--wait-timeout",
      "180",
      "prometheus",
      "grafana",
    ]);
  });
  after(() => {
    compose(["down", "-v"]);
  });

  it("OBS-AC-1.5 starts the metric store and the dashboard tool healthy (OBS-F-5, OBS-T-5)", () => {
    const states = compose(["ps", "--format", "json"])
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as { Service: string; Health: string });
    for (const name of monitoring) {
      assert.equal(
        states.find((state) => state.Service === name)?.Health,
        "healthy",
        name,
      );
    }
  });

  it("OBS-F-11 lists web as the only scrape target of the metric store", () => {
    const answer = compose([
      "exec",
      "-T",
      "grafana",
      "curl",
      "-s",
      "http://prometheus:9090/api/v1/targets",
    ]);
    const targets = (
      JSON.parse(answer) as {
        data: { activeTargets: { labels: { job: string } }[] };
      }
    ).data.activeTargets.map((target) => target.labels.job);
    assert.deepEqual([...targets].sort(), ["web"]);
  });
});
