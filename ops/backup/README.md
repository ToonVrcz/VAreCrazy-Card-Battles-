# Database backup to the streaming PC (OPS-01)
1. Unzip on the streaming PC, double-click `setup.bat`. It fetches the PostgreSQL 17 tools, creates a random password, and copies one SQL command.
2. Paste the command in the Supabase SQL Editor page that opens, press Run, return and press Enter. The account `backup_reader` can only read.
3. Setup makes the first backup, restores it into a temporary database on the same PC to prove that it works, and schedules a backup 2 minutes after every sign-in (skipped when one is newer than 6 hours).

Files: `D:\VAreCrazy_Backup\dumps` (newest 30), `media` (pictures uploaded in the Admin), `backup.log`. The password is encrypted for that Windows user (`connection.xml`).
Not covered: Supabase settings and edge function secrets; the code and other pictures are in GitHub.
Rehearse again any time: `powershell -ExecutionPolicy Bypass -File D:\VAreCrazy_Backup\test-restore.ps1`.
Remove access: `drop owned by backup_reader; drop role backup_reader;` in Supabase.
Real restore: ask first; `pg_restore --clean --if-exists --no-owner --no-privileges` over the live database replaces every table, and grants/RLS must be checked afterwards.
