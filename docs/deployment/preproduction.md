# Deploying the new version: test server first, then production

Written 2026-12-03. Covers a test (pre-production) server on `test.celeste-app.fr` loaded with a copy of the production database, and the production cut-over. The mobile app is not covered (section 6).

- Domain: OVH. Server: Hetzner Cloud. The app runs as a Docker image on the server.
- Replace `test.celeste-app.fr`, `<TEST_IP>`, `<PROD_IP>` and `<db>` with your values.
- **No mail can leave the test server**: all mail goes to a local test mailbox (Mailpit), whatever the `.env` says.

## 1. What changes

### 1.1 Since the last public version (matters for deployment)

| Change | What you must do |
|---|---|
| MongoDB must be a replica set (transactions) | Built in both compose files; `&replicaSet=rs0` in `MONGO_URI` |
| Planning is computed from calendar entries, no longer from accepted demands | Run `scripts/upgradeFromV1.js` once |
| Deleted rotations are read again | Same script |
| `JWT_SECRET` and `JWT_REFRESH_SECRET` have no fallback any more | Define both in `.env.prod`. New values sign everybody out once |
| Old absences and chosen variations (`planningmodifications`) are not carried over | Nothing (decision of 2026-11-29) |
| Days are stored as `YYYY-MM-DD` strings | Done on 2026-12-21 (`scripts/migrateDayFields.js`); the old `Date` fields were removed on 2026-12-22: § 5.8 |
| Team cycle offsets | Optional (#129): `node scripts/migrateCycleOffsets.js` (dry-run), then `--apply`, which writes only the centers reported `PRÊT` (#140 fixed on 2026-12-22) |

### 1.2 Added by this preparation

| Area | Change |
|---|---|
| Test server | `deploy/preprod/`: Docker Compose (app, MongoDB replica set, Caddy with automatic HTTPS, Mailpit), `.env.example`, `restore-db.sh` |
| Docker image | `VITE_API_URL` build argument (without it the front calls the **production** API); `.dockerignore` keeps `.env` files, local avatars and mobile projects out of the image |
| Data upgrade | `backend/scripts/upgradeFromV1.js` (done on 2026-12-21, script removed since: commit `dcd0d38`) |
| Production | Replica set in `docker-compose.yml` (a separate file until 2026-12-21) |

**Commit all of this before deploying from git.**

## 2. Create the test server

### 2.1 Your SSH key (once, on your PC, PowerShell)

```powershell
ssh-keygen -t ed25519            # skip if ~/.ssh/id_ed25519.pub exists
Get-Content $HOME\.ssh\id_ed25519.pub
```

### 2.2 Hetzner

1. [console.hetzner.cloud](https://console.hetzner.cloud): new project `celeste-test`, then **Add Server**.
2. Image **Ubuntu 24.04**. Type: **x86** (Intel/AMD), 2 vCPU and 4 GB RAM are enough. Do not take an Arm type: the image built on your PC would not run on it.
3. Add your SSH public key.
4. **Firewall**: inbound TCP 22, 80, 443 only (22 can be limited to your IP).
5. Create, and note the IPv4 address (`<TEST_IP>`).

Use a separate server, not the production one: both would need ports 80 and 443.

### 2.3 OVH: the subdomain

1. OVH control panel → **Web Cloud** → **Domain names** → `celeste-app.fr` → **DNS zone**.
2. **Add an entry** → type **A** → sub-domain `test` → target `<TEST_IP>`.
3. Do not add an AAAA record unless you also open IPv6: a wrong one makes the certificate request fail.
4. Wait, then check from your PC: `nslookup test.celeste-app.fr` must answer `<TEST_IP>`.

### 2.4 Prepare the server

```bash
ssh root@<TEST_IP>
apt update && apt upgrade -y
curl -fsSL https://get.docker.com | sh
docker compose version
mkdir -p /opt/celeste
```

## 3. Send the application to the server

### 3.1 Build the image on your PC and copy it (no git access needed on the server)

From the repository root, with Docker Desktop running:

```powershell
docker build --build-arg VITE_API_URL=/api -t celeste:preprod .
docker save celeste:preprod -o $env:TEMP\celeste-preprod.tar
scp $env:TEMP\celeste-preprod.tar root@<TEST_IP>:/opt/celeste/
scp -r deploy\preprod root@<TEST_IP>:/opt/celeste/
```

On the server:

```bash
docker load -i /opt/celeste/celeste-preprod.tar
```

Alternative: `git clone` the repository on the server and run `docker compose build server` inside `deploy/preprod` once `.env` is filled.

### 3.2 Settings

```bash
cd /opt/celeste/preprod
cp .env.example .env
openssl rand -hex 24     # MONGO_PASSWORD
openssl rand -hex 48     # JWT_SECRET
openssl rand -hex 48     # JWT_REFRESH_SECRET (a second, different value)
nano .env
```

`MONGO_DB` must be the database name used by production (in the `MONGO_URI` of `.env.prod`). `ADMIN_EMAIL` / `ADMIN_PASSWORD` is the main administrator you will log in with (created or updated at startup). `ALLOWED_IPS` can limit who reaches the server; remember your phone's network if you set it.

## 4. Inject the production database

### 4.1 Export from production (read only, the site stays up)

```bash
ssh root@<PROD_IP>
docker ps                       # find the database container name
docker exec <db-container> sh -c 'mongodump -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --db <db> --archive --gzip' > /root/celeste-prod.archive.gz

docker volume ls | grep avatars  # profile pictures
docker run --rm -v <avatars-volume>:/a:ro -v /root:/out alpine tar czf /out/avatars.tgz -C /a .
```

Copy both files to the test server through your PC (they hold personal data: delete the copies afterwards):

```powershell
scp root@<PROD_IP>:/root/celeste-prod.archive.gz root@<PROD_IP>:/root/avatars.tgz $env:TEMP\
scp $env:TEMP\celeste-prod.archive.gz $env:TEMP\avatars.tgz root@<TEST_IP>:/opt/celeste/
Remove-Item $env:TEMP\celeste-prod.archive.gz, $env:TEMP\avatars.tgz
```

### 4.2 Restore, upgrade, start (on the test server, in `/opt/celeste/preprod`)

```bash
bash restore-db.sh ../celeste-prod.archive.gz <db>      # must report a non-zero number of users

# A dump made before 2026-12-21 must first be upgraded with the scripts of commit dcd0d38 (upgradeFromV1.js, migrateDayFields.js), removed since;
# a dump older than 2026-12-22 also needs dropOldDayFields.js of commit 0520e9d

# Read-only consistency check
docker compose run --rm server node scripts/checkAcceptedSwitches.js

# 4. Start
docker compose up -d
docker run --rm -v celeste-preprod_avatars:/a -v /opt/celeste:/in:ro alpine tar xzf /in/avatars.tgz -C /a
docker compose logs -f server          # wait for "Serveur lancé"
```

Keep the dry-run output: it lists the accepted demands being carried over (you will check a few) and any **demand that cannot be carried over**, to handle by hand.

### 4.3 Read the mails

```powershell
ssh -L 8025:127.0.0.1:8025 root@<TEST_IP>
```

Then open <http://localhost:8025>.

### 4.4 Checklist before touching production

- [ ] `https://test.celeste-app.fr` opens with a valid certificate.
- [ ] Log in as the main administrator, then as a few real users (their production passwords work).
- [ ] For three accepted demands from the dry-run: the replaced person shows "Remplacé", the replacement shows the shift; for a swap, both are exchanged.
- [ ] Compare a month of planning for some users of **each center** with production.
- [ ] Rotation page: the rotation in force of each center is the expected one.
- [ ] Publish a demand, accept it with a second user, cancel it (exercises transactions).
- [ ] Change a user's team; send points; both succeed.
- [ ] Password reset and sign-up code arrive in the test mailbox, with images.
- [ ] Change an avatar; old avatars display.
- [ ] `docker compose logs server | grep -i erreur` shows nothing unexpected.

### 4.5 Start over, update, remove

```bash
# fresh data: run § 4.2 again (restore-db.sh drops the test database first)
# new code: repeat § 3.1, then
docker load -i /opt/celeste/celeste-preprod.tar && docker compose up -d
# remove everything, including data
docker compose down -v && rm -rf /opt/celeste
```

Afterwards delete the Hetzner server and the OVH `test` entry.

## 5. Production cut-over (after the checklist passes)

Rehearsed on 2026-12-21 on the test server, in a throwaway copy using the production compose files and the export of 2026-12-10: conversion to a replica set, upgrade (251 demands, 0 anomalies), start of the new version, rollback. The commands from the stop to the start took about 1 min 30; plan 30 minutes. Building the image on the production server and nginx were not part of the rehearsal.

**§ 5.1 to 5.6 describe the one-time cut-over of 2026-12-21**, made with commit `66607e4` and its two compose files. Since then there is one `docker-compose.yml` and one `.env`: see § 5.7.

Do not use `git pull` on the production server: its history no longer matches GitHub's, and its `.env` is tracked there. The code is sent as an archive. Database: `myDb`.

### 5.1 Send the code (PC, PowerShell, repository root, everything committed)

```powershell
git -c core.autocrlf=false archive --format=tar.gz -o $env:TEMP\celeste-prod.tar.gz HEAD
scp -F ssh_config $env:TEMP\celeste-prod.tar.gz celeste-server:/root/
ssh -F ssh_config celeste-server
```

### 5.2 Prepare (production server, the site stays up)

Keep the same terminal until the end: `$dc` and `$old` are defined here.

```bash
cd /root/celeste && umask 077
old="docker compose --env-file .env.prod -f docker-compose.yml"
dc="$old -f docker-compose.replicaset.yml"

# Way back: previous image, code, settings and cron table
docker tag celeste-server:latest celeste:previous
mkdir /root/celeste-v1 && cp -a backend front scripts nginx Dockerfile .dockerignore docker-compose.yml .env .env.prod /root/celeste-v1/
crontab -l > /root/celeste-v1/crontab.txt

# The 6-hourly backup must not touch the database container (#169)
crontab -l | sed 's/run --rm backup/run --rm --no-deps backup/' | crontab -
crontab -l | grep backup            # must show --no-deps

# New code (settings, certificates and backups are not in the archive; nginx is unchanged)
rm -rf backend front
tar xzf /root/celeste-prod.tar.gz --exclude=nginx

# Settings: Linux line endings first, then the new variables
sed -i 's/\r$//' .env.prod
sed -i '/^MONGO_URI=/s/$/\&replicaSet=rs0/' .env.prod
echo "JWT_SECRET=$(openssl rand -hex 48)" >> .env.prod
echo "JWT_REFRESH_SECRET=$(openssl rand -hex 48)" >> .env.prod
echo "FRONT_URL=https://celeste-app.fr" >> .env.prod
grep -c 'authSource=admin&replicaSet=rs0$' .env.prod     # must answer 1

$dc build server                    # a few minutes
```

### 5.3 Stop and back up (the site is down from here)

```bash
$old stop server nginx
docker exec celeste-database-1 sh -c 'mongodump -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --db myDb --archive --gzip' > /root/celeste-v1/db.archive.gz
docker run --rm -v celeste_avatars_data:/a:ro -v /root/celeste-v1:/out alpine tar czf /out/avatars.tgz -C /a .
gzip -t /root/celeste-v1/db.archive.gz && gzip -t /root/celeste-v1/avatars.tgz && echo OK
ls -lh /root/celeste-v1/*gz         # database about 4.5 MB, avatars about 38 MB
```

Copy off the server, from a **second** PowerShell window. Do not go on without `OK` above and this copy:

```powershell
mkdir $HOME\celeste-backup
scp -F ssh_config celeste-server:/root/celeste-v1/db.archive.gz celeste-server:/root/celeste-v1/avatars.tgz $HOME\celeste-backup\
```

### 5.4 Convert and upgrade the database

```bash
$dc up -d --wait database           # must end with Healthy
run="$dc run --rm --no-deps -v $PWD/upgrade-backups:/app/backend/scripts/backups server node"

$run scripts/upgradeFromV1.js       # dry-run: read it, no line "IMPOSSIBLES à reprendre" expected
$run scripts/upgradeFromV1.js --apply --confirm=myDb
$run scripts/migrateDayFields.js    # dry-run: "0 anomalie(s)" expected
$run scripts/migrateDayFields.js --apply --confirm=myDb
$run scripts/checkAcceptedSwitches.js
```

### 5.5 Start and check

```bash
$dc up -d database server nginx     # name the services: certbot forces a certificate renewal each time it starts
$dc logs -f server                  # wait for "Serveur lancé", then Ctrl+C
$dc ps
curl -s -o /dev/null -w '%{http_code}\n' https://celeste-app.fr/api/center     # 200
```

Then the points of § 4.4 that create no fake data, and one real mail (password reset of your own account). Everybody has to sign in again. From now on mails go to real people.

**From now on every compose command that touches `database` or `server` needs both files** (`$dc`). With `docker-compose.yml` alone, the database goes back to standalone and the application stops working (#169).

### 5.6 Rollback

Everything entered since § 5.3 is lost. Same terminal, or define `old` and `dc` again:

```bash
cd /root/celeste
$dc stop server nginx database
cp /root/celeste-v1/.env.prod .env.prod
docker tag celeste:previous celeste-server:latest
$old up -d database && sleep 15
docker exec celeste-database-1 sh -c 'mongosh --quiet -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --eval "db.getSiblingDB(\"myDb\").dropDatabase()"'
docker exec -i celeste-database-1 sh -c 'mongorestore -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --archive --gzip' < /root/celeste-v1/db.archive.gz
$old up -d server nginx
```

### 5.7 After the cut-over: one compose file, one `.env`

Once, on the production server, after the merged `docker-compose.yml` is copied to `/root/celeste` (where `.env` already holds the current settings since 2026-12-21, and `.env.prod` is a link to it: check with `ls -la`). The database restarts (under a minute of downtime):

```bash
cd /root/celeste
sed -i '/^COMPOSE_FILE=/d' .env               # it named the second compose file
rm .env.prod docker-compose.replicaset.yml   # .env.prod is only a link to .env
docker compose config --quiet && echo OK
docker compose up -d --wait database server && docker restart nginx
```

From then on, plain `docker compose` commands in `/root/celeste`. After replacing `server`, always `docker restart nginx` (it keeps the old address and answers 502). To roll back to the previous version after this step, first copy `docker-compose.yml`, `.env` and `.env.prod` back from `/root/celeste-v1`, then follow § 5.6 with `$old` in place of `$dc`.

### 5.8 Remove the old `Date` fields (done on 2026-12-22)

Done in production on 2026-12-22, after deploying v1.1 (backup in `/root/celeste-before-v1.1`, previous image `celeste:before-v1.1`), with `scripts/dropOldDayFields.js`. The test server and local databases are cloned from production, so the script was deleted afterwards (last present in commit `0520e9d`).

### 5.9 Ordinary update (no data migration), as done for v1.2.1 on 2026-12-31

1. PC: bump both packages, tests, lint, release commit; `git -c core.autocrlf=false archive --format=tar.gz -o <file> HEAD`, then `scp` it to `/root/celeste-vX.tar.gz`.
2. Server, site up: copy `backend front scripts Dockerfile .dockerignore docker-compose.yml .env package.json` to `/root/celeste-before-vX`, `docker tag celeste-server:latest celeste:before-vX`, then the database and avatars dumps of § 5.3 into that folder (nothing is stopped). Copy both dumps to the PC and compare their `sha256sum`.
3. Server: extract the archive in `/root/celeste-vX-src` and `docker build -t celeste:vX .` there.
4. Check the new version on a restore of the dump, on a Docker network created with `--internal` (no mail can leave).
5. Switch (about 20 s of downtime): replace the code in `/root/celeste` (`tar xzf ... --exclude=nginx`), then:

```bash
cd /root/celeste
docker tag celeste:vX celeste-server:latest
docker compose up -d --no-deps --no-build server && docker restart nginx
```

Way back, without touching the data: the same three commands with `celeste:before-vX`, after putting the saved code back. For v1.2.1: `celeste:before-v1.2.1`, `/root/celeste-before-v1.2.1`.

## 6. Mobile app: later

Not prepared in this release. Known points:

- **An installed Android app stops working against the new server**: `https://localhost` is no longer an allowed origin (#159 in `../quality/blocking-issues.md`).
- The app's origin differs from the API's, so the `sameSite=strict` refresh cookie does not keep it signed in.
- The Android project is behind the installed Capacitor 8 packages, and there is no iOS project.

Work already tried on these points is kept in a local git stash (`git stash list`: "snapshot 2026-12-04").
