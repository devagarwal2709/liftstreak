import { readFile } from 'node:fs/promises'
import { planGuides } from '../src/data/planGuides.js'
import { exerciseAnatomy, regions } from '../src/data/exerciseAnatomy.js'

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8')
const catalogue = JSON.parse(await read('src/data/exercises.json'))
const pool = JSON.parse(await read('src/data/planExercises.json'))
const diagram = await read('public/muscle-map.svg')
for (const [slug, source] of Object.entries(planGuides)) {
  const entry = catalogue.find(item => item.slug === slug)
  const candidate = pool.find(item => item.slug === slug)
  const mapping = exerciseAnatomy[slug]
  if (!entry?.instructions?.length || !candidate?.pattern || candidate.equipment !== entry.equipment ||
      candidate.name !== entry.name || candidate.level !== entry.level ||
      JSON.stringify(candidate.primary) !== JSON.stringify(entry.primary) ||
      JSON.stringify(candidate.secondary) !== JSON.stringify(entry.secondary) ||
      new Set(mapping?.flat()).size !== mapping?.flat().length ||
      !mapping?.[0]?.length || new URL(source).protocol !== 'https:') {
    throw new Error('Incomplete plan guide for ' + slug)
  }
  for (const region of mapping.flat()) {
    if (!regions[region] || !diagram.includes('id="' + region + '"')) throw new Error('Missing anatomy region for ' + slug)
  }
}
console.log(Object.keys(planGuides).length + ' plan-ready movements checked out of ' + pool.length + ' candidates.')
