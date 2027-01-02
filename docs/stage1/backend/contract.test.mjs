// Offline checks of the proposal only. No HTTP, user state or production dependencies.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'

const read = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'))
const api = read('openapi.json')
const fixtures = read('fixtures.json')
const resolve = (ref) =>
  ref
    .split('/')
    .slice(1)
    .reduce((node, k) => node[k], api)
const deref = (s) => (s.$ref ? resolve(s.$ref) : s)
const operations = new Map()
for (const [route, verbs] of Object.entries(api.paths)) {
  for (const [verb, op] of Object.entries(verbs)) {
    assert.ok(!operations.has(op.operationId))
    operations.set(op.operationId, { ...op, route, verb })
  }
}

// Only the schema keywords used here. A standards validator remains a separate review.
function matches(value, schema) {
  const s = deref(schema)
  if (s.oneOf) return s.oneOf.filter((branch) => matches(value, branch)).length === 1
  if (s.enum && !s.enum.includes(value)) return false
  if (value === null) return s.type === 'null' || (Array.isArray(s.type) && s.type.includes('null'))
  const type = Array.isArray(s.type) ? s.type[0] : s.type
  if (type === 'object') {
    if (typeof value !== 'object' || Array.isArray(value)) return false
    if (s.required.some((k) => !Object.hasOwn(value, k))) return false
    return Object.entries(value).every(([k, v]) => {
      const prop = Object.hasOwn(s.properties, k) ? s.properties[k] : s.additionalProperties
      return prop && matches(v, prop)
    })
  }
  if (type === 'array')
    return (
      Array.isArray(value) &&
      value.length >= (s.minItems ?? 0) &&
      value.length <= s.maxItems &&
      (!s.uniqueItems || new Set(value).size === value.length) &&
      value.every((v) => matches(v, s.items))
    )
  if (type === 'integer' || type === 'number')
    return (
      Number.isFinite(value) &&
      (type !== 'integer' || Number.isInteger(value)) &&
      value >= s.minimum &&
      value <= s.maximum
    )
  if (type === 'boolean') return typeof value === 'boolean'
  if (type !== 'string' || typeof value !== 'string') return false
  if (s.format === 'date-time' && (!value.endsWith('Z') || !Number.isFinite(Date.parse(value))))
    return false
  if (s.format === 'uuid' && !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value)) return false
  return (
    value.length >= (s.minLength ?? 0) &&
    value.length <= (s.maxLength ?? Infinity) &&
    (!s.pattern || new RegExp(s.pattern).test(value))
  )
}

test('draft stays separate, references resolve and protected operations are explicit', () => {
  assert.match(api.info.version, /draft/)
  assert.ok(!api.paths['/api/health'])
  JSON.stringify(api, (k, v) => {
    if (k === '$ref') assert.ok(resolve(v), v)
    return v
  })
  for (const op of operations.values()) {
    assert.ok(op.route.startsWith('/api/'))
    assert.ok(op['x-access'])
    const keys = op.parameters
      .map(deref)
      .filter((p) => p.in === 'path')
      .map((p) => p.name)
    assert.deepEqual(
      keys,
      Array.from(op.route.matchAll(/{(\w+)}/g), (m) => m[1]),
    )
    if (op.verb !== 'get') {
      assert.ok(op.parameters.map(deref).some((p) => p.name === 'X-CSRF-TOKEN' && p.required))
      assert.ok(op.responses[403])
    }
    if (op['x-access'] === 'paired') {
      assert.deepEqual(op.security, [{ pairing: [] }])
      assert.equal(api.components.securitySchemes.pairing.in, 'cookie')
      assert.ok(op.responses[401])
    } else if (['public', 'anonymous'].includes(op['x-access'])) {
      assert.deepEqual(op.security, [])
    } else {
      assert.ok(op.security.length)
      assert.ok(op.security.every((rule) => Object.hasOwn(rule, 'session')))
      assert.ok(op.responses[401])
    }
  }
})

