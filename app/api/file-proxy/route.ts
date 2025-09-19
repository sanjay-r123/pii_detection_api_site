import { type NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const fileUrl = searchParams.get("url")
    const filename = searchParams.get("filename") || "download"

    if (!fileUrl) {
      return NextResponse.json({ error: "No file URL provided" }, { status: 400 })
    }

    console.log("[v0] Downloading file from proxy:", fileUrl)

    const response = await fetch(fileUrl, {
      headers: {
        "ngrok-skip-browser-warning": "true", // Skip ngrok browser warning
      },
    })

    if (!response.ok) {
      console.error(`Failed to fetch file: ${response.status} ${response.statusText}`)
      return NextResponse.json({ error: "Failed to fetch file" }, { status: response.status })
    }

    const fileBuffer = await response.arrayBuffer()
    const contentType = response.headers.get("content-type") || "application/octet-stream"

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-cache",
        "Access-Control-Allow-Origin": "*",
      },
    })
  } catch (error) {
    console.error("File proxy error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
