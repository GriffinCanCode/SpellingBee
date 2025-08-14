import { ref, type Ref } from 'vue'

interface AudioRecorder {
  startRecording: () => Promise<void>
  stopRecording: () => Promise<Blob | null>
  isRecording: Ref<boolean>
  isProcessing: Ref<boolean>
}

export function useAudioRecorder(): AudioRecorder {
  const isRecording = ref(false)
  const isProcessing = ref(false)
  let mediaRecorder: MediaRecorder | null = null
  let audioChunks: Blob[] = []

  const startRecording = async (): Promise<void> => {
    try {
      // Request microphone permission
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 44100
        }
      })

      // Clear previous chunks
      audioChunks = []

      // Create MediaRecorder
      mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'audio/webm;codecs=opus'
      })

      // Handle data available event
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunks.push(event.data)
        }
      }

      // Handle recording stop event
      mediaRecorder.onstop = () => {
        // Stop all tracks to release microphone
        stream.getTracks().forEach(track => track.stop())
      }

      // Handle errors
      mediaRecorder.onerror = (event) => {
        console.error('MediaRecorder error:', event)
        isRecording.value = false
        isProcessing.value = false
      }

      // Start recording
      mediaRecorder.start(100) // Collect data every 100ms
      isRecording.value = true

      console.log('Recording started')
    } catch (error) {
      console.error('Error starting recording:', error)
      isRecording.value = false
      throw new Error('Could not start recording. Please check microphone permissions.')
    }
  }

  const stopRecording = async (): Promise<Blob | null> => {
    if (!mediaRecorder || !isRecording.value) {
      return null
    }

    return new Promise((resolve, reject) => {
      if (!mediaRecorder) {
        reject(new Error('No media recorder available'))
        return
      }

      mediaRecorder.onstop = () => {
        isRecording.value = false
        isProcessing.value = true

        try {
          // Create blob from recorded chunks
          const audioBlob = new Blob(audioChunks, { 
            type: 'audio/webm;codecs=opus' 
          })

          console.log('Recording stopped, blob size:', audioBlob.size)
          
          // Convert to WAV format for better compatibility
          convertToWav(audioBlob)
            .then(wavBlob => {
              isProcessing.value = false
              resolve(wavBlob)
            })
            .catch(error => {
              console.error('Error converting to WAV:', error)
              // Fall back to original blob
              isProcessing.value = false
              resolve(audioBlob)
            })
        } catch (error) {
          console.error('Error creating audio blob:', error)
          isProcessing.value = false
          reject(error)
        }
      }

      mediaRecorder.stop()
    })
  }

  const convertToWav = async (webmBlob: Blob): Promise<Blob> => {
    try {
      // Create audio context
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)()
      
      // Convert blob to array buffer
      const arrayBuffer = await webmBlob.arrayBuffer()
      
      // Decode audio data
      const audioBuffer = await audioContext.decodeAudioData(arrayBuffer)
      
      // Convert to WAV
      const wavBuffer = audioBufferToWav(audioBuffer)
      const wavBlob = new Blob([wavBuffer], { type: 'audio/wav' })
      
      await audioContext.close()
      return wavBlob
    } catch (error) {
      console.error('Error converting to WAV:', error)
      // Return original blob if conversion fails
      return webmBlob
    }
  }

  const audioBufferToWav = (buffer: AudioBuffer): ArrayBuffer => {
    const length = buffer.length
    const numberOfChannels = buffer.numberOfChannels
    const sampleRate = buffer.sampleRate
    const bitsPerSample = 16
    const bytesPerSample = bitsPerSample / 8
    const blockAlign = numberOfChannels * bytesPerSample
    const byteRate = sampleRate * blockAlign
    const dataSize = length * blockAlign
    const bufferSize = 44 + dataSize

    const arrayBuffer = new ArrayBuffer(bufferSize)
    const view = new DataView(arrayBuffer)

    // Write WAV header
    const writeString = (offset: number, string: string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i))
      }
    }

    writeString(0, 'RIFF')
    view.setUint32(4, bufferSize - 8, true)
    writeString(8, 'WAVE')
    writeString(12, 'fmt ')
    view.setUint32(16, 16, true) // PCM format
    view.setUint16(20, 1, true) // Linear PCM
    view.setUint16(22, numberOfChannels, true)
    view.setUint32(24, sampleRate, true)
    view.setUint32(28, byteRate, true)
    view.setUint16(32, blockAlign, true)
    view.setUint16(34, bitsPerSample, true)
    writeString(36, 'data')
    view.setUint32(40, dataSize, true)

    // Write audio data
    let offset = 44
    for (let i = 0; i < length; i++) {
      for (let channel = 0; channel < numberOfChannels; channel++) {
        const sample = Math.max(-1, Math.min(1, buffer.getChannelData(channel)[i]))
        view.setInt16(offset, sample * 0x7FFF, true)
        offset += 2
      }
    }

    return arrayBuffer
  }

  return {
    startRecording,
    stopRecording,
    isRecording,
    isProcessing
  }
}