test('synthetic interactions match route, status, parameters and DTOs', () => {
  for (const [name, sample] of Object.entries(fixtures)) {
    const op = operations.get(sample.operation)
    assert.ok(op, name)
    for (const p of op.parameters.map(deref).filter((p) => p.in === 'path'))
      assert.ok(matches(sample.path?.[p.name], p.schema), name + ' path ' + p.name)
    for (const header of op.parameters.map(deref).filter((p) => p.name === 'If-Match'))
      assert.ok(matches(sample.requestHeaders?.[header.name], header.schema), name + ' precondition')
    if (op.requestBody)
      assert.ok(
        matches(sample.request, op.requestBody.content['application/json'].schema),
        name + ' request',
      )
    else assert.equal(sample.request, undefined, name)
    const result = deref(op.responses[sample.status])
    assert.ok(result, name)
    if (!result.content) assert.equal(sample.body, undefined)
    else {
      const media = sample.status >= 400 ? 'application/problem+json' : 'application/json'
      assert.ok(matches(sample.body, result.content[media].schema), name + ' response')
    }
    if (sample.status >= 400) {
      assert.equal(sample.status, sample.body.status)
      assert.equal(sample.body.type, 'urn:orbital:problem:' + sample.body.code)
      assert.ok(result['x-codes'].includes(sample.body.code))
    }
    for (const [header, definition] of Object.entries(result.headers ?? {})) {
      const raw = sample.headers?.[header]
      assert.equal(typeof raw, 'string', name + ' missing wire header ' + header)
      // HTTP headers are text even when OpenAPI describes a decimal number of seconds.
      const numeric = definition.schema.type === 'integer'
      if (numeric) assert.match(raw, /^\d+$/)
      assert.ok(
        matches(numeric ? Number(raw) : raw, definition.schema),
        name + ' response header ' + header,
      )
    }
    if (sample.status === 201) assert.match(sample.headers.Location, /^\/api\//)
    if (sample.status === 429)
      assert.equal(Number(sample.headers['Retry-After']), sample.body.retryAfterSeconds)
  }
})

test('fixture journey pins a publication, links owners and replays the same submission', () => {
  const f = fixtures
  assert.equal(f.catalog.body.items.length, 3)
  for (const item of f.catalog.body.items) {
    const v = f[item.lessonId].body
    assert.equal(v.versionId, item.versionId)
    assert.equal(v.lesson.version, 1)
    for (const step of v.lesson.steps) assert.ok(step.text.uk && step.text.en)
  }
  const a = f.assign.body
  assert.equal(a.classroomId, f.join.body.classroomId)
  assert.equal(a.classroomId, f.createClass.body.id)
  assert.equal(a.versionId, f.lesson1.body.versionId)
  assert.equal(a.lessonId, f.lesson1.body.lessonId)
  assert.equal(f.start.request.assignmentId, a.id)
  assert.equal(f.list.body.items[0].activeAttemptId, null)
  assert.equal(f.resumeList.body.items[0].activeAttemptId, f.readAttempt.path.id)
  assert.equal(f.afterSubmit.body.items[0].activeAttemptId, null)
  assert.deepEqual(f.afterSubmit.body.items[0].bestResult, f.submit.body)
  assert.ok(!matches(f.afterSubmit.body.items[0], api.components.schemas.Assignment))
  assert.equal(f.start.body.versionId, a.versionId)
  for (const event of [f.hint, f.observation, f.answer, f.submit])
    assert.equal(event.path.id, f.start.request.attemptId)
  assert.equal(
    f.answer.request.stepId,
    f.lesson1.body.lesson.steps.find((s) => s.type === 'question').id,
  )
  assert.equal(f.submit.body.attemptId, f.start.body.id)
  assert.deepEqual(f.replay, f.submit)
  assert.deepEqual(f.myResults.body.items[0], f.submit.body)
  assert.equal(f.gradebook.body.items[0].studentId, f.join.body.id)
  assert.equal(f.gradebook.body.items[0].result.attemptId, f.submit.body.attemptId)
  assert.notEqual(f.foreignClass.path.id, a.classroomId)
})

test('unsafe writes and private grading fields are rejected, even in nested public content', () => {
  const body = (id) => operations.get(id).requestBody.content['application/json'].schema
  for (const field of ['score', 'isCorrect', 'studentId', 'expected', 'role'])
    assert.ok(!matches({ ...fixtures.answer.request, [field]: 1 }, body('answer')))
  for (const code of ['01OIAB', 'abc123', 'AB23C', 'AB23CD4'])
    assert.ok(!matches({ ...fixtures.join.request, code }, body('join')))
  assert.ok(!matches({ ...fixtures.hint.request, ordinal: 4 }, body('openHint')))
  const leaked = structuredClone(fixtures.lesson1.body)
  leaked.lesson.steps[1].goal.body = 'hidden'
  assert.ok(!matches(leaked, api.components.schemas.Publication))
  assert.doesNotMatch(
    JSON.stringify(fixtures),
    /"(?:correct|solution|answerKey|expected|tolerance|password|token|cookie|secret|isCorrect)"\s*:/i,
  )
})

test('mock recovery, preconditions and lost-response cases describe consistent state', () => {
  const f = fixtures
  assert.equal(f.requestRecovery.body.requestId, f.pairings.body.items[0].requestId)
  assert.equal(f.approve.path.requestId, f.resume.path.requestId)
  assert.equal(f.resume.path.requestId, f.requestRecovery.body.requestId)
  assert.deepEqual(f.resume.body, f.join.body)
  assert.notEqual(f.stale.requestHeaders['If-Match'], f.classDetail.headers.ETag)
  assert.equal(f.deleteClass.requestHeaders['If-Match'], f.classDetail.headers.ETag)
  assert.deepEqual(
    [f.hint, f.observation, f.answer].map((e) => e.request.sequence),
    [1, 2, 3],
  )
  assert.equal(f.submit.request.expectedSequence, f.readAttempt.body.nextSequence)
  assert.equal(f.submit.request.operationId, f.changedReplay.request.operationId)
  assert.notEqual(f.submit.request.expectedSequence, f.changedReplay.request.expectedSequence)
  assert.equal(f.repeatAnswer.request.stepId, f.answer.request.stepId)
  assert.notEqual(f.repeatAnswer.request.answerId, f.answer.request.answerId)
  assert.ok(Date.parse(f.submit.body.submittedAt) > Date.parse(f.assign.body.dueAt))
  assert.equal(f.submit.body.late, true)
  const covered = new Set(Object.values(f).map((s) => s.status))
  for (const status of [400, 401, 403, 404, 409, 412, 429, 500]) assert.ok(covered.has(status))
})
