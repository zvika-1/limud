# Builds dist\PhoneLink (PyInstaller) with adb + scrcpy bundled, then the installer.
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
New-Item -ItemType Directory -Force tools, dl | Out-Null

Invoke-WebRequest https://dl.google.com/android/repository/platform-tools-latest-windows.zip -OutFile dl\pt.zip
Expand-Archive dl\pt.zip dl\pt -Force
foreach ($f in "adb.exe","AdbWinApi.dll","AdbWinUsbApi.dll") { Copy-Item dl\pt\platform-tools\$f tools\ }

$rel = Invoke-RestMethod https://api.github.com/repos/Genymobile/scrcpy/releases/latest
$asset = $rel.assets | Where-Object { $_.name -match "^scrcpy-win64-.*\.zip$" } | Select-Object -First 1
Invoke-WebRequest $asset.browser_download_url -OutFile dl\scrcpy.zip
Expand-Archive dl\scrcpy.zip dl\scrcpy -Force
$dir = Get-ChildItem dl\scrcpy -Directory | Select-Object -First 1
Copy-Item "$($dir.FullName)\*" tools\ -Recurse -Force
Remove-Item tools\adb.exe -ErrorAction SilentlyContinue   # use the platform-tools one
Copy-Item dl\pt\platform-tools\adb.exe tools\ -Force

python -m pip install -r requirements.txt pyinstaller
python -m PyInstaller --noconfirm --windowed --name PhoneLink run_phonelink.py
Copy-Item tools dist\PhoneLink\tools -Recurse -Force

$ver = (Select-String -Path phonelink\__init__.py -Pattern '"(.+)"').Matches[0].Groups[1].Value
iscc /DAppVersion=$ver installer\phonelink.iss
Write-Host "Done: dist-installer\PhoneLink-Setup.exe"
