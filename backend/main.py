"""
Main FastAPI application for Spelling Bee backend
"""
from fastapi import FastAPI, HTTPException, UploadFile, File, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import List, Optional
import uvicorn
import io
import structlog

from app.config.logging_config import configure_logging, get_log_config, get_logger
from app.middleware.logging_middleware import LoggingMiddleware, add_request_id_middleware
from app.services.speech_service import SpeechService
from app.services.dictionary_service import DictionaryService
from app.services.text_to_speech_service import TextToSpeechService
from app.services.sound_effects_service import SoundEffectsService
from app.models.spelling_models import SpellingRequest, SpellingResponse, WordRequest, WordResponse, AudioRequest

# Configure logging before anything else
log_config = get_log_config()
configure_logging(**log_config)
logger = get_logger(__name__)

# Initialize FastAPI app
app = FastAPI(
    title="Spelling Bee API",
    description="Backend API for Spelling Bee application with audio processing",
    version="1.0.0"
)

# Add logging middleware
app.middleware("http")(add_request_id_middleware)
app.add_middleware(LoggingMiddleware)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],  # Vue dev server
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Log application startup
logger.info("Initializing Spelling Bee API", version="1.0.0")

# Initialize services
try:
    speech_service = SpeechService()
    logger.info("Speech service initialized successfully")
    
    dictionary_service = DictionaryService()
    logger.info("Dictionary service initialized successfully")
    
    tts_service = TextToSpeechService()
    logger.info("Text-to-speech service initialized successfully")
    
    sound_effects_service = SoundEffectsService()
    logger.info("Sound effects service initialized successfully")
    
    logger.info("All services initialized successfully")
except Exception as e:
    logger.error("Failed to initialize services", error=str(e), error_type=type(e).__name__, exc_info=True)
    raise

@app.get("/")
async def root():
    """Health check endpoint"""
    return {"message": "Spelling Bee API is running!"}

@app.get("/api/")
async def api_root():
    """API health check endpoint"""
    return {"message": "Spelling Bee API is running!", "status": "healthy", "version": "1.0.0"}

@app.post("/api/process-audio", response_model=SpellingResponse)
async def process_audio(audio_file: UploadFile = File(...), request: Request = None):
    """
    Process audio file and return transcribed text
    """
    request_id = getattr(request.state, 'request_id', 'unknown') if request else 'unknown'
    
    logger.info(
        "Processing audio file",
        request_id=request_id,
        filename=audio_file.filename,
        content_type=audio_file.content_type,
        file_size=audio_file.size if hasattr(audio_file, 'size') else 'unknown'
    )
    
    try:
        # Process the audio file
        transcribed_text = await speech_service.transcribe_audio(audio_file)
        
        logger.info(
            "Audio processed successfully",
            request_id=request_id,
            transcribed_text=transcribed_text[:50] + "..." if len(transcribed_text) > 50 else transcribed_text,
            text_length=len(transcribed_text)
        )
        
        return SpellingResponse(
            success=True,
            transcribed_text=transcribed_text,
            message="Audio processed successfully"
        )
    except Exception as e:
        logger.error(
            "Error processing audio",
            request_id=request_id,
            filename=audio_file.filename,
            error=str(e),
            error_type=type(e).__name__,
            exc_info=True
        )
        raise HTTPException(status_code=400, detail=f"Error processing audio: {str(e)}")

@app.post("/api/check-spelling", response_model=SpellingResponse)
async def check_spelling(request: SpellingRequest, http_request: Request = None):
    """
    Check if the spelled letters form the correct word
    """
    request_id = getattr(http_request.state, 'request_id', 'unknown') if http_request else 'unknown'
    
    logger.info(
        "Checking spelling",
        request_id=request_id,
        target_word=request.target_word,
        spelled_letters=request.spelled_letters,
        letter_count=len(request.spelled_letters)
    )
    
    try:
        is_correct = await dictionary_service.validate_spelling(
            target_word=request.target_word,
            spelled_letters=request.spelled_letters
        )
        
        logger.info(
            "Spelling check completed",
            request_id=request_id,
            target_word=request.target_word,
            is_correct=is_correct,
            result="correct" if is_correct else "incorrect"
        )
        
        return SpellingResponse(
            success=True,
            is_correct=is_correct,
            message="Correct spelling!" if is_correct else "Incorrect spelling. Try again!"
        )
    except Exception as e:
        logger.error(
            "Error checking spelling",
            request_id=request_id,
            target_word=request.target_word,
            spelled_letters=request.spelled_letters,
            error=str(e),
            error_type=type(e).__name__,
            exc_info=True
        )
        raise HTTPException(status_code=400, detail=f"Error checking spelling: {str(e)}")

@app.post("/api/get-word", response_model=WordResponse)
async def get_word(request: WordRequest, http_request: Request = None):
    """
    Get a random word based on difficulty tier
    """
    request_id = getattr(http_request.state, 'request_id', 'unknown') if http_request else 'unknown'
    
    logger.info(
        "Getting random word",
        request_id=request_id,
        difficulty=request.difficulty,
        category=request.category
    )
    
    try:
        word_data = await dictionary_service.get_random_word(
            difficulty=request.difficulty,
            category=request.category
        )
        
        logger.info(
            "Word retrieved successfully",
            request_id=request_id,
            word=word_data["word"],
            difficulty=word_data["difficulty"],
            has_phonetic=bool(word_data.get("phonetic")),
            definition_length=len(word_data["definition"]) if word_data.get("definition") else 0
        )
        
        return WordResponse(
            success=True,
            word=word_data["word"],  # Keep for validation but frontend shouldn't display
            definition=word_data["definition"],
            difficulty=word_data["difficulty"],
            phonetic=word_data.get("phonetic"),
            has_audio=True,
            message="Word retrieved successfully"
        )
    except Exception as e:
        logger.error(
            "Error getting word",
            request_id=request_id,
            difficulty=request.difficulty,
            category=request.category,
            error=str(e),
            error_type=type(e).__name__,
            exc_info=True
        )
        raise HTTPException(status_code=400, detail=f"Error getting word: {str(e)}")

