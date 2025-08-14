"""
Speech processing service for audio transcription
"""
import speech_recognition as sr
import io
from fastapi import UploadFile
from typing import List
import tempfile
import os
import structlog

logger = structlog.get_logger(__name__)

class SpeechService:
    """Service for handling speech recognition and audio processing"""
    
    def __init__(self):
        logger.info("Initializing SpeechService")
        self.recognizer = sr.Recognizer()
        # Adjust for ambient noise
        self.recognizer.energy_threshold = 4000
        self.recognizer.dynamic_energy_threshold = False
        logger.info(
            "SpeechService configured",
            energy_threshold=4000,
            dynamic_energy_threshold=False
        )
    
    async def transcribe_audio(self, audio_file: UploadFile) -> str:
        """
        Transcribe audio file to text using Google's free speech recognition
        """
        logger.info(
            "Starting audio transcription",
            filename=audio_file.filename,
            content_type=audio_file.content_type
        )
        
        try:
            # Read the uploaded file
            audio_content = await audio_file.read()
            
            logger.debug(
                "Audio file read successfully",
                audio_size=len(audio_content)
            )
            
            # Create a temporary file to store the audio
            with tempfile.NamedTemporaryFile(delete=False, suffix=".wav") as temp_file:
                temp_file.write(audio_content)
                temp_file_path = temp_file.name
            
            logger.debug("Created temporary audio file", temp_path=temp_file_path)
            
            try:
                # Load audio file
                with sr.AudioFile(temp_file_path) as source:
                    # Adjust for ambient noise
                    self.recognizer.adjust_for_ambient_noise(source, duration=0.5)
                    # Record the audio
                    audio_data = self.recognizer.record(source)
                
                logger.debug("Audio data recorded from file")
                
                # Transcribe using Google's free speech recognition
                text = self.recognizer.recognize_google(audio_data)
                transcribed_text = text.lower().strip()
                
                logger.info(
                    "Audio transcription successful",
                    transcribed_text=transcribed_text,
                    text_length=len(transcribed_text)
                )
                
                return transcribed_text
                
            finally:
                # Clean up temporary file
                if os.path.exists(temp_file_path):
                    os.unlink(temp_file_path)
                    logger.debug("Temporary audio file cleaned up", temp_path=temp_file_path)
                    
        except sr.UnknownValueError:
            logger.warning(
                "Speech recognition could not understand audio",
                filename=audio_file.filename
            )
            raise Exception("Could not understand the audio. Please speak clearly.")
        except sr.RequestError as e:
            logger.error(
                "Speech recognition service error",
                filename=audio_file.filename,
                error=str(e),
                error_type=type(e).__name__
            )
            raise Exception(f"Speech recognition service error: {str(e)}")
        except Exception as e:
            logger.error(
                "Unexpected error during audio transcription",
                filename=audio_file.filename,
                error=str(e),
                error_type=type(e).__name__,
                exc_info=True
            )
            raise Exception(f"Error processing audio: {str(e)}")
    
    def parse_spelling(self, transcribed_text: str) -> List[str]:
        """
        Parse transcribed text to extract individual letters
        """
        logger.info(
            "Parsing transcribed text for spelling",
            transcribed_text=transcribed_text
        )
        
        # Clean the text and split into words
        words = transcribed_text.lower().replace(",", " ").split()
        letters = []
        
        # Map common speech-to-text letter representations
        letter_map = {
            "a": "a", "ay": "a", "eh": "a",
            "b": "b", "be": "b", "bee": "b",
            "c": "c", "see": "c", "sea": "c",
            "d": "d", "de": "d", "dee": "d",
            "e": "e", "ee": "e",
            "f": "f", "ef": "f", "eff": "f",
            "g": "g", "gee": "g", "jee": "g",
            "h": "h", "aitch": "h", "ache": "h",
            "i": "i", "eye": "i", "aye": "i",
            "j": "j", "jay": "j", "jaye": "j",
            "k": "k", "kay": "k", "kaye": "k",
            "l": "l", "el": "l", "ell": "l",
            "m": "m", "em": "m", "emm": "m",
            "n": "n", "en": "n", "enn": "n",
            "o": "o", "oh": "o", "owe": "o",
            "p": "p", "pee": "p", "pe": "p",
            "q": "q", "cue": "q", "que": "q", "queue": "q",
            "r": "r", "ar": "r", "are": "r",
            "s": "s", "es": "s", "ess": "s",
            "t": "t", "te": "t", "tee": "t",
            "u": "u", "you": "u", "yu": "u",
            "v": "v", "ve": "v", "vee": "v",
            "w": "w", "double you": "w", "doubleyou": "w",
            "x": "x", "ex": "x", "eks": "x",
            "y": "y", "why": "y", "wye": "y",
            "z": "z", "ze": "z", "zee": "z", "zed": "z"
        }
        
        for word in words:
            if word in letter_map:
                letters.append(letter_map[word])
            elif len(word) == 1 and word.isalpha():
                letters.append(word)
        
        logger.info(
            "Spelling parsing completed",
            transcribed_text=transcribed_text,
            parsed_letters=letters,
            letter_count=len(letters)
        )
        
        return letters
    
    async def transcribe_and_parse(self, audio_file: UploadFile) -> List[str]:
        """
        Transcribe audio and parse it into individual letters
        """
        logger.info(
            "Starting transcribe and parse operation",
            filename=audio_file.filename
        )
        
        transcribed_text = await self.transcribe_audio(audio_file)
        letters = self.parse_spelling(transcribed_text)
        
        logger.info(
            "Transcribe and parse operation completed",
            filename=audio_file.filename,
            final_letters=letters
        )
        
        return letters
