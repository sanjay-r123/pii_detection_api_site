"use client"

import { useState, useCallback } from "react"
import { useDropzone } from "react-dropzone"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Upload, FileText, ImageIcon, X, AlertCircle } from "lucide-react"
import { cn } from "@/lib/utils"

interface FileUploadProps {
  onFileSelect: (file: File) => void
  isUploading?: boolean
  uploadProgress?: number
  disabled?: boolean
}

export function FileUpload({
  onFileSelect,
  isUploading = false,
  uploadProgress = 0,
  disabled = false,
}: FileUploadProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)

  const onDrop = useCallback((acceptedFiles: File[], rejectedFiles: any[]) => {
    setError(null)

    if (rejectedFiles.length > 0) {
      const rejection = rejectedFiles[0]
      if (rejection.errors[0]?.code === "file-too-large") {
        setError("File size must be less than 50MB")
      } else if (rejection.errors[0]?.code === "file-invalid-type") {
        setError("Please upload a PDF, image file (PNG, JPG, JPEG), or CSV file")
      } else {
        setError("Invalid file. Please try again.")
      }
      return
    }

    if (acceptedFiles.length > 0) {
      const file = acceptedFiles[0]
      setSelectedFile(file)
      setError(null)
    }
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "application/pdf": [".pdf"],
      "image/png": [".png"],
      "image/jpeg": [".jpg", ".jpeg"],
      "text/csv": [".csv"],
      "application/csv": [".csv"],
    },
    maxSize: 50 * 1024 * 1024, // 50MB
    multiple: false,
    disabled: disabled || isUploading,
  })

  const handleAnalyze = () => {
    if (selectedFile) {
      onFileSelect(selectedFile)
    }
  }

  const handleRemoveFile = () => {
    setSelectedFile(null)
    setError(null)
  }

  const getFileIcon = (file: File) => {
    if (file.type === "application/pdf") {
      return <FileText className="h-8 w-8 text-red-500" />
    }
    if (file.type === "text/csv" || file.type === "application/csv" || file.name.endsWith(".csv")) {
      return <FileText className="h-8 w-8 text-green-500" />
    }
    return <ImageIcon className="h-8 w-8 text-blue-500" />
  }

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes"
    const k = 1024
    const sizes = ["Bytes", "KB", "MB", "GB"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
  }

  return (
    <div className="space-y-4">
      {/* Upload Area */}
      <Card
        className={cn(
          "border-2 border-dashed transition-colors",
          isDragActive ? "border-primary bg-primary/5" : "border-border",
          (disabled || isUploading) && "opacity-50 cursor-not-allowed",
          error && "border-destructive",
        )}
      >
        <CardContent className="p-8">
          <div {...getRootProps()} className="cursor-pointer">
            <input {...getInputProps()} />
            <div className="flex flex-col items-center justify-center space-y-4 text-center">
              <div
                className={cn(
                  "flex h-16 w-16 items-center justify-center rounded-full",
                  isDragActive ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                )}
              >
                <Upload className="h-8 w-8" />
              </div>

              <div className="space-y-2">
                <h3 className="text-lg font-semibold">{isDragActive ? "Drop your file here" : "Upload Document"}</h3>
                <p className="text-sm text-muted-foreground">Drag and drop your file here, or click to browse</p>
                <p className="text-xs text-muted-foreground">Supports PDF, PNG, JPG, JPEG, CSV (max 50MB)</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Error Message */}
      {error && (
        <Card className="border-destructive bg-destructive/5">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-destructive">
              <AlertCircle className="h-4 w-4" />
              <span className="text-sm font-medium">{error}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Selected File */}
      {selectedFile && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {getFileIcon(selectedFile)}
                <div>
                  <p className="font-medium text-sm">{selectedFile.name}</p>
                  <p className="text-xs text-muted-foreground">{formatFileSize(selectedFile.size)}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {!isUploading && (
                  <Button variant="ghost" size="sm" onClick={handleRemoveFile} className="h-8 w-8 p-0">
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>

            {/* Upload Progress */}
            {isUploading && (
              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Analyzing document...</span>
                  <span className="font-medium">{Math.round(uploadProgress)}%</span>
                </div>
                <Progress value={uploadProgress} className="h-2" />
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Analyze Button */}
      {selectedFile && !isUploading && (
        <Button onClick={handleAnalyze} className="w-full" size="lg">
          <FileText className="h-4 w-4 mr-2" />
          Analyze for PII
        </Button>
      )}
    </div>
  )
}
