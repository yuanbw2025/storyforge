import assert from 'node:assert/strict'
import test from 'node:test'
import { checkMapStudyMedia, reconcileMapStudyMedia, MAP_STUDY_MEDIA_CLASSIFICATION } from './project-map-study-media.mjs'

const root = process.cwd()

function inventory() {
  const { sources } = checkMapStudyMedia(root)
  return sources.map(source => ({
    path: 'examples/world-map-atlas/comparison/' + source.file,
    sha256: source.sha256,
    mediaReview: { classification: 'project-overlay-needs-localization' },
    occurrences: source.headings.map(heading => ({
      binding: 'requires-localized-asset', box: [...heading.box], textHash: heading.sourceHash,
      references: /** @type {[string, string][]} */ ([['domain:project-source', heading.key]]),
    })),
  }))
}

test('every original map and heading has five rendered editions with exact source evidence', () => {
  const indexed = inventory()
  const result = reconcileMapStudyMedia(root, indexed)
  assert.equal(result.sources, 4)
  assert.equal(result.editions, 5)
  assert.ok(indexed.every(file => file.mediaReview.classification === MAP_STUDY_MEDIA_CLASSIFICATION))
  assert.equal(indexed.flatMap(file => file.occurrences).filter(occurrence => occurrence.binding === 'bound-document-projection').length, 12)
})

test('a missing map, drifted caption box or additional occurrence leaves the entire set pending', () => {
  /** @type {Array<(rows: ReturnType<typeof inventory>) => void>} */
  const cases = [
    rows => { rows.pop() },
    rows => { rows[3].occurrences[1].box[0] += .01 },
    rows => { rows[3].occurrences.push({ ...rows[3].occurrences[0] }) },
  ]
  for (const mutate of cases) {
    const indexed = inventory()
    mutate(indexed)
    const original = structuredClone(indexed)
    assert.throws(() => reconcileMapStudyMedia(root, indexed), /I18N_MAP_STUDY_/)
    assert.deepEqual(indexed, original)
  }
})
