<template>
  <div class="max-w-4xl mx-auto">
    <!-- Game Header -->
    <div class="text-center mb-8">
      <h1 class="text-4xl font-bold text-bee-brown mb-4">Spelling Bee Game 🐝</h1>
      <div class="flex justify-center items-center space-x-6 mb-6">
        <div class="card px-4 py-2">
          <span class="text-bee-brown/70">Difficulty:</span>
          <span class="font-bold text-bee-orange ml-2 capitalize">{{ currentDifficulty }}</span>
        </div>
        <div class="card px-4 py-2">
          <span class="text-bee-brown/70">Score:</span>
          <span class="font-bold text-success ml-2">{{ score }}</span>
        </div>
        <div class="card px-4 py-2">
          <span class="text-bee-brown/70">Streak:</span>
          <span class="font-bold text-bee-orange ml-2">{{ streak }}</span>
        </div>
      </div>
    </div>

    <!-- Loading State -->
    <div v-if="isLoading" class="text-center">
      <LoadingSpinner size="large" message="Loading new word..." />
    </div>

    <!-- Error State -->
    <div v-else-if="error" class="card max-w-md mx-auto bg-error/20 border-error text-center">
      <div class="text-4xl mb-4">⚠️</div>
      <h3 class="text-xl font-bold text-error mb-2">Error</h3>
      <p class="text-bee-brown/80 mb-4">{{ error }}</p>
      <div class="flex justify-center space-x-4">
        <button @click="clearError" class="btn-secondary">
          Dismiss
        </button>
        <button @click="loadNewWord(currentDifficulty, 'common')" class="btn-primary">
          Try Again
        </button>
      </div>
    </div>

    <!-- Game Card -->
    <div v-else class="card max-w-2xl mx-auto">
      <!-- Current Word Display -->
      <div class="text-center mb-8">
        <h2 class="text-3xl font-bold text-bee-brown mb-4">
          Spell this word:
        </h2>
        <div class="bg-bee-yellow/20 rounded-lg p-6 mb-4">
          <div class="text-2xl font-bold text-bee-brown mb-4 flex items-center justify-center">
            🎧 Listen Carefully!
          </div>
          <!-- Only show phonetic pronunciation after completion -->
          <div v-if="currentWord?.phonetic && feedback" class="text-lg text-bee-brown/70 mb-2 text-center">
            {{ currentWord.phonetic }}
          </div>
          <div class="text-bee-brown/80 leading-relaxed text-center">
            {{ currentWord?.definition || 'Getting word definition...' }}
          </div>
        </div>
        
        <!-- Play Word Audio Button -->
        <div class="flex justify-center space-x-3 mb-6">
          <button 
            @click="playWordAudio"
            class="btn-primary"
            :disabled="!currentWord || isLoadingAudio"
          >
            {{ isLoadingAudio ? '⏳ Loading...' : '🔊 Play Word' }}
          </button>
          <button 
            @click="playDefinitionAudio"
            class="btn-secondary"
            :disabled="!currentWord || isLoadingAudio"
          >
            {{ isLoadingAudio ? '⏳ Loading...' : '📖 Definition' }}
          </button>
          <button 
            @click="playSpellingHint"
            class="btn-secondary"
            :disabled="!currentWord || isLoadingAudio"
          >
            {{ isLoadingAudio ? '⏳ Loading...' : '🔤 Spelling Hint' }}
          </button>
        </div>
      </div>

      <!-- Audio Recording Section -->
      <div class="text-center mb-8">
        <h3 class="text-xl font-semibold text-bee-brown mb-4">
          Record your spelling:
        </h3>
        
        <!-- Microphone Button -->
        <button
          @click="toggleRecording"
          :class="{
            'mic-button recording': isRecording,
            'mic-button idle': canRecord,
            'mic-button processing': isProcessing || audioProcessing
          }"
          :disabled="!canRecord || isProcessing || audioProcessing"
          class="mb-4"
        >
          <span v-if="isRecording">🔴</span>
          <span v-else-if="isProcessing || audioProcessing">⏳</span>
          <span v-else>🎤</span>
        </button>
        
        <div class="text-sm text-bee-brown/70 mb-4">
          <span v-if="!isRecording && !isProcessing && !audioProcessing">Click to start recording</span>
          <span v-else-if="isRecording">Recording... Click to stop</span>
          <span v-else-if="isProcessing || audioProcessing">Processing your audio...</span>
        </div>

        <!-- Transcribed Text Display -->
        <div v-if="transcribedText" class="bg-white/50 rounded-lg p-4 mb-4">
          <h4 class="font-semibold text-bee-brown mb-2">You said:</h4>
          <p class="text-lg font-mono text-bee-brown">{{ transcribedText }}</p>
        </div>

        <!-- Spelled Letters Display -->
        <div v-if="spelledLetters.length > 0" class="bg-white/50 rounded-lg p-4 mb-4">
          <h4 class="font-semibold text-bee-brown mb-2">Letters detected:</h4>
          <div class="flex justify-center space-x-2">
            <span 
              v-for="(letter, index) in spelledLetters" 
              :key="index"
              class="bg-bee-orange text-white px-3 py-1 rounded font-mono text-lg"
            >
              {{ letter }}
            </span>
          </div>
        </div>
      </div>



      <!-- Action Buttons -->
      <div class="flex justify-center space-x-4 mb-6">
        <button
          @click="handleCheckSpelling"
          :disabled="!canCheckSpelling"
          class="btn-primary"
          :title="canCheckSpelling ? 'Check your spelling' : `Button disabled: ${getCheckSpellingDisabledReason()}`"
        >
          ✅ Check Spelling
          <span v-if="!canCheckSpelling" class="text-xs ml-1">(disabled)</span>
        </button>
        <button
          @click="skipWord"
          :disabled="isProcessing"
          class="btn-secondary"
        >
          ⏭️ Skip Word
        </button>
        <button
          @click="newGame"
          class="btn-secondary"
        >
          🔄 New Game
        </button>
      </div>

      <!-- Feedback Section -->
      <div v-if="feedback" class="text-center">
        <div 
          class="card p-4"
          :class="{
            'bg-success/20 border-success': feedback.isCorrect,
            'bg-error/20 border-error': !feedback.isCorrect
          }"
        >
          <div class="text-2xl mb-2">
            {{ feedback.isCorrect ? '🎉' : '❌' }}
          </div>
          <h3 class="text-xl font-bold mb-2" 
              :class="{
                'text-success': feedback.isCorrect,
                'text-error': !feedback.isCorrect
              }">
            {{ feedback.isCorrect ? 'Correct!' : 'Incorrect' }}
          </h3>
          <p class="text-bee-brown/80">
            {{ feedback.message }}
          </p>
          <button 
            @click="handleNextWord"
            class="btn-primary mt-4"
          >
            Next Word →
          </button>
        </div>
      </div>
    </div>

    <!-- Difficulty Selector -->
    <div class="text-center mt-8">
      <h3 class="text-lg font-semibold text-bee-brown mb-4">Change Difficulty:</h3>
      <div class="flex justify-center space-x-4">
        <button 
          @click="changeDifficulty('easy')"
          class="btn-secondary"
          :class="{ 'bg-bee-orange text-white': currentDifficulty === 'easy' }"
        >
          Easy
        </button>
        <button 
          @click="changeDifficulty('medium')"
          class="btn-secondary"
          :class="{ 'bg-bee-orange text-white': currentDifficulty === 'medium' }"
        >
          Medium
        </button>
        <button 
          @click="changeDifficulty('hard')"
          class="btn-secondary"
          :class="{ 'bg-bee-orange text-white': currentDifficulty === 'hard' }"
        >
          Hard
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useGameStore } from '@/stores/gameStore'
import { useAudioRecorder } from '@/composables/useAudioRecorder'
import { useSpellingGame } from '@/composables/useSpellingGame'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'
import ErrorBoundary from '@/components/ui/ErrorBoundary.vue'
import { logger } from '@/services/logger'
import { apiClient } from '@/services/apiClient'

