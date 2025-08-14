#!/bin/bash

echo "🐝 Setting up Spelling Bee Backend..."

# Navigate to backend directory
cd backend

# Check if Python 3 is installed
if ! command -v python3 &> /dev/null; then
    echo "❌ Python 3 is not installed. Please install Python 3.8 or higher."
    exit 1
fi

echo "✅ Python 3 found: $(python3 --version)"

# Detect OS and install system dependencies
OS="$(uname -s)"
case "${OS}" in
    Darwin*)
        echo "🍎 macOS detected - installing system dependencies..."
        # Check if Homebrew is installed
        if ! command -v brew &> /dev/null; then
            echo "📦 Installing Homebrew..."
            /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
        fi
        # Install portaudio for PyAudio
        echo "🔊 Installing portaudio..."
        brew install portaudio || echo "⚠️ portaudio installation failed"
        ;;
    Linux*)
        echo "🐧 Linux detected - please install portaudio manually:"
        echo "   Ubuntu/Debian: sudo apt-get install portaudio19-dev python3-pyaudio"
        echo "   CentOS/RHEL: sudo yum install portaudio-devel"
        ;;
    *)
        echo "❓ Unknown OS: ${OS}"
        ;;
esac

# Create virtual environment with proper directory name
if [ ! -d ".venv" ]; then
    echo "📦 Creating virtual environment..."
    python3 -m venv .venv
else
    echo "✅ Virtual environment already exists"
fi

# Activate virtual environment
echo "🔧 Activating virtual environment..."
source .venv/bin/activate

# Upgrade pip
echo "⬆️ Upgrading pip..."
pip install --upgrade pip

# Install requirements
echo "📥 Installing Python dependencies..."
pip install -r requirements.txt

# Try to install PyAudio separately
if [[ "${OS}" == "Darwin" ]]; then
    echo "🎤 Attempting to install PyAudio..."
    pip install pyaudio || echo "⚠️ PyAudio installation failed - speech recognition may not work"
fi

# Install PyObjC explicitly for macOS
if [[ "${OS}" == "Darwin" ]]; then
    echo "🔧 Installing PyObjC for text-to-speech..."
    pip install pyobjc || echo "⚠️ PyObjC installation failed - offline TTS may not work"
fi

echo ""
echo "🎉 Backend setup complete!"
echo ""
echo "To start the backend server:"
echo "  cd backend"
echo "  source .venv/bin/activate"
echo "  uvicorn main:app --reload"
echo ""
echo "Or run the full development setup:"
echo "  cd frontend && npm run dev:full"
echo ""
echo "The backend will be available at: http://localhost:8000"
echo "API docs will be available at: http://localhost:8000/docs"
