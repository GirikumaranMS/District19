@echo off
title District19 Local Startup
color 0A

echo ===================================================
echo           DISTRICT19 STREETWEAR PLATFORM
echo              Local Development Server
echo ===================================================
echo.

:: Check Node.js
where node >nul 2>nul
if %errorlevel% neq 0 (
    color 0C
    echo [ERROR] Node.js is not installed or not found in PATH.
    echo Please install Node.js v18+ from https://nodejs.org
    pause
    exit /b 1
)

:: Check if node_modules exists
if not exist "node_modules\" (
    echo [1/4] Installing dependencies...
    call npm install
) else (
    echo [1/4] Dependencies found.
)

:: Ensure .env file exists
if not exist ".env" (
    echo [2/4] Creating .env file from .env.example...
    copy .env.example .env >nul
) else (
    echo [2/4] .env configuration loaded.
)

:: Generate Prisma Client and Sync Database
echo [3/4] Preparing Prisma database and seeding demo data...
call npx prisma generate
call npx prisma db push
call npm run prisma:seed

echo.
echo ===================================================
echo  [4/4] Starting District19 on http://localhost:3000
echo ===================================================
echo.
echo  * Storefront:       http://localhost:3000
echo  * Admin Subdomain:  http://admin.localhost:3000
echo  * Admin Direct:     http://localhost:3000/admin/login
echo  * Admin User:       admin@district19.in (or 'admin')
echo  * Admin Password:   district19admin
echo.
echo Press Ctrl+C to stop the development server.
echo.

:: Open browser automatically
start http://localhost:3000

:: Run Next.js Dev Server
call npm run dev
