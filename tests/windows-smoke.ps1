# Smoke-Test fuer serve.ps1 auf einem Windows-Runner (Windows PowerShell 5.1).
# Startet den Server auf Port 5188, prueft die wichtigsten Antworten und beendet ihn wieder.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$serve = Join-Path $root "serve.ps1"
$port = 5188
$proc = Start-Process powershell -ArgumentList @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", $serve, "-NoBrowser", "-Port", "$port") -PassThru -WindowStyle Hidden
$exitCode = 0
try {
  $base = "http://localhost:$port"
  $ready = $false
  for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Milliseconds 300
    try {
      $resp = Invoke-WebRequest -UseBasicParsing "$base/" -TimeoutSec 2
      if ($resp.StatusCode -eq 200) { $ready = $true; break }
    } catch { }
  }
  if (-not $ready) { throw "Server antwortet nicht auf $base/" }

  $index = (Invoke-WebRequest -UseBasicParsing "$base/" -TimeoutSec 5).Content
  if ($index -notmatch "PulseGrid") { throw "index.html enthaelt nicht PulseGrid" }
  if ($index -notmatch "src/main.js") { throw "index.html verweist nicht auf src/main.js" }
  if ($index -notmatch "vendor/peerjs.min.js") { throw "index.html verweist nicht auf vendor/peerjs.min.js" }

  $main = Invoke-WebRequest -UseBasicParsing "$base/src/main.js" -TimeoutSec 5
  if ($main.StatusCode -ne 200) { throw "src/main.js Status $($main.StatusCode)" }
  if ($main.Content -notmatch "new App") { throw "src/main.js Inhalt unerwartet" }

  $three = Invoke-WebRequest -UseBasicParsing "$base/vendor/three.module.min.js" -TimeoutSec 10
  if ($three.RawContentLength -lt 500000) { throw "three.module.min.js zu klein: $($three.RawContentLength)" }

  $peer = Invoke-WebRequest -UseBasicParsing "$base/vendor/peerjs.min.js" -TimeoutSec 5
  if ($peer.RawContentLength -lt 50000) { throw "peerjs.min.js zu klein: $($peer.RawContentLength)" }

  $css = Invoke-WebRequest -UseBasicParsing "$base/src/style.css" -TimeoutSec 5
  if ($css.RawContentLength -lt 5000) { throw "style.css zu klein: $($css.RawContentLength)" }

  $status404 = $null
  try {
    Invoke-WebRequest -UseBasicParsing "$base/diese-datei-gibt-es-nicht" -TimeoutSec 5 | Out-Null
  } catch {
    if ($_.Exception.Response -ne $null) { $status404 = [int]$_.Exception.Response.StatusCode } else { $status404 = -1 }
  }
  if ($status404 -ne 404) { throw "404 erwartet, erhalten: $status404" }

  Write-Host "Windows-Smoke-Test OK: Server liefert index.html, main.js, CSS, vendor-Dateien und 404 korrekt aus."
} catch {
  Write-Host ("FEHLER: " + $_.Exception.Message)
  $exitCode = 1
} finally {
  if ($proc -ne $null -and -not $proc.HasExited) {
    try { Stop-Process -Id $proc.Id -Force } catch { }
  }
}
exit $exitCode
