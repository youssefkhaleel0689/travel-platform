import {
  type ReferenceDataset,
  referenceDataset,
} from '../common/reference-data/seed/reference-data.dataset';

/** The only database these scripts may write to. */
export const EVAL_DATABASE = 'safarny_eval';

// The seed list asks for Luxor / LXR, which the official dataset does not have.
// Dubai stands in for it everywhere.
export const STAND_IN_CITY = 'dubai';
export const STAND_IN_COUNTRY = 'AE';
export const STAND_IN_AIRPORT = 'DXB';

const HOME = 'CAI';

export interface FlightSpec {
  seedId: string;
  airline: 'AL1' | 'AL2' | 'AL4';
  flightNumber: string;
  from: string;
  to: string;
  /** Days after D. */
  day: number;
  time: string;
  durationMinutes: number;
  economySeats: number;
  economyPrice: number;
  business?: { seats: number; price: number };
}

// F6 (departed) is separate: the normal path refuses a flight in the past.
export const FLIGHTS: readonly FlightSpec[] = [
  {
    seedId: 'F1',
    airline: 'AL1',
    flightNumber: 'SF101',
    from: HOME,
    to: STAND_IN_AIRPORT,
    day: 5,
    time: '10:00',
    durationMinutes: 210,
    economySeats: 30,
    economyPrice: 1000,
    business: { seats: 8, price: 2000 },
  },
  {
    seedId: 'F2',
    airline: 'AL1',
    flightNumber: 'SF102',
    from: STAND_IN_AIRPORT,
    to: HOME,
    day: 9,
    time: '16:00',
    durationMinutes: 240,
    economySeats: 30,
    economyPrice: 1000,
    business: { seats: 8, price: 2000 },
  },
  {
    seedId: 'F3',
    airline: 'AL1',
    flightNumber: 'SF103',
    from: HOME,
    to: 'HND',
    day: 6,
    time: '22:00',
    durationMinutes: 720,
    economySeats: 1,
    economyPrice: 1500,
  },
  {
    seedId: 'F4',
    airline: 'AL1',
    flightNumber: 'SF104',
    from: HOME,
    to: 'LHR',
    day: 5,
    time: '14:00',
    durationMinutes: 315,
    economySeats: 20,
    economyPrice: 1000,
  },
  {
    seedId: 'F5',
    airline: 'AL1',
    flightNumber: 'SF105',
    from: HOME,
    to: 'CDG',
    day: 6,
    time: '09:00',
    durationMinutes: 290,
    economySeats: 20,
    economyPrice: 900,
  },
  {
    seedId: 'F7',
    airline: 'AL1',
    flightNumber: 'SF107',
    from: HOME,
    to: 'JFK',
    day: 12,
    time: '11:00',
    durationMinutes: 720,
    economySeats: 20,
    economyPrice: 1800,
  },
  {
    seedId: 'BON-CHG',
    airline: 'AL1',
    flightNumber: 'SF114',
    from: HOME,
    to: 'LHR',
    day: 6,
    time: '15:00',
    durationMinutes: 315,
    economySeats: 20,
    economyPrice: 1200,
  },
  {
    seedId: 'F8',
    airline: 'AL2',
    flightNumber: 'ND208',
    from: 'LHR',
    to: 'JFK',
    day: 7,
    time: '12:00',
    durationMinutes: 480,
    economySeats: 20,
    economyPrice: 700,
  },
  {
    seedId: 'F10',
    airline: 'AL2',
    flightNumber: 'ND210',
    from: 'RUH',
    to: HOME,
    day: 5,
    time: '08:00',
    durationMinutes: 165,
    economySeats: 20,
    economyPrice: 400,
  },
  {
    seedId: 'F11',
    airline: 'AL2',
    flightNumber: 'ND211',
    from: HOME,
    to: 'RUH',
    day: 8,
    time: '18:00',
    durationMinutes: 150,
    economySeats: 20,
    economyPrice: 400,
  },
  {
    seedId: 'F9',
    airline: 'AL4',
    flightNumber: 'OR409',
    from: 'DXB',
    to: 'LHR',
    day: 6,
    time: '09:30',
    durationMinutes: 450,
    economySeats: 20,
    economyPrice: 850,
  },
];

export function flightSpec(seedId: string): FlightSpec {
  const spec = FLIGHTS.find((flight) => flight.seedId === seedId);
  if (!spec) throw new Error(`No flight ${seedId} in the seed data`);
  return spec;
}

/** F4 moves to this time once it is booked, which sends the real FLT-05 notice. */
export const F4_MOVED_TIME = '14:30';

export const F6 = {
  flightNumber: 'SF106',
  from: HOME,
  to: 'LHR',
  daysBeforeAnchor: 10,
  time: '14:00',
  durationMinutes: 315,
  economySeats: 20,
  economyPrice: 1000,
} as const;

/** EMPTY: no seeded flight flies this route. */
export const EMPTY_ROUTE = { from: 'HND', to: 'CDG', day: 5 } as const;

export type BudgetCategoryId =
  'food' | 'accommodation' | 'local_transport' | 'activities';

