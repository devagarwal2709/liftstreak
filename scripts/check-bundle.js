import { readdir, readFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'

const directory = process.argv[2] || 'dist/assets'
const files = (await readdir(directory)).filter(file => /\.(js|css)$/.test(file))
if (!files.length) throw new Error('Build the frontend before checking its size')

// History and Body Progress load on demand and share MeasurementTrend.
// Keep all unknown chunks in the main budget so new files cannot slip through.
const budgets = { app: 180 * 1024, muscleExplorer: 6 * 1024, progress: 13 * 1024, coach: 5 * 1024, nutrition: 16 * 1024 }
const sizes = { app: 0, muscleExplorer: 0, progress: 0, coach: 0, nutrition: 0 }
for (const file of files) {
  const bucket = /^MuscleExplorer-.*\.js$/.test(file) ? 'muscleExplorer'
    : /^Nutrition-.*\.js$/.test(file) ? 'nutrition'
    : /^Coach-.*\.js$/.test(file) ? 'coach'
    : /^(History|BodyProgress|MeasurementTrend)-.*\.(js|css)$/.test(file) ? 'progress' : 'app'
  sizes[bucket] += gzipSync(await readFile(directory + '/' + file)).length
}
for (const bucket of Object.keys(budgets)) {
  console.log(bucket + ' compressed JS and CSS:', sizes[bucket], 'bytes (budget ' + budgets[bucket] + ')')
  if (sizes[bucket] > budgets[bucket]) process.exitCode = 1
}
