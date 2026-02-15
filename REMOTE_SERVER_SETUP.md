# Remote Server Setup Guide

## Overview

Your VIPOS backend needs to access files on a remote server. You have two options:

1. **SSHFS Mount (Recommended)** - Mount remote directory locally (no code changes)
2. **SSH Integration** - Use SSH commands for remote file access (requires code changes)

---

## Option 1: SSHFS Mount (Recommended)

### Prerequisites

- Linux/macOS: SSHFS is usually pre-installed or available via package manager
- Windows: Install [WinFsp](https://winfsp.dev/) and [SSHFS-Win](https://github.com/winfsp/sshfs-win)

### Setup Steps

#### On Linux/macOS:

1. **Create mount point:**
   ```bash
   mkdir -p /mnt/remote-vipos-data
   ```

2. **Mount remote directory:**
   ```bash
   sshfs username@SERVER_IP:/path/to/remote/data /mnt/remote-vipos-data
   ```
   
   Replace:
   - `username` - Your SSH username
   - `SERVER_IP` - Remote server IP address
   - `/path/to/remote/data` - Path to data directory on remote server

3. **Set up auto-mount (optional):**
   
   Add to `/etc/fstab`:
   ```
   username@SERVER_IP:/path/to/remote/data /mnt/remote-vipos-data fuse.sshfs defaults,_netdev,IdentityFile=/path/to/ssh/key 0 0
   ```

#### On Windows:

1. **Install WinFsp and SSHFS-Win** (download from links above)

2. **Mount remote directory:**
   ```powershell
   net use Z: \\sshfs.r\username@SERVER_IP\path\to\remote\data
   ```
   
   Or use the GUI tool that comes with SSHFS-Win.

### Configure VIPOS Backend

Update your `.env` file:

```env
# Point DATA_DIR to the mounted directory
DATA_DIR=/mnt/remote-vipos-data

# Or on Windows:
# DATA_DIR=Z:\

PORT=3000
BASE_PATH=shri/vipos
AUTH_USERNAME=admin
AUTH_PASSWORD=your-secure-password
```

### Verify Mount

```bash
# Check if mounted
ls /mnt/remote-vipos-data

# Should show folders/files from remote server
```

### Unmount

```bash
# Linux/macOS
fusermount -u /mnt/remote-vipos-data
# or
umount /mnt/remote-vipos-data

# Windows
net use Z: /delete
```

---

## Option 2: SSH Integration (Alternative)

If SSHFS is not available, we can modify the backend to use SSH commands for remote file access.

### Setup Steps

1. **Install SSH client and configure key-based authentication:**

   ```bash
   # Generate SSH key (if you don't have one)
   ssh-keygen -t rsa -b 4096
   
   # Copy key to remote server
   ssh-copy-id username@SERVER_IP
   
   # Test SSH connection
   ssh username@SERVER_IP "ls /path/to/remote/data"
   ```

2. **Update `.env` file:**

   ```env
   # Remote server configuration
   REMOTE_SERVER_HOST=SERVER_IP
   REMOTE_SERVER_USER=username
   REMOTE_SERVER_DATA_PATH=/path/to/remote/data
   
   # Local mount point (if using SSHFS) OR leave empty for SSH mode
   DATA_DIR=
   
   # SSH key path (optional, uses default ~/.ssh/id_rsa if not set)
   SSH_KEY_PATH=/path/to/your/ssh/key
   
   PORT=3000
   BASE_PATH=shri/vipos
   AUTH_USERNAME=admin
   AUTH_PASSWORD=your-secure-password
   ```

3. **Backend will need modification** to use SSH for file operations.

   **Note:** This requires implementing SSH-based file system operations. See implementation details below.

---

## Recommended: Option 1 (SSHFS)

**Advantages:**
- ✅ No code changes needed
- ✅ Backend sees remote files as local filesystem
- ✅ All existing code works unchanged
- ✅ Better performance (caching)

**Disadvantages:**
- ❌ Requires SSHFS installation
- ❌ Network dependency (mount must be active)

---

## Security Notes

1. **SSH Key Authentication (Recommended):**
   - Use SSH keys instead of passwords
   - Store keys securely with proper permissions (`chmod 600 ~/.ssh/id_rsa`)
   - Never commit SSH keys to version control

2. **Network Security:**
   - Ensure SSH is only accessible from trusted networks
   - Use firewall rules to restrict access
   - Consider VPN for additional security

3. **Credentials Storage:**
   - Store server credentials in `.env` file (never commit to git)
   - Use environment variables in production
   - Rotate credentials regularly

---

## Troubleshooting

### SSHFS Connection Issues

```bash
# Check SSH connection
ssh username@SERVER_IP

# Check mount point permissions
ls -la /mnt/remote-vipos-data

# Check SSHFS logs
dmesg | grep sshfs
```

### Permission Issues

```bash
# Ensure mount point is writable
chmod 755 /mnt/remote-vipos-data

# Check remote directory permissions
ssh username@SERVER_IP "ls -la /path/to/remote/data"
```

### Connection Drops

SSHFS connections can drop. Consider:
- Using `reconnect` option: `sshfs -o reconnect username@SERVER_IP:/path /mnt/remote-vipos-data`
- Setting up auto-reconnect scripts
- Using `autofs` for automatic mounting

---

## Quick Start (SSHFS)

```bash
# 1. Create mount point
sudo mkdir -p /mnt/remote-vipos-data

# 2. Mount remote directory
sshfs username@SERVER_IP:/path/to/remote/data /mnt/remote-vipos-data

# 3. Update .env
echo "DATA_DIR=/mnt/remote-vipos-data" >> .env

# 4. Start backend
npm start
```

---

## Next Steps

After setting up the mount:

1. Verify the mount is working
2. Update `.env` with `DATA_DIR` pointing to mount point
3. Restart the backend server
4. Test file browsing in the UI
