# ResolveIQ one-command setup for Windows (handles the "&" in the default path).
# Usage:  powershell -ExecutionPolicy Bypass -File scripts\setup.ps1

$ErrorActionPreference = "Stop"
$physical = "C:\xampp\htdocs\AI-Powered IT Service Management & Incident Resolution Platform"
$junction = "C:\dev\resolveiq"

if (-not (Test-Path $junction)) {
    Write-Host "Creating junction $junction -> $physical" -ForegroundColor Cyan
    New-Item -ItemType Junction -Path $junction -Target $physical | Out-Null
}

Set-Location $junction
Write-Host "Installing workspace dependencies..." -ForegroundColor Cyan
npm install

Write-Host "Preparing database (generate + push + seed)..." -ForegroundColor Cyan
npm run db:setup

Write-Host "Building all workspaces..." -ForegroundColor Cyan
npm run build

Write-Host ""
Write-Host "Setup complete. Start with:  cd C:\dev\resolveiq; npm run dev" -ForegroundColor Green
Write-Host "Web: http://localhost:5173   API docs: http://localhost:3001/api/docs" -ForegroundColor Green
Write-Host "Login: admin@resolveiq.local / Resolve@123" -ForegroundColor Green
