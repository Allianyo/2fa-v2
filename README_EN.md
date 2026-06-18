# 2FA Authenticator

[中文](./README.md)

An end-to-end encrypted 2FA authenticator built with Next.js, deployable on Cloudflare Workers or Docker.

## Features

- **TOTP Generation** — Compatible with Google Authenticator, Authy, and other standard TOTP protocols
- **End-to-End Encryption** — AES-256-GCM encryption with PBKDF2 key derivation (600,000 iterations); server stores only ciphertext
- **Zero Registration** — No email or phone number required; create an account with just a master password
- **Cross-Device Sync** — Add once, access everywhere; automatic conflict detection and merging
- **Offline First** — Full offline access after initial login; installable as a PWA on desktop and mobile
- **QR Code Scanning** — Camera scan, image upload, or clipboard paste
- **Import / Export** — JSON backup for easy data migration
- **Entry Notes** — Optional notes for each 2FA entry

## Tech Stack

- **Frontend**: Next.js 16 / React 19 / TypeScript / Tailwind CSS 4 / shadcn/ui
- **Cloudflare Deployment**: OpenNext (`@opennextjs/cloudflare`) + KV storage
- **Docker Deployment**: Next.js Standalone + better-sqlite3
- **Encryption**: Web Crypto API (PBKDF2 + AES-GCM), all performed locally in the browser

## Architecture

**Cloudflare Workers**:
```
Browser <--HTTPS--> OpenNext (Cloudflare Worker) <--KV API--> Cloudflare KV
```

**Docker**:
```
Browser <--HTTP/HTTPS--> Next.js Standalone <--better-sqlite3--> SQLite
```

## Deployment

### Option 1: Docker (Recommended)

Prerequisites: Install [Docker](https://docs.docker.com/get-docker/)

#### Docker Run

```bash
docker run -d \
  --name 2fa-auth \
  -p 3000:3000 \
  -v 2fa-data:/app/data \
  l981244680/2fa:latest

# Visit http://localhost:3000
```

#### Docker Compose

```yaml
services:
  2fa:
    image: l981244680/2fa:latest
    container_name: 2fa-authenticator
    ports:
      - "3000:3000"
    volumes:
      - ./data:/app/data
    restart: unless-stopped
```

```bash
docker compose up -d
```

#### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | HTTP server port |
| `DB_PATH` | `/app/data/2fa.db` | SQLite database path |

The Docker image supports both `linux/amd64` and `linux/arm64`.

### Option 2: Cloudflare Workers

#### Prerequisites

- [Node.js](https://nodejs.org/) 20+
- [Cloudflare account](https://dash.cloudflare.com/sign-up)

#### Step 1: Install Dependencies

```bash
git clone <repo-url> 2fa && cd 2fa
npm ci
```

#### Step 2: Log in to Cloudflare

```bash
npx wrangler login
```

#### Step 3: Configure KV (Optional)

By default, Wrangler automatically creates a KV namespace on first deploy. To specify one manually, edit `wrangler.jsonc`:

```jsonc
{
  "kv_namespaces": [
    {
      "binding": "DATA_KV",
      "id": "your-kv-id"
    }
  ]
}
```

#### Step 4: Local Preview

```bash
npm run cf:preview
```

#### Step 5: Deploy

```bash
npm run cf:deploy
```

### CI/CD with GitHub Actions

Two workflows are included:

- **Cloudflare Worker** (`.github/workflows/deploy-worker.yml`) — Auto-deploys on push to `main`. Requires Secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.
- **Docker Image** (`.github/workflows/docker-publish.yml`) — Builds and publishes multi-arch images to Docker Hub on `v*` tags. Requires Secrets: `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`.

## Usage

### Create an Account

1. Visit the deployed URL; on the login page, switch to the "Create Account" tab
2. Set a master password (at least 8 characters, must include letters and numbers)
3. Confirm the password and click "Create Account"

### Log In

1. Enter your master password
2. Click "Unlock"

### Add 2FA Keys

Click the "+" button. Three methods are supported:

- **Manual Entry** — Enter a name and a Base32-encoded secret
- **QR Scan** — Use the camera to scan a QR code
- **Image Upload** — Select, drag-and-drop, or paste a QR code screenshot

### Use Verification Codes

- Click a code to copy it to the clipboard
- A fuse-style countdown shows the remaining validity (30-second cycle)

### Import / Export

- **Export** — Click "Export" to download a JSON backup file
- **Import** — Click "Import" and select a JSON file; entries with the same name and secret are automatically skipped

## Important Notes

1. **Password is unrecoverable** — If you forget your master password, your data cannot be restored
2. **Password = Account** — Same password = same account; log in on different devices with the same password to sync
3. **Offline Mode** — Internet is required for the first login; after that, offline access is fully supported
4. **Conflict Resolution** — Offline changes sync automatically when back online; conflicts prompt you to choose a version

## Project Structure

```
2fa/
├── app/
│   ├── api/               # API routes (data sync, health check)
│   ├── layout.tsx          # Root layout
│   ├── manifest.ts         # PWA manifest
│   └── page.tsx            # Main page
├── components/             # React components
│   ├── ui/                 # shadcn/ui base components
│   ├── landing-screen.tsx  # Product landing page
│   ├── unlock-screen.tsx   # Login / signup screen
│   ├── vault.tsx           # Key vault main UI
│   └── ...
├── hooks/                  # Custom React hooks
├── lib/                    # Utilities
│   ├── crypto.ts           # Encryption / decryption (Web Crypto API)
│   ├── totp.ts             # TOTP algorithm
│   ├── storage/            # Storage abstraction (KV / SQLite)
│   └── ...
├── public/
│   └── sw.js               # Service Worker (offline cache)
├── wrangler.jsonc          # Cloudflare Workers config
├── open-next.config.ts     # OpenNext config
├── next.config.ts          # Next.js config
├── Dockerfile              # Docker multi-stage build
└── docker-compose.yml      # Docker Compose config
```

## License

MIT
