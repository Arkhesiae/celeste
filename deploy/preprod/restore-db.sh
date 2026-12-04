#!/usr/bin/env bash
# Remplace la base de PRÉ-PRODUCTION par une sauvegarde de la production (mongodump --archive --gzip), puis s'arrête là : la mise à
# niveau des données se lance ensuite (docs/deployment/preproduction.md). Le serveur reste arrêté jusqu'à `docker compose up -d`.
#
#   ./restore-db.sh celeste-prod.archive.gz <nom de la base dans la sauvegarde>
set -euo pipefail

ARCHIVE=$(realpath "${1:?Usage: ./restore-db.sh <archive.gz> <base source>}")
SOURCE_DB=${2:?Usage: ./restore-db.sh <archive.gz> <base source>}
cd "$(dirname "$0")"

docker compose stop server
docker compose up -d --wait database

# La cible est toujours la base de CE docker-compose (MONGO_DB de .env), dans son conteneur
docker compose exec -T database bash -c 'mongosh --quiet -u root -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin \
    --eval "db.getSiblingDB(\"$MONGO_INITDB_DATABASE\").dropDatabase()"'

docker compose exec -T -e SOURCE_DB="$SOURCE_DB" database bash -c 'mongorestore -u root -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin \
    --archive --gzip --nsInclude="$SOURCE_DB.*" --nsFrom="$SOURCE_DB.*" --nsTo="$MONGO_INITDB_DATABASE.*"' < "$ARCHIVE"

docker compose exec -T database bash -c 'mongosh --quiet -u root -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin \
    --eval "const d = db.getSiblingDB(\"$MONGO_INITDB_DATABASE\"); print(\"utilisateurs : \" + d.users.countDocuments() + \", demandes : \" + d.substitutions.countDocuments())"'
echo "Base restaurée. Si 0 utilisateur : le nom de la base source est faux."
