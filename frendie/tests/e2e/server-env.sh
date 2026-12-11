# Omgeving voor e2e: productiebuild tegen de testdatabase, met dev-postvak expliciet toegestaan.
export DATABASE_URL="${DATABASE_URL:-postgres://frendie_app:frendie_app_dev@localhost:5432/frendie_test}"
export MIGRATION_DATABASE_URL="${MIGRATION_DATABASE_URL:-postgres://frendie_owner:frendie_owner_dev@localhost:5432/frendie_test}"
export APP_URL="${APP_URL:-http://localhost:3100}"
export DEMO_MODE="${DEMO_MODE:-false}"
export MAIL_TRANSPORT="${MAIL_TRANSPORT:-dev-outbox}"
export ALLOW_DEV_OUTBOX_IN_PRODUCTION="${ALLOW_DEV_OUTBOX_IN_PRODUCTION:-true}"
export PORT="${PORT:-3100}"
