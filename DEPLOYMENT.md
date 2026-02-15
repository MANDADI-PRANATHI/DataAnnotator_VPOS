# VIPOS Annotation Tool — Deployment

This document describes how to deploy the application at:

**https://services.iittp.ac.in/shri/vipos**

## Prerequisites

- Node.js 18+ on the Linux server
- Access to the server (SSH with username/password)
- Ability to configure a reverse proxy (e.g. Nginx) or run the app behind the desired path

## 1. Server setup

### 1.1 Clone or upload the project

```bash
# Example: clone into a directory that will be served at /shri/vipos
cd /var/www  # or your web root
git clone <repository-url> vipos
cd vipos
# Or upload the project files via SCP/SFTP
```

### 1.2 Install dependencies

```bash
cd /path/to/vipos
npm ci
```

### 1.3 Build the frontend

```bash
npm run build
```

This produces the static files in `dist/` (used by the Express server).

### 1.4 Configure environment

Create a `.env` file (do **not** commit it):

```bash
cp .env.example .env
nano .env
```

Set at least:

```env
PORT=3000
BASE_PATH=shri/vipos
DATA_DIR=/var/vipos-data
AUTH_USERNAME=your_username
AUTH_PASSWORD=your_secure_password
NODE_ENV=production
```

- **PORT**: Port the Node app listens on (e.g. 3000).
- **BASE_PATH**: URL path where the app is served (`shri/vipos` for `https://services.iittp.ac.in/shri/vipos`). No leading slash.
- **DATA_DIR**: Absolute path where images, masks, and JSON annotations are stored. Ensure the process has read/write access.
- **AUTH_USERNAME** / **AUTH_PASSWORD**: HTTP Basic Auth. Both must be set for auth to be enabled. Use strong credentials.

### 1.5 Data directory

Create and set permissions for the data directory:

```bash
sudo mkdir -p /var/vipos-data
sudo chown $(whoami):$(whoami) /var/vipos-data
# Or the user that will run the app
```

The server will create `images/`, `masks/`, and `annotations/` inside `DATA_DIR` on first use.

### 1.6 Run the application

**Option A — process manager (recommended)**

Using PM2:

```bash
npm install -g pm2
pm2 start server/index.js --name vipos
pm2 save
pm2 startup
```

**Option B — systemd**

Create `/etc/systemd/system/vipos.service`:

```ini
[Unit]
Description=VIPOS Annotation Tool
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/path/to/vipos
Environment=NODE_ENV=production
EnvironmentFile=/path/to/vipos/.env
ExecStart=/usr/bin/node server/index.js
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

Then:

```bash
sudo systemctl daemon-reload
sudo systemctl enable vipos
sudo systemctl start vipos
```

## 2. Reverse proxy (Nginx)

The app must be available at `https://services.iittp.ac.in/shri/vipos`. Use Nginx (or similar) to proxy that path to the Node process.

Example Nginx config (snippet):

```nginx
server {
    listen 443 ssl;
    server_name services.iittp.ac.in;
    # ssl_certificate and ssl_certificate_key as per your setup

    location /shri/vipos {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

- The app is configured with `BASE_PATH=shri/vipos`, so it expects all requests (static and API) under `/shri/vipos`.
- Frontend is built with base `/shri/vipos/` (see `vite.config.js`).
- No trailing slash in `proxy_pass` is intentional so that `/shri/vipos` and `/shri/vipos/` are forwarded with the path as the app expects.

Reload Nginx after changes:

```bash
sudo nginx -t && sudo systemctl reload nginx
```

## 3. Security checklist

1. **Credentials**: Store `AUTH_USERNAME` and `AUTH_PASSWORD` only in `.env`. Restrict file permissions: `chmod 600 .env`.
2. **HTTPS**: Serve the site over HTTPS (Nginx/Apache SSL). Do not send Basic Auth over plain HTTP in production.
3. **Data directory**: Ensure only the app user can write to `DATA_DIR`; do not expose it directly via the web server.
4. **Firewall**: Expose only 80/443 on the server; keep the Node port (e.g. 3000) bound to localhost only.

## 4. Verifying deployment

1. Open `https://services.iittp.ac.in/shri/vipos` in a browser.
2. You should be prompted for username and password (if auth is set).
3. Upload an image, add points, click Save, then use “Load annotation” to load the saved JSON and confirm the image and points reappear and that saving again overwrites the same annotation and mask.

## 5. Folder structure on the server

After running the app and uploading/annotating:

```
DATA_DIR/
├── images/          # Uploaded images (e.g. image_1234567890.png)
├── masks/           # Generated masks (same base name as image, .png)
└── annotations/     # JSON files (same base name as image, .json)
```

Paths stored in the JSON are relative to `DATA_DIR` (e.g. `images/foo.png`, `masks/foo.png`).