@app.post("/api/word-audio")
async def get_word_audio(request: AudioRequest, http_request: Request = None):
    """
    Generate and stream audio for a word
    """
    request_id = getattr(http_request.state, 'request_id', 'unknown') if http_request else 'unknown'
    
    logger.info(
        "Generating word audio",
        request_id=request_id,
        word=request.word,
        audio_type=request.audio_type,
        use_online=request.use_online
    )
    
    try:
        audio_data = None
        
        if request.audio_type == "word":
            audio_data = await tts_service.generate_word_audio(
                request.word, 
                use_online=request.use_online
            )
        elif request.audio_type == "definition":
            # First get the word's definition
            word_data = await dictionary_service.get_word_definition(request.word)
            if word_data and word_data.get("definition"):
                audio_data = await tts_service.generate_definition_audio(
                    word_data["definition"]
                )
            else:
                logger.warning(
                    "Word definition not found for audio generation",
                    request_id=request_id,
                    word=request.word
                )
                raise HTTPException(status_code=404, detail="Word definition not found")
        elif request.audio_type == "spelling":
            audio_data = await tts_service.generate_spelling_audio(request.word)
        else:
            logger.error(
                "Invalid audio_type requested",
                request_id=request_id,
                audio_type=request.audio_type,
                word=request.word
            )
            raise HTTPException(status_code=400, detail="Invalid audio_type")
        
        if not audio_data:
            logger.error(
                "Failed to generate audio data",
                request_id=request_id,
                word=request.word,
                audio_type=request.audio_type
            )
            raise HTTPException(status_code=500, detail="Failed to generate audio")
        
        # Always use MP3 since we're using online TTS
        content_type = "audio/mp3"
        
        logger.info(
            "Audio generated successfully",
            request_id=request_id,
            word=request.word,
            audio_type=request.audio_type,
            content_type=content_type,
            data_size=len(audio_data)
        )
        
        return StreamingResponse(
            io.BytesIO(audio_data),
            media_type=content_type,
            headers={"Content-Disposition": "inline; filename=word_audio.mp3"}
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Error generating audio",
            request_id=request_id,
            word=request.word,
            audio_type=request.audio_type,
            error=str(e),
            error_type=type(e).__name__,
            exc_info=True
        )
        raise HTTPException(status_code=500, detail=f"Error generating audio: {str(e)}")

@app.post("/api/feedback-audio/correct")
async def get_correct_feedback_audio(http_request: Request = None):
    """
    Generate and stream correct answer feedback audio
    """
    request_id = getattr(http_request.state, 'request_id', 'unknown') if http_request else 'unknown'
    
    logger.info("Generating correct feedback audio", request_id=request_id)
    
    try:
        audio_data = await sound_effects_service.generate_correct_audio()
        
        if not audio_data:
            logger.error("Failed to generate correct feedback audio", request_id=request_id)
            raise HTTPException(status_code=500, detail="Failed to generate correct feedback audio")
        
        logger.info(
            "Correct feedback audio generated successfully",
            request_id=request_id,
            data_size=len(audio_data)
        )
        
        return StreamingResponse(
            io.BytesIO(audio_data),
            media_type="audio/wav",
            headers={"Content-Disposition": "inline; filename=correct_feedback.wav"}
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Error generating correct feedback audio",
            request_id=request_id,
            error=str(e),
            error_type=type(e).__name__,
            exc_info=True
        )
        raise HTTPException(status_code=500, detail=f"Error generating correct feedback audio: {str(e)}")

@app.post("/api/feedback-audio/incorrect")
async def get_incorrect_feedback_audio(http_request: Request = None):
    """
    Generate and stream incorrect answer feedback audio
    """
    request_id = getattr(http_request.state, 'request_id', 'unknown') if http_request else 'unknown'
    
    logger.info("Generating incorrect feedback audio", request_id=request_id)
    
    try:
        audio_data = await sound_effects_service.generate_incorrect_audio()
        
        if not audio_data:
            logger.error("Failed to generate incorrect feedback audio", request_id=request_id)
            raise HTTPException(status_code=500, detail="Failed to generate incorrect feedback audio")
        
        logger.info(
            "Incorrect feedback audio generated successfully",
            request_id=request_id,
            data_size=len(audio_data)
        )
        
        return StreamingResponse(
            io.BytesIO(audio_data),
            media_type="audio/wav",
            headers={"Content-Disposition": "inline; filename=incorrect_feedback.wav"}
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Error generating incorrect feedback audio",
            request_id=request_id,
            error=str(e),
            error_type=type(e).__name__,
            exc_info=True
        )
        raise HTTPException(status_code=500, detail=f"Error generating incorrect feedback audio: {str(e)}")

@app.get("/api/difficulties")
async def get_difficulties():
    """
    Get available difficulty levels
    """
    return {
        "difficulties": ["easy", "medium", "hard"],
        "descriptions": {
            "easy": "3-5 letters, common words",
            "medium": "6-8 letters, moderate difficulty",
            "hard": "9+ letters, challenging words"
        }
    }

@app.get("/api/voices")
async def get_available_voices():
    """
    Get available TTS voices for offline speech
    """
    voices = tts_service.get_available_voices()
    return {"voices": voices}

if __name__ == "__main__":
    logger.info("Starting Spelling Bee API server", host="0.0.0.0", port=8000, reload=True)
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
