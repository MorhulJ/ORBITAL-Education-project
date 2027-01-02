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
$identity = @($results | Where-Object { $_.testName -eq 'Orbital.IntegrationTests.IdentityDatabaseTests.IdentityLifecycleAndOwnerMigration' })
if ($identity.Count -ne 1 -or $identity[0].outcome -ne 'Passed') {
    throw 'Expected a passing Identity migration, session lifecycle and restoration test.'
}
Write-Output 'Disposable PostgreSQL isolation and Identity lifecycle tests ran and passed.'
