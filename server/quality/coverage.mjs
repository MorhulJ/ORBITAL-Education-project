import { readdirSync, readFileSync } from 'node:fs'
import { basename } from 'node:path'
import assert from 'node:assert/strict'

// Check emitted compiler rule descriptors, not just declared NuGet references.
const required = new Set(['CA2016', 'S1764', 'MA0011', 'RCS1033'])
// A misspelled or retired rule in .editorconfig would otherwise silently do nothing.
for (const match of readFileSync('.editorconfig', 'utf8').matchAll(
  /^dotnet_diagnostic\.(\w+)\.severity = (?:warning|error)\s*$/gm,
)) {
  required.add(match[1])
}
const projects = ['src', 'tests'].flatMap((root) =>
  readdirSync(root, { recursive: true }).filter(
    (name) => name.endsWith('.csproj') && !/(^|[\\/])(bin|obj)[\\/]/.test(name),
  ),
)
assert.ok(projects.length > 0)
for (const project of projects) {
  const name = basename(project, '.csproj')
  const report = JSON.parse(
    readFileSync('.test-output/' + name + '.sarif', 'utf8').replace(/^\uFEFF/, ''),
  )
  const ids = new Set(report.runs.flatMap((r) => r.tool.driver.rules.map((rule) => rule.id)))
  for (const id of required) {
    assert.ok(ids.has(id), name + ' lacks analyzer descriptor ' + id)
  }
}
console.log('Verified SDK, Sonar, Meziantou and Roslynator in', projects.length, 'projects')
