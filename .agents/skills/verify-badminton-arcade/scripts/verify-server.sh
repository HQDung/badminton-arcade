#!/usr/bin/env bash
set -euo pipefail

RUN_ID="${RUN_ID:-default}"
PORT="${PORT:-4173}"
STATE_DIR="/tmp/verify-badminton-arcade-${RUN_ID}"
EVIDENCE_DIR="${EVIDENCE_DIR:-/tmp/verify-badminton-arcade-evidence/${RUN_ID}}"
REPO_ROOT="$(cd "$(dirname "$0")/../../../.." && pwd)"
URL="http://127.0.0.1:${PORT}/"

fail() {
  echo "FAIL: $1" >&2
  exit 1
}

print_bundle() {
  [[ -d "$REPO_ROOT/dist/assets" ]] || fail "dist/assets missing in $REPO_ROOT — run 'npm run build' first"
  local total=0 largest=0 largest_name=""
  local size name
  while IFS= read -r file; do
    size="$(stat -f%z "$file")"
    name="$(basename "$file")"
    total=$((total + size))
    if (( size > largest )); then
      largest=$size
      largest_name="$name"
    fi
  done < <(find "$REPO_ROOT/dist/assets" -maxdepth 1 -name '*.js' -type f)
  echo "bundle: total_js_kb=$((total / 1024)) largest=${largest_name} largest_kb=$((largest / 1024))"
}

cmd="${1:-}"

case "$cmd" in
  start)
    if [[ -f "$STATE_DIR/server.pid" ]]; then
      old_pid="$(cat "$STATE_DIR/server.pid")"
      if [[ -n "$old_pid" ]] && kill -0 "$old_pid" 2>/dev/null; then
        fail "server already running for run_id=$RUN_ID (pid=$old_pid); run '$0 stop' first or pick another RUN_ID"
      fi
    fi
    if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN -t 2>/dev/null | grep -q .; then
      fail "port $PORT already has a listener; refusing to double-drive — pick another PORT or stop the other server"
    fi
    [[ -f "$REPO_ROOT/dist/index.html" ]] || fail "dist/index.html missing in $REPO_ROOT — run 'npm run build' first"

    mkdir -p "$STATE_DIR" "$EVIDENCE_DIR"

    cd "$REPO_ROOT"
    nohup "$REPO_ROOT/node_modules/.bin/vite" preview --host 127.0.0.1 --port "$PORT" --strictPort \
      >"$STATE_DIR/server.log" 2>&1 </dev/null &
    pid=$!
    echo "$pid" > "$STATE_DIR/server.pid"
    echo "$PORT" > "$STATE_DIR/port"
    echo "$URL" > "$STATE_DIR/url"
    git -C "$REPO_ROOT" rev-parse --short HEAD > "$STATE_DIR/git_sha"

    ready=0
    for _ in $(seq 1 30); do
      if ! kill -0 "$pid" 2>/dev/null; then
        break
      fi
      if curl -fsS "$URL" 2>/dev/null | grep -q '<title>Badminton Arcade</title>'; then
        ready=1
        break
      fi
      sleep 0.5
    done

    if [[ "$ready" != "1" ]]; then
      kill "$pid" 2>/dev/null || true
      echo "FAIL: server did not become ready within 15s (pid=$pid)" >&2
      echo "--- tail of server.log ---" >&2
      tail -20 "$STATE_DIR/server.log" 2>/dev/null >&2 || echo "(no server.log)" >&2
      rm -rf "$STATE_DIR"
      exit 1
    fi

    echo "URL=$URL"
    echo "PID=$pid"
    echo "STATE_DIR=$STATE_DIR"
    echo "EVIDENCE_DIR=$EVIDENCE_DIR"
    ;;

  doctor)
    [[ -f "$STATE_DIR/server.pid" ]] || fail "no server.pid in $STATE_DIR — is the server started for run_id=$RUN_ID?"
    pid="$(cat "$STATE_DIR/server.pid")"
    kill -0 "$pid" 2>/dev/null || fail "recorded pid $pid is not alive"

    listeners="$(lsof -nP -iTCP:"$PORT" -sTCP:LISTEN -t 2>/dev/null || true)"
    if ! echo "$listeners" | grep -qx "$pid"; then
      children="$(pgrep -P "$pid" 2>/dev/null || true)"
      matched=0
      for child in $children; do
        if echo "$listeners" | grep -qx "$child"; then
          matched=1
          break
        fi
      done
      [[ "$matched" == "1" ]] || fail "port $PORT listener ($listeners) is not the recorded pid $pid or its child — refusing to trust this server"
    fi

    body="$(curl -fsS "$URL" 2>/dev/null)" || fail "curl $URL did not return 200"
    echo "$body" | grep -q '<title>Badminton Arcade</title>' || fail "$URL missing <title>Badminton Arcade</title>"
    [[ -f "$REPO_ROOT/dist/index.html" ]] || fail "dist/index.html missing in $REPO_ROOT"

    sha="$(cat "$STATE_DIR/git_sha" 2>/dev/null || echo unknown)"
    echo "OK: url=$URL pid=$pid sha=$sha evidence=$EVIDENCE_DIR"
    print_bundle
    ;;

  bundle)
    print_bundle
    ;;

  stop)
    if [[ -f "$STATE_DIR/server.pid" ]]; then
      pid="$(cat "$STATE_DIR/server.pid")"
      if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
        kill "$pid" 2>/dev/null || true
        for _ in $(seq 1 6); do
          kill -0 "$pid" 2>/dev/null || break
          sleep 0.5
        done
        if kill -0 "$pid" 2>/dev/null; then
          kill -9 "$pid" 2>/dev/null || true
        fi
      fi
    fi
    rm -rf "$STATE_DIR"
    echo "STOPPED: run_id=$RUN_ID (evidence preserved at $EVIDENCE_DIR)"
    ;;

  *)
    echo "usage: $0 start|doctor|bundle|stop" >&2
    exit 2
    ;;
esac
