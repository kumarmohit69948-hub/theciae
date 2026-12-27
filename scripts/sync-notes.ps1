# theciae notes auto-sync
# Commits anything added under courses\ and rebuilds the course pages so each one
# lists exactly the notes that exist now. The rebuild runs every time, because
# notes uploaded or deleted through the website arrive with the pull rather than
# as local files. Commits and pushes only when something actually changed.
# Scheduled via Windows Task Scheduler (task name: theciae-notes-sync).
$repo = Split-Path -Parent $PSScriptRoot   # never hardcode: the folder has moved before
$gen  = Join-Path $PSScriptRoot 'gen-seo-pages.ps1'
$log  = "$env:TEMP\theciae-sync.log"
$built = 'course', 'syllabus.html', 'sitemap.xml'
function Log($m) { Add-Content -Path $log -Value "$(Get-Date -Format s)  $m" }

if (-not (Test-Path $repo)) { Log "ABORT: repo folder not found at '$repo'"; exit 1 }
Set-Location $repo

$branch = (git rev-parse --abbrev-ref HEAD 2>$null)
if ($branch -ne "main") { Log "skipped: repo is on branch '$branch', not main"; exit 0 }

# Never rebuild from an out-of-date copy: that would undo newer pages.
git pull --rebase --autostash origin main 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) {
  git rebase --abort 2>&1 | Out-Null
  Log "ABORT: could not pull from GitHub, will retry next run"
  exit 1
}

git add -- courses 2>&1 | Out-Null
$notes = @(git diff --cached --name-only -- courses)

$pages = @()
if (Test-Path $gen) {
  try {
    & $gen 2>&1 | Out-Null
    git add -- $built 2>&1 | Out-Null
    $pages = @(git diff --cached --name-only -- $built)
  } catch {
    # The generator empties course\ first, so put the last good pages back.
    git checkout HEAD -- $built 2>&1 | Out-Null
    Log "WARN: page generator failed, pages left as they were - $($_.Exception.Message)"
  }
} else {
  Log "WARN: generator not found at '$gen', pages not rebuilt"
}

$committed = $false
if ($notes.Count -or $pages.Count) {
  $what = if ($notes.Count -and $pages.Count) { "Add notes via folder auto-sync ($($notes.Count) file(s)) + $($pages.Count) rebuilt page(s)" }
          elseif ($notes.Count) { "Add notes via folder auto-sync ($($notes.Count) file(s))" }
          else { "Rebuild course pages via auto-sync ($($pages.Count) page(s))" }
  git commit -m $what 2>&1 | Out-Null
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
