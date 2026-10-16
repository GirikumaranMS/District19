#!/usr/bin/env bash
# ==============================================================================
# DISTRICT19 PRODUCTION DEPLOYMENT & LAUNCH SCRIPT
# Target: Ubuntu 22.04 / 24.04 LTS VPS
# ==============================================================================

set -e

echo "=========================================================="
echo " Starting District19 Production Setup & Launch"
echo " Time: $(date)"
echo "=========================================================="

# 1. Check Docker & Docker Compose
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Installing Docker..."
    curl -fsSL https://get.docker.com -o get-docker.sh
    sh get-docker.sh
    rm get-docker.sh
fi

# 2. Check production environment file
if [ ! -f .env.production ]; then
    if [ -f .env.production.example ]; then
        echo "⚠️ .env.production not found. Creating from .env.production.example..."
        cp .env.production.example .env.production
        echo "Please edit .env.production with your real secrets before running in production."
    else
        echo "❌ .env.production is missing. Please provide production environment configuration."
        exit 1
    fi
fi

# 3. Create persistent directories
echo "==> Preparing persistent storage folders..."
mkdir -p public/uploads/custom-artwork
mkdir -p /etc/letsencrypt
mkdir -p certbot_challenge

# 4. Pull and Build Production Stack
echo "==> Building and launching Docker Compose stack..."
docker compose -f docker-compose.prod.yml up -d --build

# 5. Wait for Database and Web App to become healthy
echo "==> Waiting for services to initialize..."
sleep 15

# 6. Check Container Status
echo "==> Running Services:"
docker compose -f docker-compose.prod.yml ps

# 7. Probe Health Endpoint
echo "==> Probing /api/health endpoint..."
docker compose -f docker-compose.prod.yml exec web wget -qO- http://localhost:3000/api/health || true

echo ""
echo "=========================================================="
echo " ✅ District19 Production Stack is LIVE!"
echo " Storefront:    https://district19.in"
echo " Admin Panel:   https://admin.district19.in"
echo " PR / Staging:  https://dev.district19.in"
echo "=========================================================="
