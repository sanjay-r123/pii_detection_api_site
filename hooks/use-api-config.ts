"use client"

import { useState, useEffect } from "react"

interface ApiConfig {
  baseUrl: string
  apiKey: string
}

export function useApiConfig() {
  const [config, setConfig] = useState<ApiConfig | null>(null)
  const [isConfigured, setIsConfigured] = useState(false)

  useEffect(() => {
    // Load config from localStorage on mount
    const savedConfig = localStorage.getItem("pii-api-config")
    if (savedConfig) {
      try {
        const parsedConfig = JSON.parse(savedConfig)
        setConfig(parsedConfig)
        setIsConfigured(true)
      } catch (error) {
        console.error("Failed to parse saved API config:", error)
        localStorage.removeItem("pii-api-config")
      }
    }
  }, [])

  const saveConfig = (newConfig: ApiConfig) => {
    setConfig(newConfig)
    setIsConfigured(true)
    localStorage.setItem("pii-api-config", JSON.stringify(newConfig))
  }

  const clearConfig = () => {
    setConfig(null)
    setIsConfigured(false)
    localStorage.removeItem("pii-api-config")
  }

  return {
    config,
    isConfigured,
    saveConfig,
    clearConfig,
  }
}
