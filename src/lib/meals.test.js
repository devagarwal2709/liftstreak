import { guestMeals } from './mealData.js'
import { expect, it, vi } from 'vitest'
import { catalogueFood, mealTotals, micronutrients, portionGrams } from './meals.js'

it('scales each food by grams and keeps unknown separate from measured zero', () => {
  const food = catalogueFood({ name: 'Test', source: 'USDA', sourceId: '10', nutrients: [
    { code: '2048', amount: 100 }, { code: '1003', amount: 8 }, { code: '1004', amount: 0 },
  ] })
  const totals = mealTotals([{ food, grams: 150 }, { food: { values: { 1008: 80, 2048: 90 } }, grams: 50 }])
  expect(totals).toEqual([{ total: 190, missing: 0 }, { total: 12, missing: 1 }, { total: 0, missing: 2 }, { total: 0, missing: 1 }])
})

it('counts only reported micronutrients in their matching units', () => {
  const entries = [
    { food: { values: { 1087: 40, 1089: 0, 1110: 300, 1177: 150 } }, grams: 150 },
    { food: { values: { 1089: 0, 1114: 2 } }, grams: 50 },
  ]
  const totals = mealTotals(entries, micronutrients)
  const byName = Object.fromEntries(micronutrients.map((n, i) => [n.label, totals[i]]))
  expect(byName.Calcium).toEqual({ total: 60, missing: 1 })
  expect(byName.Iron).toEqual({ total: 0, missing: 0 })
  expect(byName['Vitamin D']).toEqual({ total: 1, missing: 1 })
  expect(byName.Folate).toEqual({ total: 0, missing: 2 })
})

it('uses the same weight for household measures and rejects invalid quantities', () => {
  expect(portionGrams('1.5', 120)).toBe(180)
  expect(portionGrams('0.01')).toBe(0.01)
  expect(portionGrams('10000')).toBe(10000)
  for (const quantity of ['', 0, -1, Infinity, 'abc', 10001]) expect(portionGrams(quantity)).toBeNull()
  expect(portionGrams(2, 0)).toBeNull()
  expect(portionGrams(2, 5001)).toBeNull()
})

it('skips invalid entries without losing measured zeros or valid alternative nutrient codes', () => {
  const totals = mealTotals([
    { food: { values: { 1008: -5, 2048: 90, 1004: 0 } }, grams: portionGrams(2, 60) },
    { food: { values: { 1008: 200 } }, grams: -10 },
    { food: {}, grams: 80 },
  ])
  expect(totals[0]).toEqual({ total: 108, missing: 2 })
  expect(totals[3]).toEqual({ total: 0, missing: 2 })
})

it('edits only the selected diary slot and restores a removed portion once', async () => {
  const store = new Map()
  vi.stubGlobal('localStorage', { getItem: key => store.get(key), setItem: (key, value) => store.set(key, value) })
  try {
    const date = '2026-12-20'
    const entry = { id: 'oats', food: { name: 'Oats', values: { 1008: 380 } }, grams: 100 }
    await guestMeals.addMealItems(date, 'Breakfast', [entry])
    await expect(guestMeals.updateMealItem(date, 'Lunch', entry.id, 75)).rejects.toThrow()
    await guestMeals.updateMealItem(date, 'Breakfast', entry.id, 75)
    const [edited] = (await guestMeals.diary(date)).entries
    expect(edited).toMatchObject({ ...entry, grams: 75 })
    await guestMeals.removeMealItem(date, 'Breakfast', entry.id)
    expect((await guestMeals.diary(date)).entries).toHaveLength(0)
    await guestMeals.addMealItems(date, 'Breakfast', [edited])
    await guestMeals.addMealItems(date, 'Breakfast', [edited])
    expect((await guestMeals.diary(date)).entries).toEqual([edited])
  } finally {
    vi.unstubAllGlobals()
  }
})
