"""
Text-to-Speech service for generating word audio
"""
import pyttsx3
import tempfile
import os
import io
from typing import Optional
from gtts import gTTS
import asyncio
import threading
from concurrent.futures import ThreadPoolExecutor
import structlog

logger = structlog.get_logger(__name__)

class TextToSpeechService:
    """Service for converting text to speech audio"""
    
    def __init__(self):
        logger.info("Initializing TextToSpeechService")
        self.executor = ThreadPoolExecutor(max_workers=2)
        # Initialize pyttsx3 engine for offline TTS
        self._init_offline_engine()
    
    def _init_offline_engine(self):
        """Initialize offline TTS engine"""
        logger.info("Initializing offline TTS engine")
        
        # For now, disable offline TTS due to pyttsx3 compatibility issues on macOS
        # The online Google TTS service works perfectly and provides excellent quality
        logger.info("Offline TTS disabled - using online Google TTS for all audio generation")
        logger.info("This provides better audio quality and pronunciation consistency")
        self.offline_engine = None
    
    async def generate_word_audio(self, word: str, use_online: bool = True) -> Optional[bytes]:
        """
        Generate audio for a word using online TTS (Google)
        
        Args:
            word: The word to convert to speech
            use_online: Whether to use online TTS (ignored - always uses online)
            
        Returns:
            Audio data as bytes, or None if generation fails
        """
        logger.info(
            "Generating word audio using online TTS",
            word=word
        )
        
        try:
            # Always use online TTS since offline is disabled
            audio_data = await self._generate_online_audio(word)
                
            if audio_data:
                logger.info(
                    "Word audio generated successfully",
                    word=word,
                    audio_size=len(audio_data)
                )
            return audio_data
            
        except Exception as e:
            logger.error(
                "Error generating audio for word",
                word=word,
                error=str(e),
                error_type=type(e).__name__
            )
            return None
    
    async def _generate_online_audio(self, word: str) -> Optional[bytes]:
        """Generate audio using Google Text-to-Speech (online)"""
        def _create_audio():
            # Create gTTS object with slower speech
            tts = gTTS(text=word, lang='en', slow=True)
            
            # Save to bytes buffer
            audio_buffer = io.BytesIO()
            tts.write_to_fp(audio_buffer)
            audio_buffer.seek(0)
            return audio_buffer.getvalue()
        
        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(self.executor, _create_audio)
    
    async def _generate_offline_audio(self, word: str) -> Optional[bytes]:
        """Generate audio using offline TTS engine"""
        if not self.offline_engine:
            return None
        
        def _create_audio():
            with tempfile.NamedTemporaryFile(delete=False, suffix='.wav') as temp_file:
                temp_path = temp_file.name
            
            try:
                # Save to temporary file
                self.offline_engine.save_to_file(word, temp_path)
                self.offline_engine.runAndWait()
                
                # Read file content
                with open(temp_path, 'rb') as audio_file:
                    return audio_file.read()
            finally:
                # Clean up temporary file
                if os.path.exists(temp_path):
                    os.unlink(temp_path)
        
        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(self.executor, _create_audio)
    
    async def generate_definition_audio(self, definition: str) -> Optional[bytes]:
        """Generate audio for word definition"""
        logger.info(
            "Generating definition audio",
            definition_length=len(definition)
        )
        
        # Truncate long definitions for better audio experience
        original_length = len(definition)
        if len(definition) > 200:
            definition = definition[:200] + "..."
            logger.debug(
                "Definition truncated for audio",
                original_length=original_length,
                truncated_length=len(definition)
            )
        
        return await self.generate_word_audio(definition, use_online=True)
    
    async def generate_spelling_audio(self, word: str) -> Optional[bytes]:
        """
        Generate audio that spells out the word letter by letter
        Useful for providing spelling hints - only reveals the letters, not the word
        """
        logger.info(
            "Generating spelling audio",
            word=word
        )
        
        # Create spelled version: just the letters "C-A-T" (no word reveal)
        spelled_letters = '-'.join(word.upper())
        spelled_text = spelled_letters
        
        logger.debug(
            "Created spelling text",
            word=word,
            spelled_text=spelled_text
        )
        
        return await self.generate_word_audio(spelled_text, use_online=True)
    
    def get_available_voices(self) -> list:
        """Get list of available voices for offline TTS"""
        # Offline TTS is disabled, return empty list
        return []
    
    def set_voice(self, voice_id: str) -> bool:
        """Set the voice for offline TTS"""
        # Offline TTS is disabled, return False
        return False
    
    def cleanup(self):
        """Clean up resources"""
        if hasattr(self, 'executor'):
            self.executor.shutdown(wait=True)
        
        if self.offline_engine:
            try:
                self.offline_engine.stop()
            except Exception:
                pass
