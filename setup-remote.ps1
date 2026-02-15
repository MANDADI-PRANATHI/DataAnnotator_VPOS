# PowerShell script for Windows SSHFS setup

Write-Host "VIPOS Remote Server Setup" -ForegroundColor Cyan
Write-Host "=========================" -ForegroundColor Cyan
Write-Host ""

# Get remote server details
$SERVER_IP = Read-Host "Remote server IP"
$SSH_USER = Read-Host "SSH username"
$REMOTE_PATH = Read-Host "Remote data directory path"
$DRIVE_LETTER = Read-Host "Drive letter for mount (e.g., Z)" 

if (-not $DRIVE_LETTER) {
    $DRIVE_LETTER = "Z"
}

$MOUNT_PATH = "$DRIVE_LETTER`:"

Write-Host ""
Write-Host "Setting up SSHFS mount..." -ForegroundColor Yellow
Write-Host ""

# Check if SSHFS-Win is installed
$sshfsPath = Get-Command sshfs -ErrorAction SilentlyContinue
if (-not $sshfsPath) {
    Write-Host "ERROR: SSHFS-Win not found!" -ForegroundColor Red
    Write-Host "Please install SSHFS-Win from: https://github.com/winfsp/sshfs-win" -ForegroundColor Yellow
    Write-Host "And WinFsp from: https://winfsp.dev/" -ForegroundColor Yellow
    exit 1
}

# Test SSH connection
Write-Host "Testing SSH connection..." -ForegroundColor Yellow
try {
    $testResult = ssh "$SSH_USER@$SERVER_IP" "test -d '$REMOTE_PATH'"
    if ($LASTEXITCODE -ne 0) {
        throw "SSH test failed"
    }
} catch {
    Write-Host "ERROR: Cannot access remote directory: $REMOTE_PATH" -ForegroundColor Red
    Write-Host "Please verify:" -ForegroundColor Yellow
    Write-Host "  1. SSH connection works: ssh $SSH_USER@$SERVER_IP"
    Write-Host "  2. Remote path exists"
    exit 1
}

# Mount remote directory
Write-Host "Mounting remote directory to $MOUNT_PATH..." -ForegroundColor Yellow
sshfs "$SSH_USER@$SERVER_IP`:$REMOTE_PATH" "$MOUNT_PATH"

# Verify mount
if (Test-Path "$MOUNT_PATH\") {
    Write-Host "✓ Mount successful!" -ForegroundColor Green
    Write-Host ""
    Write-Host "Updating .env file..." -ForegroundColor Yellow
    
    # Update or create .env file
    $envContent = @()
    if (Test-Path ".env") {
        $envContent = Get-Content ".env"
        $found = $false
        for ($i = 0; $i -lt $envContent.Length; $i++) {
            if ($envContent[$i] -match "^DATA_DIR=") {
                $envContent[$i] = "DATA_DIR=$MOUNT_PATH"
                $found = $true
            }
        }
        if (-not $found) {
            $envContent += "DATA_DIR=$MOUNT_PATH"
        }
        $envContent | Set-Content ".env"
    } else {
        if (Test-Path ".env.example") {
            Copy-Item ".env.example" ".env"
            (Get-Content ".env") -replace "^# DATA_DIR=.*", "DATA_DIR=$MOUNT_PATH" | Set-Content ".env"
        } else {
            "DATA_DIR=$MOUNT_PATH" | Out-File ".env" -Encoding utf8
        }
    }
    
    Write-Host "✓ Configuration updated!" -ForegroundColor Green
    Write-Host ""
    Write-Host "Next steps:" -ForegroundColor Cyan
    Write-Host "  1. Edit .env and set AUTH_USERNAME and AUTH_PASSWORD"
    Write-Host "  2. Start the backend: npm start"
    Write-Host ""
    Write-Host "To unmount later:" -ForegroundColor Yellow
    Write-Host "  net use $DRIVE_LETTER`: /delete"
} else {
    Write-Host "ERROR: Mount failed!" -ForegroundColor Red
    exit 1
}
