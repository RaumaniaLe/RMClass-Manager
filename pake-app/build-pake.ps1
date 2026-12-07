param(
  [string]$Url = $(if ($env:RAILWAY_URL) { $env:RAILWAY_URL } else { "https://rmclass-manager-production.up.railway.app" }),
  [string]$Name = "RMClassManager",
  [int]$Width = 1280,
  [int]$Height = 820
)

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

if (-not $Url) {
  $Url = Read-Host "Nhap URL web Railway cua ban (VD: https://rmclass-manager-production.up.railway.app)"
}
$Url = $Url.Trim().TrimEnd('/')
if (-not ($Url -match '^https?://')) {
  Write-Error "URL khong hop le. Hay nhap URL bat dau bang https:// hoac http://"
}

if (-not (Get-Command pake -ErrorAction SilentlyContinue)) {
  Write-Host "Chua thay lenh 'pake'. Hay cai theo Buoc 2 & 3:" -ForegroundColor Yellow
  Write-Host "  1. Cai Node.js, Rust va Microsoft C++ Build Tools (Desktop development with C++)."
  Write-Host "  2. Chay: npm install -g pake-cli"
  Write-Host "  3. Kiem tra: pake --version"
  exit 1
}

if (-not (Test-Path ".\icon.ico")) {
  Write-Error "Thieu tep icon.ico trong thu muc pake-app!"
}

New-Item -ItemType Directory -Force -Path ".\dist" | Out-Null
Write-Host "Dang dong goi $Name tu $Url bang Pake CLI..." -ForegroundColor Cyan

pake $Url --name $Name --icon .\icon.ico --width $Width --height $Height --inject .\pake-inject.js
if ($LASTEXITCODE -ne 0) {
  Write-Error "Dong goi Pake that bai. Kiem tra lai Rust / C++ Build Tools!"
}

Get-ChildItem -File | Where-Object { $_.Extension -in @('.exe', '.msi', '.dmg', '.deb', '.AppImage') } | ForEach-Object {
  Move-Item $_.FullName (Join-Path ".\dist" $_.Name) -Force
}

Write-Host "Hoan tat! Kiem tra file cai dat trong thu muc: $PSScriptRoot\dist" -ForegroundColor Green
