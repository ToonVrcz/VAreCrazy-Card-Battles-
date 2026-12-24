# Makes one backup: the whole game database, checked after writing, plus the pictures uploaded in the Admin.
# Read-only on the live database. Keeps the newest 30 dumps.
param([int]$Keep = 30, [int]$MinHours = 0)
. (Join-Path $PSScriptRoot 'common.ps1')
New-Item -ItemType Directory -Force $DumpDir, $MediaDir | Out-Null
$last = Get-ChildItem $DumpDir -Filter '*.dump' | Sort-Object Name | Select-Object -Last 1
if ($MinHours -gt 0 -and $last -and $last.LastWriteTime -gt (Get-Date).AddHours(-$MinHours)) { Write-Log "SKIP a backup newer than $MinHours h exists"; exit 0 }
$tmp = $null
try {
  if (-not (Test-Path $CredFile)) { throw 'Not set up yet: run setup.ps1 first' }
  Use-Connection (Import-Clixml $CredFile)
  # right after the PC starts the network may not be up yet
  for ($try = 1; ; $try++) { try { Invoke-Pg 'psql' @('-XAtc', 'select 1') | Out-Null; break } catch { if ($try -ge 10) { throw }; Start-Sleep -Seconds 30 } }
  $name = 'varecrazy-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.dump'
  $tmp = Join-Path $DumpDir ($name + '.part')
  Invoke-Pg 'pg_dump' @('-Fc', '--schema=public', '--no-owner', '--no-privileges', '-f', $tmp) | Out-Null
  # check: every table of the live database has its data in the file
  $live = [int](Invoke-Pg 'psql' @('-XAtc', "select count(*) from pg_tables where schemaname='public'") | Select-Object -Last 1)
  $inFile = @(Invoke-Pg 'pg_restore' @('--list', $tmp) | Where-Object { $_ -match ' TABLE DATA public ' }).Count
  if ($live -lt 1 -or $inFile -ne $live) { throw "The file holds $inFile of $live tables" }
  Rename-Item $tmp $name; $tmp = $null
  # pictures uploaded in the Admin (the other card pictures are in GitHub)
  $new = 0; $bad = 0
  $paths = Invoke-Pg 'psql' @('-XAtc', "select storage_path from public.media_assets where storage_path like 'media/%'")
  foreach ($p in $paths) {
    if (-not $p -or $p -match '\.\.') { continue }
    $to = Join-Path $MediaDir ($p -replace '/', [IO.Path]::DirectorySeparatorChar)
    if (Test-Path $to) { continue }
    New-Item -ItemType Directory -Force (Split-Path $to) | Out-Null
    try { Invoke-WebRequest -UseBasicParsing -Uri "https://$ProjectRef.supabase.co/storage/v1/object/public/card-media/$p" -OutFile ($to + '.part'); Move-Item ($to + '.part') $to; $new++ } catch { $bad++ }
  }
  Get-ChildItem $DumpDir -Filter '*.dump' | Sort-Object Name -Descending | Select-Object -Skip $Keep | Remove-Item
  $kb = [math]::Round((Get-Item (Join-Path $DumpDir $name)).Length / 1KB)
  Write-Log "OK $name $kb KB, $inFile tables, pictures: $new new, $bad failed"
} catch {
  Write-Log ('FAILED ' + $_.Exception.Message)
  if ($tmp -and (Test-Path $tmp)) { Remove-Item $tmp }
  exit 1
} finally { Clear-Connection }
