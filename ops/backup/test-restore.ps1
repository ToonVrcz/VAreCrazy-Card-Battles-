# Restore rehearsal: loads the newest dump into a temporary database on THIS PC, counts the rows and removes it again.
# Never connects to the live database.
param([string]$Dump)
. (Join-Path $PSScriptRoot 'common.ps1')
Clear-Connection
if (-not $Dump) { $f = Get-ChildItem $DumpDir -Filter '*.dump' | Sort-Object Name | Select-Object -Last 1; if (-not $f) { throw 'No backup found' }; $Dump = $f.FullName }
$dir = Join-Path $BackupRoot ('rehearsal-' + [guid]::NewGuid().ToString('N')); $port = '55432'; $up = $false
$on = @('-h', '127.0.0.1', '-p', $port, '-U', 'rehearsal')
try {
  Invoke-Pg 'initdb' @('-D', $dir, '-U', 'rehearsal', '-A', 'trust', '-E', 'UTF8', '--locale=C') | Out-Null
  # started without a pipe: the server would keep the pipe open
  $serverArgs = @('-D', "`"$dir`"", '-l', "`"$dir.log`"", '-w', '-o', "`"-p $port -c listen_addresses=127.0.0.1`"", 'start')
  $s = Start-Process (Pg 'pg_ctl') -ArgumentList $serverArgs -PassThru -NoNewWindow; $null = $s.Handle
  if (-not $s.WaitForExit(90000) -or $s.ExitCode -ne 0) { throw 'The temporary database did not start' }
  $up = $true
  Invoke-Pg 'createdb' ($on + 'restored') | Out-Null
  Invoke-Pg 'psql' ($on + @('-d', 'restored', '-XAtc', 'drop schema public cascade')) | Out-Null
  Invoke-Pg 'pg_restore' ($on + @('-d', 'restored', '--no-owner', '--no-privileges', '--exit-on-error', $Dump)) | Out-Null
  $sql = "select (select count(*) from pg_tables where schemaname='public')||' tables, '||(select count(*) from public.players)||' players, '||(select count(*) from public.cards)||' cards, '||(select count(*) from public.economy_ledger)||' ledger rows, '||(select count(*) from public.player_cards)||' owned cards'"
  $r = Invoke-Pg 'psql' ($on + @('-d', 'restored', '-XAtc', $sql)) | Select-Object -Last 1
  Write-Log ('RESTORE TEST OK ' + (Split-Path $Dump -Leaf) + ': ' + $r)
} catch { Write-Log ('RESTORE TEST FAILED ' + $_.Exception.Message); exit 1 }
finally {
  if ($up) { try { Invoke-Pg 'pg_ctl' @('-D', $dir, '-m', 'fast', '-w', 'stop') | Out-Null } catch { } }
  Remove-Item -Recurse -Force $dir, "$dir.log" -ErrorAction SilentlyContinue
}
