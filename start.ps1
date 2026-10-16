# District19 Local Startup PowerShell Script

Write-Host "===================================================" -ForegroundColor Green
Write-Host "          DISTRICT19 STREETWEAR PLATFORM           " -ForegroundColor Green
Write-Host "             Local Development Server              " -ForegroundColor Green
Write-Host "===================================================" -ForegroundColor Green
Write-Host ""

# Check Node.js
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "[ERROR] Node.js is not installed or not in PATH." -ForegroundColor Red
    Write-Host "Please install Node.js v18+ from https://nodejs.org" -ForegroundColor Yellow
    Exit 1
}

# Install dependencies if missing
if (-not (Test-Path "node_modules")) {
    Write-Host "[1/4] Installing dependencies..." -ForegroundColor Cyan
    npm install
} else {
    Write-Host "[1/4] Dependencies found." -ForegroundColor Green
}

# Ensure .env exists
if (-not (Test-Path ".env")) {
    Write-Host "[2/4] Creating .env file from .env.example..." -ForegroundColor Cyan
    Copy-Item ".env.example" ".env"
} else {
    Write-Host "[2/4] .env configuration loaded." -ForegroundColor Green
}

# Generate Prisma and Sync Database
Write-Host "[3/4] Preparing Prisma database and seeding demo data..." -ForegroundColor Cyan
npx prisma generate
npx prisma db push
npm run prisma:seed

Write-Host ""
Write-Host "===================================================" -ForegroundColor Green
Write-Host " [4/4] Starting District19 on http://localhost:3000" -ForegroundColor Green
Write-Host "===================================================" -ForegroundColor Green
Write-Host ""
Write-Host " * Storefront:       http://localhost:3000" -ForegroundColor White
Write-Host " * Admin Subdomain:  http://admin.localhost:3000" -ForegroundColor Cyan
Write-Host " * Admin Direct:     http://localhost:3000/admin/login" -ForegroundColor White
Write-Host " * Admin User:       admin@district19.in (or 'admin')" -ForegroundColor Yellow
Write-Host " * Admin Password:   district19admin" -ForegroundColor Yellow
Write-Host ""

# Open browser
Start-Process "http://localhost:3000"

# Start Next.js dev server
npm run dev
