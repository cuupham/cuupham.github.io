#!/usr/bin/env bash
set -euo pipefail

usage() {
    cat <<'HELP'
Usage: scripts/run-playwright.sh (--affected | --full) [--dry-run | --print]
       scripts/run-playwright.sh --help

  --affected  Run npm run check, site.spec.js article assertions, and article-surface.spec.js.
  --full      Run every tests/*.spec.js in its own Playwright invocation.
  --dry-run   Print the exact commands without running them (--print is an alias).
  --help      Show this help.

All test commands use TOBIRIFT_TEST_PORT=4180.
Exit codes and the last 40 lines of each failure go to test-results/playwright-last-run.txt.
HELP
}

mode=
dry_run=false
for flag in "$@"; do
    case "$flag" in
        --help) usage; exit 0 ;;
        --affected|--full)
            if [[ -n "$mode" ]]; then usage >&2; exit 2; fi
            mode=$flag
            ;;
        --dry-run|--print) dry_run=true ;;
        *) usage >&2; exit 2 ;;
    esac
done
if [[ -z "$mode" ]]; then usage >&2; exit 2; fi

cd -- "${BASH_SOURCE[0]%/*}/.."
export TOBIRIFT_TEST_PORT=4180

# site.spec.js titles identify the article URLs (including legacy redirects)
# and the article registry, listing and template assertions.
# article-surface.spec.js covers article rendering across widths and themes.
article_titles='/bai-viet[./-]|article (registries|list|template|id)'

report=test-results/playwright-last-run.txt
first_failure=0
if [[ "$dry_run" == false ]]; then
    mkdir -p -- test-results
    : > "$report"
    output=$(mktemp)
    trap 'rm -f -- "$output"' EXIT
fi

run_check() {
    local label=$1 code=0
    shift
    if [[ "$dry_run" == true ]]; then
        printf 'TOBIRIFT_TEST_PORT=4180'
        printf ' %q' "$@"
        printf '\n'
        return
    fi
    "$@" > "$output" 2>&1 || code=$?
    printf '%s exit=%d\n' "$label" "$code" >> "$report"
    if (( code == 0 )); then
        printf 'PASS %s (exit 0)\n' "$label"
    else
        printf 'FAIL %s (exit %d)\n' "$label" "$code"
        tail -n 40 -- "$output" >> "$report"
        printf '\n' >> "$report"
        if (( first_failure == 0 )); then first_failure=$code; fi
    fi
}

if [[ "$mode" == --affected ]]; then
    run_check 'npm run check' npm run check
    run_check tests/site.spec.js npx playwright test tests/site.spec.js --grep "$article_titles"
    run_check tests/article-surface.spec.js npx playwright test tests/article-surface.spec.js
else
    shopt -s nullglob
    specs=(tests/*.spec.js)
    if (( ${#specs[@]} == 0 )); then
        printf 'No tests/*.spec.js files found.\n' >&2
        exit 1
    fi
    for spec in "${specs[@]}"; do
        run_check "$spec" npx playwright test "$spec"
    done
fi
exit "$first_failure"
