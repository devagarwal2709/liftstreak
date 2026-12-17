import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { groups, mapParts } from './explorerRegions.js'

const svg = readFileSync(new URL('../../public/muscle-map.svg', import.meta.url), 'utf8')
const ids = new Set(Array.from(svg.matchAll(/\sid=["']([^"']+)["']/g), match => match[1]))

it('keeps the explorer group list and map in sync', () => {
  expect(Object.values(groups).flat().sort()).toEqual(Object.keys(mapParts).sort())
})

it.each(Object.keys(mapParts))('maps %s to existing SVG regions', muscle => {
  expect(mapParts[muscle].length).toBeGreaterThan(0)
  for (const [side, id] of mapParts[muscle]) {
    expect(['front', 'back']).toContain(side)
    expect(ids.has(id), id).toBe(true)
  }
})
