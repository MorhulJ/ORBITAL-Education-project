$ErrorActionPreference = 'Stop'
# Read the actual xUnit results. A skipped readiness test still gives dotnet test exit 0.
$results = foreach ($file in Get-ChildItem -LiteralPath "$PSScriptRoot/../tests/Orbital.IntegrationTests/TestResults" -Filter 'quality.trx') {
    [xml]$report = Get-Content -LiteralPath $file.FullName -Raw
    $report.TestRun.Results.UnitTestResult
}
$probe = @($results | Where-Object { $_.testName -eq 'Orbital.IntegrationTests.PostgresTests.ModuleIsolationSurvivesLogicalRestore' })
if ($probe.Count -ne 1 -or $probe[0].outcome -ne 'Passed') {
    throw 'Expected exactly one passing disposable PostgreSQL isolation and restore test.'
}
Write-Output 'Disposable PostgreSQL test ran and passed.'
