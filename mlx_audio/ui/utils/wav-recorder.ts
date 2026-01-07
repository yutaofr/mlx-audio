// Helper to write string to DataView
function writeString(view: DataView, offset: number, string: string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}

// Helper to float to 16-bit PCM
function floatTo16BitPCM(output: DataView, offset: number, input: Float32Array) {
  for (let i = 0; i < input.length; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, input[i]));
    output.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
  }
}

export function encodeToWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  // RIFF chunk descriptor
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(view, 8, 'WAVE');
  
  // fmt sub-chunk
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  
  // data sub-chunk
  writeString(view, 36, 'data');
  view.setUint32(40, samples.length * 2, true);

  // Write samples
  floatTo16BitPCM(view, 44, samples);

  return new Blob([view], { type: 'audio/wav' });
}

export class WavRecorder {
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private scriptProcessor: ScriptProcessorNode | null = null;
  private audioInput: MediaStreamAudioSourceNode | null = null;
  private buffers: Float32Array[] = [];
  private recordingLength = 0;
  private sampleRate = 44100;

  async start(): Promise<void> {
    this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }
    this.sampleRate = this.audioContext.sampleRate;
    this.buffers = [];
    this.recordingLength = 0;

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.audioInput = this.audioContext.createMediaStreamSource(this.mediaStream);
      
      this.scriptProcessor = this.audioContext.createScriptProcessor(4096, 1, 1);
      
      this.scriptProcessor.onaudioprocess = (event) => {
        const inputBuffer = event.inputBuffer.getChannelData(0);
        const newBuffer = new Float32Array(inputBuffer);
        this.buffers.push(newBuffer);
        this.recordingLength += newBuffer.length;
      };

      this.audioInput.connect(this.scriptProcessor);
      this.scriptProcessor.connect(this.audioContext.destination);
      
    } catch (error) {
      console.error("Error starting recording:", error);
      throw error;
    }
  }

  async stop(): Promise<Blob> {
    return new Promise((resolve) => {
      if (!this.mediaStream || !this.audioContext || !this.scriptProcessor || !this.audioInput) {
        resolve(new Blob([], { type: 'audio/wav' }));
        return;
      }

      this.scriptProcessor.disconnect();
      this.audioInput.disconnect();
      this.mediaStream.getTracks().forEach(track => track.stop());

      const finalBuffer = this.mergeBuffers(this.buffers, this.recordingLength);
      
      // Use the exported helper
      const wavBlob = encodeToWav(finalBuffer, this.sampleRate);
      
      this.audioContext.close();
      
      this.mediaStream = null;
      this.audioContext = null;
      this.scriptProcessor = null;
      this.audioInput = null;
      
      resolve(wavBlob);
    });
  }

  private mergeBuffers(buffers: Float32Array[], length: number): Float32Array {
    const result = new Float32Array(length);
    let offset = 0;
    for (const buffer of buffers) {
      result.set(buffer, offset);
      offset += buffer.length;
    }
    return result;
  }
}
