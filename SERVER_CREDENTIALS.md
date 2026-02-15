# Server Credentials Configuration

## Overview

The VIPOS Annotation Tool backend accesses the filesystem **locally** on the server machine. Server IP, username, and password are **NOT** used in the frontend code or API calls.

## Where Server Credentials Are Used

Server credentials (IP, username, password) are used **only** for:

1. **Deployment** - SSH access to copy files to the server
2. **File Placement** - Manually placing images on the server filesystem via terminal/SSH

## Configuration Location

### Backend Configuration

Server configuration is stored in:

- **File**: `server/config.js`
- **Environment Variables** (recommended):
  - `DATA_DIR` - Absolute path to data directory (default: `data/` relative to project root)
  - `PORT` - Server port (default: `3000`)
  - `BASE_PATH` - Base URL path for deployment (default: `shri/vipos`)
  - `AUTH_USERNAME` - Basic Auth username
  - `AUTH_PASSWORD` - Basic Auth password

### Example `.env` File

Create a `.env` file in the project root:

```env
DATA_DIR=/absolute/path/to/server/data
PORT=3000
BASE_PATH=shri/vipos
AUTH_USERNAME=admin
AUTH_PASSWORD=your-secure-password
```

### Deployment Instructions

1. **SSH to Server**:
   ```bash
   ssh username@server-ip
   ```

2. **Place Images**:
   ```bash
   # Images should be placed in subdirectories under DATA_DIR
   # Example: /path/to/data/dataset1/image_001.jpg
   ```

3. **Set Environment Variables**:
   ```bash
   export DATA_DIR=/path/to/data
   export AUTH_USERNAME=admin
   export AUTH_PASSWORD=secure-password
   ```

4. **Start Server**:
   ```bash
   npm start
   ```

## Important Notes

- **Never** commit `.env` files or credentials to version control
- Backend accesses filesystem **locally** - no network file access needed
- Frontend communicates with backend via HTTP API (Basic Auth)
- Server credentials are **NOT** exposed to frontend JavaScript