const gameStore = useGameStore()
const { startRecording, stopRecording, isRecording, isProcessing: audioProcessing } = useAudioRecorder()
const {
  currentWord,
  isLoading,
  error,
  isProcessing,
  transcribedText,
  spelledLetters,
  feedback,
  canRecord,
  canCheckSpelling,
  loadNewWord,
  processAudio,
  checkSpelling,
  clearError,
  nextWord
} = useSpellingGame()

// Audio state
const isLoadingAudio = ref(false)
const audioElements = ref<{ [key: string]: HTMLAudioElement }>({})
const autoplayBlocked = ref(false)
const hasUserInteracted = ref(false)

// Computed values
const currentDifficulty = computed(() => gameStore.difficulty)
const score = computed(() => gameStore.score)
const streak = computed(() => gameStore.streak)
const isDevelopment = computed(() => import.meta.env.MODE === 'development')

// Audio recording methods
const toggleRecording = async () => {
  if (isRecording.value) {
    try {
      logger.userAction('Stop Recording', 'SpellingGame')
      const audioBlob = await stopRecording()
      if (audioBlob) {
        await processAudio(audioBlob)
        // Auto-check spelling after processing audio
        if (canCheckSpelling.value) {
          logger.userAction('Auto Check Spelling After Recording', 'SpellingGame', {
            spelledLetters: spelledLetters.value,
            attemptedSpelling: spelledLetters.value.join('')
          })
          await handleCheckSpelling()
        }
      }
    } catch (error) {
      logger.error('Error stopping recording', 'SpellingGame', { error })
    }
  } else {
    try {
      logger.userAction('Start Recording', 'SpellingGame')
      await startRecording()
      // Clear any previous errors
      clearError()
    } catch (error) {
      logger.error('Error starting recording - microphone access denied', 'SpellingGame', { error })
      alert('Could not access microphone. Please check permissions.')
    }
  }
}

