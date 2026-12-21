param(
  [int]$Port = 5173,
  [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
$root = [System.IO.Path]::GetFullPath((Split-Path -Parent $MyInvocation.MyCommand.Path))
$rootWithSep = $root.TrimEnd([System.IO.Path]::DirectorySeparatorChar) + [System.IO.Path]::DirectorySeparatorChar

$mime = @{
  ".html"  = "text/html; charset=utf-8"
  ".htm"   = "text/html; charset=utf-8"
  ".js"    = "text/javascript; charset=utf-8"
  ".mjs"   = "text/javascript; charset=utf-8"
  ".css"   = "text/css; charset=utf-8"
  ".json"  = "application/json; charset=utf-8"
  ".map"   = "application/json; charset=utf-8"
  ".svg"   = "image/svg+xml"
  ".png"   = "image/png"
  ".jpg"   = "image/jpeg"
  ".jpeg"  = "image/jpeg"
  ".gif"   = "image/gif"
  ".webp"  = "image/webp"
  ".ico"   = "image/x-icon"
  ".mp3"   = "audio/mpeg"
  ".ogg"   = "audio/ogg"
  ".wav"   = "audio/wav"
  ".woff"  = "font/woff"
  ".woff2" = "font/woff2"
  ".txt"   = "text/plain; charset=utf-8"
  ".md"    = "text/markdown; charset=utf-8"
  ".rhm"   = "application/octet-stream"
}

function Send-Response {
  param(
    [System.IO.Stream]$Stream,
    [int]$Status,
    [string]$Reason,
    [string]$ContentType,
    [byte[]]$Body,
    [long]$ContentLength = -1
  )
  if ($null -eq $Body) { $Body = [byte[]]@() }
  $length = $Body.Length
  if ($ContentLength -ge 0) { $length = $ContentLength }
  $head = "HTTP/1.1 $Status $Reason`r`n" +
          "Content-Type: $ContentType`r`n" +
          "Content-Length: $length`r`n" +
          "Cache-Control: no-store`r`n" +
          "X-Content-Type-Options: nosniff`r`n" +
          "Connection: close`r`n`r`n"
  $headBytes = [System.Text.Encoding]::ASCII.GetBytes($head)
  $Stream.Write($headBytes, 0, $headBytes.Length)
  if ($Body.Length -gt 0) { $Stream.Write($Body, 0, $Body.Length) }
  $Stream.Flush()
}

try {
  $listener = New-Object System.Net.Sockets.TcpListener -ArgumentList ([System.Net.IPAddress]::Loopback), $Port
  $listener.Start()
} catch {
  Write-Host ""
  Write-Host "[Fehler] Port $Port ist belegt oder konnte nicht geoeffnet werden." -ForegroundColor Red
  Write-Host "Bitte das andere Programm bzw. Fenster schliessen und erneut starten."
  Write-Host ""
  Read-Host "Zum Beenden Enter druecken"
  exit 1
}

$url = "http://127.0.0.1:$Port/"
Write-Host "=========================================="
Write-Host "  PulseGrid Server laeuft"
Write-Host "  $url"
Write-Host "  Beenden: dieses Fenster schliessen oder Strg+C"
Write-Host "=========================================="
Write-Host ""

if (-not $NoBrowser) {
  try {
    Start-Process $url
  } catch {
    Write-Host "Browser konnte nicht automatisch geoeffnet werden. Bitte $url manuell aufrufen."
  }
}

while ($true) {
  $client = $null
  try {
    $client = $listener.AcceptTcpClient()
    $client.NoDelay = $true
    $stream = $client.GetStream()
    $stream.ReadTimeout = 3000
    $stream.WriteTimeout = 10000

    $buffer = New-Object byte[] 8192
    $total = 0
    $headerFound = $false
    while ($total -lt $buffer.Length) {
      $read = $stream.Read($buffer, $total, $buffer.Length - $total)
      if ($read -le 0) { break }
      $total += $read
      $text = [System.Text.Encoding]::ASCII.GetString($buffer, 0, $total)
      if ($text.IndexOf("`r`n`r`n") -ge 0) { $headerFound = $true; break }
    }
    if (-not $headerFound) { continue }

    $text = [System.Text.Encoding]::ASCII.GetString($buffer, 0, $total)
    $firstLine = $text.Substring(0, $text.IndexOf("`r`n"))
    $parts = $firstLine.Split(" ")
    if ($parts.Length -lt 2) { continue }
    $method = $parts[0].ToUpperInvariant()
    $target = $parts[1]

    if ($method -ne "GET" -and $method -ne "HEAD") {
      $body = [System.Text.Encoding]::UTF8.GetBytes("405 Method Not Allowed")
      Send-Response -Stream $stream -Status 405 -Reason "Method Not Allowed" -ContentType "text/plain; charset=utf-8" -Body $body
      continue
    }

    $path = $target.Split("?")[0]
    if ($path.StartsWith("http://") -or $path.StartsWith("https://")) {
      try { $path = ([System.Uri]$target).AbsolutePath } catch { $path = "/" }
    }
    try { $path = [System.Uri]::UnescapeDataString($path) } catch { $path = "/" }
    if ($path -eq "" -or $path -eq "/") { $path = "/index.html" }

    $relative = $path.TrimStart("/").Replace("/", [System.IO.Path]::DirectorySeparatorChar)
    $full = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine($root, $relative))
    if (-not $full.StartsWith($rootWithSep, [System.StringComparison]::OrdinalIgnoreCase)) {
      $body = [System.Text.Encoding]::UTF8.GetBytes("403 Forbidden")
      Send-Response -Stream $stream -Status 403 -Reason "Forbidden" -ContentType "text/plain; charset=utf-8" -Body $body
      continue
    }
    if (Test-Path -LiteralPath $full -PathType Container) {
      $full = [System.IO.Path]::Combine($full, "index.html")
    }
    if (-not (Test-Path -LiteralPath $full -PathType Leaf)) {
      $body = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
      Send-Response -Stream $stream -Status 404 -Reason "Not Found" -ContentType "text/plain; charset=utf-8" -Body $body
      continue
    }

    $ext = [System.IO.Path]::GetExtension($full).ToLowerInvariant()
    $type = $mime[$ext]
    if (-not $type) { $type = "application/octet-stream" }
    $bytes = [System.IO.File]::ReadAllBytes($full)
    if ($method -eq "HEAD") {
      Send-Response -Stream $stream -Status 200 -Reason "OK" -ContentType $type -Body ([byte[]]@()) -ContentLength $bytes.Length
    } else {
      Send-Response -Stream $stream -Status 200 -Reason "OK" -ContentType $type -Body $bytes
    }
  } catch {
    # Verbindung abgebrochen, Timeout oder ungueltige Anfrage: naechste Verbindung annehmen.
  } finally {
    if ($null -ne $client) {
      try { $client.Close() } catch { }
    }
  }
}
