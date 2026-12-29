# One-time setup on the streaming PC. Creates D:\VAreCrazy_Backup, fetches the PostgreSQL tools, prepares a read-only
# database account (you paste one SQL command in Supabase), makes the first backup, rehearses a restore, and
# schedules a backup at every sign-in.
. (Join-Path $PSScriptRoot 'common.ps1')
New-Item -ItemType Directory -Force $BackupRoot | Out-Null
foreach ($f in 'common.ps1', 'backup.ps1', 'test-restore.ps1') { if ($PSScriptRoot -ne $BackupRoot) { Copy-Item (Join-Path $PSScriptRoot $f) $BackupRoot -Force } }

if (-not (Test-Path (Pg 'pg_dump'))) {
  Write-Host '1/4 กำลังโหลดเครื่องมือ PostgreSQL 17 (ประมาณ 300 MB จาก enterprisedb.com)...'
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $zip = Join-Path $BackupRoot 'pgsql.zip'; $ProgressPreference = 'SilentlyContinue'
  $got = $false
  foreach ($v in '17.12-1', '17.9-1', '17.6-1', '17.4-1') { # any 17.x works for this database (PostgreSQL 17)
    try { Invoke-WebRequest -UseBasicParsing -Uri "https://get.enterprisedb.com/postgresql/postgresql-$v-windows-x64-binaries.zip" -OutFile $zip; $got = $true; break } catch { }
  }
  if (-not $got) { throw 'โหลดเครื่องมือไม่ได้ ลองเช็กอินเทอร์เน็ตแล้วรันใหม่' }
  Expand-Archive $zip $BackupRoot -Force; Remove-Item $zip
}
Invoke-Pg 'pg_dump' @('--version') | Out-Host

if (-not (Test-Path $CredFile)) {
  # the password is random, made here, and stored encrypted for this Windows user only
  $bytes = New-Object byte[] 24; $rng = [Security.Cryptography.RandomNumberGenerator]::Create(); $rng.GetBytes($bytes); $rng.Dispose()
  $pw = -join ($bytes | ForEach-Object { $_.ToString('x2') })
  $sql = "do `$`$ begin if not exists (select 1 from pg_roles where rolname='$RoleName') then create role $RoleName; end if; end `$`$;`n" +
         "alter role $RoleName with login bypassrls password '$pw';`ngrant pg_read_all_data to $RoleName;`nalter role $RoleName set default_transaction_read_only = on;"
  Set-Clipboard $sql
  Write-Host '2/4 คัดลอกคำสั่งไว้ให้แล้ว (มีรหัสอยู่ข้างใน อย่าส่งให้ใคร รวมถึงในแชต)'
  Write-Host '    หน้า Supabase SQL Editor จะเปิดขึ้น: กด Ctrl+V แล้วกด Run จากนั้นกลับมาหน้านี้'
  Start-Process "https://supabase.com/dashboard/project/$ProjectRef/sql/new"
  Read-Host '    รันเสร็จแล้วกด Enter' | Out-Null
  $found = $null
  foreach ($h in 'aws-1-ap-southeast-1.pooler.supabase.com', 'aws-0-ap-southeast-1.pooler.supabase.com') {
    $c = [pscustomobject]@{ HostName = $h; Port = 5432; UserName = "$RoleName.$ProjectRef"; Database = 'postgres'; SslMode = 'require'; Password = (ConvertTo-SecureString $pw -AsPlainText -Force) }
    try { Use-Connection $c; Invoke-Pg 'psql' @('-XAtc', 'select 1') | Out-Null; $found = $c; break } catch { $why = $_.Exception.Message } finally { Clear-Connection }
  }
  Set-Clipboard ' '; $pw = $null; $sql = $null
  if (-not $found) { throw "ต่อฐานข้อมูลไม่ได้: $why" }
  $found | Export-Clixml $CredFile
}

Write-Host '3/4 สำรองครั้งแรก และซ้อมกู้คืน...'
& (Join-Path $BackupRoot 'backup.ps1'); if ($LASTEXITCODE) { throw 'สำรองไม่สำเร็จ ดู backup.log' }
& (Join-Path $BackupRoot 'test-restore.ps1'); if ($LASTEXITCODE) { throw 'ซ้อมกู้คืนไม่สำเร็จ ดู backup.log' }

Write-Host '4/4 ตั้งให้สำรองเองทุกครั้งที่เปิดเครื่อง'
$script = Join-Path $BackupRoot 'backup.ps1'
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$script`" -MinHours 6"
$trigger = New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"; $trigger.Delay = 'PT2M'
$set = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
Register-ScheduledTask -TaskName 'VAreCrazy database backup' -Action $action -Trigger $trigger -Settings $set -Force | Out-Null
Write-Host "เสร็จแล้ว ไฟล์อยู่ที่ $DumpDir"
