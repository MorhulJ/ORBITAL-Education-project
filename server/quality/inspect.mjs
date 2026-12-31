import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

// SARIF 2.1.0: result.level overrides the reporting descriptor. Default is warning.
export function inspectReport(report) {
  if (report?.version !== '2.1.0' || !Array.isArray(report.runs) || !report.runs.length)
    throw Error('Missing SARIF 2.1.0 runs')
  const counts = { error: 0, warning: 0, note: 0, none: 0 }
  const blocking = []
  for (const run of report.runs) {
    const driver = run.tool?.driver
    if (driver?.name !== 'InspectCode' || !Array.isArray(run.results))
      throw Error('Expected InspectCode results')
    if (
      !Array.isArray(run.invocations) ||
      !run.invocations.length ||
      run.invocations.some(
        (i) =>
          i.executionSuccessful !== true ||
          i.toolExecutionNotifications?.some((n) => n.level === 'error'),
      )
    )
      throw Error('Inspection did not finish successfully')
    for (const result of run.results) {
      const rule = driver.rules?.find((r) => r.id === result.ruleId) ?? driver.rules?.[result.ruleIndex]
      const id = result.ruleId ?? rule?.id
      const level = result.level ?? rule?.defaultConfiguration?.level ?? 'warning'
      if (!id || !Object.hasOwn(counts, level)) throw Error('Invalid InspectCode result or severity')
      counts[level]++
      if (level === 'error' || level === 'warning') {
        const loc = result.locations?.[0]?.physicalLocation
        blocking.push(
          [level, id, loc?.artifactLocation?.uri, loc?.region?.startLine, result.message?.text].join(
            ' ',
          ),
        )
      }
    }
  }
  return { counts, blocking }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const raw = readFileSync(process.argv[2], 'utf8').replace(/^\uFEFF/, '')
  const { counts, blocking } = inspectReport(JSON.parse(raw))
  console.log('InspectCode', counts)
  for (const message of blocking) console.error(message)
  if (blocking.length) process.exitCode = 1
}
