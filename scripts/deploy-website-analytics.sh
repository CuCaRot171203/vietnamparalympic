#!/usr/bin/env bash
# Run from the updated production checkout: bash scripts/deploy-website-analytics.sh
set -Eeuo pipefail
umask 077
project_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$project_dir"
compose=(docker compose -f "$project_dir/docker-compose.yml")
migration="$project_dir/api-server/prisma/migrations/20261211000000_website_analytics_demo/migration.sql"
period_migration="$project_dir/api-server/prisma/migrations/20261211010000_analytics_direct_values_period/migration.sql"
backup_dir="${ANALYTICS_BACKUP_DIR:-$HOME/parasports-backups}/analytics-$(date +%Y%m%d-%H%M%S)"
api_started=false

command -v docker >/dev/null
docker compose version >/dev/null
test -f "$migration"
test -f "$period_migration"
test -f .env
test -n "$("${compose[@]}" ps -q db)"
mkdir -p "$backup_dir"

echo "[1/6] Backing up database, environment and uploads: $backup_dir"
"${compose[@]}" exec -T db pg_dump -U postgres -d vn_paralympic_sport -Fc > "$backup_dir/database.dump"
test -s "$backup_dir/database.dump"
"${compose[@]}" exec -T db pg_restore --list < "$backup_dir/database.dump" > /dev/null
files=(.env)
if [[ -d api-server/uploads ]]; then files+=(api-server/uploads); fi
tar -czf "$backup_dir/files.tar.gz" "${files[@]}"
git rev-parse HEAD > "$backup_dir/commit.txt"

# Keep known working images for recovery without a database restore.
printf 'services:\n' > "$backup_dir/rollback.yml"
rollback_ready=true
for service in api web; do
  container_id="$("${compose[@]}" ps -q "$service")"
  if [[ -z "$container_id" ]]; then rollback_ready=false; continue; fi
  image_id="$(docker inspect --format '{{.Image}}' "$container_id")"
  image_tag="parasports-${service}:before-analytics-$(basename "$backup_dir")"
  docker tag "$image_id" "$image_tag"
  printf '  %s:\n    image: %s\n' "$service" "$image_tag" >> "$backup_dir/rollback.yml"
done

recover() {
  status=$?
  trap - ERR
  echo "Deployment failed. Backups remain in: $backup_dir" >&2
  if [[ "$api_started" == true && "$rollback_ready" == true ]]; then
    echo 'Restoring the previous API/web images; database and uploads remain intact.' >&2
    docker compose -f "$project_dir/docker-compose.yml" -f "$backup_dir/rollback.yml" up -d --no-deps --no-build api web || true
  fi
  exit "$status"
}
trap recover ERR

echo '[2/6] Building new API and frontend while current services keep running'
"${compose[@]}" build api web

echo '[3/6] Creating only the isolated analytics table and missing reference record'
cat "$migration" "$period_migration" | "${compose[@]}" exec -T db psql -v ON_ERROR_STOP=1 --single-transaction -U postgres -d vn_paralympic_sport

echo '[4/6] Verifying real database edits using the new API service; all test writes roll back'
"${compose[@]}" run --rm --no-deps api node scripts/verify-website-analytics.cjs

echo '[5/6] Updating only API and web'
api_started=true
"${compose[@]}" up -d --no-deps --no-build --wait --wait-timeout 180 api web

echo '[6/6] Verifying authenticated API routes are present and reject anonymous reads/writes'
"${compose[@]}" exec -T api node -e '
(async () => {
  for (const method of ["GET", "PUT"]) {
    const response = await fetch("http://127.0.0.1:3001/api/v1/statistics/website-analytics-demo", {
      method, headers: {"Content-Type":"application/json", "X-Requested-With":"XMLHttpRequest"},
      ...(method === "PUT" ? {body: "{}"} : {})
    });
    if (response.status !== 401) throw new Error(method + " expected 401, got " + response.status);
  }
  console.log("PASS: GET/PUT endpoints require authentication.");
})().catch(error => {console.error(error.message); process.exitCode=1;});'

echo "Deployment completed. Database verification passed. Backup: $backup_dir"
echo 'Open /vi/admin, reload, then edit and save in the daily, audience and content tabs.'
