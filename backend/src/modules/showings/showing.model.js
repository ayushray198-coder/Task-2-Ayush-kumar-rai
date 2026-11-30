export const SHOWING_SLOTS = Object.freeze([
  { label: '10:00 AM – 12:00 PM', start: '10:00', end: '12:00' },
  { label: '12:00 PM – 2:00 PM', start: '12:00', end: '14:00' },
  { label: '2:00 PM – 4:00 PM', start: '14:00', end: '16:00' },
  { label: '4:00 PM – 6:00 PM', start: '16:00', end: '18:00' },
]);

export function validateShowingInput(input, today) {
  const errors = {};
  const propertyAddress = typeof input?.propertyAddress === 'string' ? input.propertyAddress.trim() : '';
  const agentName = typeof input?.agentName === 'string' ? input.agentName.trim() : '';
  const city = typeof input?.city === 'string' ? input.city.trim() : '';
  const showingDate = input?.showingDate;

  if (propertyAddress.length < 5 || propertyAddress.length > 240) errors.propertyAddress = 'Enter a property address between 5 and 240 characters.';
  if (agentName.length < 2 || agentName.length > 100) errors.agentName = 'Enter an agent name between 2 and 100 characters.';
  if (!city) errors.city = 'Choose a city.';
  if (typeof showingDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(showingDate) || !Number.isFinite(Date.parse(`${showingDate}T00:00:00Z`)) || new Date(`${showingDate}T00:00:00Z`).toISOString().slice(0, 10) !== showingDate) {
    errors.showingDate = 'Choose a valid showing date.';
  } else if (showingDate < today) errors.showingDate = 'Showing date cannot be in the past.';

  const slot = SHOWING_SLOTS.find(({ start, end }) => start === input?.slotStart && end === input?.slotEnd);
  if (!slot) errors.timeSlot = 'Choose one of the available two-hour showing slots.';
  return { errors, valid: Object.keys(errors).length === 0, value: { propertyAddress, city, showingDate, slot, agentName } };
}