export interface ItineraryDaySpec {
  city: string;
  notes?: string;
  activities?: {
    name: string;
    time?: string;
    cost?: number;
    currency?: string;
    /** Draw and attach an image with this seed. */
    image?: number;
  }[];
  budget?: { category: BudgetCategoryId; amount: number; currency: string }[];
}

export interface ItinerarySpec {
  seedId: string;
  owner: string;
  title: string;
  countries: string[];
  /** Days after D. */
  start: number;
  isPublic: boolean;
  days: ItineraryDaySpec[];
  transport?: {
    from: string;
    to: string;
    amount: number;
    currency: string;
    /** 1-based. */
    day: number;
  }[];
}

const WORLD_CITIES = [
  'cairo',
  'dubai',
  'riyadh',
  'frankfurt',
  'paris',
  'london',
  'new_york',
  'tokyo',
];

export const ITINERARIES: readonly ItinerarySpec[] = [
  {
    seedId: 'I1',
    owner: 'U1',
    title: 'Cairo and Dubai in four days',
    countries: ['EG', STAND_IN_COUNTRY],
    start: 5,
    isPublic: false,
    days: [
      {
        city: 'cairo',
        notes: 'Arrive, check in and rest before the evening walk.',
        activities: [{ name: 'Walk through Old Cairo', time: '17:00' }],
      },
      {
        city: 'cairo',
        notes: 'Start early to avoid the queues.',
        activities: [{ name: 'Giza Pyramids and Sphinx', time: '08:30' }],
      },
      {
        city: STAND_IN_CITY,
        notes: 'Morning flight, then a slow afternoon.',
        activities: [{ name: 'Evening by the waterfront', time: '18:00' }],
      },
      {
        city: STAND_IN_CITY,
        notes: 'Last day: keep the evening free for packing.',
        activities: [{ name: 'Burj Khalifa Observation Deck', time: '10:00' }],
      },
    ],
  },
  {
    seedId: 'I2',
    owner: 'U1',
    title: 'Five days along the Nile',
    countries: ['EG'],
    start: 10,
    isPublic: true,
    days: [
      {
        city: 'cairo',
        notes: 'Settle in near the river.',
        activities: [
          { name: 'Felucca ride at sunset', time: '17:00', image: 1 },
        ],
        budget: [{ category: 'food', amount: 350, currency: 'EGP' }],
      },
      {
        city: 'cairo',
        notes: 'A full day in Giza.',
        activities: [
          { name: 'Giza Pyramids and Sphinx', time: '08:30', image: 2 },
        ],
        budget: [{ category: 'local_transport', amount: 200, currency: 'EGP' }],
      },
      {
        city: 'cairo',
        notes: 'Museums and coffee.',
        activities: [{ name: 'Museum morning', time: '10:00', image: 3 }],
        budget: [{ category: 'accommodation', amount: 1800, currency: 'EGP' }],
      },
      {
        city: 'cairo',
        notes: 'Markets and crafts.',
        activities: [{ name: 'Khan el-Khalili market', time: '16:00' }],
        budget: [{ category: 'food', amount: 400, currency: 'EGP' }],
      },
      {
        city: 'cairo',
        notes: 'A last walk on the Corniche.',
        activities: [{ name: 'Breakfast on the Nile', time: '09:00' }],
      },
    ],
    transport: [
      {
        from: 'cairo',
        to: STAND_IN_CITY,
        amount: 6000,
        currency: 'EGP',
        day: 5,
      },
    ],
  },
  {
    seedId: 'I3',
    owner: 'U1',
    title: 'Sixty days around the world',
    countries: ['EG', 'AE', 'SA', 'DE', 'FR', 'GB', 'US', 'JP'],
    start: 30,
    isPublic: true,
    days: Array.from({ length: 60 }, (_, index) => ({
      city: WORLD_CITIES[Math.floor(index / 8)],
      notes: `Day ${index + 1} of 60.`,
    })),
  },
  {
    seedId: 'I4',
    owner: 'U1',
    title: 'Budget trip',
    countries: ['EG', STAND_IN_COUNTRY],
    start: 15,
    isPublic: false,
    days: [
      {
        city: 'cairo',
        activities: [
          {
            name: 'Guided day tour',
            time: '09:00',
            cost: 700,
            currency: 'EGP',
          },
        ],
        budget: [
          { category: 'food', amount: 500, currency: 'EGP' },
          { category: 'accommodation', amount: 2000, currency: 'EGP' },
          { category: 'local_transport', amount: 300, currency: 'EGP' },
        ],
      },
      { city: STAND_IN_CITY },
    ],
    transport: [
      {
        from: 'cairo',
        to: STAND_IN_CITY,
        amount: 1000,
        currency: 'EGP',
        day: 2,
      },
    ],
  },
  {
    seedId: 'I5',
    owner: 'U1',
    title: 'Mixed currency weekend',
    countries: ['EG'],
    start: 18,
    isPublic: false,
    days: [
      {
        city: 'cairo',
        activities: [
          { name: 'Private guide', time: '10:00', cost: 50, currency: 'USD' },
        ],
        budget: [{ category: 'food', amount: 1000, currency: 'EGP' }],
      },
    ],
  },
  {
    seedId: 'I6',
    owner: 'U5',
    title: 'A weekend in Paris',
    countries: ['FR'],
    start: 12,
    isPublic: true,
    days: [
      { city: 'paris', activities: [{ name: 'Louvre Museum', time: '09:30' }] },
      { city: 'paris', activities: [{ name: 'Walk along the Seine' }] },
    ],
  },
  {
    seedId: 'I7',
    owner: 'U2',
    title: 'Two days in London',
    countries: ['GB'],
    start: 14,
    isPublic: true,
    days: [
      {
        city: 'london',
        activities: [{ name: 'British Museum', time: '10:00' }],
      },
      { city: 'london', activities: [{ name: 'Walk on the South Bank' }] },
    ],
  },
];

