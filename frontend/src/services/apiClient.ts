/**
 * Centralized API client for Spelling Bee backend communication
 */
import axios, { type AxiosInstance, type AxiosResponse, AxiosError } from 'axios'
import { logger } from './logger'

// API Configuration
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api'
const API_TIMEOUT = 30000 // 30 seconds

// Types
export interface ApiResponse<T = any> {
  success: boolean
  message: string
  data?: T
}

// Backend response types (match backend models)
export interface WordResponse {
  success: boolean
  message: string
  word?: string
  definition?: string
  difficulty?: string
  phonetic?: string
  has_audio?: boolean
}

export interface SpellingResponse {
  success: boolean
  message: string
  transcribed_text?: string
  is_correct?: boolean
}

export interface AudioProcessResponse {
  success: boolean
  message: string
  transcribed_text?: string
}

export interface WordData {
  word: string
  definition: string
  difficulty: string
  phonetic?: string
  has_audio?: boolean
}

export interface SpellingCheckResult {
  is_correct: boolean
  message: string
}

export interface AudioProcessResult {
  transcribed_text: string
  message: string
}

class ApiClient {
  private client: AxiosInstance
  private isConnected: boolean = false
  private lastConnectionCheck: number = 0
  private readonly CONNECTION_CHECK_INTERVAL = 60000 // 1 minute

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      timeout: API_TIMEOUT,
      headers: {
        'Content-Type': 'application/json',
      },
    })

    this.setupInterceptors()
  }

  private setupInterceptors() {
    // Request interceptor
    this.client.interceptors.request.use(
      (config) => {
        logger.apiRequest(config.method?.toUpperCase() || 'GET', config.url || '', 'ApiClient')
        return config
      },
      (error: AxiosError) => {
        logger.error('API Request Error', 'ApiClient', { 
          error: error.message,
          code: error.code,
          url: error.config?.url 
        })
        return Promise.reject(this.handleError(error))
      }
    )

    // Response interceptor
    this.client.interceptors.response.use(
      (response: AxiosResponse) => {
        logger.apiResponse(response.status, response.config.url || '', undefined, 'ApiClient')
        this.isConnected = true
        return response
      },
      (error: AxiosError) => {
        logger.apiResponse(
          error.response?.status || 0, 
          error.config?.url || '', 
          undefined, 
          'ApiClient'
        )
        this.isConnected = false
        return Promise.reject(this.handleError(error))
      }
    )
  }

  private handleError(error: AxiosError): Error {
    if (error.code === 'ECONNREFUSED' || error.response?.status === 0) {
      return new Error('Cannot connect to the server. Please make sure the backend is running on http://localhost:8000')
    }

    if (error.response?.status === 504 || error.code === 'ECONNABORTED') {
      return new Error('Request timeout. Please try again.')
    }

    if (error.response?.status && error.response.status >= 500) {
      return new Error('Server error. Please try again later.')
    }

    if (error.response?.data && typeof error.response.data === 'object') {
      const errorData = error.response.data as any
      if (errorData.detail) {
        return new Error(errorData.detail)
      }
      if (errorData.message) {
        return new Error(errorData.message)
      }
    }

    return new Error(error.message || 'An unexpected error occurred')
  }

  // Health check
  async healthCheck(): Promise<boolean> {
    try {
      const now = Date.now()
      if (this.isConnected && now - this.lastConnectionCheck < this.CONNECTION_CHECK_INTERVAL) {
        logger.debug('Health check skipped - recent connection verified', 'ApiClient')
        return true
      }

      const timer = logger.startTimer('Health Check', 'ApiClient')
      await this.client.get('/', { timeout: 5000 })
      timer()
      
      this.isConnected = true
      this.lastConnectionCheck = now
      logger.info('Health check successful', 'ApiClient')
      return true
    } catch (error) {
      this.isConnected = false
      logger.warn('Health check failed', 'ApiClient', { error })
      return false
    }
  }

  // Get connection status
  getConnectionStatus(): boolean {
    return this.isConnected
  }

  // Word operations
  async getWord(difficulty: 'easy' | 'medium' | 'hard', category?: string): Promise<WordData> {
    const response = await this.client.post<WordResponse>('/get-word', {
      difficulty,
      category
    })

    if (!response.data.success) {
      throw new Error(response.data.message || 'Failed to get word')
    }

    return {
      word: response.data.word || '',
      definition: response.data.definition || '',
      difficulty: response.data.difficulty || difficulty,
      phonetic: response.data.phonetic,
      has_audio: response.data.has_audio
    }
  }

  // Spelling operations
  async checkSpelling(targetWord: string, spelledLetters: string[]): Promise<SpellingCheckResult> {
    const response = await this.client.post<SpellingResponse>('/check-spelling', {
      target_word: targetWord,
      spelled_letters: spelledLetters
    })

    if (!response.data.success) {
      throw new Error(response.data.message || 'Failed to check spelling')
    }

    return {
      is_correct: response.data.is_correct || false,
      message: response.data.message || ''
    }
  }

  // Audio operations
  async processAudio(audioBlob: Blob): Promise<AudioProcessResult> {
    const formData = new FormData()
    formData.append('audio_file', audioBlob, 'recording.wav')

    const response = await this.client.post<AudioProcessResponse>('/process-audio', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 60000, // 60 seconds for audio processing
    })

    if (!response.data.success) {
      throw new Error(response.data.message || 'Failed to process audio')
    }

    return {
      transcribed_text: response.data.transcribed_text || '',
      message: response.data.message || ''
    }
  }

  // Word audio operations
  async getWordAudio(word: string, audioType: 'word' | 'definition' | 'spelling' = 'word', useOnline: boolean = true): Promise<Blob> {
    const response = await this.client.post('/word-audio', {
      word,
      audio_type: audioType,
      use_online: useOnline
    }, {
      responseType: 'blob',
      timeout: 30000, // 30 seconds for audio generation
    })

    return response.data
  }

  // Get available voices
  async getAvailableVoices(): Promise<any> {
    try {
      const response = await this.client.get('/voices')
      return response.data
    } catch (error) {
      return { voices: [] }
    }
  }

  // Get difficulties
  async getDifficulties(): Promise<any> {
    try {
      const response = await this.client.get('/difficulties')
      return response.data
    } catch (error) {
      // Return default if API fails
      return {
        difficulties: ['easy', 'medium', 'hard'],
        descriptions: {
          easy: '3-5 letters, common words',
          medium: '6-8 letters, moderate difficulty',
          hard: '9+ letters, challenging words'
        }
      }
    }
  }

  // Feedback audio operations
  async getCorrectFeedbackAudio(): Promise<Blob> {
    const response = await this.client.post('/feedback-audio/correct', {}, {
      responseType: 'blob',
      timeout: 15000, // 15 seconds for sound generation
    })

    return response.data
  }

  async getIncorrectFeedbackAudio(): Promise<Blob> {
    const response = await this.client.post('/feedback-audio/incorrect', {}, {
      responseType: 'blob',
      timeout: 15000, // 15 seconds for sound generation
    })

    return response.data
  }
}

// Create singleton instance
export const apiClient = new ApiClient()

// Export default instance
export default apiClient
