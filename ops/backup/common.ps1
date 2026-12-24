# Shared settings and helpers for the VAreCrazy database backup (Windows PowerShell 5.1 or newer).
$ErrorActionPreference = 'Stop'
$ProjectRef = 'jcjqooeckoapoikcwpet'
$RoleName   = 'backup_reader'
if (-not $BackupRoot) { $BackupRoot = if ($env:VCZ_BACKUP_ROOT) { $env:VCZ_BACKUP_ROOT } else { 'D:\VAreCrazy_Backup' } }
$PgBin      = if ($env:VCZ_PGBIN) { $env:VCZ_PGBIN } else { Join-Path $BackupRoot 'pgsql\bin' }
$CredFile   = Join-Path $BackupRoot 'connection.xml'
$DumpDir    = Join-Path $BackupRoot 'dumps'
$MediaDir   = Join-Path $BackupRoot 'media'
$LogFile    = Join-Path $BackupRoot 'backup.log'
$Exe        = if ($env:OS -eq 'Windows_NT') { '.exe' } else { '' }

function Write-Log([string]$Text) {
  $line = (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  ' + $Text
  Write-Host $line
  Add-Content -Path $LogFile -Value $line -Encoding UTF8
}
function Pg([string]$Name) { Join-Path $PgBin ($Name + $Exe) }
# Runs a PostgreSQL tool; its notices on stderr are not treated as errors, its exit code is.
function Invoke-Pg([string]$Name, [string[]]$Arguments) {
  $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  try { $out = & (Pg $Name) @Arguments 2>&1 | ForEach-Object { "$_" }; $code = $LASTEXITCODE } finally { $ErrorActionPreference = $old }
  if ($code -ne 0) { throw "$Name failed ($code): " + (($out | Select-Object -Last 3) -join ' / ') }
  return $out
}
# The password goes to the PostgreSQL tools through the environment only: never on a command line or in the log.
function Use-Connection($Conn) {
  $env:PGHOST = $Conn.HostName; $env:PGPORT = "$($Conn.Port)"; $env:PGUSER = $Conn.UserName; $env:PGDATABASE = $Conn.Database
  $env:PGSSLMODE = $Conn.SslMode; $env:PGCONNECT_TIMEOUT = '15'
  $env:PGPASSWORD = (New-Object System.Management.Automation.PSCredential 'x', $Conn.Password).GetNetworkCredential().Password
}
function Clear-Connection { foreach ($n in 'PGHOST','PGPORT','PGUSER','PGDATABASE','PGSSLMODE','PGPASSWORD') { Remove-Item "Env:$n" -ErrorAction SilentlyContinue } }
