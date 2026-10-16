#!/usr/bin/env bash

set -e

echo "==================================================="
echo "          DISTRICT19 STREETWEAR PLATFORM           "
echo "             Local Development Server              "
echo "==================================================="
echo ""

if ! command -v node &> /dev/null; then
    echo "[ERROR] Node.js is not installed."
    echo "Please install Node.js v18+ from https://nodejs.org"
    exit 1
fi

if [ ! -d "node_modules" ]; then
    echo "[1/4] Installing dependencies..."
    npm install
else
    echo "[1/4] Dependencies found."
fi

if [ ! -f ".env" ]; then
    echo "[2/4] Creating .env file from .env.example..."
    cp .env.example .env
else
    echo "[2/4] .env configuration loaded."
fi

echo "[3/4] Preparing Prisma database and seeding demo data..."
npx prisma generate
npx prisma db push
npm run prisma:seed

echo ""
echo "==================================================="
echo " [4/4] Starting District19 on http://localhost:3000"
echo "==================================================="
echo " * Storefront:       http://localhost:3000"
echo " * Admin Subdomain:  http://admin.localhost:3000"
echo " * Admin Direct:     http://localhost:3000/admin/login"
echo " * Admin User:       admin@district19.in (or 'admin')"
echo " * Admin Password:   district19admin"
echo ""

npm run dev
