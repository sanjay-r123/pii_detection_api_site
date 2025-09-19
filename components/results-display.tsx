"use client"

import type React from "react"
import { useState } from "react"
import type { AnalysisResult } from "@/lib/api"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { LoadingSpinner } from "@/components/loading-spinner"
import {
  Shield,
  FileText,
  Download,
  Eye,
  EyeOff,
  AlertTriangle,
  CheckCircle,
  ImageIcon,
  ZoomIn,
  AlertCircle,
  X,
  ChevronLeft,
  ChevronRight,
  ZoomOut,
  RotateCcw,
  Database,
} from "lucide-react"
import ImageGallery from "@/components/image-gallery"

interface ResultsDisplayProps {
  result: AnalysisResult
  fileName: string
}

export function ResultsDisplay({ result, fileName }: ResultsDisplayProps) {
  const [selectedImageIndex, setSelectedImageIndex] = useState<number | null>(null)
  const [imageViewMode, setImageViewMode] = useState<"annotated" | "redacted" | "anonymized">("annotated")
  const [downloadingFiles, setDownloadingFiles] = useState<Set<string>>(new Set())
  const [downloadErrors, setDownloadErrors] = useState<Map<string, string>>(new Map())
  const [imageErrors, setImageErrors] = useState<Set<string>>(new Set())
  const [zoomLevel, setZoomLevel] = useState(1)
  const [panPosition, setPanPosition] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })

  console.log("[v0] ResultsDisplay received result:", result)

  const isCSVFile =
    fileName.toLowerCase().endsWith(".csv") ||
    (result.redacted_file && result.redacted_file.includes(".csv")) ||
    (result.anonymized_file && result.anonymized_file.includes(".csv"))

  const getProxyImageUrl = (originalUrl: string): string => {
    if (!originalUrl) return "/placeholder.svg"
    return `/api/image-proxy?url=${encodeURIComponent(originalUrl)}`
  }

  const handleImageClick = (index: number, type: "annotated" | "redacted" | "anonymized") => {
    setSelectedImageIndex(index)
    setImageViewMode(type)
  }

  const handleDownload = async (url: string, filename: string) => {
    const fileKey = `${url}-${filename}`
    setDownloadingFiles((prev) => new Set(prev).add(fileKey))
    setDownloadErrors((prev) => {
      const newMap = new Map(prev)
      newMap.delete(fileKey)
      return newMap
    })

    try {
      console.log("[v0] Downloading file from:", url)
      const proxyUrl = `/api/file-proxy?url=${encodeURIComponent(url)}&filename=${encodeURIComponent(filename)}`
      const response = await fetch(proxyUrl)
      if (!response.ok) {
        throw new Error(`Download failed: ${response.status} ${response.statusText}`)
      }

      const blob = await response.blob()
      const downloadUrl = window.URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = downloadUrl
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(downloadUrl)
    } catch (error) {
      console.error("[v0] Download failed:", error)
      setDownloadErrors((prev) => {
        const newMap = new Map(prev)
        newMap.set(fileKey, error instanceof Error ? error.message : "Download failed")
        return newMap
      })
    } finally {
      setDownloadingFiles((prev) => {
        const newSet = new Set(prev)
        newSet.delete(fileKey)
        return newSet
      })
    }
  }

  const parseReportData = (reportText: string) => {
    const lines = reportText.split("\n")
    let totalPages = 0
    let totalRows = 0
    let piiFound = false
    const piiTypes: string[] = []

    // Check for CSV-specific patterns
    const csvRowMatch = reportText.match(/\*\*Total Rows:\*\* (\d+)/)
    if (csvRowMatch) {
      totalRows = Number.parseInt(csvRowMatch[1])
    }

    // Extract global PII found
    const globalPiiLine = lines.find((line) => line.includes("**Global PII Found:**"))
    if (globalPiiLine) {
      const piiMatch = globalPiiLine.match(/`([^`]+)`/)
      if (piiMatch && piiMatch[1] !== "None") {
        piiFound = true
        piiTypes.push(...piiMatch[1].split(", ").filter((type) => type.trim() !== ""))
      }
    }

    // Count pages from page sections (for PDF/image files)
    const pageMatches = reportText.match(/### 📄 Page \d+/g)
    totalPages = pageMatches ? pageMatches.length : 0

    // Count rows from row sections (for CSV files)
    const rowMatches = reportText.match(/### 📄 Row \d+/g)
    if (rowMatches) {
      totalRows = Math.max(totalRows, rowMatches.length)
    }

    return {
      total_pages: totalPages,
      total_rows: totalRows,
      pii_found: piiFound,
      pii_types: piiTypes,
      summary: isCSVFile
        ? piiFound
          ? `Analysis found ${piiTypes.length} types of PII across ${totalRows} rows.`
          : `Analysis completed on ${totalRows} rows with no PII detected.`
        : piiFound
          ? `Analysis found ${piiTypes.length} types of PII across ${totalPages} pages.`
          : `Analysis completed on ${totalPages} pages with no PII detected.`,
      details: [],
    }
  }

  const handleZoomOut = () => {
    setZoomLevel((prev) => Math.max(prev - 0.1, 0.5))
  }

  const handleZoomIn = () => {
    setZoomLevel((prev) => Math.min(prev + 0.1, 4))
  }

  const handleResetZoom = () => {
    setZoomLevel(1)
    setPanPosition({ x: 0, y: 0 })
  }

  const navigateImage = (direction: "prev" | "next") => {
    if (selectedImageIndex !== null) {
      const currentImages =
        imageViewMode === "annotated"
          ? result.annotated
          : imageViewMode === "redacted"
            ? result.redacted_previews
            : result.anonymized_previews
      const newIndex = direction === "prev" ? selectedImageIndex - 1 : selectedImageIndex + 1
      setSelectedImageIndex((prev) => (newIndex >= 0 && newIndex < currentImages.length ? newIndex : prev))
    }
  }

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault()
    const delta = e.deltaY > 0 ? -0.1 : 0.1
    setZoomLevel((prev) => Math.max(Math.min(prev + delta, 4), 0.5))
  }

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    setIsDragging(true)
    setDragStart({ x: e.clientX - panPosition.x, y: e.clientY - panPosition.y })
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isDragging) {
      setPanPosition({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y })
    }
  }

  const handleMouseUp = () => {
    setIsDragging(false)
  }

  const handleImageError = (url: string, e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    setImageErrors((prev) => new Set(prev).add(url))
  }

  if (!result || typeof result !== "object") {
    console.log("[v0] Invalid result object:", result)
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>Invalid analysis result received. Please try uploading your document again.</AlertDescription>
      </Alert>
    )
  }

  const {
    annotated = [],
    redacted_previews = [],
    anonymized_previews = [],
    redacted_pdf = null,
    anonymized_pdf = null,
    redacted_file = null,
    anonymized_file = null,
    report = "No analysis data available",
  } = result

  console.log("[v0] Processed result data:", {
    annotatedCount: annotated.length,
    redactedCount: redacted_previews.length,
    anonymizedCount: anonymized_previews.length,
    hasRedactedPdf: !!redacted_pdf,
    hasAnonymizedPdf: !!anonymized_pdf,
    hasRedactedFile: !!redacted_file,
    hasAnonymizedFile: !!anonymized_file,
    isCSVFile,
    report,
  })

  const reportData = parseReportData(report)

  return (
    <div className="space-y-6">
      {/* Summary Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Analysis Results
          </CardTitle>
          <CardDescription>
            PII detection results for <span className="font-mono">{fileName}</span>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="text-center">
              <div className="text-2xl font-bold text-primary">
                {isCSVFile ? reportData.total_rows : reportData.total_pages}
              </div>
              <div className="text-sm text-muted-foreground">{isCSVFile ? "Rows Analyzed" : "Pages Analyzed"}</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-primary">{reportData.pii_types.length}</div>
              <div className="text-sm text-muted-foreground">PII Types Found</div>
            </div>
            <div className="text-center">
              <div
                className={`text-2xl font-bold flex items-center justify-center gap-2 ${
                  reportData.pii_found ? "text-orange-500" : "text-green-500"
                }`}
              >
                {reportData.pii_found ? (
                  <>
                    <AlertTriangle className="h-6 w-6" />
                    Found
                  </>
                ) : (
                  <>
                    <CheckCircle className="h-6 w-6" />
                    Clean
                  </>
                )}
              </div>
              <div className="text-sm text-muted-foreground">PII Status</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-primary">
                {isCSVFile ? (redacted_file && anonymized_file ? 2 : 0) : annotated.length}
              </div>
              <div className="text-sm text-muted-foreground">{isCSVFile ? "Files Generated" : "Images Generated"}</div>
            </div>
          </div>

          {/* PII Types Found */}
          {reportData.pii_found && reportData.pii_types.length > 0 && (
            <div className="mb-6 p-4 bg-orange-50 border border-orange-200 rounded-lg">
              <h4 className="font-semibold text-orange-800 mb-3 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4" />
                PII Types Detected:
              </h4>
              <div className="flex flex-wrap gap-2">
                {reportData.pii_types.map((type, index) => (
                  <Badge key={index} variant="secondary" className="bg-orange-100 text-orange-800 hover:bg-orange-200">
                    {type}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Summary */}
          <div className="mb-6">
            <h4 className="font-semibold mb-2">Analysis Summary:</h4>
            <p className="text-muted-foreground leading-relaxed">{reportData.summary}</p>
          </div>

          <div>
            <h4 className="font-semibold mb-3">Detailed Report:</h4>
            <div className="bg-muted p-4 rounded-lg">
              <pre className="whitespace-pre-wrap text-sm font-mono">{report}</pre>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Downloads Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="h-5 w-5 text-primary" />
            Download Results
          </CardTitle>
          <CardDescription>Download processed documents and reports</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-4">
            {(redacted_pdf || redacted_file) && (
              <div className="space-y-2">
                <Button
                  variant="outline"
                  className="h-auto p-4 flex flex-col items-center gap-2 bg-transparent w-full"
                  onClick={() => {
                    const url = redacted_pdf || redacted_file!
                    const filename = isCSVFile ? `${fileName}_redacted.csv` : `${fileName}_redacted.pdf`
                    handleDownload(url, filename)
                  }}
                  disabled={downloadingFiles.has(
                    `${redacted_pdf || redacted_file}-${isCSVFile ? `${fileName}_redacted.csv` : `${fileName}_redacted.pdf`}`,
                  )}
                >
                  {downloadingFiles.has(
                    `${redacted_pdf || redacted_file}-${isCSVFile ? `${fileName}_redacted.csv` : `${fileName}_redacted.pdf`}`,
                  ) ? (
                    <LoadingSpinner size="sm" />
                  ) : isCSVFile ? (
                    <Database className="h-8 w-8 text-red-500" />
                  ) : (
                    <FileText className="h-8 w-8 text-red-500" />
                  )}
                  <div className="text-center">
                    <div className="font-semibold">Redacted {isCSVFile ? "CSV" : "PDF"}</div>
                    <div className="text-xs text-muted-foreground">
                      PII removed with {isCSVFile ? "[REDACTED]" : "black boxes"}
                    </div>
                  </div>
                </Button>
                {downloadErrors.has(
                  `${redacted_pdf || redacted_file}-${isCSVFile ? `${fileName}_redacted.csv` : `${fileName}_redacted.pdf`}`,
                ) && (
                  <Alert variant="destructive" className="text-xs">
                    <AlertCircle className="h-3 w-3" />
                    <AlertDescription>
                      {downloadErrors.get(
                        `${redacted_pdf || redacted_file}-${isCSVFile ? `${fileName}_redacted.csv` : `${fileName}_redacted.pdf`}`,
                      )}
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            )}

            {(anonymized_pdf || anonymized_file) && (
              <div className="space-y-2">
                <Button
                  variant="outline"
                  className="h-auto p-4 flex flex-col items-center gap-2 bg-transparent w-full"
                  onClick={() => {
                    const url = anonymized_pdf || anonymized_file!
                    const filename = isCSVFile ? `${fileName}_anonymized.csv` : `${fileName}_anonymized.pdf`
                    handleDownload(url, filename)
                  }}
                  disabled={downloadingFiles.has(
                    `${anonymized_pdf || anonymized_file}-${isCSVFile ? `${fileName}_anonymized.csv` : `${fileName}_anonymized.pdf`}`,
                  )}
                >
                  {downloadingFiles.has(
                    `${anonymized_pdf || anonymized_file}-${isCSVFile ? `${fileName}_anonymized.csv` : `${fileName}_anonymized.pdf`}`,
                  ) ? (
                    <LoadingSpinner size="sm" />
                  ) : isCSVFile ? (
                    <Database className="h-8 w-8 text-blue-500" />
                  ) : (
                    <FileText className="h-8 w-8 text-blue-500" />
                  )}
                  <div className="text-center">
                    <div className="font-semibold">Anonymized {isCSVFile ? "CSV" : "PDF"}</div>
                    <div className="text-xs text-muted-foreground">PII replaced with fake data</div>
                  </div>
                </Button>
                {downloadErrors.has(
                  `${anonymized_pdf || anonymized_file}-${isCSVFile ? `${fileName}_anonymized.csv` : `${fileName}_anonymized.pdf`}`,
                ) && (
                  <Alert variant="destructive" className="text-xs">
                    <AlertCircle className="h-3 w-3" />
                    <AlertDescription>
                      {downloadErrors.get(
                        `${anonymized_pdf || anonymized_file}-${isCSVFile ? `${fileName}_anonymized.csv` : `${fileName}_anonymized.pdf`}`,
                      )}
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {!isCSVFile && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ImageIcon className="h-5 w-5 text-primary" />
              Visual Results
            </CardTitle>
            <CardDescription>View annotated, redacted, and anonymized versions of your document</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="annotated" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="annotated" className="flex items-center gap-2">
                  <Eye className="h-4 w-4" />
                  Annotated
                </TabsTrigger>
                <TabsTrigger value="redacted" className="flex items-center gap-2">
                  <EyeOff className="h-4 w-4" />
                  Redacted
                </TabsTrigger>
                <TabsTrigger value="anonymized" className="flex items-center gap-2">
                  <Shield className="h-4 w-4" />
                  Anonymized
                </TabsTrigger>
              </TabsList>

              <TabsContent value="annotated" className="mt-6">
                <ImageGallery
                  images={annotated}
                  title="Annotated Images"
                  type="annotated"
                  onImageClick={handleImageClick}
                  getProxyImageUrl={getProxyImageUrl}
                  onImageError={handleImageError}
                  imageErrors={imageErrors}
                />
              </TabsContent>

              <TabsContent value="redacted" className="mt-6">
                <ImageGallery
                  images={redacted_previews}
                  title="Redacted Images"
                  type="redacted"
                  onImageClick={handleImageClick}
                  getProxyImageUrl={getProxyImageUrl}
                  onImageError={handleImageError}
                  imageErrors={imageErrors}
                />
              </TabsContent>

              <TabsContent value="anonymized" className="mt-6">
                <ImageGallery
                  images={anonymized_previews}
                  title="Anonymized Images"
                  type="anonymized"
                  onImageClick={handleImageClick}
                  getProxyImageUrl={getProxyImageUrl}
                  onImageError={handleImageError}
                  imageErrors={imageErrors}
                />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      )}

      {isCSVFile && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-5 w-5 text-primary" />
              CSV Processing Results
            </CardTitle>
            <CardDescription>Batch processing completed for your CSV file</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Alert>
                <Database className="h-4 w-4" />
                <AlertDescription>
                  Your CSV file has been processed row by row. Each row was analyzed for PII content, and the results
                  are available in the processed files above.
                </AlertDescription>
              </Alert>

              {reportData.pii_found && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    PII was detected in your CSV data. Please review the processed files and ensure sensitive
                    information is properly handled according to your data protection policies.
                  </AlertDescription>
                </Alert>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Image dialog code */}
      {selectedImageIndex !== null &&
        (() => {
          const currentImages =
            imageViewMode === "annotated"
              ? result.annotated
              : imageViewMode === "redacted"
                ? result.redacted_previews
                : result.anonymized_previews
          const imageUrl = currentImages[selectedImageIndex]
          const proxyImageUrl = getProxyImageUrl(imageUrl)

          return (
            <Dialog
              open={selectedImageIndex !== null}
              onOpenChange={() => {
                setSelectedImageIndex(null)
                setZoomLevel(1)
                setPanPosition({ x: 0, y: 0 })
                setIsDragging(false)
              }}
            >
              <DialogContent className="max-w-[100vw] max-h-[100vh] w-full h-full p-0 bg-black/95 border-none">
                <div className="absolute top-0 left-0 right-0 z-50 bg-gradient-to-b from-black/80 to-transparent p-4">
                  <div className="flex items-center justify-between text-white">
                    <div className="flex items-center gap-4">
                      <h3 className="text-lg font-medium">
                        {imageViewMode === "annotated" && "Annotated"}
                        {imageViewMode === "redacted" && "Redacted"}
                        {imageViewMode === "anonymized" && "Anonymized"} Image
                      </h3>
                      <span className="text-sm opacity-75">
                        {selectedImageIndex + 1} of {currentImages.length}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleZoomOut}
                        className="h-10 w-10 p-0 text-white hover:bg-white/20"
                        disabled={zoomLevel <= 0.5}
                      >
                        <ZoomOut className="h-5 w-5" />
                      </Button>
                      <span className="text-sm font-mono min-w-[4rem] text-center">{Math.round(zoomLevel * 100)}%</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleZoomIn}
                        className="h-10 w-10 p-0 text-white hover:bg-white/20"
                        disabled={zoomLevel >= 4}
                      >
                        <ZoomIn className="h-5 w-5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleResetZoom}
                        className="h-10 w-10 p-0 text-white hover:bg-white/20"
                      >
                        <RotateCcw className="h-5 w-5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelectedImageIndex(null)
                          setZoomLevel(1)
                          setPanPosition({ x: 0, y: 0 })
                          setIsDragging(false)
                        }}
                        className="h-10 w-10 p-0 text-white hover:bg-white/20"
                      >
                        <X className="h-5 w-5" />
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="relative w-full h-full flex items-center justify-center">
                  {currentImages.length > 1 && (
                    <>
                      <Button
                        variant="ghost"
                        size="lg"
                        onClick={() => navigateImage("prev")}
                        className="absolute left-4 top-1/2 -translate-y-1/2 z-40 h-16 w-16 rounded-full bg-black/50 hover:bg-black/70 text-white border-none"
                      >
                        <ChevronLeft className="h-8 w-8" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="lg"
                        onClick={() => navigateImage("next")}
                        className="absolute right-4 top-1/2 -translate-y-1/2 z-40 h-16 w-16 rounded-full bg-black/50 hover:bg-black/70 text-white border-none"
                      >
                        <ChevronRight className="h-8 w-8" />
                      </Button>
                    </>
                  )}

                  <div
                    className="w-full h-full flex items-center justify-center overflow-hidden"
                    onWheel={handleWheel}
                    style={{ cursor: zoomLevel > 1 ? (isDragging ? "grabbing" : "grab") : "default" }}
                  >
                    {imageUrl ? (
                      <div
                        className="relative select-none"
                        onMouseDown={handleMouseDown}
                        onMouseMove={handleMouseMove}
                        onMouseUp={handleMouseUp}
                        onMouseLeave={handleMouseUp}
                      >
                        <img
                          src={proxyImageUrl || "/placeholder.svg"}
                          alt={`${imageViewMode} - Page ${selectedImageIndex + 1}`}
                          className="max-w-none h-auto transition-transform duration-200 ease-out"
                          style={{
                            transform: `scale(${zoomLevel}) translate(${panPosition.x / zoomLevel}px, ${panPosition.y / zoomLevel}px)`,
                            transformOrigin: "center center",
                            maxWidth: zoomLevel === 1 ? "90vw" : "none",
                            maxHeight: zoomLevel === 1 ? "90vh" : "none",
                          }}
                          onError={(e) => handleImageError(imageUrl, e)}
                          draggable={false}
                        />
                      </div>
                    ) : (
                      <div className="w-full h-64 flex items-center justify-center">
                        <div className="text-center text-white/75">
                          <AlertCircle className="h-12 w-12 mx-auto mb-4" />
                          <p className="text-lg">Image not available</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="absolute bottom-0 left-0 right-0 z-50 bg-gradient-to-t from-black/80 to-transparent p-4">
                  <div className="text-center text-white/75 text-sm">
                    {currentImages.length > 1 && "Use arrow keys or buttons to navigate • "}
                    Mouse wheel to zoom • Drag to pan when zoomed • Press ESC to close
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          )
        })()}
    </div>
  )
}
