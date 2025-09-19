"use client"

import { useState } from "react"
import { PIIAnalysisAPI, type AnalysisResult } from "@/lib/api"

interface ApiConfig {
  baseUrl: string
  apiKey: string
}

export function usePIIAnalysis(config: ApiConfig | null) {
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<AnalysisResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  const analyzeFile = async (file: File) => {
    if (!config) {
      setError("API configuration is missing")
      return
    }

    setIsAnalyzing(true)
    setProgress(0)
    setError(null)
    setResult(null)

    try {
      const api = new PIIAnalysisAPI(config)
      const analysisResult = await api.analyzeDocument(file, setProgress)
      setResult(analysisResult)
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred")
    } finally {
      setIsAnalyzing(false)
    }
  }

  const reset = () => {
    setIsAnalyzing(false)
    setProgress(0)
    setResult(null)
    setError(null)
  }

  return {
    analyzeFile,
    isAnalyzing,
    progress,
    result,
    error,
    reset,
  }
}
