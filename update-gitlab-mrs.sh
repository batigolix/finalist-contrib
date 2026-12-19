#!/usr/bin/env bash
# AI generated
# update-gitlab-mrs.sh — snapshot of open merge requests on git.drupalcode.org
# for all Finalist Drupal projects in projects.js.
#
# Merge requests live on GitLab for every project, regardless of where the
# issue queue lives (issues_source drupal.org or gitlab), so this script
# fetches all projects. It writes mrs.js from scratch on every run and does
# not touch projects.js or issues.js.
#
# Finalist authorship is matched case-insensitively against both the GitLab
# username and the display name, using finalist-maintainers.txt.

set -euo pipefail

# ─── Defaults ────────────────────────────────────────────────────────────
PROJECTS_FILE="projects.js"
MAINTAINERS_FILE="finalist-maintainers.txt"
OUTPUT_DIR="."
PARALLEL=5
PER_PAGE=100
API_BASE="https://git.drupalcode.org/api/v4"

usage() {
  cat <<EOF
Usage: $(basename "$0") [OPTIONS]

Options:
  --projects FILE       Projects file (default: projects.js — either .js or .json)
  --maintainers FILE    Finalist maintainers list (default: finalist-maintainers.txt)
  --output-dir DIR      Output directory (default: .)
  -h, --help            Show this message
EOF
}

# Extract the projects array from a .js (window.xxxData = {..., projects: [...]};)
# or .json file. Tolerates both wrapper-object and bare-array formats.
projects_json() {
  case "$PROJECTS_FILE" in
    *.js) sed '1d; s/^window\.[a-zA-Z]*Data = //; s/;$//' "$PROJECTS_FILE" ;;
    *)    cat "$PROJECTS_FILE" ;;
  esac | jq 'if type == "array" then . else .projects end'
}

# ─── Parse args ──────────────────────────────────────────────────────────
while [[ $# -gt 0 ]]; do
  case "$1" in
    --projects)    PROJECTS_FILE="$2"; shift 2 ;;
    --maintainers) MAINTAINERS_FILE="$2"; shift 2 ;;
    --output-dir)  OUTPUT_DIR="$2"; shift 2 ;;
    -h|--help)     usage; exit 0 ;;
    *)             echo "Unknown option: $1" >&2; usage >&2; exit 2 ;;
  esac
done

# ─── Prereqs ─────────────────────────────────────────────────────────────
command -v curl >/dev/null || { echo "curl required" >&2; exit 2; }
command -v jq   >/dev/null || { echo "jq required"   >&2; exit 2; }
[ -f "$PROJECTS_FILE" ] || { echo "projects file not found: $PROJECTS_FILE" >&2; exit 2; }

TMPDIR=$(mktemp -d -t update-gitlab-mrs.XXXXXX)
trap 'rm -rf "$TMPDIR"' EXIT

# ─── Fetch open merge requests for one project across all pages ─────────
fetch_gitlab_mrs() {
  local slug="$1"
  local out="$TMPDIR/mr-$slug.json"
  local combined="$TMPDIR/mr-$slug.pages.jsonl"
  local project_path="project%2F${slug}"
  local page=1
  : > "$combined"
  while :; do
    local tmp="$TMPDIR/mr-$slug.p${page}.json"
    local url="${API_BASE}/projects/${project_path}/merge_requests?state=opened&per_page=${PER_PAGE}&page=${page}"
    if ! curl -sS --compressed --fail -H "Accept: application/json" -o "$tmp" "$url"; then
      echo "  ✗ $slug: GitLab fetch failed on page $page" >&2
      return 0
    fi
    local count
    count=$(jq 'length' "$tmp")
    [ "$count" -eq 0 ] && break
    cat "$tmp" >> "$combined"
    [ "$count" -lt "$PER_PAGE" ] && break
    page=$((page + 1))
  done
  if [ -s "$combined" ]; then
    jq -s 'add' "$combined" > "$out"
  else
    echo '[]' > "$out"
  fi
}
export -f fetch_gitlab_mrs
export TMPDIR API_BASE PER_PAGE

# ─── Load projects + Finalist maintainers ───────────────────────────────
PROJECTS_JSON=$(projects_json)
PROJECTS_COUNT=$(jq 'length' <<<"$PROJECTS_JSON")

