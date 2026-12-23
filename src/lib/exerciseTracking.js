export const trackingLabels = {
  reps: 'Reps', weight: 'Reps + weight', time: 'Timer', distance: 'Time + distance',
}

const aliases = {
  Plank: ['forearm plank', 'front plank', 'elbow plank'], Side_Bridge: ['side plank'],
  Pushups: ['push-up', 'push up', 'push ups'], Pullups: ['pull-up', 'pull up', 'pull ups'],
  'Barbell_Bench_Press_-_Medium_Grip': ['bench press', 'flat bench'],
  Standing_Military_Press: ['ohp', 'overhead press', 'military press', 'strict press'],
  Barbell_Shoulder_Press: ['ohp', 'overhead press', 'barbell shoulder press'],
  Dumbbell_Shoulder_Press: ['db ohp', 'dumbbell overhead press'],
  Barbell_Squat: ['back squat', 'bb squat'], Bodyweight_Squat: ['air squat'],
  Romanian_Deadlift: ['rdl', 'romanian dead lift'],
  'One-Arm_Dumbbell_Row': ['db row', 'single arm row'],
  'Wide-Grip_Lat_Pulldown': ['lat pull down', 'lat pulldown'],
  Air_Bike: ['bicycle crunch'], Fan_Bike: ['assault bike', 'air bike machine'],
  Outdoor_Run: ['run', 'running', 'outdoor jog'], Outdoor_Walk: ['walk', 'walking'],
  Rowing_Stationary: ['rowing machine', 'row erg'], Bicycling_Stationary: ['exercise bike', 'stationary bike'],
  Rope_Jumping: ['jump rope', 'skipping'], Plank_Shoulder_Taps: ['shoulder taps', 'plank taps'],
  Dead_Hang: ['bar hang', 'passive hang'], Farmers_Walk: ['farmer carry', 'farmers carry'],
  Butt_Lift_Bridge: ['glute bridge'], Dead_Bug: ['deadbug'], Pool_Swim: ['swimming', 'lap swim'],
}

export function aliasMatches(query) {
  const key = query.toLowerCase().replace(/[^a-z0-9]/g, '')
  if (!key) return []
  return Object.keys(aliases).filter(slug => aliases[slug].some(name => name.replace(/[^a-z0-9]/g, '').includes(key)))
}

export function trackingMode(ex) {
  if (['Plank','Side_Bridge','Wall_Sit','Dead_Hang','Hollow_Body_Hold','Bear_Plank','High_Plank','Superman_Hold','One_Handed_Hang','Rope_Jumping','Stairmaster','Step_Mill'].includes(ex.slug)) return 'time'
  if (['Outdoor_Run','Outdoor_Walk','Pool_Swim','Fan_Bike','Farmers_Walk','Rickshaw_Carry','Sled_Push'].includes(ex.slug) || ex.category === 'cardio') return 'distance'
  if (ex.category === 'stretching' || ex.slug.startsWith('Isometric_')) return 'time'
  if (['none','body only'].includes(ex.equipment) || ['Pullups','Chin-Up','Pushups','Plank_Shoulder_Taps','Bird_Dog','Scapular_Push_Up','Knee_Push_Up'].includes(ex.slug)) return 'reps'
  return 'weight'
}

export function setText(set) {
  const parts = []
  if (set.reps != null) parts.push(set.reps + ' reps')
  if (set.weightKg != null) parts.push(set.weightKg + ' kg')
  if (set.seconds != null) parts.push(set.seconds + ' s')
  if (set.distanceKm != null) parts.push(set.distanceKm + ' km')
  return parts.join(' · ')
}

export const metricOptions = [
  { key: 'reps', label: 'Reps' },
  { key: 'weightKg', label: 'Weight' },
  { key: 'seconds', label: 'Timer (sec)' },
  { key: 'distanceKm', label: 'Distance (km)' },
]

export function deriveMode(metrics) {
  if (metrics.includes('distanceKm')) return 'distance'
  if (metrics.includes('seconds')) return 'time'
  if (metrics.includes('weightKg')) return 'weight'
  return 'reps'
}