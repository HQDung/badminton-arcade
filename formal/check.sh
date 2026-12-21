#!/usr/bin/env bash
# Check the bounded TLA+ model of server/roomCore.ts with TLC.
# Usage: bash formal/check.sh   # prove every invariant in PvpRoom.cfg
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
jar="${TLA2TOOLS_JAR:-$here/.tla/tla2tools.jar}"
url="https://github.com/tlaplus/tlaplus/releases/download/v1.8.0/tla2tools.jar"
sha="b6cd3c359d6b9f5ee8af6699fb8e0e87606cbbff644954fbe79fd8f4b68da6f7"

if [[ ! -f "$jar" ]]; then
  mkdir -p "$(dirname "$jar")"
  echo "Downloading TLA+ tools v1.8.0 to $jar"
  curl -sSL --fail -o "$jar" "$url"
fi

if command -v shasum >/dev/null 2>&1; then
  actual="$(shasum -a 256 "$jar" | awk '{print $1}')"
else
  actual="$(sha256sum "$jar" | awk '{print $1}')"
fi
if [[ "$actual" != "$sha" ]]; then
  echo "Unexpected SHA-256 for $jar: $actual" >&2
  exit 1
fi

work="$(mktemp -d "${TMPDIR:-/tmp}/pvp-room-tla.XXXXXX")"
trap 'rm -rf "$work"' EXIT

cp "$here/PvpRoom.tla" "$here/PvpRoom.cfg" "$work/"

status=0
out="$(cd "$work" && java -XX:+UseParallelGC -cp "$jar" tlc2.TLC -config "PvpRoom.cfg" -workers 1 -metadir "$work/meta" PvpRoom.tla 2>&1)" || status=$?
echo "$out" | tail -12
if [[ "$status" -eq 0 ]] && grep -q "Model checking completed. No error has been found." <<<"$out"; then
  exit 0
fi
echo "$out" | grep -E '^Error:|violated|Model checking completed' | head -20 >&2 || true
echo "TLC did not finish cleanly." >&2
exit 1