// Game methods - using composable methods
const handleCheckSpelling = async () => {
  logger.userAction('Check Spelling Button Clicked', 'SpellingGame', {
    spelledLetters: spelledLetters.value,
    attemptedSpelling: spelledLetters.value.join(''),
    hasSpelledLetters: spelledLetters.value.length > 0
  })
  

  
  try {
    const result = await checkSpelling()
    if (result?.is_correct !== undefined) {
      logger.userAction('Spelling Check Completed', 'SpellingGame', {
        isCorrect: result.is_correct,
        message: result.message
      })
      gameStore.recordAnswer(result.is_correct)
      
      // Play feedback sound
      await playFeedbackSound(result.is_correct)
    } else {
      logger.warn('Check spelling returned no result', 'SpellingGame')
    }
  } catch (error) {
    logger.error('Error in handleCheckSpelling', 'SpellingGame', { error })
    console.error('❌ Error checking spelling:', error)
  }
}

const handleNextWord = async () => {
  await nextWord(currentDifficulty.value, 'common')
}

const skipWord = async () => {
  logger.userAction('Skip Word', 'SpellingGame', {
    skippedWord: currentWord.value?.word,
    difficulty: currentDifficulty.value
  })
  gameStore.recordAnswer(false) // Count as incorrect
  await handleNextWord()
}

const newGame = async () => {
  logger.userAction('New Game Started', 'SpellingGame', {
    previousScore: score.value,
    previousStreak: streak.value
  })
  gameStore.resetGame()
  await handleNextWord()
}

const changeDifficulty = async (difficulty: 'easy' | 'medium' | 'hard') => {
  logger.userAction('Difficulty Changed', 'SpellingGame', {
    from: currentDifficulty.value,
    to: difficulty
  })
  gameStore.setDifficulty(difficulty)
  await loadNewWord(difficulty, 'common')
}

