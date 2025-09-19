interface ApiConfig {
  baseUrl: string
  apiKey: string
}

export interface AnalysisResult {
  annotated: string[]
  redacted_previews: string[]
  anonymized_previews: string[]
  redacted_pdf: string | null
  anonymized_pdf: string | null
  redacted_file: string | null
  anonymized_file: string | null
  report: string // Server returns markdown string, not object
}

export class PIIAnalysisAPI {
  private config: ApiConfig

  constructor(config: ApiConfig) {
    this.config = config
  }

  async analyzeDocument(file: File, onProgress?: (progress: number) => void): Promise<AnalysisResult> {
    const formData = new FormData()
    formData.append("file", file)

    try {
      onProgress?.(10)

      console.log("[v0] Making API request to:", `${this.config.baseUrl}/analyze`)
      console.log("[v0] API Key:", this.config.apiKey.substring(0, 8) + "...")
      console.log("[v0] File:", file.name, file.type, file.size)

      const response = await fetch(`${this.config.baseUrl}/analyze`, {
        method: "POST",
        headers: {
          "X-API-Key": this.config.apiKey,
          "ngrok-skip-browser-warning": "true", // Skip ngrok browser warning
        },
        body: formData,
        mode: "cors", // Explicitly set CORS mode
        credentials: "omit", // Don't send credentials
      })

      console.log("[v0] Response status:", response.status)
      console.log("[v0] Response headers:", Object.fromEntries(response.headers.entries()))

      onProgress?.(50)

      if (!response.ok) {
        const errorText = await response.text()
        console.log("[v0] Error response:", errorText)

        if (response.status === 401) {
          throw new Error("Invalid API key. Please check your configuration.")
        } else if (response.status === 413) {
          throw new Error("File too large. Please upload a file smaller than 50MB.")
        } else if (response.status === 422) {
          throw new Error("Invalid file format. Please upload a PDF or image file.")
        } else if (response.status === 405) {
          throw new Error(
            "CORS Error: Your server needs CORS middleware. Add this to your FastAPI server:\n\nfrom fastapi.middleware.cors import CORSMiddleware\napp.add_middleware(CORSMiddleware, allow_origins=['*'], allow_methods=['*'], allow_headers=['*'])",
          )
        } else {
          throw new Error(`Server error: ${response.status}. ${errorText}`)
        }
      }

      onProgress?.(80)

      let result: AnalysisResult
      try {
        const responseText = await response.text()
        console.log("[v0] Raw response text:", responseText)
        const rawResult = JSON.parse(responseText)
        console.log("[v0] Parsed JSON result:", rawResult)

        const baseUrl = this.config.baseUrl

        const convertUrls = (urls: string[] | undefined): string[] => {
          if (!Array.isArray(urls)) return []
          return urls
            .filter((url) => url && typeof url === "string" && url.trim() !== "")
            .map((url) => {
              const cleanUrl = url.trim()
              return cleanUrl.startsWith("http") ? cleanUrl : `${baseUrl}${cleanUrl}`
            })
        }

        const convertUrl = (url: string | null | undefined): string | null => {
          if (!url || typeof url !== "string") return null
          const cleanUrl = url.trim()
          return cleanUrl.startsWith("http") ? cleanUrl : `${baseUrl}${cleanUrl}`
        }

        result = {
          annotated: convertUrls(rawResult.annotated_previews),
          redacted_previews: convertUrls(rawResult.redacted_previews),
          anonymized_previews: convertUrls(rawResult.anonymized_previews),
          redacted_pdf: convertUrl(rawResult.redacted_pdf || rawResult.redacted_file),
          anonymized_pdf: convertUrl(rawResult.anonymized_pdf || rawResult.anonymized_file),
          redacted_file: convertUrl(rawResult.redacted_file),
          anonymized_file: convertUrl(rawResult.anonymized_file),
          report: rawResult.report || "Analysis completed but report data is missing.",
        }
      } catch (parseError) {
        console.error("[v0] Failed to parse JSON response:", parseError)
        throw new Error("Invalid response format from server. Please check your server implementation.")
      }

      console.log("[v0] Final processed result:", result)
      onProgress?.(100)
      return result
    } catch (error) {
      console.log("[v0] API Error:", error)
      if (error instanceof Error) {
        if (error.message.includes("Failed to fetch") || error.name === "TypeError") {
          throw new Error(
            "Network error: Cannot connect to server. Please check:\n1. Server is running\n2. CORS is configured on server\n3. ngrok tunnel is active",
          )
        }
        throw error
      } else {
        throw new Error("Network error: CORS preflight request failed. Your server needs CORS middleware configured.")
      }
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      console.log("[v0] Testing connection to:", this.config.baseUrl)

      const testResponse = await fetch(`${this.config.baseUrl}/docs`, {
        method: "GET",
        headers: {
          "ngrok-skip-browser-warning": "true",
        },
        mode: "cors",
        credentials: "omit",
      })

      console.log("[v0] Basic connectivity test passed")

      // Now test the actual endpoint
      const response = await fetch(`${this.config.baseUrl}/analyze`, {
        method: "POST",
        headers: {
          "X-API-Key": this.config.apiKey,
          "ngrok-skip-browser-warning": "true",
        },
        body: new FormData(),
        mode: "cors",
        credentials: "omit",
      })

      console.log("[v0] Connection test response:", response.status)
      return response.status !== 401
    } catch (error) {
      console.log("[v0] Connection test failed:", error)
      if (
        error instanceof TypeError &&
        (error.message.includes("NetworkError") || error.message.includes("Failed to fetch"))
      ) {
        throw new Error("CORS Error: Cannot connect to server. Your FastAPI server needs CORS middleware.")
      }
      return false
    }
  }
}
