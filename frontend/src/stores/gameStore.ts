import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { logger } from '@/services/logger'

export interface GameStats {
  correctAnswers: number
  incorrectAnswers: number
  currentStreak: number
  bestStreak: number
  gamesPlayed: number
  totalScore: number
}

export const useGameStore = defineStore('game', () => {
  // State
  const difficulty = ref<'easy' | 'medium' | 'hard'>('medium')
  const correctAnswers = ref(0)
  const incorrectAnswers = ref(0)
  const currentStreak = ref(0)
  const bestStreak = ref(0)
  const gamesPlayed = ref(0)
  const totalScore = ref(0)
  const currentSessionScore = ref(0)

  // Computed getters
  const accuracy = computed(() => {
    const total = correctAnswers.value + incorrectAnswers.value
    return total === 0 ? 0 : Math.round((correctAnswers.value / total) * 100)
  })

  const score = computed(() => currentSessionScore.value)
  const streak = computed(() => currentStreak.value)

  // Actions
  const setDifficulty = (newDifficulty: 'easy' | 'medium' | 'hard') => {
    const oldDifficulty = difficulty.value
    difficulty.value = newDifficulty
    logger.userAction('Difficulty Changed', 'GameStore', {
      from: oldDifficulty,
      to: newDifficulty
    })
    saveStats()
  }

  const recordAnswer = (isCorrect: boolean) => {
    if (isCorrect) {
      correctAnswers.value++
      currentStreak.value++
      
      // Calculate score based on difficulty and streak
      let points = 0
      switch (difficulty.value) {
        case 'easy':
          points = 10
          break
        case 'medium':
          points = 20
          break
        case 'hard':
          points = 30
          break
      }
      
      // Streak bonus (up to 5x multiplier)
      const streakMultiplier = Math.min(1 + (currentStreak.value - 1) * 0.2, 5)
      points = Math.round(points * streakMultiplier)
      
      currentSessionScore.value += points
      totalScore.value += points
      
      // Update best streak
      const wasNewBestStreak = currentStreak.value > bestStreak.value
      if (wasNewBestStreak) {
        bestStreak.value = currentStreak.value
      }
      
      logger.userAction('Correct Answer', 'GameStore', {
        difficulty: difficulty.value,
        points,
        streakMultiplier,
        newStreak: currentStreak.value,
        newBestStreak: wasNewBestStreak,
        totalScore: totalScore.value
      })
    } else {
      const previousStreak = currentStreak.value
      incorrectAnswers.value++
      currentStreak.value = 0
      
      logger.userAction('Incorrect Answer', 'GameStore', {
        difficulty: difficulty.value,
        lostStreak: previousStreak,
        totalIncorrect: incorrectAnswers.value
      })
    }
    
    saveStats()
  }

  const resetGame = () => {
    const previousScore = currentSessionScore.value
    currentSessionScore.value = 0
    currentStreak.value = 0
    logger.userAction('Game Reset', 'GameStore', {
      previousSessionScore: previousScore,
      totalScore: totalScore.value
    })
    saveStats()
  }

  const resetAllStats = () => {
    correctAnswers.value = 0
    incorrectAnswers.value = 0
    currentStreak.value = 0
    bestStreak.value = 0
    gamesPlayed.value = 0
    totalScore.value = 0
    currentSessionScore.value = 0
    saveStats()
  }

  const saveStats = () => {
    const stats: GameStats = {
      correctAnswers: correctAnswers.value,
      incorrectAnswers: incorrectAnswers.value,
      currentStreak: currentStreak.value,
      bestStreak: bestStreak.value,
      gamesPlayed: gamesPlayed.value,
      totalScore: totalScore.value
    }
    
    localStorage.setItem('spellingBeeStats', JSON.stringify(stats))
    localStorage.setItem('spellingBeeDifficulty', difficulty.value)
  }

  const loadStats = () => {
    try {
      const savedStats = localStorage.getItem('spellingBeeStats')
      const savedDifficulty = localStorage.getItem('spellingBeeDifficulty')
      
      if (savedStats) {
        const stats: GameStats = JSON.parse(savedStats)
        correctAnswers.value = stats.correctAnswers || 0
        incorrectAnswers.value = stats.incorrectAnswers || 0
        currentStreak.value = stats.currentStreak || 0
        bestStreak.value = stats.bestStreak || 0
        gamesPlayed.value = stats.gamesPlayed || 0
        totalScore.value = stats.totalScore || 0
        
        logger.info('Game stats loaded from localStorage', 'GameStore', {
          correctAnswers: correctAnswers.value,
          totalScore: totalScore.value,
          bestStreak: bestStreak.value
        })
      } else {
        logger.info('No saved game stats found, starting fresh', 'GameStore')
      }
      
      if (savedDifficulty && ['easy', 'medium', 'hard'].includes(savedDifficulty)) {
        difficulty.value = savedDifficulty as 'easy' | 'medium' | 'hard'
        logger.info(`Difficulty restored: ${difficulty.value}`, 'GameStore')
      }
    } catch (error) {
      logger.error('Error loading game stats', 'GameStore', { error })
    }
  }

  const getStats = computed((): GameStats => ({
    correctAnswers: correctAnswers.value,
    incorrectAnswers: incorrectAnswers.value,
    currentStreak: currentStreak.value,
    bestStreak: bestStreak.value,
    gamesPlayed: gamesPlayed.value,
    totalScore: totalScore.value
  }))

  // Initialize stats on store creation
  loadStats()

  return {
    // State
    difficulty,
    correctAnswers,
    incorrectAnswers,
    currentStreak,
    bestStreak,
    gamesPlayed,
    totalScore,
    currentSessionScore,
    
    // Computed
    accuracy,
    score,
    streak,
    getStats,
    
    // Actions
    setDifficulty,
    recordAnswer,
    resetGame,
    resetAllStats,
    saveStats,
    loadStats
  }
})
