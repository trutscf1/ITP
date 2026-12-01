#!/bin/sh
# Start of the metric store (OBS-C-3, OBS-F-28, OBS-E-4). Since the scope cut of 2026-12-01 (#184)
# this script replaces the configuration step `obs-config`: it runs in the Prometheus container
# itself (BusyBox sh, sed, awk), so the stack needs no one-shot container for it.
#
# 1. It checks the variables below; an empty or missing value takes the default. For every invalid
#    variable it prints one line with the name and the reason, never the value, and exits with 1.
# 2. It writes the scrape configuration (prometheus.template.yml) and the alert rule file
#    (alert-rules.template.yml) with the checked values into OBS_GENERATED_DIR.
# 3. It starts Prometheus with them; extra arguments are handed on. With OBS_RENDER_ONLY=1 it stops
#    after step 2 (the tests and the pipeline job `rule-test` use that).
set -eu

template_dir="${OBS_TEMPLATE_DIR:-/obs}"
output_dir="${OBS_GENERATED_DIR:-/etc/prometheus/generated}"
problems=""

# check NAME KIND DEFAULT MIN MAX: sets NAME to its checked value, or records a problem line.
check() {
  name=$1
  kind=$2
  eval "value=\${$name:-}"
  [ -n "$value" ] || value=$3
  if [ "$kind" = integer ]; then
    pattern='^[0-9]+$'
    noun="an integer"
  else
    pattern='^[0-9]+([.][0-9]+)?$'
    noun="a number"
  fi
  if printf '%s\n' "$value" | grep -Eq "$pattern" &&
    awk -v v="$value" -v lo="$4" -v hi="$5" 'BEGIN { exit !(v + 0 >= lo + 0 && v + 0 <= hi + 0) }'; then
    # Written without leading zeros: PromQL reads 020 as an octal literal.
    value=$(printf '%s\n' "$value" | sed -E 's/^0+([0-9])/\1/')
    eval "$name=\$value"
  else
    problems="${problems}  $name: expected $noun between $4 and $5
"
  fi
}

check OBS_METRICS_RETENTION_DAYS integer 15 1 90
check OBS_ALERT_ERROR_RATE_PERCENT number 5 0.1 100
check OBS_ALERT_MIN_REQUESTS integer 20 1 100000
check WEB_PORT integer 3000 1 65535
check IDENTITY_PORT integer 3001 1 65535

if [ -n "$problems" ]; then
  printf 'Invalid configuration for the observability stack:\n%s' "$problems"
  exit 1
fi

# Every value is a checked number, so no value can change the structure of a written file.
fill() {
  sed -e "s/__OBS_ALERT_ERROR_RATE_PERCENT__/$OBS_ALERT_ERROR_RATE_PERCENT/g" \
    -e "s/__OBS_ALERT_MIN_REQUESTS__/$OBS_ALERT_MIN_REQUESTS/g" \
    -e "s/__WEB_PORT__/$WEB_PORT/g" \
    -e "s/__IDENTITY_PORT__/$IDENTITY_PORT/g" \
    "$template_dir/$1" >"$output_dir/$2"
}

mkdir -p "$output_dir"
fill prometheus.template.yml prometheus.yml
fill alert-rules.template.yml alert-rules.yml

if [ "${OBS_RENDER_ONLY:-}" = 1 ]; then
  exit 0
fi

exec /bin/prometheus \
  --config.file="$output_dir/prometheus.yml" \
  --storage.tsdb.path=/prometheus \
  --storage.tsdb.retention.time="${OBS_METRICS_RETENTION_DAYS}d" \
  "$@"
