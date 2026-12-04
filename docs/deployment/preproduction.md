# Deploying the new version: test server first, then production

Written 2026-12-03. Covers a test (pre-production) server on `test.celeste-app.fr` loaded with a copy of the production database, and the production cut-over. The mobile app is not covered (section 6).

- Domain: OVH. Server: Hetzner Cloud. The app runs as a Docker image on the server.
- Replace `test.celeste-app.fr`, `<TEST_IP>`, `<PROD_IP>` and `<db>` with your values.
- **No mail can leave the test server**: all mail goes to a local test mailbox (Mailpit), whatever the `.env` says.

## 1. What changes

### 1.1 Since the last public version (matters for deployment)

| Change | What you must do |
|---|---|
| MongoDB must be a replica set (transactions) | Test: built in. Production: `docker-compose.replicaset.yml` (§ 5) |
| Planning is computed from calendar entries, no longer from accepted demands | Run `scripts/upgradeFromV1.js` once |
| Deleted rotations are read again | Same script |
| `JWT_SECRET` and `JWT_REFRESH_SECRET` have no fallback any more | Define both in `.env.prod`. New values sign everybody out once |
| Old absences and chosen variations (`planningmodifications`) are not carried over | Nothing (decision of 2026-11-29) |
| Day fields get `YYYY-MM-DD` twins | Run `scripts/migrateDayFields.js` (optional, silences `[jours]` logs) |
| Team cycle offsets | **Do not run** `migrateCycleOffsets.js --apply` in this release (#140) |

### 1.2 Added by this preparation

| Area | Change |
|---|---|
| Test server | `deploy/preprod/`: Docker Compose (app, MongoDB replica set, Caddy with automatic HTTPS, Mailpit), `.env.example`, `restore-db.sh` |
| Docker image | `VITE_API_URL` build argument (without it the front calls the **production** API); `.dockerignore` keeps `.env` files, local avatars and mobile projects out of the image |
| Data upgrade | `backend/scripts/upgradeFromV1.js` (dry-run by default, refuses to run twice) |
| Production | `docker-compose.replicaset.yml` |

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

# 1. Upgrade: read the dry-run, then apply. Replace <db> with MONGO_DB.
docker compose run --rm server node scripts/upgradeFromV1.js
docker compose run --rm server node scripts/upgradeFromV1.js --apply --confirm=<db>

# 2. Day fields
docker compose run --rm server node scripts/migrateDayFields.js
docker compose run --rm server node scripts/migrateDayFields.js --apply --confirm=<db>

# 3. Read-only consistency check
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

Run from the folder that holds the production `docker-compose.yml`. **Every compose command needs `--env-file .env.prod` and both files.**

```bash
dc="docker compose --env-file .env.prod -f docker-compose.yml -f docker-compose.replicaset.yml"
```

1. **Back up**: the dump and avatars of § 4.1, kept off the server. Note the current git commit, and keep the current image: `docker tag <server-image> celeste:previous`.
2. Put the new code on the server.
3. **`.env.prod`**: check `NODE_ENV=production`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `FRONT_URL=https://celeste-app.fr`, `FRONTEND_URL=https://celeste-app.fr`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `LOCAL_ADMIN_PASSWORD`, `MASTER_ADMIN_EMAIL`, `SES_HOST`, `SES_USERNAME`, `SES_PASSWORD`, `EMAIL_FROM` (list and defaults: `backend/.env.example`). Add `&replicaSet=rs0` at the end of `MONGO_URI`.
4. Build while the old version still runs: `$dc build server`
5. **Stop the old version**: `$dc stop server nginx`
6. Database as a replica set: `$dc up -d --wait database`
7. Upgrade:
   ```bash
   $dc run --rm --no-deps -v "$PWD/upgrade-backups:/app/backend/scripts/backups" server node scripts/upgradeFromV1.js
   $dc run --rm --no-deps -v "$PWD/upgrade-backups:/app/backend/scripts/backups" server node scripts/upgradeFromV1.js --apply --confirm=<db>
   $dc run --rm --no-deps -v "$PWD/upgrade-backups:/app/backend/scripts/backups" server node scripts/migrateDayFields.js --apply --confirm=<db>
   ```
8. Start: `$dc up -d database server nginx` (name the services: `certbot` forces a certificate renewal each time it starts).
9. Check the points of § 4.4 that do not create fake data, and that a real mail arrives.

**Rollback**: `$dc stop server`, restore the dump with `mongorestore --drop`, start the previous code or `celeste:previous` with the old `MONGO_URI`.

## 6. Mobile app: later

Not prepared in this release. Known points:

- **An installed Android app stops working against the new server**: `https://localhost` is no longer an allowed origin (#159 in `../quality/blocking-issues.md`).
- The app's origin differs from the API's, so the `sameSite=strict` refresh cookie does not keep it signed in.
- The Android project is behind the installed Capacitor 8 packages, and there is no iOS project.

Work already tried on these points is kept in a local git stash (`git stash list`: "snapshot 2026-12-04").
