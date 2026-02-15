#!/bin/bash

# VIPOS Annotation Tool - Quick Start Script

echo "🚀 Starting VIPOS Annotation Tool..."

# Check if .env exists
if [ ! -f .env ]; then
    echo "⚠️  .env file not found!"
    echo "Creating a default .env file..."
    cat <<EOT >> .env
PORT=3000
DATA_DIR=../Dataset
BASE_PATH=
AUTH_USERNAME=admin
AUTH_PASSWORD=admin
EOT
    echo "✅ Created .env with default settings."
fi

# Install dependencies if node_modules is missing
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
fi

# Build frontend if dist doesn't exist
if [ ! -d "dist" ]; then
    echo "🔨 Building frontend..."
    npm run build
fi

echo "✅ Ready to launch!"
echo "----------------------------------------"
echo "Server will run at: http://localhost:3000"
echo "----------------------------------------"

# Start the server
npm start