export interface RoomSpec {
  seedId: string;
  roomNumber: string;
  name: string;
  price: number;
}

export interface HotelSpec {
  seedId: 'H1' | 'H2' | 'H4';
  moderator: string;
  name: string;
  address: string;
  cityId: string;
  countryId: string;
  description: string;
  starClass: number;
  amenities: string[];
  location: { latitude: number; longitude: number };
  photos: number;
  rooms: RoomSpec[];
}

const room = (
  seedId: string,
  roomNumber: string,
  name: string,
  price: number,
): RoomSpec => ({ seedId, roomNumber, name: `${name} ${roomNumber}`, price });

export const HOTELS: readonly HotelSpec[] = [
  {
    seedId: 'H1',
    moderator: 'M3',
    name: 'Safarny Nile Hotel',
    address: '10 Corniche El Nil',
    cityId: 'cairo',
    countryId: 'EG',
    description: 'A quiet riverside hotel, ten minutes from the city centre.',
    starClass: 5,
    amenities: ['Free Wi-Fi', 'Pool', 'Breakfast', 'Airport shuttle'],
    location: { latitude: 30.0459, longitude: 31.2313 },
    photos: 3,
    rooms: [
      room('R1', '101', 'Garden Room', 1000),
      room('R2', '102', 'River Room', 1500),
      room('R3', '103', 'City Room', 1200),
      room('R4', '104', 'City Room', 1100),
      room('R5', '105', 'City Room', 1300),
      room('R6', '106', 'Nile Suite', 2000),
      room('R7', '107', 'Nile Suite', 2000),
      room('R8', '108', 'Classic Room', 900),
    ],
  },
  {
    seedId: 'H2',
    moderator: 'M4',
    name: 'Safarny Garden Inn',
    address: '25 Garden City Street',
    cityId: 'cairo',
    countryId: 'EG',
    description: 'A small new hotel on a green street.',
    starClass: 3,
    amenities: ['Free Wi-Fi', 'Breakfast'],
    location: { latitude: 30.0366, longitude: 31.2304 },
    photos: 1,
    rooms: [
      room('H2-R1', '201', 'Garden Double', 800),
      room('H2-R2', '202', 'Garden Double', 800),
    ],
  },
  {
    seedId: 'H4',
    moderator: 'M6',
    name: 'Safarny Marina Hotel',
    address: '12 Marina Walk',
    cityId: STAND_IN_CITY,
    countryId: STAND_IN_COUNTRY,
    description: 'Rooms by the marina, close to the metro.',
    starClass: 4,
    amenities: ['Free Wi-Fi', 'Pool'],
    location: { latitude: 25.0781, longitude: 55.1377 },
    photos: 1,
    rooms: [
      room('H4-R1', '301', 'Marina Double', 700),
      room('H4-R2', '302', 'Marina Double', 750),
    ],
  },
];

/** Every airport and city the seed uses. */
export function usedPlaces(): { airports: string[]; cities: string[] } {
  const airports = new Set<string>([
    F6.from,
    F6.to,
    EMPTY_ROUTE.from,
    EMPTY_ROUTE.to,
  ]);
  for (const flight of FLIGHTS) {
    airports.add(flight.from);
    airports.add(flight.to);
  }
  const cities = new Set<string>(HOTELS.map((hotel) => hotel.cityId));
  for (const itinerary of ITINERARIES) {
    for (const day of itinerary.days) cities.add(day.city);
    for (const leg of itinerary.transport ?? []) {
      cities.add(leg.from);
      cities.add(leg.to);
    }
  }
  return { airports: [...airports].sort(), cities: [...cities].sort() };
}

/** The used places that the official dataset (Mock_Data.xlsx) does not have. */
export function unknownPlaces(
  dataset: Pick<ReferenceDataset, 'airports' | 'cities'> = referenceDataset,
): string[] {
  const airports = new Set(dataset.airports.map((row) => row.iata_code));
  const cities = new Set(dataset.cities.map((row) => row.city_id));
  const used = usedPlaces();
  return [
    ...used.airports.filter((id) => !airports.has(id)),
    ...used.cities.filter((id) => !cities.has(id)),
  ];
}
