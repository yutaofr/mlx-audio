"use client"

import { useState, useEffect, useRef } from "react"
import { VoiceLibrary } from "@/components/voice-library"
import { WavRecorder, encodeToWav } from "@/utils/wav-recorder"
import { Settings, Mic, Square, Upload, Check, RotateCcw, AlertCircle, RefreshCw } from "lucide-react"

interface VoiceSelectionProps {
  onVoiceChange?: (voice: string, refData?: { path: string; text: string }) => void
  initialVoice?: string
  className?: string
  currentLanguage?: string
}

export function VoiceSelection({
  onVoiceChange,
  initialVoice = "Trustworthy Man",
  className = "mb-6",
  currentLanguage,
}: VoiceSelectionProps) {
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedVoice, setSelectedVoice] = useState(initialVoice)
  const [modalTab, setModalTab] = useState<"library" | "clone">("library")
  
  // Clone State
  const [cloneMode, setCloneMode] = useState<"upload" | "record">("upload")
  const [isRecording, setIsRecording] = useState(false)
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null)
  // Removed unused recordedBlob state
  const [uploadStatus, setUploadStatus] = useState<"idle" | "uploading" | "success" | "error">("idle")
  const [refAudioPath, setRefAudioPath] = useState<string | null>(null)
  // refText is used but setter is not
  const [refText] = useState("这是一个用于测试声音克隆功能的样本文本。")
  const [error, setError] = useState<string | null>(null)
  
  const recorderRef = useRef<WavRecorder | null>(null)

  useEffect(() => {
    // This ensures the UI updates when the selected voice changes
    console.log("Selected voice updated:", selectedVoice)
  }, [selectedVoice])

  useEffect(() => {
    // Update selected voice if initialVoice prop changes
    if (initialVoice) {
      setSelectedVoice(initialVoice)
    }
  }, [initialVoice])

  // Helper function to determine gradient based on voice name
  const getGradientForVoice = (name: string) => {
    if (name.includes("Man") || name.includes("Male") || name.includes("Yunjian") || name.includes("Yunxi") || name.includes("Zhibin") || name.includes("Zhihao") || name.includes("Bloke")) {
      return "from-blue-400 to-indigo-600"
    } else if (name.includes("Girl") || name.includes("Female") || name.includes("Lady") || name.includes("Woman") || name.includes("Xiaobei") || name.includes("Xiaomi") || name.includes("Xiaoxiao") || name.includes("Xiaoyi")) {
      return "from-pink-400 to-orange-300"
    } else if (name.includes("Narrator")) {
      return "from-purple-400 to-indigo-500"
    } else if (name.includes("Compelling")) {
      return "from-rose-400 to-red-500"
    } else if (name.includes("Magnetic")) {
      return "from-sky-400 to-blue-600"
    } else {
      return "from-gray-400 to-gray-600"
    }
  }

  const handleVoiceChange = (voice: string, refData?: { path: string; text: string }) => {
    setSelectedVoice(voice)
    if (onVoiceChange) {
      onVoiceChange(voice, refData)
    }
    setIsModalOpen(false)
  }

  const startRecording = async () => {
    try {
      recorderRef.current = new WavRecorder()
      await recorderRef.current.start()
      setIsRecording(true)
      setError(null)
    } catch (err) {
      console.error("Error accessing microphone:", err)
      setError("Unable to access microphone. Please check permissions.")
    }
  }

  const stopRecording = async () => {
    if (recorderRef.current && isRecording) {
      const audioBlob = await recorderRef.current.stop()
      setIsRecording(false)
      
      const audioUrl = URL.createObjectURL(audioBlob)
      setRecordedAudioUrl(audioUrl)
      // setRecordedBlob(audioBlob) - removed
      
      const file = new File([audioBlob], "recording.wav", { type: "audio/wav" })
      handleFileUpload(file)
    }
  }

  const handleFileUpload = async (file: File | Blob) => {
    setUploadStatus("uploading")
    setError(null)

    try {
      // 1. Convert any audio file to WAV using AudioContext
      let fileToUpload: File | Blob = file
      
      // Only convert if it's not already a WAV file from our recorder
      // (Our recorder creates blobs with type 'audio/wav', uploaded files might be anything)
      const isAlreadyWav = file.type === 'audio/wav' || (file instanceof File && file.name.endsWith('.wav'))
      
      if (!isAlreadyWav) {
        console.log("Converting file to WAV...", file.type)
        const arrayBuffer = await file.arrayBuffer()
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const audioContext = new (window.AudioContext || (window as unknown as any).webkitAudioContext)()
        const audioBuffer = await audioContext.decodeAudioData(arrayBuffer)
        
        // Use the first channel (mono) for reference audio
        const channelData = audioBuffer.getChannelData(0)
        const wavBlob = encodeToWav(channelData, audioBuffer.sampleRate)
        fileToUpload = new File([wavBlob], "converted_ref.wav", { type: "audio/wav" })
        console.log("Conversion complete.")
      }

      const formData = new FormData()
      formData.append("file", fileToUpload, fileToUpload instanceof File ? fileToUpload.name : "recording.wav")

      const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost';
      const API_PORT = process.env.NEXT_PUBLIC_API_PORT || '8000';
      
      const response = await fetch(`${API_BASE_URL}:${API_PORT}/v1/audio/upload_ref`, {
        method: "POST",
        body: formData,
      })

      if (!response.ok) throw new Error("Upload failed")

      const data = await response.json()
      setRefAudioPath(data.ref_audio_path)
      setUploadStatus("success")
    } catch (err) {
      console.error("Upload error:", err)
      setUploadStatus("error")
      setError("Failed to upload/convert reference audio.")
    }
  }

  const handleResetVoice = () => {
    const defaultVoice = "Trustworthy Man"
    setSelectedVoice(defaultVoice)
    if (onVoiceChange) {
      onVoiceChange(defaultVoice)
    }
  }

  return (
    <div className={className}>
      <h3 className="mb-4 text-sm font-medium">Voice</h3>

      <div className="flex items-center justify-between rounded-md border border-gray-200 dark:border-gray-700 p-2 hover:bg-gray-50 dark:hover:bg-gray-800">
        <div className="flex items-center space-x-3">
          <div
            className={`w-10 h-10 rounded-md flex-shrink-0 bg-gradient-to-br ${getGradientForVoice(selectedVoice)}`}
            aria-label={`${selectedVoice} avatar`}
          ></div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-sm font-medium">{selectedVoice}</span>
              <div className="h-2 w-2 rounded-full bg-gray-200 dark:bg-gray-600"></div>
            </div>
            <span className="text-xs text-gray-500 dark:text-gray-400">English</span>
          </div>
        </div>
        <button
          className="rounded-md border border-gray-200 dark:border-gray-700 p-1 hover:bg-gray-100 dark:hover:bg-gray-700"
          onClick={() => setIsModalOpen(true)}
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-2 text-right">
        <button
          className="text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
          onClick={handleResetVoice}
        >
          <span className="mr-1">Reset Voice</span>
          <svg className="inline h-3 w-3" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path
              d="M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M9 12L11 14L15 10"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>

      {/* Voice Selection Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 sm:p-6 md:p-8">
          <div className="relative w-full max-w-2xl rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 shadow-lg flex flex-col max-h-[90vh]">
            <div className="flex-none mb-4 border-b border-gray-100 dark:border-gray-700">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-lg font-semibold">Voice Selection</h2>
                <button
                  className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
                  onClick={() => setIsModalOpen(false)}
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
              <div className="flex space-x-4">
                <button
                  className={`pb-2 text-sm font-medium transition-colors ${modalTab === "library" ? "border-b-2 border-sky-500 text-sky-500" : "text-gray-500 hover:text-gray-700"}`}
                  onClick={() => setModalTab("library")}
                >
                  Voice Library
                </button>
                <button
                  className={`pb-2 text-sm font-medium transition-colors ${modalTab === "clone" ? "border-b-2 border-sky-500 text-sky-500" : "text-gray-500 hover:text-gray-700"}`}
                  onClick={() => setModalTab("clone")}
                >
                  Clone Voice
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto pr-1">
              {modalTab === "library" ? (
                <VoiceLibrary
                  onClose={() => setIsModalOpen(false)}
                  onSelectVoice={(voice) => {
                    handleVoiceChange(voice)
                  }}
                  initialSelectedVoice={selectedVoice}
                  currentLanguage={currentLanguage}
                />
              ) : (
                <div className="space-y-6 py-4">
                  <div className="bg-sky-50 dark:bg-sky-900/20 p-4 rounded-lg border border-sky-100 dark:border-sky-800">
                    <h4 className="text-sm font-medium text-sky-800 dark:text-sky-300 mb-1 flex items-center">
                      <AlertCircle className="h-4 w-4 mr-2" />
                      About Voice Cloning
                    </h4>
                    <p className="text-xs text-sky-700 dark:text-sky-400">
                      Upload or record a 5-10 second clear audio clip. SparkTTS will analyze your voice and clone it for speech generation.
                    </p>
                  </div>

                  <div className="flex items-center space-x-2 bg-gray-100 dark:bg-gray-800 p-1 rounded-md w-fit">
                    <button
                      className={`px-3 py-1.5 text-xs rounded-md transition-all ${cloneMode === "upload" ? "bg-white dark:bg-gray-700 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
                      onClick={() => setCloneMode("upload")}
                    >
                      <Upload className="h-3 w-3 inline mr-1" />
                      Upload File
                    </button>
                    <button
                      className={`px-3 py-1.5 text-xs rounded-md transition-all ${cloneMode === "record" ? "bg-white dark:bg-gray-700 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
                      onClick={() => setCloneMode("record")}
                    >
                      <Mic className="h-3 w-3 inline mr-1" />
                      Record Voice
                    </button>
                  </div>

                  {cloneMode === "upload" ? (
                    <div className="border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-lg p-10 text-center hover:border-sky-400 transition-colors">
                      <input
                        type="file"
                        id="audio-upload"
                        className="hidden"
                        accept="audio/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0]
                          if (file) handleFileUpload(file)
                        }}
                      />
                      <label htmlFor="audio-upload" className="cursor-pointer">
                        <Upload className="h-8 w-8 mx-auto text-gray-400 mb-3" />
                        <p className="text-sm font-medium">Click to upload or drag and drop</p>
                        <p className="text-xs text-gray-500 mt-1">WAV, MP3, or M4A (Max 5MB)</p>
                      </label>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="bg-gray-50 dark:bg-gray-800/50 p-4 rounded-md border border-gray-100 dark:border-gray-700">
                        <p className="text-xs text-gray-500 mb-2 uppercase tracking-wider font-semibold">Reading Prompt</p>
                        <p className="text-sm leading-relaxed text-gray-700 dark:text-gray-300 italic">&quot;{refText}&quot;</p>
                      </div>

                      <div className="flex flex-col items-center justify-center py-6 space-y-4">
                        {!isRecording ? (
                          <button
                            className="w-16 h-16 rounded-full bg-red-500 hover:bg-red-600 flex items-center justify-center text-white shadow-lg transition-transform hover:scale-105"
                            onClick={startRecording}
                          >
                            <Mic className="h-8 w-8" />
                          </button>
                        ) : (
                          <div className="flex flex-col items-center space-y-4">
                            <div className="flex space-x-1 items-center h-8">
                                {[...Array(8)].map((_, i) => (
                                  <div key={i} className="w-1 bg-red-500 rounded-full animate-bounce" style={{ height: `${Math.random() * 100}%`, animationDelay: `${i * 0.1}s` }} />
                                ))}
                            </div>
                            <button
                              className="w-16 h-16 rounded-full bg-gray-800 dark:bg-gray-100 flex items-center justify-center text-white dark:text-black shadow-lg"
                              onClick={stopRecording}
                            >
                              <Square className="h-6 w-6" />
                            </button>
                          </div>
                        )}
                        <p className="text-xs text-gray-500 font-medium">
                          {isRecording ? "Recording... (Max 30s)" : recordedAudioUrl ? "Recording complete" : "Click to start recording"}
                        </p>
                      </div>
                    </div>
                  )}

                  {recordedAudioUrl && cloneMode === "record" && (
                    <div className="flex items-center justify-center space-x-4">
                      <audio src={recordedAudioUrl} controls className="h-10 grow max-w-xs" />
                      <button 
                        className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full text-gray-500"
                        onClick={() => { setRecordedAudioUrl(null); }}
                        title="Retry"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </button>
                    </div>
                  )}

                  {error && (
                    <div className="bg-red-50 dark:bg-red-900/20 p-3 rounded-md flex items-start space-x-2 text-red-600 dark:text-red-400 border border-red-100 dark:border-red-900/50">
                      <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                      <span className="text-xs font-medium">{error}</span>
                    </div>
                  )}

                  <div className="pt-4 border-t border-gray-100 dark:border-gray-700 flex justify-between items-center">
                    <div className="flex items-center">
                     {uploadStatus === "uploading" && (
                       <div className="flex items-center text-xs text-gray-500">
                         <RefreshCw className="h-3 w-3 animate-spin mr-2" />
                         Uploading to server...
                       </div>
                     )}
                     {uploadStatus === "success" && (
                       <div className="flex items-center text-xs text-green-600 font-medium">
                         <Check className="h-4 w-4 mr-1" />
                         Ready to use
                       </div>
                     )}
                    </div>
                    
                    <button
                      className={`px-6 py-2 rounded-md text-sm font-medium transition-all ${
                        uploadStatus === "success" 
                          ? "bg-sky-500 text-white hover:bg-sky-600" 
                          : "bg-gray-100 text-gray-400 cursor-not-allowed"
                      }`}
                      disabled={uploadStatus !== "success"}
                      onClick={() => handleVoiceChange("custom", { path: refAudioPath!, text: refText })}
                    >
                      Use Cloned Voice
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default VoiceSelection
