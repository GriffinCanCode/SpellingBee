"""
Sound Effects service for generating feedback audio using PyAudio
"""
import pyaudio
import numpy as np
import io
import wave
import asyncio
from concurrent.futures import ThreadPoolExecutor
from typing import Optional
import structlog

logger = structlog.get_logger(__name__)

class SoundEffectsService:
    """Service for generating sound effects using PyAudio"""
    
    def __init__(self):
        logger.info("Initializing SoundEffectsService")
        self.sample_rate = 44100  # CD quality
        self.duration = 1.0  # Default duration in seconds
        self.executor = ThreadPoolExecutor(max_workers=2)
        
        # Initialize PyAudio
        self.p = pyaudio.PyAudio()
        logger.info("PyAudio initialized successfully")
    
    def _generate_tone(self, frequency: float, duration: float, fade_in: bool = True, fade_out: bool = True) -> np.ndarray:
        """Generate a pure sine wave tone"""
        t = np.linspace(0, duration, int(self.sample_rate * duration), False)
        tone = np.sin(2 * np.pi * frequency * t)
        
        # Apply fade in/out to prevent clicks
        if fade_in or fade_out:
            fade_samples = int(0.05 * self.sample_rate)  # 50ms fade
            
            if fade_in and len(tone) > fade_samples:
                fade_in_curve = np.linspace(0, 1, fade_samples)
                tone[:fade_samples] *= fade_in_curve
            
            if fade_out and len(tone) > fade_samples:
                fade_out_curve = np.linspace(1, 0, fade_samples)
                tone[-fade_samples:] *= fade_out_curve
        
        return tone
    
    def _generate_chord(self, frequencies: list, duration: float, fade_in: bool = True, fade_out: bool = True) -> np.ndarray:
        """Generate a chord by combining multiple frequencies"""
        chord = np.zeros(int(self.sample_rate * duration))
        
        for freq in frequencies:
            tone = self._generate_tone(freq, duration, fade_in, fade_out)
            chord += tone / len(frequencies)  # Normalize amplitude
        
        return chord
    
    def _apply_envelope(self, signal: np.ndarray, attack: float = 0.1, decay: float = 0.2, sustain: float = 0.7, release: float = 0.3) -> np.ndarray:
        """Apply ADSR envelope to signal"""
        total_samples = len(signal)
        attack_samples = int(attack * self.sample_rate)
        decay_samples = int(decay * self.sample_rate)
        release_samples = int(release * self.sample_rate)
        sustain_samples = total_samples - attack_samples - decay_samples - release_samples
        
        envelope = np.ones(total_samples)
        
        # Attack
        if attack_samples > 0:
            envelope[:attack_samples] = np.linspace(0, 1, attack_samples)
        
        # Decay
        if decay_samples > 0:
            start_idx = attack_samples
            end_idx = attack_samples + decay_samples
            envelope[start_idx:end_idx] = np.linspace(1, sustain, decay_samples)
        
        # Sustain
        if sustain_samples > 0:
            start_idx = attack_samples + decay_samples
            end_idx = start_idx + sustain_samples
            envelope[start_idx:end_idx] = sustain
        
        # Release
        if release_samples > 0:
            envelope[-release_samples:] = np.linspace(sustain, 0, release_samples)
        
        return signal * envelope
    
    def _generate_correct_sound(self) -> np.ndarray:
        """Generate a pleasant 'correct' sound effect"""
        logger.debug("Generating correct sound effect")
        
        # Create a pleasant major chord progression: C4 -> E4 -> G4 -> C5
        # Frequencies in Hz
        c4 = 261.63
        e4 = 329.63
        g4 = 392.00
        c5 = 523.25
        
        # Create ascending arpeggio
        note_duration = 0.15
        total_duration = 0.8
        
        # Generate each note
        notes = []
        notes.append(self._generate_tone(c4, note_duration))
        notes.append(self._generate_tone(e4, note_duration))
        notes.append(self._generate_tone(g4, note_duration))
        
        # Final chord
        final_chord = self._generate_chord([c4, e4, g4, c5], 0.35)
        
        # Combine all notes
        signal = np.concatenate([
            notes[0],
            notes[1], 
            notes[2],
            final_chord
        ])
        
        # Apply gentle envelope
        signal = self._apply_envelope(signal, attack=0.02, decay=0.05, sustain=0.8, release=0.15)
        
        return signal
    
    def _generate_incorrect_sound(self) -> np.ndarray:
        """Generate a gentle 'incorrect' sound effect"""
        logger.debug("Generating incorrect sound effect")
        
        # Create a descending minor sequence - not harsh, just indicating "try again"
        # Use frequencies that sound gentle but indicate incorrectness
        d4 = 293.66
        bb3 = 233.08
        f3 = 174.61
        
        # Create descending sequence
        note_duration = 0.2
        
        notes = []
        notes.append(self._generate_tone(d4, note_duration))
        notes.append(self._generate_tone(bb3, note_duration))
        notes.append(self._generate_tone(f3, 0.4))  # Longer final note
        
        # Combine notes
        signal = np.concatenate(notes)
        
        # Apply gentle envelope - softer than correct sound
        signal = self._apply_envelope(signal, attack=0.05, decay=0.1, sustain=0.6, release=0.25)
        
        # Make it quieter than the correct sound
        signal *= 0.7
        
        return signal
    
    def _signal_to_wav_bytes(self, signal: np.ndarray) -> bytes:
        """Convert numpy signal to WAV bytes"""
        # Normalize and convert to 16-bit integers
        signal = np.clip(signal, -1.0, 1.0)
        signal_16bit = (signal * 32767).astype(np.int16)
        
        # Create WAV file in memory
        wav_buffer = io.BytesIO()
        
        with wave.open(wav_buffer, 'wb') as wav_file:
            wav_file.setnchannels(1)  # Mono
            wav_file.setsampwidth(2)  # 16-bit
            wav_file.setframerate(self.sample_rate)
            wav_file.writeframes(signal_16bit.tobytes())
        
        wav_buffer.seek(0)
        return wav_buffer.getvalue()
    
    async def generate_correct_audio(self) -> Optional[bytes]:
        """
        Generate audio for correct answer feedback
        
        Returns:
            WAV audio data as bytes, or None if generation fails
        """
        logger.info("Generating correct answer audio")
        
        try:
            def _create_audio():
                signal = self._generate_correct_sound()
                return self._signal_to_wav_bytes(signal)
            
            loop = asyncio.get_event_loop()
            audio_data = await loop.run_in_executor(self.executor, _create_audio)
            
            logger.info("Correct answer audio generated successfully", audio_size=len(audio_data))
            return audio_data
            
        except Exception as e:
            logger.error(
                "Error generating correct answer audio",
                error=str(e),
                error_type=type(e).__name__
            )
            return None
    
    async def generate_incorrect_audio(self) -> Optional[bytes]:
        """
        Generate audio for incorrect answer feedback
        
        Returns:
            WAV audio data as bytes, or None if generation fails
        """
        logger.info("Generating incorrect answer audio")
        
        try:
            def _create_audio():
                signal = self._generate_incorrect_sound()
                return self._signal_to_wav_bytes(signal)
            
            loop = asyncio.get_event_loop()
            audio_data = await loop.run_in_executor(self.executor, _create_audio)
            
            logger.info("Incorrect answer audio generated successfully", audio_size=len(audio_data))
            return audio_data
            
        except Exception as e:
            logger.error(
                "Error generating incorrect answer audio",
                error=str(e),
                error_type=type(e).__name__
            )
            return None
    
    def cleanup(self):
        """Clean up resources"""
        logger.info("Cleaning up SoundEffectsService resources")
        
        if hasattr(self, 'executor'):
            self.executor.shutdown(wait=True)
        
        if hasattr(self, 'p'):
            self.p.terminate()
