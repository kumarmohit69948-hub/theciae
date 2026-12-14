# theciae notes auto-sync
# Commits and pushes anything added under courses\, then rebuilds the course
# pages so each one lists the notes it now has, and commits those too.
# Scheduled via Windows Task Scheduler (task name: theciae-notes-sync).
$repo = Split-Path -Parent $PSScriptRoot   # never hardcode: the folder has moved before
$gen  = Join-Path $PSScriptRoot 'gen-seo-pages.ps1'
$log  = "$env:TEMP\theciae-sync.log"
function Log($m) { Add-Content -Path $log -Value "$(Get-Date -Format s)  $m" }

if (-not (Test-Path $repo)) { Log "ABORT: repo folder not found at '$repo'"; exit 1 }
Set-Location $repo

$branch = (git rev-parse --abbrev-ref HEAD 2>$null)
if ($branch -ne "main") { Log "skipped: repo is on branch '$branch', not main"; exit 0 }

git pull --rebase origin main 2>&1 | Out-Null
git add -- courses/ 2>&1 | Out-Null
$staged = git diff --cached --name-only -- courses/
if (-not $staged) { Log "nothing new"; exit 0 }

$n = ($staged | Measure-Object).Count

# Rebuild the course pages so the new notes actually appear on them. Without
# this the pages go stale and the notes stay invisible to search.
$pagesNote = ""
if (Test-Path $gen) {
  try {
    & $gen 2>&1 | Out-Null
    git add -- course/ syllabus.html sitemap.xml 2>&1 | Out-Null
    $pages = git diff --cached --name-only -- course/ syllabus.html sitemap.xml
    if ($pages) { $pagesNote = " + $(($pages | Measure-Object).Count) rebuilt page(s)" }
  } catch {
    Log "WARN: page generator failed, committing notes only - $($_.Exception.Message)"
  }
} else {
  Log "WARN: generator not found at '$gen', committing notes only"
}

git commit -m "Add notes via folder auto-sync ($n file(s))$pagesNote" 2>&1 | Out-Null
git push origin main 2>&1 | Out-Null
Log "pushed $n file(s)$pagesNote : $($staged -join ', ')"
