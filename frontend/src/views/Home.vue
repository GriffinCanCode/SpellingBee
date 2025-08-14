<template>
  <div class="max-w-4xl mx-auto text-center">
    <!-- Hero Section -->
    <div class="mb-12">
      <h1 class="text-6xl font-bold text-bee-brown mb-4 text-shadow">
        Welcome to Spelling Bee! 🐝
      </h1>
      <p class="text-xl text-bee-brown/80 max-w-2xl mx-auto leading-relaxed">
        Test your spelling skills with our interactive audio-based spelling bee game. 
        Speak the letters, get instant feedback, and improve your spelling abilities!
      </p>
    </div>

    <!-- Feature Cards -->
    <div class="grid md:grid-cols-3 gap-8 mb-12">
      <div class="card text-center">
        <div class="text-4xl mb-4">🎤</div>
        <h3 class="card-header">Audio Recognition</h3>
        <p class="text-bee-brown/70">
          Speak the letters clearly and our advanced speech recognition will understand your spelling
        </p>
      </div>
      
      <div class="card text-center">
        <div class="text-4xl mb-4">📚</div>
        <h3 class="card-header">Three Difficulty Levels</h3>
        <p class="text-bee-brown/70">
          Choose from Easy, Medium, or Hard words to match your skill level
        </p>
      </div>
      
      <div class="card text-center">
        <div class="text-4xl mb-4">✨</div>
        <h3 class="card-header">Instant Feedback</h3>
        <p class="text-bee-brown/70">
          Get immediate results and learn from your mistakes with detailed word definitions
        </p>
      </div>
    </div>

    <!-- Game Stats -->
    <div class="card mb-8 max-w-md mx-auto">
      <h3 class="card-header text-center">Your Stats</h3>
      <div class="grid grid-cols-2 gap-4 text-center">
        <div>
          <div class="text-3xl font-bold text-success">{{ gameStats.correct }}</div>
          <div class="text-bee-brown/70">Correct</div>
        </div>
        <div>
          <div class="text-3xl font-bold text-error">{{ gameStats.incorrect }}</div>
          <div class="text-bee-brown/70">Incorrect</div>
        </div>
      </div>
      <div class="mt-4 text-center">
        <div class="text-2xl font-bold text-bee-orange">{{ accuracy }}%</div>
        <div class="text-bee-brown/70">Accuracy</div>
      </div>
    </div>

    <!-- CTA Section -->
    <div class="text-center">
      <h2 class="text-3xl font-bold text-bee-brown mb-6">Ready to Test Your Skills?</h2>
      <div class="space-y-4">
        <router-link 
          to="/game" 
          class="btn-primary inline-flex items-center space-x-2 text-lg px-8 py-4"
        >
          <span>🎮</span>
          <span>Start Playing</span>
        </router-link>
        <div class="flex justify-center space-x-4 mt-4">
          <button 
            @click="setDifficulty('easy')"
            class="btn-secondary"
            :class="{ 'bg-bee-orange text-white': selectedDifficulty === 'easy' }"
          >
            Easy
          </button>
          <button 
            @click="setDifficulty('medium')"
            class="btn-secondary"
            :class="{ 'bg-bee-orange text-white': selectedDifficulty === 'medium' }"
          >
            Medium
          </button>
          <button 
            @click="setDifficulty('hard')"
            class="btn-secondary"
            :class="{ 'bg-bee-orange text-white': selectedDifficulty === 'hard' }"
          >
            Hard
          </button>
        </div>
      </div>
    </div>

    <!-- Floating Bee Animation -->
    <div class="fixed bottom-10 right-10 text-6xl float-animation opacity-60">
      🐝
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useGameStore } from '@/stores/gameStore'

const gameStore = useGameStore()

const selectedDifficulty = ref<'easy' | 'medium' | 'hard'>('medium')

const gameStats = computed(() => ({
  correct: gameStore.correctAnswers,
  incorrect: gameStore.incorrectAnswers,
}))

const accuracy = computed(() => {
  const total = gameStats.value.correct + gameStats.value.incorrect
  if (total === 0) return 0
  return Math.round((gameStats.value.correct / total) * 100)
})

const setDifficulty = (difficulty: 'easy' | 'medium' | 'hard') => {
  selectedDifficulty.value = difficulty
  gameStore.setDifficulty(difficulty)
}

onMounted(() => {
  // Load saved stats if any
  gameStore.loadStats()
})
</script>

<style scoped>
/* Component-specific styles */
</style>
