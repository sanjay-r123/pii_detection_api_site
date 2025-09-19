"use client"

import { useState } from "react"
import { ApiConfigModal } from "@/components/api-config-modal"
import { FileUpload } from "@/components/file-upload"
import { ResultsDisplay } from "@/components/results-display"
import { useApiConfig } from "@/hooks/use-api-config"
import { usePIIAnalysis } from "@/hooks/use-pii-analysis"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Shield, FileText, ImageIcon, Settings, AlertCircle, RotateCcw } from "lucide-react"

export default function HomePage() {
  const { config, isConfigured, saveConfig } = useApiConfig()
  const [showConfigModal, setShowConfigModal] = useState(!isConfigured)
  const [selectedFileName, setSelectedFileName] = useState<string>("")
  const { analyzeFile, isAnalyzing, progress, result, error, reset } = usePIIAnalysis(config)

  const handleConfigSave = (newConfig: { baseUrl: string; apiKey: string }) => {
    saveConfig(newConfig)
    setShowConfigModal(false)
  }

  const handleFileSelect = async (file: File) => {
    setSelectedFileName(file.name)
    reset() // Clear any previous results
    await analyzeFile(file)
  }

  const handleNewAnalysis = () => {
    reset()
    setSelectedFileName("")
  }

  if (!isConfigured) {
    return (
      <div className="min-h-screen bg-background">
        <ApiConfigModal isOpen={showConfigModal} onConfigSave={handleConfigSave} />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Shield className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-foreground">PII Detector</h1>
                <p className="text-sm text-muted-foreground">Document Analysis & Privacy Protection</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {result && (
                <Button variant="outline" size="sm" onClick={handleNewAnalysis}>
                  <RotateCcw className="h-4 w-4 mr-2" />
                  New Analysis
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => setShowConfigModal(true)}>
                <Settings className="h-4 w-4 mr-2" />
                Settings
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto space-y-8">
          {result ? (
            <ResultsDisplay result={result} fileName={selectedFileName} />
          ) : (
            <>
              {/* Welcome Section */}
              <div className="text-center space-y-4">
                <h2 className="text-3xl font-bold text-foreground">Secure Document Analysis</h2>
                <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
                  Upload your documents to detect, redact, and anonymize personally identifiable information (PII) with
                  advanced AI-powered analysis.
                </p>
              </div>

              {/* Error Display */}
              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {/* Upload Section */}
              <div className="space-y-6">
                <div className="text-center">
                  <h3 className="text-xl font-semibold mb-2">Upload Your Document</h3>
                  <p className="text-muted-foreground">Select a PDF or image file to begin PII analysis</p>
                </div>

                <FileUpload onFileSelect={handleFileSelect} isUploading={isAnalyzing} uploadProgress={progress} />
              </div>

              {/* Features Grid */}
              <div className="grid md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <FileText className="h-5 w-5 text-primary" />
                      PDF Documents
                    </CardTitle>
                    <CardDescription>Upload PDF files for comprehensive PII detection across all pages</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">
                      Supports multi-page PDFs with high-resolution text extraction and analysis
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <ImageIcon className="h-5 w-5 text-primary" />
                      Image Files
                    </CardTitle>
                    <CardDescription>Analyze images containing text for sensitive information</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">
                      Advanced OCR technology extracts and analyzes text from various image formats
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Connection Status */}
              <Card className="bg-primary/5 border-primary/20">
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3">
                    <div className="h-2 w-2 rounded-full bg-green-500"></div>
                    <span className="text-sm font-medium">Connected to server</span>
                    <code className="text-xs bg-muted px-2 py-1 rounded font-mono">{config?.baseUrl}</code>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </main>

      {/* Config Modal */}
      <ApiConfigModal isOpen={showConfigModal} onConfigSave={handleConfigSave} />
    </div>
  )
}
