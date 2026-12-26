/** English texts of the cars (src/realCars/data.ts), by car id. */
export const CARS_EN: Record<string, { trait: string; description: string; notes?: string }> = {
  'ferrari-f2004': {
    trait: 'Balance and aerodynamics',
    description: 'The most successful Formula 1 car of its era: a 19,000 rpm V10, 605 kg with the driver and loads of downforce. In fast corners it is on another planet; under braking too.',
    notes: 'Race power (865 hp at 18,300 rpm); 900-940 hp in qualifying. Cd·A and downforce (ClA 3.6): estimated for a medium setup. The published trend for the whole grid would give about 4.7 at the end of 2004, but no source gives downforce and drag together: the cautious estimate stays, and the gap to the F1-75 may be too large. Torque: estimated.',
  },
  'ferrari-f1-75': {
    trait: 'Ground effect and hybrid power',
    description: 'The Ferrari of the return to ground effect: four wins and twelve poles in 2022. Around 1,000 PS from a turbo V6 and an electric motor, an enormous amount of downforce, but 798 kg to move through the slow corners.',
    notes: 'Minimum weight of the 2022 rules, with the driver and without fuel. Power (V6 plus 120 electric kW, always available), torque, shift speed, aerodynamics, length, height, wheelbase, ratios and 0-100: estimated. Top speed: measured at the 2022 Canadian Grand Prix; DRS is not simulated.',
  },
  'mclaren-mp4-4': {
    trait: 'Efficiency and agility',
    description: 'Won 15 races out of 16 with Senna and Prost. Honda turbo V6 limited to 2.5 bar: lag low down, a violent push above 9,000 rpm. Very low, manual H-pattern gearbox.',
    notes: 'Torque and aerodynamics: estimated.',
  },
  'lotus-79': {
    trait: 'Ground effect',
    description: 'The first winning ground-effect F1: the sidepods are upside-down wings sealed by skirts. Cosworth DFV, little power but huge downforce for 1978.',
    notes: '1978 tyres: less grip than modern slicks (estimated). Aerodynamics: estimated.',
  },
  'audi-s1-e2': {
    trait: 'All-wheel drive and acceleration',
    description: 'Group B: turbo five-cylinder, four-wheel drive and a very short wheelbase. The long, heavy nose makes it understeer; the traction out of corners is stunning.',
    notes: '600 PS: 1986 evolution (homologated at 476 PS). Torque: estimated. Short rally gearing.',
  },
  'lancia-delta-evo': {
    trait: 'Agility and all-wheel drive',
    description: 'The road version of the Delta, six times world rally champion. All-wheel drive with a rear Torsen, compact and precise: little power, but it never loses traction.',
  },
  'porsche-917k': {
    trait: 'Speed and stability',
    description: 'Le Mans winner: flat-twelve, 800 kg, short tail with fins. Very fast on the straight, on 1970 tyres: it must be driven gently.',
    notes: 'Downforce (236 kg at 322 km/h) and drag as published for the 1971 917K. 0-100: estimated.',
  },
  'ford-gt40-mk2': {
    trait: 'Power and endurance',
    description: 'The 7-litre that beat Ferrari at Le Mans. Huge torque, four-speed gearbox, a body that lifts a little at high speed: stable only if you respect it.',
    notes: 'Lift (80 kg) and drag (423 kg) as published for the 1966 Mk II at 322 km/h: the claimed 330 does not fit this drag. Tyre grip: estimated.',
  },
  'mercedes-clk-gtr': {
    trait: 'Racing aerodynamics',
    description: 'FIA championship GT1 with a mid-mounted 6-litre V12 and a big wing. Heavy for a prototype, but downforce glues it down in fast corners.',
    notes: 'Aerodynamics: estimated. The rules banned ABS and traction control.',
  },
  'peugeot-905-evo1bis': {
    trait: 'Aerodynamic efficiency',
    description: 'Group C with a 3.5-litre V10 derived from F1, double rear wing and a wing above the nose. Won Le Mans 1992: another F1 with covered wheels.',
    notes: 'Torque: estimated. Downforce and drag: estimated by analogy with the Group C rivals in Le Mans trim, no figure was published for the 905.',
  },
  'porsche-956': {
    trait: 'Ground effect and cornering speed',
    description: 'The first ground-effect Porsche prototype: twin-turbo flat-six, aluminium chassis. Dominated Le Mans for years; the boost arrives all at once.',
    notes: 'Aerodynamics: estimated for the Le Mans version (1,050 kg of downforce at 322 km/h).',
  },
  'ferrari-f40': {
    trait: 'Lightness and turbo',
    description: 'The last Ferrari approved by Enzo: twin-turbo V8, kevlar, no aids. The boost kicks in hard above 4,000 rpm and the rear feels it.',
    notes: '1,100 kg dry: 1,250 kg ready to drive in the simulation.',
  },
  'ferrari-testarossa': {
    trait: 'Torque and top speed',
    description: 'The strakes along the sides feed air to the radiators ahead of the rear wheels: that is why it is almost two metres wide. A flat-twelve behind the cabin, torque everywhere and a lot of weight high over the rear axle: in corners it asks for calm.',
    notes: '1984 European version, Michelin TRX tyres; the drawing has the two low mirrors of later cars, not the single high one. 1,506 kg dry: 1,700 kg ready to drive in the simulation. Maximum revs, frontal area, front overhang and centre of gravity height: estimated.',
  },
  'mclaren-f1': {
    trait: 'Power-to-weight ratio',
    description: 'Central driving seat, naturally aspirated BMW V12, carbon chassis. No electronic aids and no wing: top speed limited only by the rev limiter.',
    notes: '1,140 kg dry: 1,260 kg ready to drive in the simulation.',
  },
  'bugatti-veyron-ss': {
    trait: 'Top speed',
    description: 'Quad-turbo W16 with 1,200 PS and all-wheel drive: the fastest of its time, 431 km/h. Almost two tonnes: in tight corners you feel the weight.',
    notes: 'Aerodynamics in top-speed configuration.',
  },
  'koenigsegg-agera-rs': {
    trait: 'Acceleration and speed',
    description: 'Production car speed record in 2017: 447 km/h average, with the optional 1 MW engine. Twin-turbo V8, rear-wheel drive, carbon everywhere: an enormous amount of power on just two wheels.',
    notes: '1,295 kg dry, 1,395 kg ready to drive. Claimed downforce 485 kg at 250 km/h. The 447 km/h belong to the car with the 1,360 PS engine, not to this one with 1,176; the 0-100 is claimed with 960 hp.',
  },
  'porsche-918': {
    trait: 'Hybrid and all-wheel drive',
    description: 'A racing V8 plus two electric motors: the electric torque comes at once, the electric front axle makes it all-wheel drive. Heavy but very precise.',
    notes: 'Torque 917-1,280 Nm depending on the gear: 917 Nm in the simulation, the value in first. Torque peak rpm: estimated.',
  },
  'ferrari-laferrari': {
    trait: 'Hybrid power',
    description: 'Naturally aspirated V12 revving to 9,250 rpm with F1 HY-KERS. Rear-wheel drive and active aerodynamics: almost a thousand horsepower to meter out with your right foot.',
    notes: '1,255 kg dry: 1,480 kg in the simulation. Active downforce: estimated.',
  },
  'lamborghini-aventador-svj': {
    trait: 'Active aerodynamics',
    description: 'Naturally aspirated V12 revving to 8,700 rpm, all-wheel drive, ALA active aerodynamics. Nürburgring record in 2018: big, wide and planted.',
    notes: '1,525 kg dry: 1,700 kg in the simulation.',
  },
  'mercedes-amg-one': {
    trait: 'F1-derived technology',
    description: 'The F1 hybrid turbo V6 in a road-legal car: 11,000 rpm, four electric motors, electric front axle. Prototype-level downforce.',
    notes: 'Combined torque and downforce: estimated.',
  },
  'pagani-zonda-cinque': {
    trait: 'Aerodynamics and lightness',
    description: 'Five made: 7.3-litre AMG V12, carbo-titanium, roof scoop and a big wing. Torque everywhere, behaves like a race car.',
    notes: 'Claimed downforce 750 kg at 300 km/h.',
  },
  'rimac-nevera': {
    trait: 'Electric acceleration',
    description: 'Four electric motors, one per wheel, 1,914 PS and 2,360 Nm. Instant thrust and torque vectoring; the batteries make it the heaviest of its class.',
    notes: 'No differential: every wheel has its own motor, but torque vectoring is not simulated. Front motors about 2 × 220 kW of 1,408 kW: a third of the thrust at the front. 0-100 km/h 1.97 s (1.85 s is the 0-60 mph time).',
  },
  'porsche-911-gt3-rs': {
    trait: 'Cornering precision',
    description: 'A 9,000 rpm naturally aspirated flat-six behind the rear wheels and a wing higher than the roof: 860 kg of downforce at 285 km/h. Superb traction, light nose.',
  },
  'nissan-skyline-r34': {
    trait: 'All-wheel drive and turbo',
    description: 'Twin-turbo RB26 and ATTESA all-wheel drive that sends torque to the front only when needed: it is rear-driven at heart. Rated at 280 PS by a makers’ agreement, really about 330.',
    notes: 'Without the Japanese 180 km/h limiter.',
  },
  'toyota-supra-mk4': {
    trait: '2JZ engine and tuning potential',
    description: 'The sequential twin-turbo 2JZ, practically indestructible. A rear-wheel-drive grand tourer: stable, plenty of torque, a bit heavy in quick direction changes.',
    notes: 'European version with 330 PS, limited to 250 km/h.',
  },
  'mazda-rx7-fd': {
    trait: 'Rotary engine and agility',
    description: 'Sequential twin-turbo twin-rotor Wankel, 50/50 weight distribution and a low centre of gravity. Light and responsive: turns in like few others.',
    notes: 'Japanese Type R of 1992, 255 PS: the 280 PS engine came in 1999.',
  },
  'honda-nsx': {
    trait: 'Balance and mid engine',
    description: 'The supercar for every day, with Senna among its testers. Mid-mounted VTEC V6, aluminium monocoque: balanced and predictable at the limit.',
    notes: 'Japanese version of 1990. The real limited-slip differential is milder than the simulated one: 157 Nm at most.',
  },
  'ferrari-348-tb': {
    trait: 'Mid engine and quick reactions',
    description: 'A V8 set lengthways with a transverse gearbox, mounted low behind the cabin: the centre of gravity is lower than in the 328. The strakes along the sides feed air to the radiators, and the engine sings up to 7,500 rpm. Short wheelbase: lift off in a corner and the rear moves.',
    notes: '1989 European version. 1,393 kg dry: 1,500 kg ready to drive in the simulation. Some sources give 255/50 for the rear tyres. Limited-slip differential, drag coefficient, weight distribution, frontal area, front overhang and centre of gravity height: estimated.',
  },
  'bmw-m3-e30': {
    trait: 'Agility and predictable handling',
    description: 'Born to homologate the touring car: a racing four-cylinder, limited-slip differential, dog-leg first gear. Little power, but you can use all of it.',
  },
  'ferrari-550-maranello': {
    trait: 'Front-engined grand tourer',
    description: 'The return of the front-engined twelve-cylinder Ferrari berlinetta after the Daytona. A 485 PS V12, a manual gearbox at the rear axle and the weight split in half: fast and stable, but with almost 1,700 kg to stop.',
    notes: '1,690 kg DIN, already ready to drive. Traction control can be switched off. Frontal area, downforce, front overhang and centre of gravity height: estimated.',
  },
  'dodge-viper-gts': {
    trait: 'Brutal torque and power',
    description: '8-litre V10 with 664 Nm, no traction control, no ABS. The torque comes low in the revs: out of slow corners the rear needs a careful right foot.',
  },
  'corvette-c8-z06': {
    trait: 'Naturally aspirated performance',
    description: 'Flat-plane V8 revving to 8,600 rpm, the most powerful naturally aspirated production engine. Mid-engined, dual-clutch gearbox: American with a European soul.',
    notes: '1,560 kg dry: 1,660 kg in the simulation.',
  },
  'lotus-elise-s1': {
    trait: 'Extreme lightness',
    description: 'Bonded aluminium chassis, 725 kg, 120 PS. Unassisted steering and no aids: very slow on the straights, but hard to keep up with in tight corners.',
    notes: 'CdA of 0.59 m² published by Autocar in 1996; frontal area: estimated.',
  },
  'alpine-a110': {
    trait: 'Agility and lightness',
    description: 'Aluminium, mid engine and just over a tonne. Soft springs and narrow tyres: it slides early but progressively, and changes direction in a flash.',
  },
  'shelby-gt500-1967': {
    trait: 'Power and torque',
    description: 'The 428 Police Interceptor in the fastback Mustang. Huge torque, 1967 tyres, rear drum brakes and slow steering: fast in a straight line, a challenge in corners.',
    notes: 'Gross SAE power (about 300 PS net). Weight measured by the press of the time ~1,600 kg.',
  },
  'dodge-challenger-redeye': {
    trait: 'Acceleration and power',
    description: 'Supercharged Hemi V8 with 808 PS in a two-tonne coupé. Accelerates like a supercar, brakes and corners like… a two-tonne coupé.',
  },
  'camaro-zl1-1le': {
    trait: 'Aerodynamics and grip',
    description: 'The muscle car made for the track: supercharger, racing dampers, wing and semi-slick tyres. Heavy, but quick around a lap.',
    notes: 'Top speed: estimated.',
  },
  'mustang-boss-302': {
    trait: 'V8 engine and sporty driving',
    description: 'Born for the Trans-Am: a small, high-revving V8, stiff suspension for its time, spoilers and rear window louvres. The Mustang that can also turn.',
    notes: 'Gross SAE power.',
  },
  'shelby-cobra-427': {
    trait: 'Explosive power-to-weight ratio',
    description: 'A 7-litre in a one-tonne English roadster. Brick aerodynamics, narrow tyres, endless torque: the hardest one to keep on the road.',
    notes: 'Gross SAE power. Cd of an open roadster: estimated. Salisbury limited-slip differential, as on the E-Type: no period spec sheet found.',
  },
  'lancia-stratos': {
    trait: 'Short wheelbase and agility',
    description: 'Born to win rallies: mid-mounted Dino V6, 2.18 m wheelbase, visor windscreen. It spins around in an instant; even when you don’t want it to.',
  },
  'subaru-impreza-22b': {
    trait: 'All-wheel drive',
    description: '400 made to celebrate the world rally titles: turbo flat-four, widened tracks, adjustable wing. Permanent all-wheel drive, always composed.',
    notes: 'Without the Japanese 180 km/h limiter.',
  },
  'mitsubishi-evo6-tme': {
    trait: 'Traction and precision',
    description: 'Dedicated to Tommi Mäkinen: quick-response turbo, all-wheel drive with AYC splitting the torque between the rear wheels. Precise and easy to rotate.',
    notes: 'Without the Japanese 180 km/h limiter.',
  },
  'land-rover-defender-90': {
    trait: 'Pure off-roader',
    description: 'Flat panels, exposed hinges, the spare wheel on the door: a design that stayed almost the same for decades. A 113 hp turbodiesel, permanent four-wheel drive and rigid axles. On track it is slow and tall: speed lost in a corner never comes back.',
    notes: '1,793 kg ready to drive, driver included (workshop manual, Station Wagon). Real ratios, with the transfer box in high range (1.41) and 3.54 axles. 4,600 rpm: maximum speed with no load. Centre differential simulated without its lock. Drag coefficient, frontal area, weight distribution, centre of gravity height, front overhang and suspension frequency: estimated.',
  },
  'mercedes-g63-6x6': {
    trait: 'Mass and extreme traction',
    description: 'Six driven wheels, portal axles, 37-inch tyres, almost four tonnes. On track it is a fast truck: brake late at your own risk.',
    notes: 'Simulated wheelbase 3.67 m, from the front axle to the middle of the two rear ones (3.12 + 1.10 m: 4.22 m in all). Real 0-100: uncertain figure.',
  },
  'porsche-959-dakar': {
    trait: 'Technology and all-wheel drive',
    description: 'Won the Paris-Dakar 1986: the 959 twin-turbo detuned for desert fuel, all-wheel drive with variable split, raised suspension and knobbly tyres.',
    notes: '1,260 kg dry: 1,450 kg in the simulation (estimated). Torque and 0-100: estimated. Knobbly tyres on tarmac.',
  },
  'jaguar-e-type': {
    trait: 'Elegance and speed',
    description: 'For Enzo Ferrari “the most beautiful car in the world”. XK six-cylinder, disc brakes and independent rear suspension: very modern in 1961, on 1961 tyres.',
    notes: 'Gross SAE power. Standard 3.31 axle: 6,000 rpm in fourth is about 225 km/h.',
  },
  'ferrari-250-gto': {
    trait: 'Balance and racing tradition',
    description: 'A racing grand tourer: Colombo V12 with six carburettors, 950 kg, Kamm tail. Balanced and communicative, on 1962 racing tyres.',
    notes: 'Dry weight 880 kg; ready to drive uncertain, 950-1,100 kg. Grip of the 1962 tyres: estimated.',
  },
  'mercedes-300sl': {
    trait: 'Innovation and speed',
    description: 'The first production car with direct injection, a spaceframe chassis and gullwing doors. Drum brakes and a swing-axle rear: at the limit the rear lets go.',
    notes: 'DIN power (240 hp SAE gross). Swing axles: reduced rear grip.',
  },
  'lamborghini-miura-sv': {
    trait: 'Mid engine and power',
    description: 'The first mid-engined supercar: transverse V12, one metre tall. Famous for its nose going light at high speed.',
    notes: 'Open differential: the limited-slip one was an option. Ready-to-drive weight and front lift: estimated.',
  },
  'detomaso-pantera': {
    trait: 'American engine and Italian chassis',
    description: 'Ghia design, mid-mounted Ford Cleveland V8, ZF gearbox. American torque and a low centre of gravity: abrupt but effective.',
    notes: 'Gross SAE power.',
  },
  'bmw-m1-procar': {
    trait: 'Racing DNA',
    description: 'The one-make series before the F1 Grands Prix, with Lauda, Piquet and Stuck. A 9,000 rpm six-cylinder, slicks, big wing: a real race car.',
    notes: 'Aerodynamics: estimated.',
  },
  'renault-5-turbo-2': {
    trait: 'Mid engine and rear-wheel drive',
    description: 'A city car with a turbo engine where the rear seats were and blistered flanks. Short wheelbase, 80s turbo that comes in all at once: oversteer guaranteed.',
  },
  'mini-cooper-s': {
    trait: 'Agility and lightness',
    description: '10-inch wheels at the corners, 635 kg, front-wheel drive. Won the Monte Carlo: very slow on the straights, irresistible on hairpins.',
    notes: '5.20-10 cross-ply tyres; 145 R10 radials were the alternative.',
  },
  'vw-golf-gti-mk1': {
    trait: 'Front-wheel drive and versatility',
    description: 'The founder of the hot hatches: 1.6 with injection, 810 kg, four gears. Honest understeer and a rear that helps if you lift off.',
  },
  'tesla-model-s-plaid': {
    trait: 'Electric acceleration',
    description: 'A family saloon with three electric motors and 1,034 PS: 0 to 100 like an F1. Over two tonnes: in corners and under braking you feel the mass.',
    notes: 'Combined torque: estimated. Two motors at the rear, one per wheel: no differential to lock.',
  },
};
