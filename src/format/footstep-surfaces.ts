/** The footstep surfaces a step can sound: the audio scene's surface map and a timed harvest's kneeling step share them. */
const FOOTSTEP_SURFACES = [
  'rock',
  'planks',
  'metal',
  'grass',
  'gravel',
  'sand',
  'wetSand',
  'stone',
  'water',
  'litter',
  'mud',
  'wet',
] as const
type FootstepSurface = (typeof FOOTSTEP_SURFACES)[number]

export { FOOTSTEP_SURFACES, type FootstepSurface }
