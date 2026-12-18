import { DEFAULT_CAR, type CarParams } from './physics/car';

export interface CarEntry {
  id: string;
  name: string;
  description: string;
  layout: string;
  params: CarParams;
}

export const CARS: CarEntry[] = [
  {
    id: 'linea-gt',
    name: 'Linea GT',
    description: 'Coupé sportiva leggera, motore anteriore aspirato, trazione posteriore con autobloccante.',
    layout: 'motore anteriore · trazione posteriore',
    params: DEFAULT_CAR,
  },
];

export function carById(id: string | null): CarEntry {
  return CARS.find((c) => c.id === id) ?? CARS[0];
}