// Feedback sound methods
const playFeedbackSound = async (isCorrect: boolean) => {
  try {
    logger.userAction(`Play ${isCorrect ? 'correct' : 'incorrect'} feedback sound`, 'SpellingGame')
    
    let audioBlob: Blob
    if (isCorrect) {
      audioBlob = await apiClient.getCorrectFeedbackAudio()
    } else {
      audioBlob = await apiClient.getIncorrectFeedbackAudio()
    }
    
    const audioUrl = URL.createObjectURL(audioBlob)
    const audio = new Audio(audioUrl)
    
    audio.onended = () => {
      URL.revokeObjectURL(audioUrl)
    }
    
    audio.onerror = (error) => {
      logger.error('Error playing feedback sound', 'SpellingGame', { error, isCorrect })
      URL.revokeObjectURL(audioUrl)
    }
    
    await audio.play()
    logger.debug('Feedback sound played successfully', 'SpellingGame', { isCorrect })
    
  } catch (error) {
    logger.error('Error playing feedback sound', 'SpellingGame', { error, isCorrect })
    // Don't throw error - feedback sounds are non-critical
  }
}

const playAudio = async (audioType: 'word' | 'definition' | 'spelling') => {
  if (!currentWord.value?.word || isLoadingAudio.value) {
    logger.debug('Cannot play audio - missing word or already loading', 'SpellingGame', {
      hasWord: !!currentWord.value?.word,
      isLoadingAudio: isLoadingAudio.value
    })
    return
  }

  logger.userAction(`Play ${audioType} audio`, 'SpellingGame', { 
    word: currentWord.value.word,
    audioType 
  })

  try {
    isLoadingAudio.value = true
    
    // Get audio from backend
    logger.debug('Requesting audio from backend', 'SpellingGame', {
      word: currentWord.value.word,
      audioType,
      useOnline: true
    })
    
    const audioBlob = await apiClient.getWordAudio(
      currentWord.value.word, 
      audioType, 
      true // Use online TTS for better quality
    )
    
    logger.debug('Audio blob received', 'SpellingGame', {
      blobSize: audioBlob.size,
      blobType: audioBlob.type
    })
    
    // Create audio URL and play
    const audioUrl = URL.createObjectURL(audioBlob)
    const audio = new Audio(audioUrl)
    
    // Store audio element for cleanup
    const audioKey = `${audioType}-${currentWord.value.word}`
    if (audioElements.value[audioKey]) {
      audioElements.value[audioKey].pause()
      URL.revokeObjectURL(audioElements.value[audioKey].src)
    }
    audioElements.value[audioKey] = audio
    
    // Add event listeners for better debugging
    audio.addEventListener('canplay', () => {
      logger.debug('Audio can play', 'SpellingGame', { audioType })
    })
    
    audio.addEventListener('play', () => {
      logger.debug('Audio started playing', 'SpellingGame', { audioType })
    })
    
    audio.addEventListener('ended', () => {
      logger.debug('Audio finished playing', 'SpellingGame', { audioType })
      URL.revokeObjectURL(audioUrl)
      delete audioElements.value[audioKey]
    })
    
    audio.addEventListener('error', (e) => {
      logger.error('Audio playback error', 'SpellingGame', { 
        error: e,
        audioType,
        audioUrl
      })
    })
    
    // Play audio
    logger.debug('Attempting to play audio', 'SpellingGame', { audioType })
    try {
      await audio.play()
      logger.info('Audio playback started successfully', 'SpellingGame', { audioType })
    } catch (playError) {
      if (playError instanceof Error && playError.name === 'NotAllowedError') {
        logger.warn('Audio autoplay blocked by browser - requires user interaction', 'SpellingGame', { audioType })
        autoplayBlocked.value = true
        // Don't throw error for autoplay blocking, just log it
        return
      }
      throw playError // Re-throw other errors
    }
    
  } catch (error) {
    logger.error('Error playing audio from backend', 'SpellingGame', { 
      error: error instanceof Error ? error.message : String(error),
      audioType,
      word: currentWord.value?.word
    })
    
    // Fallback to browser speech synthesis
    if (audioType === 'word' && currentWord.value?.word) {
      logger.info('Falling back to browser speech synthesis', 'SpellingGame', {
        word: currentWord.value.word
      })
      
      try {
        const utterance = new SpeechSynthesisUtterance(currentWord.value.word)
        utterance.rate = 0.8
        utterance.pitch = 1
        
        utterance.onstart = () => {
          logger.debug('Speech synthesis started', 'SpellingGame')
        }
        
        utterance.onend = () => {
          logger.debug('Speech synthesis ended', 'SpellingGame')
        }
        
        utterance.onerror = (e) => {
          logger.error('Speech synthesis error', 'SpellingGame', { error: e })
        }
        
        speechSynthesis.speak(utterance)
      } catch (speechError) {
        logger.error('Speech synthesis fallback failed', 'SpellingGame', { 
          error: speechError instanceof Error ? speechError.message : String(speechError) 
        })
      }
    }
  } finally {
    isLoadingAudio.value = false
  }
}

