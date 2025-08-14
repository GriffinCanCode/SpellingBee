#!/bin/bash

echo "🐝 Welcome to Spelling Bee Setup!"
echo "=================================="
echo ""

# Check system requirements
echo "🔍 Checking system requirements..."
echo ""

# Check Python 3
if ! command -v python3 &> /dev/null; then
    echo "❌ Python 3 is required but not installed."
    echo "   Please install Python 3.8 or higher from: https://www.python.org/downloads/"
    echo ""
else
    echo "✅ Python 3 found: $(python3 --version)"
fi

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is required but not installed."
    echo "   Please install Node.js 16 or higher from: https://nodejs.org/en/download/"
    echo ""
else
    echo "✅ Node.js found: $(node --version)"
fi

# Check npm
if ! command -v npm &> /dev/null; then
    echo "❌ npm is required but not installed."
    echo "   Please install npm (usually comes with Node.js)"
    echo ""
else
    echo "✅ npm found: $(npm --version)"
fi

echo ""
echo "🚀 Starting setup process..."
echo ""

# Set up backend
echo "1️⃣  Setting up Backend..."
echo "========================"
./setup_backend.sh
if [ $? -ne 0 ]; then
    echo "❌ Backend setup failed. Please check the errors above."
    exit 1
fi

echo ""

# Set up frontend
echo "2️⃣  Setting up Frontend..."
echo "========================="
./setup_frontend.sh
if [ $? -ne 0 ]; then
    echo "❌ Frontend setup failed. Please check the errors above."
    exit 1
fi

echo ""
echo "🎉 Setup Complete! 🎉"
echo "===================="
echo ""
echo "Your Spelling Bee app is ready to use!"
echo ""
echo "To start the application:"
echo ""
echo "🚀 Quick Start (recommended):"
echo "   cd frontend && npm run dev:full"
echo ""
echo "📋 Manual Start:"
echo "1. Start the backend server:"
echo "   cd backend"
echo "   source .venv/bin/activate"
echo "   uvicorn main:app --reload"
echo ""
echo "2. In a new terminal, start the frontend:"
echo "   cd frontend"
echo "   npm run dev"
echo ""
echo "3. Open your browser and go to:"
echo "   🌐 Frontend: http://localhost:5173"
echo "   📚 API Docs: http://localhost:8000/docs"
echo ""
echo "🎯 Features:"
echo "   • Record your voice to spell words"
echo "   • Three difficulty levels (Easy, Medium, Hard)"
echo "   • Real-time feedback and scoring"
echo "   • Progress tracking"
echo ""
echo "Happy spelling! 🐝✨"
