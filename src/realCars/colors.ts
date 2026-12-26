/**
 * Line colour of each car: its best-known paint or livery, brightened so it
 * still reads as a glowing line on black (dark paints become their light
 * tint; black and white cars stay white). ASSETTO → COLORE AUTO: BIANCO
 * draws every car white, as before.
 */
export const CAR_COLORS: Record<string, number> = {
  // formula and racing
  'ferrari-f2004': 0xff3b30, // rosso corsa
  'ferrari-f1-75': 0xff3b30,
  'mclaren-mp4-4': 0xff5a4a, // Marlboro red and white
  'lotus-79': 0xe8c35a, // JPS black and gold: the gold
  'audi-s1-e2': 0xf2f2f2, // white with stripes
  'lancia-delta-evo': 0x7fb3ff, // Martini blue
  'porsche-917k': 0x7fd0ff, // Gulf blue
  'ford-gt40-mk2': 0x6f9bff, // blue
  'mercedes-clk-gtr': 0xd9dde3, // silver arrow
  'peugeot-905-evo1bis': 0x9ab4ff, // dark blue
  'porsche-956': 0xf2f2f2, // Rothmans white
  // supercars and hypercars
  'ferrari-f40': 0xff3b30,
  'ferrari-testarossa': 0xff3b30,
  'mclaren-f1': 0xff9a3c, // papaya
  'bugatti-veyron-ss': 0xff9d3a, // orange and black
  'koenigsegg-agera-rs': 0x8fd3ff,
  'porsche-918': 0xd9dde3, // liquid metal silver
  'ferrari-laferrari': 0xff3b30,
  'lamborghini-aventador-svj': 0xb6ff4a, // verde
  'mercedes-amg-one': 0xd9dde3,
  'pagani-zonda-cinque': 0xff6a5a,
  'rimac-nevera': 0x7fb3ff,
  // road sports cars and GT
  'porsche-911-gt3-rs': 0xb6ff4a, // lizard green
  'nissan-skyline-r34': 0x6fa8ff, // Bayside blue
  'toyota-supra-mk4': 0xff9a3c, // orange
  'mazda-rx7-fd': 0xff5a4a,
  'honda-nsx': 0xff5a4a, // Formula red
  'ferrari-348-tb': 0xff3b30,
  'bmw-m3-e30': 0xf2f2f2, // alpine white
  'ferrari-550-maranello': 0xff3b30, // rosso corsa
  'dodge-viper-gts': 0x7fa0ff, // blue with white stripes
  'corvette-c8-z06': 0xffd23f, // accelerate yellow
  'lotus-elise-s1': 0xffd23f,
  'alpine-a110': 0x6f9bff, // Alpine blue
  // muscle cars and Americans
  'shelby-gt500-1967': 0xd9dde3,
  'dodge-challenger-redeye': 0xc58bff, // plum crazy
  'camaro-zl1-1le': 0xffd23f,
  'mustang-boss-302': 0xff9a3c, // grabber orange
  'shelby-cobra-427': 0x7fa0ff, // Guardsman blue
  // rally and off-road
  'lancia-stratos': 0x7fd36a, // Alitalia green-white-red: the green
  'subaru-impreza-22b': 0x6f9bff, // WRC blue
  'mitsubishi-evo6-tme': 0xff5a4a,
  'land-rover-defender-90': 0x54b4c8, // petrol blue, lightened, under a white roof
  'mercedes-g63-6x6': 0xe6c98a, // desert sand
  'porsche-959-dakar': 0xf2f2f2,
  // classics and oddballs
  'jaguar-e-type': 0x7fd36a, // British racing green, lightened
  'ferrari-250-gto': 0xff3b30,
  'mercedes-300sl': 0xd9dde3,
  'lamborghini-miura-sv': 0xff9a3c,
  'detomaso-pantera': 0xffd23f,
  'bmw-m1-procar': 0xf2f2f2,
  'renault-5-turbo-2': 0x6f9bff,
  'mini-cooper-s': 0xff5a4a, // red with a white roof
  'vw-golf-gti-mk1': 0xff5a4a,
  'tesla-model-s-plaid': 0xf2f2f2,
};
