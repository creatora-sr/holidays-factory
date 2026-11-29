# Extracts individual hotel / transport photos from the reference screenshots in IMAGES\
# into assets\images\services\ so the service galleries can use clean images.
# Run from the repository root:  powershell -File scripts\extract-service-images.ps1

Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$source = Join-Path $root "IMAGES"
$dest = Join-Path $root "assets\images\services"
if (-not (Test-Path $dest)) { New-Item -ItemType Directory -Path $dest -Force | Out-Null }

# name, source screenshot, x, y, width, height
$crops = @(
  @("flight-best",        "Screenshot 2026-11-29 084705.png",   0,  95, 391, 248),
  @("flight-sky",         "Screenshot 2026-11-29 084810.png",   0,   0, 378, 301),
  @("bus-highway",        "Screenshot 2026-11-29 084810.png", 380,   0, 380, 301),
  @("bus-fleet",          "Screenshot 2026-11-29 085552.png",   0, 105, 388, 217),
  @("car-pickup",         "Screenshot 2026-11-29 084752.png",   0,   0, 455, 424),
  @("car-terminal",       "Screenshot 2026-11-29 084752.png", 455,   0, 305, 212),
  @("car-vip",            "Screenshot 2026-11-29 084752.png", 455, 212, 290, 188),
  @("hotel-exterior-1",   "Screenshot 2026-11-29 085134.png",   0,   0, 158, 299),
  @("hotel-room-1",       "Screenshot 2026-11-29 085134.png", 158,   0, 158, 299),
  @("hotel-pool-1",       "Screenshot 2026-11-29 085134.png", 316,   0, 157, 299),
  @("hotel-bath-1",       "Screenshot 2026-11-29 085441.png",   0,   0, 256, 198),
  @("hotel-bath-2",       "Screenshot 2026-11-29 085441.png", 256,   0, 257, 198),
  @("hotel-restaurant",   "Screenshot 2026-11-29 085441.png", 513,   0, 232, 175),
  @("hotel-exterior-2",   "Screenshot 2026-11-29 085458.png",   0,   0, 254, 197),
  @("hotel-room-2",       "Screenshot 2026-11-29 085458.png", 254,   0, 255, 197),
  @("hotel-pool-2",       "Screenshot 2026-11-29 085458.png", 509,   0, 254, 197),
  @("resort-night",       "Screenshot 2026-11-29 085346.png",   0, 284, 191, 141),
  @("resort-interior",    "Screenshot 2026-11-29 085346.png", 191, 284, 192, 141),
  @("resort-cottage",     "Screenshot 2026-11-29 085346.png", 383, 284, 191, 141),
  @("resort-lake",        "Screenshot 2026-11-29 085346.png", 574, 284, 192, 141),
  @("city-singapore",     "Screenshot 2026-11-29 084914.png",   0,   0, 254, 195),
  @("city-kl",            "Screenshot 2026-11-29 084914.png", 254,   0, 254, 195),
  @("city-dubai",         "Screenshot 2026-11-29 084914.png", 508,   0, 254, 195),
  @("skyline-singapore",  "Screenshot 2026-11-29 085516.png",   0,   0, 450, 425),
  @("skyline-kl",         "Screenshot 2026-11-29 085516.png", 450,   0, 306, 212),
  @("skyline-dubai",      "Screenshot 2026-11-29 085516.png", 450, 212, 290, 188)
)

$jpegCodec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
  Where-Object { $_.MimeType -eq "image/jpeg" }
$encoderParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
$encoderParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter(
  [System.Drawing.Imaging.Encoder]::Quality, 88L)

foreach ($crop in $crops) {
  $name = $crop[0]
  $file = Join-Path $source $crop[1]
  if (-not (Test-Path $file)) {
    Write-Warning "Missing source: $($crop[1])"
    continue
  }
  $image = [System.Drawing.Image]::FromFile($file)
  $rect = New-Object System.Drawing.Rectangle([int]$crop[2], [int]$crop[3], [int]$crop[4], [int]$crop[5])
  $piece = $image.Clone($rect, $image.PixelFormat)
  $out = Join-Path $dest ($name + ".jpg")
  $piece.Save($out, $jpegCodec, $encoderParams)
  $piece.Dispose()
  $image.Dispose()
  Write-Output ("{0}.jpg  {1}x{2}" -f $name, $crop[4], $crop[5])
}
Write-Output "Done: $($crops.Count) images in $dest"
