"use client"

import type React from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AlertCircle, ZoomIn } from "lucide-react"

interface ImageGalleryProps {
  images: string[]
  title: string
  type: "annotated" | "redacted" | "anonymized"
  onImageClick?: (index: number, type: "annotated" | "redacted" | "anonymized") => void
  getProxyImageUrl?: (url: string) => string
  onImageError?: (url: string, e: React.SyntheticEvent<HTMLImageElement>) => void
  imageErrors?: Set<string>
}

export default function ImageGallery({
  images,
  title,
  type,
  onImageClick,
  getProxyImageUrl = (url) => `/api/image-proxy?url=${encodeURIComponent(url)}`,
  onImageError,
  imageErrors = new Set(),
}: ImageGalleryProps) {
  console.log("[v0] Rendering ImageGallery:", { title, type, imageCount: images.length, images })

  return (
    <div className="space-y-4">
      <h4 className="font-semibold text-lg">{title}</h4>
      {images.length === 0 ? (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>No {type} images available for this document.</AlertDescription>
        </Alert>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {images.map((imageUrl, index) => {
            const isValidUrl = imageUrl && typeof imageUrl === "string" && imageUrl.trim() !== ""
            const proxyImageUrl = getProxyImageUrl(imageUrl)
            console.log("[v0] Rendering image:", {
              index,
              originalUrl: imageUrl,
              proxyUrl: proxyImageUrl,
              isValidUrl,
            })

            return (
              <Card key={index} className="overflow-hidden">
                <CardContent className="p-0">
                  <div className="relative group">
                    {isValidUrl ? (
                      <img
                        src={proxyImageUrl || "/placeholder.svg"}
                        alt={`${title} - Page ${index + 1}`}
                        className="w-full h-48 object-cover cursor-pointer transition-transform group-hover:scale-105"
                        onClick={() => onImageClick?.(index, type)}
                        onError={(e) => onImageError?.(imageUrl, e)}
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-48 bg-muted flex items-center justify-center">
                        <div className="text-center text-muted-foreground">
                          <AlertCircle className="h-8 w-8 mx-auto mb-2" />
                          <p className="text-sm">Invalid image URL</p>
                        </div>
                      </div>
                    )}

                    {isValidUrl && !imageErrors.has(imageUrl) && (
                      <>
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                          <ZoomIn className="h-8 w-8 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                        <div className="absolute bottom-2 left-2 bg-black/70 text-white px-2 py-1 rounded text-xs">
                          Page {index + 1}
                        </div>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
