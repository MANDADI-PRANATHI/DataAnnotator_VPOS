#!/bin/bash
# Quick setup script for SSHFS mount

set -e

echo "VIPOS Remote Server Setup"
echo "========================="
echo ""

# Get remote server details
read -p "Remote server IP: " SERVER_IP
read -p "SSH username: " SSH_USER
read -p "Remote data directory path: " REMOTE_PATH
read -p "Local mount point [/mnt/remote-vipos-data]: " MOUNT_POINT
MOUNT_POINT=${MOUNT_POINT:-/mnt/remote-vipos-data}

echo ""
echo "Setting up SSHFS mount..."
echo ""

# Create mount point
echo "Creating mount point: $MOUNT_POINT"
sudo mkdir -p "$MOUNT_POINT"

# Test SSH connection
echo "Testing SSH connection..."
if ! ssh -o ConnectTimeout=5 "$SSH_USER@$SERVER_IP" "test -d '$REMOTE_PATH'" 2>/dev/null; then
    echo "ERROR: Cannot access remote directory: $REMOTE_PATH"
    echo "Please verify:"
    echo "  1. SSH connection works: ssh $SSH_USER@$SERVER_IP"
    echo "  2. Remote path exists: ssh $SSH_USER@$SERVER_IP 'ls -la $REMOTE_PATH'"
    exit 1
fi

# Mount remote directory
echo "Mounting remote directory..."
sshfs "$SSH_USER@$SERVER_IP:$REMOTE_PATH" "$MOUNT_POINT"

# Verify mount
if mountpoint -q "$MOUNT_POINT"; then
    echo "✓ Mount successful!"
    echo ""
    echo "Updating .env file..."
    
    # Update or create .env file
    if [ -f .env ]; then
        # Update DATA_DIR if it exists, otherwise append
        if grep -q "^DATA_DIR=" .env; then
            sed -i.bak "s|^DATA_DIR=.*|DATA_DIR=$MOUNT_POINT|" .env
        else
            echo "DATA_DIR=$MOUNT_POINT" >> .env
        fi
    else
        # Create new .env from example
        if [ -f .env.example ]; then
            cp .env.example .env
            sed -i.bak "s|^# DATA_DIR=.*|DATA_DIR=$MOUNT_POINT|" .env
        else
            echo "DATA_DIR=$MOUNT_POINT" > .env
        fi
    fi
    
    echo "✓ Configuration updated!"
    echo ""
    echo "Next steps:"
    echo "  1. Edit .env and set AUTH_USERNAME and AUTH_PASSWORD"
    echo "  2. Start the backend: npm start"
    echo ""
    echo "To unmount later:"
    echo "  fusermount -u $MOUNT_POINT"
else
    echo "ERROR: Mount failed!"
    exit 1
fi
