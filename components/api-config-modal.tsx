"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Shield, Server, Key, Loader2, AlertCircle, CheckCircle } from "lucide-react"
import { PIIAnalysisAPI } from "@/lib/api"

interface ApiConfig {
  baseUrl: string
  apiKey: string
}

interface ApiConfigModalProps {
  isOpen: boolean
  onConfigSave: (config: ApiConfig) => void
}

export function ApiConfigModal({ isOpen, onConfigSave }: ApiConfigModalProps) {
  const [baseUrl, setBaseUrl] = useState("")
  const [apiKey, setApiKey] = useState("")
  const [isValid, setIsValid] = useState(false)
  const [isTestingConnection, setIsTestingConnection] = useState(false)
  const [connectionError, setConnectionError] = useState<string | null>(null)
  const [connectionSuccess, setConnectionSuccess] = useState(false)

  useEffect(() => {
    // Validate URL format and API key presence
    const urlPattern = /^https?:\/\/.+/
    setIsValid(urlPattern.test(baseUrl) && apiKey.length > 0)
    setConnectionError(null)
    setConnectionSuccess(false)
  }, [baseUrl, apiKey])

  const testConnection = async () => {
    if (!isValid) return

    setIsTestingConnection(true)
    setConnectionError(null)
    setConnectionSuccess(false)

    try {
      const cleanUrl = baseUrl.replace(/\/$/, "")
      const api = new PIIAnalysisAPI({ baseUrl: cleanUrl, apiKey })
      const isConnected = await api.testConnection()

      if (isConnected) {
        setConnectionSuccess(true)
      } else {
        setConnectionError("Invalid API key or server not responding")
      }
    } catch (error) {
      if (error instanceof Error) {
        if (error.message.includes("CORS")) {
          setConnectionError(
            "CORS Error: Your FastAPI server needs CORS middleware. Add this code after 'app = FastAPI(...)' in your server:\n\nfrom fastapi.middleware.cors import CORSMiddleware\napp.add_middleware(CORSMiddleware, allow_origins=['*'], allow_methods=['*'], allow_headers=['*'])",
          )
        } else {
          setConnectionError(error.message)
        }
      } else {
        setConnectionError("Unable to connect to server. Please check the URL and try again.")
      }
    } finally {
      setIsTestingConnection(false)
    }
  }

  const handleSave = () => {
    if (isValid && connectionSuccess) {
      // Remove trailing slash from URL
      const cleanUrl = baseUrl.replace(/\/$/, "")
      onConfigSave({ baseUrl: cleanUrl, apiKey })
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={() => {}}>
      <DialogContent className="sm:max-w-md" hideCloseButton>
        <DialogHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <Shield className="h-6 w-6 text-primary" />
          </div>
          <DialogTitle className="text-xl font-semibold">PII Detection Setup</DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Configure your API connection to start analyzing documents for personally identifiable information.
          </DialogDescription>
        </DialogHeader>

        <Card className="border-0 shadow-none">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <Server className="h-4 w-4" />
              Server Configuration
            </CardTitle>
            <CardDescription>Enter the public URL and API key from your PII detection server</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="baseUrl" className="text-sm font-medium">
                Server URL
              </Label>
              <Input
                id="baseUrl"
                type="url"
                placeholder="https://your-ngrok-url.ngrok.io"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                className="font-mono text-sm"
                disabled={isTestingConnection}
              />
              <p className="text-xs text-muted-foreground">The public URL where your PII detection server is running</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="apiKey" className="text-sm font-medium flex items-center gap-2">
                <Key className="h-3 w-3" />
                API Key
              </Label>
              <Input
                id="apiKey"
                type="password"
                placeholder="Enter your API key"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="font-mono text-sm"
                disabled={isTestingConnection}
              />
              <p className="text-xs text-muted-foreground">The API key generated by your server for authentication</p>
            </div>

            {connectionError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="whitespace-pre-wrap text-xs font-mono">{connectionError}</AlertDescription>
              </Alert>
            )}

            {connectionSuccess && (
              <Alert className="border-green-200 bg-green-50">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <AlertDescription className="text-green-800">
                  Connection successful! You can now save the configuration.
                </AlertDescription>
              </Alert>
            )}

            <Button
              onClick={testConnection}
              disabled={!isValid || isTestingConnection}
              variant="outline"
              className="w-full bg-transparent"
            >
              {isTestingConnection ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Testing Connection...
                </>
              ) : (
                "Test Connection"
              )}
            </Button>

            <Button
              onClick={handleSave}
              disabled={!isValid || !connectionSuccess || isTestingConnection}
              className="w-full"
            >
              Connect to Server
            </Button>
          </CardContent>
        </Card>
      </DialogContent>
    </Dialog>
  )
}
