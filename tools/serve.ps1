# Servidor estatico para desarrollo local. Los ES Modules no funcionan con file://.
# Uso: powershell -ExecutionPolicy Bypass -File tools/serve.ps1 [-Port 8048]
param([int]$Port = 8048)

$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..')).TrimEnd('\') + '\'
$types = @{
  '.html' = 'text/html; charset=utf-8'; '.css' = 'text/css; charset=utf-8'
  '.js' = 'text/javascript; charset=utf-8'; '.json' = 'application/json'
  '.png' = 'image/png'; '.svg' = 'image/svg+xml'; '.webp' = 'image/webp'
  '.mp3' = 'audio/mpeg'; '.ogg' = 'audio/ogg'; '.woff2' = 'font/woff2'
}
$listener = New-Object Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "2048^4 en http://localhost:$Port/  (Ctrl+C para parar)"
try {
  while ($listener.IsListening) {
    # Espera por tramos para que Ctrl+C responda.
    $pending = $listener.GetContextAsync()
    while (-not $pending.Wait(250)) { }
    $context = $pending.Result
    $response = $context.Response
    try {
      $relative = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath).TrimStart('/')
      if ($relative -eq '' -or $relative.EndsWith('/')) { $relative += 'index.html' }
      $file = [IO.Path]::GetFullPath((Join-Path $root $relative))
      if ($file.StartsWith($root, 'OrdinalIgnoreCase') -and [IO.File]::Exists($file)) {
        $bytes = [IO.File]::ReadAllBytes($file)
        $type = $types[[IO.Path]::GetExtension($file).ToLower()]
        if (-not $type) { $type = 'application/octet-stream' }
        $response.ContentType = $type
        $response.Headers.Add('Cache-Control', 'no-store')
        $response.ContentLength64 = $bytes.Length
        $response.OutputStream.Write($bytes, 0, $bytes.Length)
      } else {
        $response.StatusCode = 404
      }
    } catch {
      Write-Host "Error: $($_.Exception.Message)"
    } finally {
      try { $response.Close() } catch { }
    }
  }
} finally {
  $listener.Stop()
}
