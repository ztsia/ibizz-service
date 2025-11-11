# Setup script for iBizzTax Server (Windows PowerShell)
# This script helps set up the development environment

$ErrorActionPreference = "Stop"

Write-Host "🚀 iBizzTax Server Setup" -ForegroundColor Cyan
Write-Host "========================" -ForegroundColor Cyan
Write-Host ""

# Check Node.js version
Write-Host "📦 Checking Node.js version..." -ForegroundColor Yellow
$nodeVersion = node -v
if ($nodeVersion -match "v(\d+)\.") {
    $majorVersion = [int]$matches[1]
    if ($majorVersion -lt 18) {
        Write-Host "❌ Error: Node.js version 18 or higher is required" -ForegroundColor Red
        Write-Host "   Current version: $nodeVersion" -ForegroundColor Red
        exit 1
    }
}
Write-Host "✅ Node.js version: $nodeVersion" -ForegroundColor Green
Write-Host ""

# Install dependencies
Write-Host "📥 Installing dependencies..." -ForegroundColor Yellow
if (Get-Command pnpm -ErrorAction SilentlyContinue) {
    Write-Host "Using pnpm..." -ForegroundColor Gray
    pnpm install
} elseif (Get-Command npm -ErrorAction SilentlyContinue) {
    Write-Host "Using npm..." -ForegroundColor Gray
    npm install
} else {
    Write-Host "❌ Error: Neither npm nor pnpm found" -ForegroundColor Red
    exit 1
}
Write-Host "✅ Dependencies installed" -ForegroundColor Green
Write-Host ""

# Setup .env file
if (-not (Test-Path .env)) {
    Write-Host "📝 Creating .env file..." -ForegroundColor Yellow
    if (Test-Path env.example.txt) {
        Copy-Item env.example.txt .env
        Write-Host "✅ Created .env from env.example.txt" -ForegroundColor Green
        Write-Host "⚠️  Please update .env with your actual values" -ForegroundColor Yellow
    } else {
        Write-Host "⚠️  Warning: env.example.txt not found" -ForegroundColor Yellow
    }
} else {
    Write-Host "✅ .env file already exists" -ForegroundColor Green
}
Write-Host ""

# Generate encryption key
Write-Host "🔐 Generating encryption key..." -ForegroundColor Yellow
node scripts/generate-key.js
Write-Host ""

# TypeScript check
Write-Host "🔍 Running TypeScript check..." -ForegroundColor Yellow
npm run typecheck
Write-Host "✅ TypeScript check passed" -ForegroundColor Green
Write-Host ""

Write-Host "✨ Setup complete!" -ForegroundColor Green
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Cyan
Write-Host "1. Update .env with your MongoDB connection string"
Write-Host "2. Update .env with the generated encryption key"
Write-Host "3. Run 'npm run dev' to start the development server"
Write-Host ""

