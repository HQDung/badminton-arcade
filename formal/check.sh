#!/usr/bin/env bash
# Check the bounded TLA+ model of server/roomCore.ts with TLC.
# Usage:
#   bash formal/check.sh            # prove the safe invariants
#   bash formal/check.sh --findings # replay the two counterexamples (expects violations)
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
jar="${TLA2TOOLS_JAR:-$here/.tla/tla2tools.jar}"
url="https://github.com/tlaplus/tlaplus/releases/download/v1.8.0/tla2tools.jar"
sha="23fd7a13617b05a86f2ed3de0d86776968fa1f4096bbff2f5db98190728d091d"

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

cp "$here/PvpRoom.tla" "$here/PvpRoom.cfg" "$here/PvpRoom-ready.cfg" "$here/PvpRoom-rematch.cfg" "$work/"

run_tlc() {
  local cfg="$1"
  (cd "$work" && java -XX:+UseParallelGC -cp "$jar" tlc2.TLC -config "$cfg" -workers 1 -metadir "$work/meta" PvpRoom.tla)
}

if [[ "${1:-}" == "--findings" ]]; then
  for spec in "PvpRoom-ready.cfg:ReadyStartsMatch" "PvpRoom-rematch.cfg:RematchStartsMatch"; do
    cfg="${spec%%:*}"
    invariant="${spec##*:}"
    echo "== expecting $invariant to fail =="
    out="$(run_tlc "$cfg" 2>&1 || true)"
    if ! grep -q "Invariant $invariant is violated" <<<"$out"; then
      echo "$out"
      echo "Expected $invariant to be violated, but TLC did not report it." >&2
      exit 1
    fi
    echo "$out" | grep -E "Invariant $invariant is violated|^State [0-9]+:|Model checking completed" | head -20
  done
  exit 0
fi

out="$(run_tlc "PvpRoom.cfg" 2>&1)"
echo "$out" | tail -12
if ! grep -q "Model checking completed. No error has been found." <<<"$out"; then
  echo "TLC did not finish cleanly." >&2
  exit 1
fi
