"""
Pydantic models for Spelling Bee API
"""
from pydantic import BaseModel
from typing import Optional, List
from enum import Enum

class DifficultyLevel(str, Enum):
    """Difficulty levels for words"""
    EASY = "easy"
    MEDIUM = "medium"
    HARD = "hard"

class SpellingRequest(BaseModel):
    """Request model for spelling validation"""
    target_word: str
    spelled_letters: List[str]
    
    class Config:
        json_schema_extra = {
            "example": {
                "target_word": "hello",
                "spelled_letters": ["h", "e", "l", "l", "o"]
            }
        }

class SpellingResponse(BaseModel):
    """Response model for spelling operations"""
    success: bool
    message: str
    transcribed_text: Optional[str] = None
    is_correct: Optional[bool] = None
    
    class Config:
        json_schema_extra = {
            "example": {
                "success": True,
                "message": "Correct spelling!",
                "is_correct": True
            }
        }

class WordRequest(BaseModel):
    """Request model for getting a new word"""
    difficulty: DifficultyLevel = DifficultyLevel.MEDIUM
    category: Optional[str] = None
    
    class Config:
        json_schema_extra = {
            "example": {
                "difficulty": "medium",
                "category": "common"
            }
        }

class WordResponse(BaseModel):
    """Response model for word data"""
    success: bool
    message: str
    word: Optional[str] = None  # Only for validation, not display
    definition: Optional[str] = None
    difficulty: Optional[str] = None
    phonetic: Optional[str] = None
    has_audio: Optional[bool] = None  # Indicates if audio is available
    
    class Config:
        json_schema_extra = {
            "example": {
                "success": True,
                "message": "Word retrieved successfully",
                "definition": "A flying insect with colorful wings",
                "difficulty": "medium",
                "phonetic": "/ˈbʌtəflaɪ/",
                "has_audio": True
            }
        }

class AudioRequest(BaseModel):
    """Request model for word audio generation"""
    word: str
    audio_type: str = "word"  # "word", "definition", or "spelling"
    use_online: bool = True
    
    class Config:
        json_schema_extra = {
            "example": {
                "word": "butterfly",
                "audio_type": "word",
                "use_online": True
            }
        }
