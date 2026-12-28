# theciae notes auto-sync
# Commits anything added under courses\ and pushes it. GitHub then rebuilds the
# course pages by itself (.github/workflows/rebuild.yml), so pages are not built here:
# two builders would keep undoing each other.
# Scheduled via Windows Task Scheduler (task name: theciae-notes-sync).
$repo = Split-Path -Parent $PSScriptRoot   # never hardcode: the folder has moved before
$log  = "$env:TEMP\theciae-sync.log"
function Log($m) { Add-Content -Path $log -Value "$(Get-Date -Format s)  $m" }

if (-not (Test-Path $repo)) { Log "ABORT: repo folder not found at '$repo'"; exit 1 }
Set-Location $repo

$branch = (git rev-parse --abbrev-ref HEAD 2>$null)
if ($branch -ne "main") { Log "skipped: repo is on branch '$branch', not main"; exit 0 }

git pull --rebase --autostash origin main 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) {
  git rebase --abort 2>&1 | Out-Null
  Log "ABORT: could not pull from GitHub, will retry next run"
  exit 1
}

git -c core.longpaths=true add -- courses 2>&1 | Out-Null
$notes = @(git diff --cached --name-only -- courses)

$committed = $false
if ($notes.Count) {
  git commit -m "Add notes via folder auto-sync ($($notes.Count) file(s))" 2>&1 | Out-Null
  if ($LASTEXITCODE -ne 0) { Log "ABORT: commit failed"; exit 1 }
  $committed = $true
}

# Also retry an auto-sync commit whose push failed last time, but never push
# someone's own unfinished commits just because the timer fired.
$ahead = @(git log --format=%s origin/main..HEAD)
$own   = @($ahead | Where-Object { $_ -notmatch 'auto-sync' })
if (-not $committed -and (-not $ahead.Count -or $own.Count)) { Log "nothing new"; exit 0 }

git push origin main 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) { Log "WARN: push failed, will retry next run"; exit 1 }
Log "pushed: $($ahead -join '; ') $($notes -join ', ')"