if [ -f "$MAINTAINERS_FILE" ]; then
  FINALIST_JSON=$(grep -v '^[[:space:]]*$' "$MAINTAINERS_FILE" \
    | jq -R 'ascii_downcase | gsub("^\\s+|\\s+$"; "")' | jq -s '.')
else
  echo "⚠ $MAINTAINERS_FILE not found — no MR will be marked as Finalist" >&2
  FINALIST_JSON='[]'
fi

echo "Fetching open MRs for $PROJECTS_COUNT projects (parallel=$PARALLEL)..." >&2

jq -r '.[] | .machine_name' <<<"$PROJECTS_JSON" \
  | xargs -n 1 -P "$PARALLEL" bash -c 'fetch_gitlab_mrs "$1"' _

# ─── Parse each response into the MR schema ─────────────────────────────
echo "Processing..." >&2

TITLE_MAP=$(jq 'map({key: .machine_name, value: .title}) | from_entries' <<<"$PROJECTS_JSON")
FAILED=0

while IFS= read -r slug; do
  in="$TMPDIR/mr-$slug.json"
  if [ ! -f "$in" ]; then
    FAILED=$((FAILED + 1))
    continue
  fi

  parsed=$(jq --arg slug "$slug" \
              --argjson titles "$TITLE_MAP" \
              --argjson finalist "$FINALIST_JSON" '
    def to_iso: sub("\\.[0-9]+Z$"; "Z");
    def is_finalist($u):
      ([$u.username, $u.name] | map(ascii_downcase)) as $ids
      | any($finalist[]; . as $f | $ids | index($f));
    # Drupal convention: source branch starts with the issue number,
    # e.g. "3437875-reroll-3.0.1". Fall back to "#1234567" / "1234567:" in the title.
    def issue_nid:
      ((.source_branch | (capture("^(?<n>[0-9]{4,})-") | .n)?)
       // (.title | (capture("#(?<n>[0-9]{4,})") | .n)?)
       // (.title | (capture("^(?<n>[0-9]{4,}):") | .n)?)
       // null);
    map(issue_nid as $nid | {
      project: $slug,
      project_title: ($titles[$slug] // $slug),
      iid: .iid,
      title: .title,
      url: .web_url,
      author: .author.username,
      author_name: .author.name,
      finalist: is_finalist(.author),
      # Project-Update-Bot is not flagged as bot by GitLab; match on name too.
      bot: ((.author.bot // false) or (.author.username | test("bot$"; "i"))),
      draft: (.draft // false),
      merge_status: (if .has_conflicts then "conflict" else (.detailed_merge_status // .merge_status // "unknown") end),
      target_branch: .target_branch,
      issue_nid: ($nid | if . then tonumber else null end),
      issue_url: (if $nid then "https://www.drupal.org/i/\($nid)" else null end),
      notes: (.user_notes_count // 0),
      reviewers: [(.reviewers // [])[] | .username],
      created: (.created_at | to_iso),
      changed: (.updated_at | to_iso)
    })
  ' "$in")

  echo "$parsed" > "$TMPDIR/$slug.parsed.json"
  n=$(jq 'length' <<<"$parsed")
  [ "$n" -gt 0 ] && echo "  ✓ $slug: $n open" >&2
done < <(jq -r '.[] | .machine_name' <<<"$PROJECTS_JSON")

jq -s 'add // []' "$TMPDIR"/*.parsed.json 2>/dev/null > "$TMPDIR/all_mrs.json" \
  || echo '[]' > "$TMPDIR/all_mrs.json"

# ─── Write mrs.js ───────────────────────────────────────────────────────
mkdir -p "$OUTPUT_DIR"

NOW=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
MRS_COUNT=$(jq 'length' "$TMPDIR/all_mrs.json")

jq -n \
  --arg gen "$NOW" \
  --argjson pc "$PROJECTS_COUNT" \
  --argjson mc "$MRS_COUNT" \
  --slurpfile mrs_wrap "$TMPDIR/all_mrs.json" \
  '{generated_at: $gen, projects_count: $pc, mrs_count: $mc, mrs: $mrs_wrap[0]}' \
  | { echo "// AI generated - regenerate via update-gitlab-mrs.sh"; printf 'window.mrsData = '; cat; echo ';'; } \
  > "$OUTPUT_DIR/mrs.js"

echo "" >&2
echo "Done: $MRS_COUNT open MRs across $PROJECTS_COUNT projects ($FAILED fetch failures)" >&2
echo "  → $OUTPUT_DIR/mrs.js" >&2
