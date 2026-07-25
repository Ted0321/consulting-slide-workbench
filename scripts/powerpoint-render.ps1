# Windows PowerPoint desktop save/reopen round-trip renderer.
param(
  [Parameter(Mandatory=$true)][string]$Path,
  [Parameter(Mandatory=$true)][string]$OutDir
)
$ErrorActionPreference = 'Stop'
$markerName = '.consulting-slide-pro-owner.json'
$markerSchema = 'consulting-slide-pro-output-ownership/v1'
$markerPurpose = 'powerpoint-render'

function Initialize-OwnedOutputDirectory {
  param([Parameter(Mandatory=$true)][string]$Directory)

  $resolved = [System.IO.Path]::GetFullPath($Directory)
  if ([System.IO.Path]::GetPathRoot($resolved) -eq $resolved) {
    throw "POWERPOINT_OUTPUT_UNSAFE: Refusing to use a filesystem root: $resolved"
  }
  if (Test-Path -LiteralPath $resolved) {
    $item = Get-Item -LiteralPath $resolved -Force
    if (!$item.PSIsContainer -or (($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0)) {
      throw "POWERPOINT_OUTPUT_UNSAFE: Output must be a real directory, not a file or symbolic link: $resolved"
    }
  } else {
    New-Item -ItemType Directory -Path $resolved | Out-Null
  }

  $markerPath = Join-Path $resolved $markerName
  $entries = @(Get-ChildItem -LiteralPath $resolved -Force)
  if (Test-Path -LiteralPath $markerPath -PathType Leaf) {
    try {
      $marker = Get-Content -Raw -LiteralPath $markerPath | ConvertFrom-Json
    } catch {
      throw "POWERPOINT_OUTPUT_UNSAFE: Invalid ownership marker: $markerPath"
    }
    if ($marker.schema -ne $markerSchema -or $marker.owner -ne 'consulting-slide-pro' -or $marker.purpose -ne $markerPurpose) {
      throw "POWERPOINT_OUTPUT_UNSAFE: Ownership marker does not match PowerPoint rendering: $markerPath"
    }
  } elseif ($entries.Count -gt 0) {
    throw "POWERPOINT_OUTPUT_NOT_OWNED: Refusing to delete PNG files in a non-empty unowned directory: $resolved"
  } else {
    @{
      schema = $markerSchema
      owner = 'consulting-slide-pro'
      purpose = $markerPurpose
      createdAt = [DateTime]::UtcNow.ToString('o')
    } | ConvertTo-Json | Set-Content -LiteralPath $markerPath -Encoding UTF8
  }
  return $resolved
}

$pp = $null
$pres = $null
try {
  $sourcePath = (Resolve-Path -LiteralPath $Path).Path
  if ([System.IO.Path]::GetExtension($sourcePath) -ne '.pptx') {
    throw "POWERPOINT_INPUT_INVALID: Expected a .pptx file: $sourcePath"
  }
  $renderDir = Initialize-OwnedOutputDirectory -Directory $OutDir
  foreach ($existing in @(Get-ChildItem -LiteralPath $renderDir -Filter 'slide-*.png' -File -ErrorAction SilentlyContinue)) {
    $candidate = [System.IO.Path]::GetFullPath($existing.FullName)
    if ([System.IO.Path]::GetDirectoryName($candidate) -ne $renderDir) {
      throw "POWERPOINT_OUTPUT_UNSAFE: Refusing to delete outside the owned render directory: $candidate"
    }
    Remove-Item -LiteralPath $candidate -Force
  }
  $roundTripPath = Join-Path $renderDir 'roundtrip.pptx'
  if (Test-Path -LiteralPath $roundTripPath -PathType Leaf) {
    $candidate = [System.IO.Path]::GetFullPath($roundTripPath)
    if ([System.IO.Path]::GetDirectoryName($candidate) -ne $renderDir) {
      throw "POWERPOINT_OUTPUT_UNSAFE: Refusing to delete outside the owned render directory: $candidate"
    }
    Remove-Item -LiteralPath $candidate -Force
  }

  $pp = New-Object -ComObject PowerPoint.Application
  $pres = $pp.Presentations.Open($sourcePath, -1, 0, 0)
  # Save a copy so the user's input is never overwritten, then reopen the saved file.
  Start-Sleep -Milliseconds 1500
  $pres.SaveCopyAs($roundTripPath, 24)
  $pres.Close()
  [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($pres)
  $pres = $null
  $pres = $pp.Presentations.Open($roundTripPath, -1, 0, 0)
  # PowerPoint COM may return before native shapes are ready for export.
  Start-Sleep -Milliseconds 1500
  foreach ($sl in $pres.Slides) {
    $out = Join-Path $renderDir ("slide-{0}.png" -f $sl.SlideIndex)
    Start-Sleep -Milliseconds 500
    $sl.Export($out, 'PNG', 1920, 1080)
    Write-Output $out
  }
} catch {
  if ($_.Exception.Message -match '^POWERPOINT_(OUTPUT|INPUT)_') {
    [Console]::Error.WriteLine($_.Exception.Message)
    exit 4
  }
  if ($_.Exception.Message -match '80070520|logon session|COM class factory') {
    [Console]::Error.WriteLine("POWERPOINT_SESSION_UNAVAILABLE: $($_.Exception.Message)")
    exit 3
  }
  [Console]::Error.WriteLine("POWERPOINT_RENDER_FAILED: $($_.Exception.Message)")
  exit 2
} finally {
  if ($null -ne $pres) {
    try { $pres.Close() } catch {}
    [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($pres)
  }
  if ($null -ne $pp) {
    try { $pp.Quit() } catch {}
    [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($pp)
  }
}
