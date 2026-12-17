export const groups = {
  Chest: ['chest'], Back: ['lats', 'traps'], Shoulders: ['shoulders'],
  Arms: ['biceps', 'triceps', 'forearms'], Core: ['abdominals'],
  Legs: ['quadriceps', 'hamstrings'], Glutes: ['glutes'], Calves: ['calves'],
}

// The flat muscle map uses the same artwork as the exercise guides (public/muscle-map.svg).
// Each muscle in the explorer is made of one or more regions in that file, on the front or the back of the body.
export const mapParts = {
  chest: [['front', 'chest']], shoulders: [['front', 'deltoids'], ['back', 'deltoids-back']],
  biceps: [['front', 'biceps']], triceps: [['back', 'triceps']],
  forearms: [['front', 'forearms-front'], ['back', 'forearms-back']],
  lats: [['back', 'lats']], traps: [['back', 'traps']],
  abdominals: [['front', 'abs'], ['front', 'obliques']], glutes: [['back', 'glutes']],
  quadriceps: [['front', 'quads']], hamstrings: [['back', 'hamstrings']],
  calves: [['front', 'calves-front'], ['back', 'calves-back']],
}
