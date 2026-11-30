export const TIME_ZONE = 'America/Toronto';

export const CITIES = Object.freeze({
  Brampton: Object.freeze({ name: 'Brampton', latitude: 43.7315, longitude: -79.7624 }),
  Mississauga: Object.freeze({ name: 'Mississauga', latitude: 43.589, longitude: -79.6441 }),
  Toronto: Object.freeze({ name: 'Toronto', latitude: 43.6532, longitude: -79.3832 }),
  Vaughan: Object.freeze({ name: 'Vaughan', latitude: 43.8561, longitude: -79.5085 }),
  Oakville: Object.freeze({ name: 'Oakville', latitude: 43.4675, longitude: -79.6877 }),
  Milton: Object.freeze({ name: 'Milton', latitude: 43.5183, longitude: -79.8774 }),
});

export function findCity(name) {
  if (typeof name !== 'string') return undefined;
  return CITIES[name.trim()];
}

export function listCities() {
  return Object.values(CITIES);
}
