import { readFileSync } from 'node:fs'

const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8')
const colours = new Map([...css.matchAll(/--color-([\w-]+):\s*([^;]+);/g)].map(match => match.slice(1, 3)))

function luminance(name) {
  const value = colours.get(name)
  const alias = /^var\(--color-([\w-]+)\)$/.exec(value)
  if (alias) return luminance(alias[1])
  if (!/^#[\da-f]{6}$/i.test(value)) throw new Error('Invalid contrast token: ' + name)
  const [r, g, b] = value.slice(1).match(/../g).map(hex => {
    const channel = parseInt(hex, 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function check(foreground, background, minimum) {
  const a = luminance(foreground)
  const b = luminance(background)
  const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  console.log(foreground, 'on', background, ratio.toFixed(2))
  if (ratio < minimum) process.exitCode = 1
}

for (const background of ['bg', 'surface', 'surface-raised']) {
  for (const text of ['text', 'text-muted', 'accent']) check(text, background, 4.5)
}
check('accent-contrast', 'accent', 4.5)
for (const name of ['danger', 'success', 'info']) check(name, 'surface', 4.5)
for (const background of ['bg', 'surface', 'surface-raised']) {
  check('border-strong', background, 3)
  check('focus', background, 3)
}
