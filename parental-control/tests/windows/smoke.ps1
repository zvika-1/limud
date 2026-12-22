# בדיקה על Windows אמיתי (מכונת GitHub בלבד!): התקנה, שירות, חשבונות, חסימת אינטרנט, הסרה.
if (-not $env:GITHUB_ACTIONS) { throw 'הבדיקה משנה חשבונות וחומת אש. מריצים אותה רק ב-GitHub Actions' }
$ErrorActionPreference = 'Stop'
$script:bad = 0
function Check($ok, $what) { if ($ok) { "ok   $what" } else { "FAIL $what"; $script:bad++ } }
function Send($o) {
  $p = [IO.Pipes.NamedPipeClientStream]::new('.', 'FamilyGuard', 'InOut'); $p.Connect(8000)
  $b = [Text.Encoding]::UTF8.GetBytes(($o | ConvertTo-Json -Depth 9 -Compress) + "`n"); $p.Write($b, 0, $b.Length)
  $r = [IO.StreamReader]::new($p, [Text.Encoding]::UTF8).ReadLine(); $p.Dispose(); $r | ConvertFrom-Json
}
"session: $((Get-Process -Id $PID).SessionId) user: $env:USERNAME"; whoami /groups | Select-String 'INTERACTIVE'
$i = Start-Process dist\FamilyGuard-Setup.exe '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /LOG=install.log' -Wait -PassThru
Check ($i.ExitCode -eq 0) 'installer'
Start-Sleep 5
Check ((Get-Service FamilyGuard).Status -eq 'Running') 'service running'
$acl = icacls "$env:ProgramData\FamilyGuard"; "$acl"
Check (-not ("$acl" -match 'Users')) 'data folder closed to children'

$s = Send @{ Cmd = 'status' }; $s | ConvertTo-Json -Depth 5
Check ($s.Status.NeedsSetup -and $s.Status.IsAdmin) 'status sees admin, needs setup'
$r = Send @{ Cmd = 'setup'; NewPassword = 'secret1' }; Check ($r.Ok) "setup $($r.Error)"
Check (-not (Send @{ Cmd = 'view'; Password = 'wrong' }).Ok) 'wrong password refused'
$pw = 'Kid-Pass-2931!'
$r = Send @{ Cmd = 'createaccount'; Password = 'secret1'; Value = 'fgkid'; Text = 'Kid'; NewPassword = $pw }; Check ($r.Ok) "create child $($r.Error)"
$r = Send @{ Cmd = 'createaccount'; Password = 'secret1'; Value = 'fgguest'; On = $true }; Check ($r.Ok) "create guest $($r.Error)"
Check (-not ((net localgroup Administrators) -match 'fgkid')) 'child is not admin'
Check ((net localgroup Users) -match 'fgkid') 'child is a normal user'

$cred = [pscredential]::new('fgkid', (ConvertTo-SecureString $pw -AsPlainText -Force))
function KidWeb {
  $p = Start-Process "$env:SystemRoot\System32\curl.exe" '-s -m 15 -o NUL https://www.microsoft.com' -Credential $cred -WorkingDirectory C:\ -Wait -PassThru
  $p.ExitCode
}
Check ((KidWeb) -eq 0) 'child online before block'
Send @{ Cmd = 'nonet'; Password = 'secret1'; UserId = '*'; Minutes = 5 } | Out-Null; Start-Sleep 8
Check ((KidWeb) -ne 0) 'child offline when blocked'
curl.exe -s -m 15 -o NUL https://www.microsoft.com; Check ($LASTEXITCODE -eq 0) 'parent stays online'
Send @{ Cmd = 'nonet'; Password = 'secret1'; UserId = '*'; Minutes = 0 } | Out-Null; Start-Sleep 8
Check ((KidWeb) -eq 0) 'child online after release'
Send @{ Cmd = 'nonet'; Password = 'secret1'; UserId = '*'; Minutes = 5 } | Out-Null; Start-Sleep 8

Restart-Service FamilyGuard; Start-Sleep 4
Check (-not (Send @{ Cmd = 'status' }).Status.NeedsSetup) 'settings survive restart'
$a = Start-Process "$env:ProgramFiles\FamilyGuard\FamilyGuard.App.exe" -PassThru; Start-Sleep 8
Check (-not $a.HasExited) 'app window runs'
$log = "$env:ProgramData\FamilyGuard\service.log"; Get-Content $log -Encoding UTF8

$u = Start-Process "$env:ProgramFiles\FamilyGuard\unins000.exe" '/VERYSILENT /SUPPRESSMSGBOXES' -Wait -PassThru; Start-Sleep 5
Check (-not (Get-Service FamilyGuard -ErrorAction SilentlyContinue)) 'service removed'
Check (-not (Get-NetFirewallRule -DisplayName 'FamilyGuard-*' -ErrorAction SilentlyContinue)) 'firewall rules removed'
if ($script:bad) { throw "$script:bad checks failed" }
