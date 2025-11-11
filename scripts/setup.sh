#!/bin/bash

# Setup script for iBizzTax Server
# This script helps set up the development environment

set -e

echo "🚀 iBizzTax Server Setup"
echo "========================"
echo ""

# Check Node.js version
echo "📦 Checking Node.js version..."
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Error: Node.js version 18 or higher is required"
    echo "   Current version: $(node -v)"
    exit 1
fi
echo "✅ Node.js version: $(node -v)"
echo ""

# Install dependencies
echo "📥 Installing dependencies..."
if command -v pnpm &> /dev/null; then
    echo "Using pnpm..."
    pnpm install
elif command -v npm &> /dev/null; then
    echo "Using npm..."
    npm install
else
    echo "❌ Error: Neither npm nor pnpm found"
    exit 1
fi
echo "✅ Dependencies installed"
echo ""

# Setup .env file
if [ ! -f .env ]; then
    echo "📝 Creating .env file..."
    if [ -f env.example.txt ]; then
        cp env.example.txt .env
        echo "✅ Created .env from env.example.txt"
        echo "⚠️  Please update .env with your actual values"
    else
        echo "⚠️  Warning: env.example.txt not found"
    fi
else
    echo "✅ .env file already exists"
fi
echo ""

# Generate encryption key
echo "🔐 Generating encryption key..."
node scripts/generate-key.js
echo ""

# TypeScript check
echo "🔍 Running TypeScript check..."
npm run typecheck
echo "✅ TypeScript check passed"
echo ""

echo "✨ Setup complete!"
echo ""
echo "Next steps:"
echo "1. Update .env with your MongoDB connection string"
echo "2. Update .env with the generated encryption key"
echo "3. Run 'npm run dev' to start the development server"
echo ""

