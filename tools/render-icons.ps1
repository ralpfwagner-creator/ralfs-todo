<#
  Erzeugt alle App-Icons aus design/icons/app-icon.svg (Edge rendert, System.Drawing skaliert).
  Aufruf: powershell -ExecutionPolicy Bypass -File .\tools\render-icons.ps1
#>
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Resolve-Path (Join-Path $PSScriptRoot '..')
$src  = Join-Path $root 'design\icons\app-icon.svg'
$pub  = Join-Path $root 'public'
$tmp  = Join-Path $env:TEMP 'rtodo-icons'
New-Item -ItemType Directory -Force $tmp | Out-Null
$edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
if (-not (Test-Path $edge)) { $edge = "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe" }

$svg = Get-Content $src -Raw -Encoding UTF8
# Randlose Variante (iPhone, Android "maskable"): ohne runde Ecken, Motiv etwas kleiner im sicheren Bereich
$full = $svg -replace 'rx="112"', 'rx="0"' `
             -replace '(<rect width="512" height="512" rx="0" fill="[^"]+"/>)', '$1<g transform="translate(256 256) scale(0.86) translate(-256 -256)">' `
             -replace '</svg>\s*$', '</g></svg>'

function Render-Master([string]$svgText, [string]$name) {
    $svgFile = Join-Path $tmp "$name.svg"
    [IO.File]::WriteAllText($svgFile, $svgText, (New-Object Text.UTF8Encoding($false)))
    $html = Join-Path $tmp "$name.html"
    [IO.File]::WriteAllText($html, "<html><body style='margin:0;background:transparent'><img src='$name.svg' width='1024' height='1024' style='display:block'></body></html>")
    $png = Join-Path $tmp "$name-1024.png"
    if (Test-Path $png) { Remove-Item $png }
    $edgeArgs = @('--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
        '--default-background-color=00000000', '--window-size=1024,1024', "--screenshot=`"$png`"", ('"file:///' + ($html -replace '\\', '/') + '"'))
    Start-Process -FilePath $edge -ArgumentList $edgeArgs -Wait -WindowStyle Hidden -RedirectStandardError (Join-Path $tmp 'edge.log')
    $i = 0; while (-not (Test-Path $png) -and $i -lt 50) { Start-Sleep -Milliseconds 100; $i++ }
    return $png
}

function Save-Resized([string]$master, [int]$size, [string]$out) {
    $img = [Drawing.Image]::FromFile($master)
    $bmp = New-Object Drawing.Bitmap $size, $size, ([Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = 'HighQualityBicubic'; $g.SmoothingMode = 'HighQuality'; $g.PixelOffsetMode = 'HighQuality'
    $g.DrawImage($img, 0, 0, $size, $size)
    $bmp.Save($out, [Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose(); $bmp.Dispose(); $img.Dispose()
    Write-Host "  $([IO.Path]::GetFileName($out)) ($size px)"
}

$rounded = Render-Master $svg 'rounded'
$bleed   = Render-Master $full 'fullbleed'
Save-Resized $rounded 512 (Join-Path $pub 'icon-512.png')
Save-Resized $rounded 192 (Join-Path $pub 'icon-192.png')
Save-Resized $rounded 32  (Join-Path $pub 'favicon-32.png')
Save-Resized $bleed   512 (Join-Path $pub 'icon-maskable-512.png')
Save-Resized $bleed   180 (Join-Path $pub 'apple-touch-icon.png')
Copy-Item $src (Join-Path $pub 'favicon.svg') -Force
Write-Host 'Icons erzeugt.' -ForegroundColor Green
