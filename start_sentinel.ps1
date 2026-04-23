# SENTINEL-X | Windows Boot Script
# This script automates the setup and launch process for the SENTINEL-X system on Windows.

Write-Host "🛡️  INITIALIZING SENTINEL-X OPERATIONAL BOOT..." -ForegroundColor Cyan

# 1. Setup Backend
Write-Host "`n📡  STAGING INTELLIGENCE CORE..." -ForegroundColor Yellow
cd server
if (-not (Test-Path "venv")) {
    Write-Host "   > Creating Virtual Environment..." -ForegroundColor Gray
    python -m venv venv
}

Write-Host "   > Activating Environment & Verifying Dependencies..." -ForegroundColor Gray
.\venv\Scripts\python.exe -m pip install --upgrade pip | Out-Null
.\venv\Scripts\pip.exe install fastapi uvicorn sqlalchemy pydantic | Out-Null

Write-Host "   > Launching Backend Hub in Background..." -ForegroundColor Gray
Start-Process powershell -ArgumentList "-NoExit -Command `".\venv\Scripts\Activate.ps1; python main.py`""
cd ..

# 2. Setup Frontend
Write-Host "`n🛰️  STAGING COMMAND CENTER..." -ForegroundColor Yellow
cd client
if (-not (Test-Path "node_modules")) {
    Write-Host "   > Node modules missing. Initializing installation..." -ForegroundColor Gray
    npm install
}

Write-Host "   > Launching Frontend Transmission..." -ForegroundColor Cyan
npm run dev

# Keep the window open if needed (though npm run dev usually hangs)
Read-Host "`nPress ENTER to terminate operational link..."
