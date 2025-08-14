/**
 * Composable for managing the spelling game state and API interactions
 */
import { ref, computed, type Ref } from 'vue'
import { apiClient, type WordData, type SpellingCheckResult, type AudioProcessResult } from '@/services/apiClient'
import { logger } from '@/services/logger'

export interface GameState {
  currentWord: WordData | null
  isLoading: boolean
  error: string | null
  isRecording: boolean
  isProcessing: boolean
  transcribedText: string
  spelledLetters: string[]
  feedback: {
    isCorrect: boolean
    message: string
  } | null
}

export function useSpellingGame() {
  // Reactive state
  const currentWord: Ref<WordData | null> = ref(null)
  const isLoading = ref(false)
  const error = ref<string | null>(null)
  const isRecording = ref(false)
  const isProcessing = ref(false)
  const transcribedText = ref('')
  const spelledLetters = ref<string[]>([])
  const feedback = ref<{ isCorrect: boolean; message: string } | null>(null)

  // Computed state
  const gameState = computed<GameState>(() => ({
    currentWord: currentWord.value,
    isLoading: isLoading.value,
    error: error.value,
    isRecording: isRecording.value,
    isProcessing: isProcessing.value,
    transcribedText: transcribedText.value,
    spelledLetters: spelledLetters.value,
    feedback: feedback.value
  }))

  const hasCurrentWord = computed(() => currentWord.value !== null)
  const canStartGame = computed(() => !isLoading.value && !error.value)
  const canRecord = computed(() => hasCurrentWord.value && !isProcessing.value && !isRecording.value)
  const canCheckSpelling = computed(() => hasCurrentWord.value && spelledLetters.value.length > 0 && !isProcessing.value)

  // Error handling
  const clearError = () => {
    error.value = null
    logger.debug('Error cleared', 'SpellingGame')
  }

  const setError = (errorMessage: string) => {
    error.value = errorMessage
    logger.error('Game error occurred', 'SpellingGame', { error: errorMessage })
  }

  // Game actions
  const loadNewWord = async (difficulty: 'easy' | 'medium' | 'hard' = 'medium', category?: string): Promise<WordData | null> => {
    const timer = logger.startTimer('Load New Word', 'SpellingGame')
    logger.info('Loading new word', 'SpellingGame', { difficulty, category })
    
    isLoading.value = true
    error.value = null
    
    try {
      const wordData = await apiClient.getWord(difficulty, category)
      currentWord.value = wordData
      
      // Clear previous game state
      transcribedText.value = ''
      spelledLetters.value = []
      feedback.value = null
      
      logger.info('New word loaded successfully', 'SpellingGame', {
        word: wordData.word,
        difficulty: wordData.difficulty,
        hasPhonetic: !!wordData.phonetic
      })
      timer()
      return wordData
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load word'
      logger.error('Failed to load new word', 'SpellingGame', {
        error: errorMessage,
        difficulty,
        category
      })
      setError(errorMessage)
      timer()
      return null
    } finally {
      isLoading.value = false
    }
  }

  const processAudio = async (audioBlob: Blob): Promise<AudioProcessResult | null> => {
    if (!audioBlob) {
      logger.warn('No audio data to process', 'SpellingGame')
      setError('No audio data to process')
      return null
    }

    const timer = logger.startTimer('Process Audio', 'SpellingGame')
    logger.info('Processing audio recording', 'SpellingGame', { 
      audioBlobSize: audioBlob.size,
      audioType: audioBlob.type
    })

    isProcessing.value = true
    error.value = null
    
    try {
      const result = await apiClient.processAudio(audioBlob)
      transcribedText.value = result.transcribed_text
      
      // Parse transcribed text into letters
      const parsedLetters = parseSpellingFromText(result.transcribed_text)
      spelledLetters.value = parsedLetters
      
      logger.info('Audio processed successfully', 'SpellingGame', {
        transcribedText: result.transcribed_text,
        parsedLetters,
        letterCount: parsedLetters.length
      })
      timer()
      return result
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to process audio'
      logger.error('Failed to process audio', 'SpellingGame', {
        error: errorMessage,
        audioBlobSize: audioBlob.size
      })
      setError(errorMessage)
      timer()
      return null
    } finally {
      isProcessing.value = false
    }
  }

  const checkSpelling = async (): Promise<SpellingCheckResult | null> => {
    if (!currentWord.value || spelledLetters.value.length === 0) {
      logger.warn('Cannot check spelling - missing word or letters', 'SpellingGame', {
        hasCurrentWord: !!currentWord.value,
        spelledLettersCount: spelledLetters.value.length
      })
      setError('No word or letters to check')
      return null
    }

    const timer = logger.startTimer('Check Spelling', 'SpellingGame')
    logger.info('Checking spelling', 'SpellingGame', {
      targetWord: currentWord.value.word,
      spelledLetters: spelledLetters.value,
      attempt: spelledLetters.value.join('')
    })

    isProcessing.value = true
    error.value = null
    
    try {
      const result = await apiClient.checkSpelling(currentWord.value.word, spelledLetters.value)
      feedback.value = {
        isCorrect: result.is_correct,
        message: result.message
      }
      
      logger.userAction('Spelling Check Result', 'SpellingGame', {
        targetWord: currentWord.value.word,
        attemptedSpelling: spelledLetters.value.join(''),
        isCorrect: result.is_correct,
        message: result.message
      })
      timer()
      return result
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to check spelling'
      logger.error('Failed to check spelling', 'SpellingGame', {
        error: errorMessage,
        targetWord: currentWord.value?.word,
        spelledLetters: spelledLetters.value
      })
      setError(errorMessage)
      timer()
      return null
    } finally {
      isProcessing.value = false
    }
  }

  const testConnection = async (): Promise<boolean> => {
    try {
      const isConnected = await apiClient.healthCheck()
      if (!isConnected) {
        setError('Cannot connect to backend server')
      }
      return isConnected
    } catch (err) {
      setError('Backend connection failed')
      return false
    }
  }

  // Utility functions
  const parseSpellingFromText = (text: string): string[] => {
    const words = text.toLowerCase().replace(/[.,!?]/g, '').split(' ')
    const letters: string[] = []
    
    // Letter mapping for speech-to-text variations
    const letterMap: { [key: string]: string } = {
      'a': 'a', 'ay': 'a', 'eh': 'a',
      'b': 'b', 'be': 'b', 'bee': 'b',
      'c': 'c', 'see': 'c', 'sea': 'c',
      'd': 'd', 'de': 'd', 'dee': 'd',
      'e': 'e', 'ee': 'e',
      'f': 'f', 'ef': 'f', 'eff': 'f',
      'g': 'g', 'gee': 'g', 'jee': 'g',
      'h': 'h', 'aitch': 'h', 'ache': 'h',
      'i': 'i', 'eye': 'i', 'aye': 'i',
      'j': 'j', 'jay': 'j', 'jaye': 'j',
      'k': 'k', 'kay': 'k', 'kaye': 'k',
      'l': 'l', 'el': 'l', 'ell': 'l',
      'm': 'm', 'em': 'm', 'emm': 'm',
      'n': 'n', 'en': 'n', 'enn': 'n',
      'o': 'o', 'oh': 'o', 'owe': 'o',
      'p': 'p', 'pee': 'p', 'pe': 'p',
      'q': 'q', 'cue': 'q', 'que': 'q', 'queue': 'q',
      'r': 'r', 'ar': 'r', 'are': 'r',
      's': 's', 'es': 's', 'ess': 's',
      't': 't', 'te': 't', 'tee': 't',
      'u': 'u', 'you': 'u', 'yu': 'u',
      'v': 'v', 've': 'v', 'vee': 'v',
      'w': 'w', 'double you': 'w', 'doubleyou': 'w',
      'x': 'x', 'ex': 'x', 'eks': 'x',
      'y': 'y', 'why': 'y', 'wye': 'y',
      'z': 'z', 'ze': 'z', 'zee': 'z', 'zed': 'z'
    }
    
    words.forEach(word => {
      const cleanWord = word.trim()
      if (letterMap[cleanWord]) {
        letters.push(letterMap[cleanWord])
      } else if (cleanWord.length === 1 && /[a-z]/.test(cleanWord)) {
        letters.push(cleanWord)
      }
    })
    
    return letters
  }

  const resetGame = () => {
    currentWord.value = null
    transcribedText.value = ''
    spelledLetters.value = []
    feedback.value = null
    error.value = null
    isRecording.value = false
    isProcessing.value = false
  }

  const nextWord = (difficulty: 'easy' | 'medium' | 'hard' = 'medium', category?: string) => {
    feedback.value = null
    transcribedText.value = ''
    spelledLetters.value = []
    return loadNewWord(difficulty, category)
  }

  return {
    // State
    gameState,
    currentWord,
    isLoading,
    error,
    isRecording,
    isProcessing,
    transcribedText,
    spelledLetters,
    feedback,
    
    // Computed
    hasCurrentWord,
    canStartGame,
    canRecord,
    canCheckSpelling,
    
    // Actions
    loadNewWord,
    processAudio,
    checkSpelling,
    testConnection,
    clearError,
    setError,
    resetGame,
    nextWord,
    
    // Utilities
    parseSpellingFromText
  }
}
