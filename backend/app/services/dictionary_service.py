"""
Dictionary service for word generation and validation using free APIs
"""
import httpx
import random
from typing import Dict, List, Optional
import json
import structlog

logger = structlog.get_logger(__name__)

class DictionaryService:
    """Service for handling word generation and validation"""
    
    def __init__(self):
        logger.info("Initializing DictionaryService")
        self.dictionary_api_base = "https://api.dictionaryapi.dev/api/v2/entries/en"
        self.words_api_base = "https://random-word-api.herokuapp.com/word"
        
        # Predefined word lists by difficulty (as backup)
        self.word_lists = {
            "easy": [
                "cat", "dog", "run", "sun", "fun", "hat", "bat", "mat", "rat", "sat",
                "big", "red", "hot", "top", "pop", "hop", "mom", "dad", "kid", "win",
                "cup", "bus", "leg", "egg", "bed", "pen", "ten", "men", "hen", "den"
            ],
            "medium": [
                "apple", "house", "green", "water", "happy", "party", "funny", "money",
                "chair", "table", "school", "friend", "family", "window", "garden",
                "purple", "yellow", "orange", "bridge", "castle", "forest", "mountain",
                "dolphin", "elephant", "butterfly", "rainbow", "sunshine", "backyard"
            ],
            "hard": [
                "magnificent", "extraordinary", "revolutionary", "sophisticated", "encyclopedia",
                "international", "understanding", "responsibility", "congratulations", "appreciation",
                "communication", "neighborhood", "establishment", "representative", "organization",
                "administration", "characteristics", "disappointment", "accomplishment", "infrastructure"
            ]
        }
        
        logger.info(
            "DictionaryService configured",
            dictionary_api=self.dictionary_api_base,
            words_api=self.words_api_base,
            easy_words_count=len(self.word_lists["easy"]),
            medium_words_count=len(self.word_lists["medium"]),
            hard_words_count=len(self.word_lists["hard"])
        )
    
    async def get_word_definition(self, word: str) -> Optional[Dict]:
        """
        Get word definition from free dictionary API
        """
        logger.info(
            "Fetching word definition",
            word=word
        )
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"{self.dictionary_api_base}/{word}",
                    timeout=10.0
                )
                
                if response.status_code == 200:
                    data = response.json()
                    if data and len(data) > 0:
                        entry = data[0]
                        
                        # Extract definition
                        definition = "No definition available"
                        if "meanings" in entry and len(entry["meanings"]) > 0:
                            meaning = entry["meanings"][0]
                            if "definitions" in meaning and len(meaning["definitions"]) > 0:
                                definition = meaning["definitions"][0]["definition"]
                        
                        # Extract phonetic
                        phonetic = None
                        if "phonetic" in entry:
                            phonetic = entry["phonetic"]
                        elif "phonetics" in entry and len(entry["phonetics"]) > 0:
                            for p in entry["phonetics"]:
                                if "text" in p:
                                    phonetic = p["text"]
                                    break
                        
                        result = {
                            "word": word,
                            "definition": definition,
                            "phonetic": phonetic
                        }
                        
                        logger.info(
                            "Word definition retrieved successfully",
                            word=word,
                            has_phonetic=bool(phonetic),
                            definition_length=len(definition)
                        )
                        
                        return result
                
        except Exception as e:
            logger.error(
                "Error fetching word definition",
                word=word,
                error=str(e),
                error_type=type(e).__name__,
                exc_info=True
            )
            return None
    
    def determine_difficulty(self, word: str) -> str:
        """
        Determine word difficulty based on length and complexity
        """
        length = len(word)
        
        if length <= 5:
            return "easy"
        elif length <= 8:
            return "medium"
        else:
            return "hard"
    
    async def get_random_word(self, difficulty: str = "medium", category: Optional[str] = None) -> Dict:
        """
        Get a random word based on difficulty level
        """
        logger.info(
            "Getting random word",
            difficulty=difficulty,
            category=category
        )
        
        try:
            # First try to get a random word from the API
            word = await self._fetch_random_word_from_api()
            
            # If API fails or word doesn't match difficulty, use predefined lists
            if not word or self.determine_difficulty(word) != difficulty:
                word = random.choice(self.word_lists.get(difficulty, self.word_lists["medium"]))
                logger.info(
                    "Using predefined word list",
                    difficulty=difficulty,
                    selected_word=word,
                    reason="API failed or difficulty mismatch"
                )
            
            # Get word definition
            word_data = await self.get_word_definition(word)
            
            if word_data:
                word_data["difficulty"] = difficulty
                logger.info(
                    "Random word retrieved with definition",
                    word=word_data["word"],
                    difficulty=difficulty,
                    has_phonetic=bool(word_data.get("phonetic"))
                )
                return word_data
            else:
                # Fallback if definition fetch fails
                logger.warning(
                    "Using fallback definition for word",
                    word=word,
                    difficulty=difficulty
                )
                return {
                    "word": word,
                    "definition": f"A {difficulty} word to spell",
                    "difficulty": difficulty,
                    "phonetic": None
                }
                
        except Exception as e:
            # Ultimate fallback
            logger.error(
                "Error getting random word, using ultimate fallback",
                difficulty=difficulty,
                category=category,
                error=str(e),
                error_type=type(e).__name__,
                exc_info=True
            )
            word = random.choice(self.word_lists.get(difficulty, self.word_lists["medium"]))
            return {
                "word": word,
                "definition": f"A {difficulty} word to spell",
                "difficulty": difficulty,
                "phonetic": None
            }
    
    async def _fetch_random_word_from_api(self) -> Optional[str]:
        """
        Fetch a random word from the random word API
        """
        logger.debug("Fetching random word from API")
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    self.words_api_base,
                    timeout=5.0
                )
                
                if response.status_code == 200:
                    data = response.json()
                    if data and len(data) > 0:
                        word = data[0].lower()
                        logger.debug(
                            "Random word fetched from API",
                            word=word
                        )
                        return word
                        
        except Exception as e:
            logger.warning(
                "Error fetching random word from API",
                error=str(e),
                error_type=type(e).__name__
            )
            return None
    
    async def validate_spelling(self, target_word: str, spelled_letters: List[str]) -> bool:
        """
        Validate if the spelled letters form the target word
        """
        logger.info(
            "Validating spelling",
            target_word=target_word,
            spelled_letters=spelled_letters
        )
        
        # Convert both to lowercase and remove spaces
        target_cleaned = target_word.lower().replace(" ", "")
        spelled_word = "".join(spelled_letters).lower().replace(" ", "")
        
        is_correct = target_cleaned == spelled_word
        
        logger.info(
            "Spelling validation completed",
            target_word=target_word,
            spelled_word=spelled_word,
            is_correct=is_correct
        )
        
        return is_correct
    
    async def validate_word_exists(self, word: str) -> bool:
        """
        Check if a word exists in the dictionary
        """
        word_data = await self.get_word_definition(word)
        return word_data is not None
    
    def get_word_hint(self, word: str, letters_revealed: int = 1) -> str:
        """
        Get a hint for the word by revealing some letters
        """
        if not word or letters_revealed <= 0:
            return "_" * len(word)
        
        revealed = min(letters_revealed, len(word))
        hint = list("_" * len(word))
        
        # Reveal first few letters
        for i in range(revealed):
            hint[i] = word[i]
        
        return "".join(hint)
