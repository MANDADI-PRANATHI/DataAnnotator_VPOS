# VIPOS Annotation Tool

A web-based tool for annotating temple imagery with points, labels, and masks.

## 🚀 Quick Start (Local)

1.  **Install & Run**:
    ```bash
    # Make the startup script executable (first time only)
    chmod +x start.sh
    
    # Run the easy start script
    ./start.sh
    ```
    This will install dependencies, build the frontend, and start the server at `http://localhost:3000`.

2.  **Manual Start (Dev Mode)**:
    ```bash
    npm install
    npm run dev
    # Backend in separate terminal: npm start
    ```

## 🌐 Accessing from Local Network (WiFi)
To let others access the tool from their devices on the same WiFi:

1.  **Run Development Server**:
    ```bash
    npm run dev:host
    ```
    This exposes the frontend at `http://YOUR_IP:5173`.

2.  **Run Backend Server**:
    In a separate terminal:
    ```bash
    npm start
    ```
    Ensure your firewall allows traffic on ports 3000 and 5173.

3.  **Find Your IP**:
    On Linux/Mac: `ip addr` or `ifconfig`
    On Windows: `ipconfig`

## 📦 Deployment (Production)
For deploying to a permanent server (e.g., Ubuntu, AWS, DigitalOcean), see the detailed [Deployment Guide](file:///data/vpos/.gemini/antigravity/brain/5b0ef337-2cd6-427f-b31a-1fe4a5bc37ff/deployment_guide.md).

## 🗂️ Folder Structure
- `src/`: React frontend code.
- `server/`: Express backend API.
- `dist/`: Compiled frontend (created after build).
- `dataset/`: (Configurable) Where images and annotations are stored.

## 🛠️ Configuration
Create a `.env` file to customize:
```ini
PORT=3000
DATA_DIR=/path/to/your/images
AUTH_USERNAME=admin
AUTH_PASSWORD=admin
```