const playWordAudio = () => {
  logger.debug('Play Word button clicked', 'SpellingGame')
  hasUserInteracted.value = true
  autoplayBlocked.value = false // Reset since user is now interacting
  playAudio('word')
}

const playDefinitionAudio = () => {
  logger.debug('Play Definition button clicked', 'SpellingGame')
  hasUserInteracted.value = true
  autoplayBlocked.value = false
  playAudio('definition')
}

const playSpellingHint = () => {
  logger.debug('Play Spelling Hint button clicked', 'SpellingGame')
  hasUserInteracted.value = true
  autoplayBlocked.value = false
  playAudio('spelling')
}

// Helper function to debug why Check Spelling button is disabled
const getCheckSpellingDisabledReason = () => {
  if (!currentWord.value) return 'No word loaded'
  if (spelledLetters.value.length === 0) return 'No letters detected'
  if (isProcessing.value) return 'Currently processing'
  return 'Unknown reason'
}

// Lifecycle hooks
onMounted(async () => {
  logger.componentLifecycle('SpellingGame', 'mounted')
  await loadNewWord(currentDifficulty.value, 'common')
  // Auto-play the word after loading
  setTimeout(() => {
    if (currentWord.value) {
      playWordAudio()
    }
  }, 1000) // Small delay to ensure everything is ready
})

onUnmounted(() => {
  logger.componentLifecycle('SpellingGame', 'unmounted')
  if (isRecording.value) {
    stopRecording()
  }
  
  // Clean up audio elements
  Object.values(audioElements.value).forEach(audio => {
    audio.pause()
    URL.revokeObjectURL(audio.src)
  })
  audioElements.value = {}
})

// Auto-play word when a new word is loaded
watch(currentWord, (newWord, oldWord) => {
  if (newWord && newWord !== oldWord && newWord.word) {
    // Only try autoplay if user has interacted or it's the first word
    if (hasUserInteracted.value || !autoplayBlocked.value) {
      setTimeout(() => {
        logger.debug('Attempting autoplay for new word', 'SpellingGame', {
          word: newWord.word,
          hasUserInteracted: hasUserInteracted.value,
          autoplayBlocked: autoplayBlocked.value
        })
        playWordAudio()
      }, 500) // Small delay for smooth UX
    } else {
      logger.debug('Skipping autoplay - browser has blocked previous attempts', 'SpellingGame', {
        word: newWord.word
      })
    }
  }
})

// Watch for processing state changes
watch([isProcessing, audioProcessing], ([processing, audioProc]) => {
  // Combine both processing states for UI
}, { immediate: true })
</script>

<style scoped>
/* Component-specific styles */
</style>
