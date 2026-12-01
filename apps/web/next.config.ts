import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The metrics client is loaded from node_modules, not bundled, so the instrumentation hook and
  // the route /metrics use one copy of it in the server process (src/metrics/request-metrics.ts).
  serverExternalPackages: ["@prometheus-io/client"],
};

export default nextConfig;
