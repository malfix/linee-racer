import { crowned, type LineRule, type Recipe } from './fromModel';

/** Mini Cooper S, from the model by kowalski_30 */
export const MINI: Recipe = {
  id: 'mini-cooper-s',
  credit: {
    title: 'Mini Cooper S', author: 'kowalski_30',
    source: 'https://sketchfab.com/3d-models/mini-cooper-s-f4eaecb588254bfabf295fedfdf01775',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  discard: /^(Metalness|Tire|wheelDisk|Seat.*|Dash.*|steering.*|pedal|Kpp.*|WindowUpp?|Chrome|DoorPanels|Floor|MirrorBody|Mirror|wipers.*|BodyObves|ObvesChrome|BackdoorHandle)$/,
  widthOf: /^(Body|Roof)$/,
  tyres: /^Tire$/,
  shells: [
    { of: /^BumperFr$/, tone: 'chrome', triangles: 104 },
    { of: /^BumperR$/, tone: 'chrome', triangles: 104 },
  ],
  areas: [{ of: /^Roof$/, view: 'top', tone: 'second' }],
  // the roof rounder by 2 cm: its outline broke into dashes
  shape: crowned({ from: 1.25, side: 0.52, at: -0.31, half: 0.79 }, { down: 0.02 }),
  bodyTriangles: 552,
  wheel: { rim: 0.6, spokes: 0, grooves: 0 },
  lines: [
    // glass
    { kind: 'outline', view: 'front', of: /^GlassF$/, rank: 1, tone: 'glass' },
    { kind: 'outline', view: 'side', of: /^GlassS$/, rank: 1, tone: 'glass' },
    { kind: 'outline', view: 'side', of: /^GlassRS$/, rank: 1, tone: 'glass' },
    { kind: 'outline', view: 'rear', of: /^GlassRR$/, rank: 1, tone: 'glass' },
    // the roof, a panel of its own colour above the gutter
    { kind: 'outline', view: 'top', of: /^Roof$/, rank: 1, tone: 'second', tol: 0.004 },
    // arches and sill, one line from bumper to bumper
    { kind: 'trace', view: 'side', through: [[1.37, 0.3], [1.014, 0.556], [0.72, 0.3], [0.62, 0.27], [0, 0.275], [-0.68, 0.29], [-1.014, 0.556], [-1.31, 0.3]], rank: 1, rim: true },
    // the two welded seams that make it a Mini: down each pillar and outwards to the wheel
    { kind: 'trace', view: 'side', through: [[0.364, 1.202], [0.528, 0.948], [0.618, 0.818], [0.838, 0.504]], rank: 1 },
    { kind: 'trace', view: 'side', through: [[-0.912, 1.208], [-1.072, 0.908], [-1.142, 0.788], [-1.272, 0.598], [-1.352, 0.358]], rank: 1 },
    // grille, lamp rings, indicators
    { kind: 'outline', view: 'front', of: /^(Grid|GridBack)$/, rank: 1, tone: 'chrome', grow: 0.02 },
    { kind: 'outline', view: 'front', of: /^Headlight(Edging)?$/, rank: 1, tone: 'chrome' },
    { kind: 'outline', view: 'front', of: /^signal(Chrome)?$/i, rank: 2, tone: 'chrome' },
    ...([[0.554, 0.36], [0.52, 0.378], [0.486, 0.395], [0.452, 0.41], [0.42, 0.42]] as const).map(([y, x]): LineRule =>
      ({ kind: 'laid', view: 'front', through: [[0, y], [x * 0.5, y], [x * 0.8, y], [x, y]], rank: 2, tone: 'chrome' })),
    // door, bonnet, boot
    { kind: 'trace', view: 'side', through: [[0.62, 0.8], [0.628, 0.54], [0.622, 0.34], [0.585, 0.285], [-0.25, 0.285], [-0.29, 0.37], [-0.295, 0.72], [-0.272, 0.85], [-0.27, 1.16]], rank: 2 },
    { kind: 'trace', view: 'top', through: [[0, 0.838], [0.416, 0.778], [0.452, 0.8], [0.432, 0.964], [0.372, 1.404]], rank: 2 },
    { kind: 'trace', view: 'front', through: [[0.364, 0.748], [0.354, 0.6]], rank: 2 },
    { kind: 'trace', view: 'rear', through: [[0, 0.834], [0.386, 0.808], [0.446, 0.758], [0.466, 0.498], [0.426, 0.408], [0.35, 0.384], [0, 0.384]], rank: 2 },
    { kind: 'trace', view: 'rear', through: [[0, 0.602], [0.286, 0.598], [0.3, 0.468], [0, 0.468]], rank: 2, smooth: 6 },
    // small things
    // (the rear lamps draw their own edge, in red: their bright rims, drawn round them, took the red away)
    { kind: 'outline', view: 'side', of: /^DoorHandle$/, rank: 3, tone: 'chrome' },
    ...[0.703, 0.371].map((y): LineRule => ({ kind: 'laid', view: 'side', through: [[0.49, y + 0.011], [0.68, y + 0.011], [0.68, y - 0.011], [0.49, y - 0.011], [0.49, y + 0.011]], rank: 3 })),
  ],
  lamps: { head: /^Headlight$/, tail: /^(povorotnikR|StopLight)$/, reverse: null },
};
