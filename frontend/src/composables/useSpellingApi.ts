/**
 * Legacy API composable - now uses centralized API client
 * @deprecated Use useSpellingGame composable instead for new code
 */
import { apiClient, type WordData, type SpellingCheckResult, type AudioProcessResult } from '@/services/apiClient'

// Legacy types for backward compatibility
interface WordRequest {
  difficulty: 'easy' | 'medium' | 'hard'
  category?: string
}

interface WordResponse extends WordData {
  success: boolean
  message: string
}

interface SpellingRequest {
  target_word: string
  spelled_letters: string[]
}

interface SpellingResponse extends SpellingCheckResult {
  success: boolean
}

interface AudioProcessResponse extends AudioProcessResult {
  success: boolean
}

export function useSpellingApi() {

  /**
   * Get a new word for the spelling bee game
   */
  const getCurrentWord = async (request: WordRequest): Promise<WordResponse> => {
    try {
      const wordData = await apiClient.getWord(request.difficulty, request.category)
      
      return {
        ...wordData,
        success: true,
        message: 'Word retrieved successfully'
      }
    } catch (error) {
      console.error('Error getting current word:', error)
      throw error
    }
  }

  /**
   * Check if the spelling is correct
   */
  const checkWordSpelling = async (request: SpellingRequest): Promise<SpellingResponse> => {
    try {
      const result = await apiClient.checkSpelling(request.target_word, request.spelled_letters)
      
      return {
        ...result,
        success: true
      }
    } catch (error) {
      console.error('Error checking spelling:', error)
      throw error
    }
  }

  /**
   * Process audio file and get transcription
   */
  const processAudio = async (audioBlob: Blob): Promise<AudioProcessResponse> => {
    try {
      const result = await apiClient.processAudio(audioBlob)
      
      return {
        ...result,
        success: true
      }
    } catch (error) {
      console.error('Error processing audio:', error)
      throw error
    }
  }

  /**
   * Get available difficulty levels
   */
  const getDifficulties = async (): Promise<any> => {
    return apiClient.getDifficulties()
  }

  /**
   * Health check endpoint
   */
  const healthCheck = async (): Promise<boolean> => {
    return apiClient.healthCheck()
  }

  /**
   * Test backend connection
   */
  const testConnection = async (): Promise<{ connected: boolean; message: string }> => {
    try {
      const isHealthy = await apiClient.healthCheck()
      
      if (isHealthy) {
        return {
          connected: true,
          message: 'Successfully connected to backend'
        }
      } else {
        return {
          connected: false,
          message: 'Backend is not responding'
        }
      }
    } catch (error) {
      return {
        connected: false,
        message: 'Cannot connect to backend. Please ensure the server is running on http://localhost:8000'
      }
    }
  }

  return {
    getCurrentWord,
    checkWordSpelling,
    processAudio,
    getDifficulties,
    healthCheck,
    testConnection
  }
}
