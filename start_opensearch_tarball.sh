#!/usr/bin/env bash
# Alternative to Docker: run OpenSearch from the official "min" tarball with a local JDK.
# This is how the project was developed and tested (macOS arm64, OpenSearch 2.18.0, Temurin JDK 21.0.5).
#
# Usage:  OPENSEARCH_HOME=/path/to/opensearch-2.18.0  JAVA_HOME=/path/to/jdk  scripts/start_opensearch_tarball.sh
#   1. Download https://artifacts.opensearch.org/releases/core/opensearch/2.18.0/opensearch-min-2.18.0-linux-x64.tar.gz
#      (or -linux-arm64) and extract it. The "min" distribution has no plugins (no security plugin).
#   2. Linux: the tarball bundles a JDK. macOS: delete its bundled (Linux) jdk/ folder and set
#      JAVA_HOME to a macOS JDK 21 (e.g. Eclipse Temurin).
set -euo pipefail
: "${OPENSEARCH_HOME:?set OPENSEARCH_HOME to the extracted opensearch-2.18.0 folder}"
CONF="$OPENSEARCH_HOME/config/opensearch.yml"
if ! grep -q "discovery.type: single-node" "$CONF"; then
  cat >> "$CONF" <<'EOF'
cluster.name: crease-court
discovery.type: single-node
network.host: 127.0.0.1
http.port: 9200
EOF
fi
# Linux tarballs bundle a JDK; on macOS (or to override) set JAVA_HOME to a JDK 21.
if [ -n "${JAVA_HOME:-}" ]; then export OPENSEARCH_JAVA_HOME="$JAVA_HOME"; fi
export OPENSEARCH_JAVA_OPTS="${OPENSEARCH_JAVA_OPTS:--Xms512m -Xmx512m}"
exec "$OPENSEARCH_HOME/bin/opensearch"
