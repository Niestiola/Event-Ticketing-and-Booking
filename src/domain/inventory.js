// Build 1: the domain core, running entirely in memory.
// No server, no database. Just objects, Maps and rules.
// Build 4 replaces this file with services + repositories.

import { newId, referenceCode } from './ids.js';
import { Queue } from './waitlistQueue.js';
import { DomainError } from './errors.js';

export const MAX_TICKETS_PER_BOOKING = 10;

// Bookings in these states are holding seats. A cancelled one is not.
const HOLDS_SEATS = new Set(['pending', 'paid']);

export function createStore() {
  return {
    events: new Map(), // eventId -> event
    tiers: new Map(), // tierId -> tier
    bookings: new Map(), // bookingId -> booking
    bookingsByReference: new Map(), // reference -> booking  (hash map = O(1) lookup)
    waitlists: new Map(), // tierId -> Queue
  };
}

function requireText(value, field) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new DomainError('VALIDATION', `${field} is required`);
  }
  return value.trim();
}

function requireWholeNumber(value, field, min) {
  if (!Number.isInteger(value) || value < min) {
    throw new DomainError('VALIDATION', `${field} must be a whole number of at least ${min}`);
  }
  return value;
}

function getTier(store, tierId) {
  const tier = store.tiers.get(tierId);
  if (!tier) throw new DomainError('NOT_FOUND', 'Ticket tier not found');
  return tier;
}

export function createEvent(store, { title, city, venue = '', startsAt, organizerId }) {
  const date = new Date(startsAt);
  if (Number.isNaN(date.getTime())) {
    throw new DomainError('VALIDATION', 'startsAt must be a valid date');
  }
  const event = {
    id: newId(),
    organizerId,
    title: requireText(title, 'Title'),
    city: requireText(city, 'City'),
    venue: String(venue).trim(),
    startsAt: date.toISOString(),
    status: 'draft',
    tierIds: [],
  };
  store.events.set(event.id, event);
  return event;
}

export function addTier(store, eventId, { name, priceCents, capacity }) {
  const event = store.events.get(eventId);
  if (!event) throw new DomainError('NOT_FOUND', 'Event not found');

  const tier = {
    id: newId(),
    eventId,
    name: requireText(name, 'Tier name'),
    // Money is ALWAYS whole cents. 0.1 + 0.2 !== 0.3 in floating point.
    priceCents: requireWholeNumber(priceCents, 'priceCents', 0),
    capacity: requireWholeNumber(capacity, 'capacity', 1),
    sold: 0,
  };
  store.tiers.set(tier.id, tier);
  store.waitlists.set(tier.id, new Queue());
  event.tierIds.push(tier.id);
  return tier;
}

export function seatsLeft(tier) {
  return tier.capacity - tier.sold;
}

export function bookTickets(store, tierId, userId, quantity) {
  const tier = getTier(store, tierId);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_TICKETS_PER_BOOKING) {
    throw new DomainError('VALIDATION', `quantity must be between 1 and ${MAX_TICKETS_PER_BOOKING}`);
  }

  const left = seatsLeft(tier);
  if (left < quantity) {
    const message = left === 0 ? `${tier.name} is sold out` : `Only ${left} ticket(s) left in ${tier.name}`;
    throw new DomainError('SOLD_OUT', message, { seatsLeft: left });
  }

  tier.sold += quantity;

  let reference;
  do {
    reference = referenceCode();
  } while (store.bookingsByReference.has(reference));

  const booking = {
    id: newId(),
    reference,
    userId,
    tierId,
    quantity,
    amountCents: tier.priceCents * quantity,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  store.bookings.set(booking.id, booking);
  store.bookingsByReference.set(reference, booking);
  return booking;
}

export function findBookingByReference(store, reference) {
  return store.bookingsByReference.get(reference);
}

export function cancelBooking(store, reference) {
  const booking = findBookingByReference(store, reference);
  if (!booking) throw new DomainError('NOT_FOUND', 'Booking not found');
  if (!HOLDS_SEATS.has(booking.status)) {
    throw new DomainError('INVALID_STATE', `A ${booking.status} booking cannot be cancelled`);
  }
  getTier(store, booking.tierId).sold -= booking.quantity;
  booking.status = 'cancelled';
  return booking;
}

export function joinWaitlist(store, tierId, userId, quantity) {
  const tier = getTier(store, tierId);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_TICKETS_PER_BOOKING) {
    throw new DomainError('VALIDATION', `quantity must be between 1 and ${MAX_TICKETS_PER_BOOKING}`);
  }
  if (seatsLeft(tier) >= quantity) {
    throw new DomainError('NOT_SOLD_OUT', 'Seats are available, so book them instead');
  }
  const queue = store.waitlists.get(tierId);
  queue.enqueue({ userId, quantity });
  return { position: queue.size };
}

// Strict first-in-first-out: only the person at the head of the line is considered.
// Discussion question for class: what happens if the head wants 4 seats and only 1 is free?
export function offerNextOnWaitlist(store, tierId) {
  const tier = getTier(store, tierId);
  const queue = store.waitlists.get(tierId);
  const head = queue.peek();
  if (!head || seatsLeft(tier) < head.quantity) return undefined;
  return queue.dequeue();
}



// import { DomainError } from './errors.js';
// import { newId, referenceCode } from './ids.js';
// import { Queue } from './waitlistQueue.js';

// export const MAX_TICKETS_PER_BOOKING = 10;

// // function validationError(message) {
// //   return new DomainError(message, 'VALIDATION');
// // }
// const HOLDS_SEATS = new Set(['pending', 'confirmed']);

// export function createStore(store) {
//   return {
//     events: new Map(),
//     tiers: new Map(),
//     bookings: new Map(),
//     bookingsByReference: new Map(),
//     waitlists: new Map(),
//   };
// }
// //     || !(store.events instanceof Map)
// //     || !(store.tiers instanceof Map)
// //     || !(store.bookings instanceof Map)
// //     || !(store.bookingsByReference instanceof Map)
// //     || !(store.waitlists instanceof Map)
// //   ) {
// //     throw validationError('A valid inventory store is required.');
// //   }
// // }

// // function assertOptions(options, inputName) {
// //   if (options === null || typeof options !== 'object' || Array.isArray(options)) {
// //     throw validationError(`${inputName} must be an object.`);
// //   }
// // }

// // function requiredText(value, field) {
// //   if (typeof value !== 'string' || value.trim().length === 0) {
// //     throw validationError(`${field} must be a non-empty string.`);
// //   }

// //   return value.trim();
// // }

// function requireText(value, field) {
//   if (typeof value !== 'string' || value.trim() === '') {
//     throw new DomainError('VALIDATION', `${field} is required`);
//   }
//   return value.trim();
// }


// // function optionalText(value, field) {
// //   if (typeof value !== 'string') {
// //     throw new DomainError('VALIDATION', `${field} must be a string.`);
// //   }

// //   return value.trim();
// // }

// function requiredWholeNumber(value, field, min) {
//   if (!Number.isInteger(value) || value < min) {
//     throw new DomainError('VALIDATION', `${field} must be a whole number greater than or equal to ${min}.`);
//   }

//   return value;
// }


// // function isValidDate(value) {
// //   if (typeof value !== 'string') {
// //     return false;
// //   }

// //   const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:\d{2}))?$/.exec(value);
// //   if (match === null) {
// //     return false;
// //   }

// function getTier(store, tierId) {
//   const tier = store.tiers.get(tierId);
//   if(!tier) throw new DomainError('NOT_FOUND', `Ticket tier "${tierId}" was not found.`);
//   return tier;
// }

// // export function createEvent(store, { title, city, venue = '', startsAt, organizerId }) {
// //   if (Number.isNaN(date.getTime())) {
// //     throw new DomainError('VALIDATION', 'startsAt must be a valid ISO date or date-time.');
// //   }
//   export function createEvent(store, { title, city, venue = '', startsAt, organizerId }) {
//     const date = new Date(startsAt);
//     if (Number.isNaN(date.getTime())) {
//       throw new DomainError('VALIDATION', 'startsAt must be a valid ISO date or date-time.');
//     }
//   const event = {
//     id: newId(),
//     organizerId,
//     title: requireText(title, 'Title'),
//     city: requireText(city, 'City'),
//     venue: String(venue).trim(),
//     startsAt: date.toISOString(),
//     status: 'draft',
//     tierIds: [],
//   };
//   store.events.set(event.id, event);
//   return event;
// }

// export function addTier(store, eventId, { name, priceCents, capacity }) {
//   const event = store.events.get(eventId);
//   if (!event) throw new DomainError('NOT_FOUND', `Event "${eventId}" was not found.`);

//   const tier = {
//     id: newId(),
//     eventId,
//     name: requireText(name, 'Tier name'),
//     // Money is ALWAYS whole cents. 0.1 + 0.2 !== 0.3 in floating point.
//     priceCents: requireWholeNumber(priceCents, 'priceCents', 0),
//     capacity: requireWholeNumber(capacity, 'capacity', 1),
//     sold: 0,
//   };
//   store.tiers.set(tier.id, tier);
//   store.waitlists.set(tier.id, new Queue());
//   event.tierIds.push(tier.id);
//   return tier;
// }

// export function seatsLeft(tier) {
//   return tier.capacity - tier.sold;
// }

// export function bookTickets(store, tierId, userId, quantity) {
//   const tier = getTier(store, tierId);
//   if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_TICKETS_PER_BOOKING) {
//     throw new DomainError('VALIDATION', `quantity must be between 1 and ${MAX_TICKETS_PER_BOOKING}`);
//   }

//   const left = seatsLeft(tier);
//   if (left < quantity) {
//     const message = left === 0 ? `${tier.name} is sold out` : `Only ${left} ticket(s) left in ${tier.name}`;
//     throw new DomainError('SOLD_OUT', message, { seatsLeft: left });
//   }

//   tier.sold += quantity;

//   let reference;
//   do {
//     reference = referenceCode();
//   } while (store.bookingsByReference.has(reference));

//   const booking = {
//     id: newId(),
//     reference,
//     userId,
//     tierId,
//     quantity,
//     amountCents: tier.priceCents * quantity,
//     status: 'pending',
//     createdAt: new Date().toISOString(),
//   };
//   store.bookings.set(booking.id, booking);
//   store.bookingsByReference.set(reference, booking);
//   return booking;
// }

// export function findBookingByReference(store, reference) {
//   return store.bookingsByReference.get(reference);
// }

// export function cancelBooking(store, reference) {
//   const booking = findBookingByReference(store, reference);
//   if (!booking) throw new DomainError('NOT_FOUND', 'Booking not found');
//   if (!HOLDS_SEATS.has(booking.status)) {
//     throw new DomainError('INVALID_STATE', `A ${booking.status} booking cannot be cancelled`);
//   }
//   getTier(store, booking.tierId).sold -= booking.quantity;
//   booking.status = 'cancelled';
//   return booking;
// }

// export function joinWaitlist(store, tierId, userId, quantity) {
//   const tier = getTier(store, tierId);
//   if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_TICKETS_PER_BOOKING) {
//     throw new DomainError('VALIDATION', `quantity must be between 1 and ${MAX_TICKETS_PER_BOOKING}`);
//   }
//   if (seatsLeft(tier) >= quantity) {
//     throw new DomainError('NOT_SOLD_OUT', 'Seats are available, so book them instead');
//   }
//   const queue = store.waitlists.get(tierId);
//   queue.enqueue({ userId, quantity });
//   return { position: queue.size };
// }

// // Strict first-in-first-out: only the person at the head of the line is considered.
// // Discussion question for class: what happens if the head wants 4 seats and only 1 is free?
// export function offerNextOnWaitlist(store, tierId) {
//   const tier = getTier(store, tierId);
//   const queue = store.waitlists.get(tierId);
//   const head = queue.peek();
//   if (!head || seatsLeft(tier) < head.quantity) return undefined;
//   return queue.dequeue();
// }

// // export function publishEvent(store, eventId) {
// //   const event = getEvent(store, eventId);
// //   if (event.tierIds.length === 0) {
// //     throw new DomainError('INVALID_STATE', 'Add at least one ticket tier before publishing');
// //   }
// //   event.status = 'published';
// //   return event;
// // }

// // // What the public event list is built from. Drafts are hidden unless asked for.
// // export function listEventSummaries(store, { publishedOnly = true } = {}) {
// //   return [...store.events.values()]
// //     .filter((event) => !publishedOnly || event.status === 'published')
// //     .map((event) => summarizeEvent(event, event.tierIds.map((id) => store.tiers.get(id))));
// // }

// // export function bookTickets(store, tierId, userId, quantity) {
// //   const tier = getTier(store, tierId);
// //   requireQuantity(quantity);
// //   assertSeatsAvailable(tier, quantity);

// //   tier.sold += quantity;

// //   let reference;
// //   do {
// //     reference = referenceCode();
// //   } while (store.bookingsByReference.has(reference));

// //   const booking = {
// //     id: newId(),
// //     reference,
// //     userId,
// //     tierId,
// //     quantity,
// //     amountCents: tier.priceCents * quantity,
// //     status: 'pending',
// //     createdAt: new Date().toISOString(),
// //   };
// //   store.bookings.set(booking.id, booking);
// //   store.bookingsByReference.set(reference, booking);
// //   return booking;
// // }

// // export function findBookingByReference(store, reference) {
// //   return store.bookingsByReference.get(reference);
// // }

// // export function cancelBooking(store, reference) {
// //   const booking = findBookingByReference(store, reference);
// //   if (!booking) throw new DomainError('NOT_FOUND', 'Booking not found');
// //   if (!HOLDS_SEATS.has(booking.status)) {
// //     throw new DomainError('INVALID_STATE', `A ${booking.status} booking cannot be cancelled`);
// //   }
// //   getTier(store, booking.tierId).sold -= booking.quantity;
// //   booking.status = 'cancelled';
// //   return booking;
// // }

// // export function joinWaitlist(store, tierId, userId, quantity) {
// //   const tier = getTier(store, tierId);
// //   requireQuantity(quantity);
// //   if (seatsLeft(tier) >= quantity) {
// //     throw new DomainError('NOT_SOLD_OUT', 'Seats are available, so book them instead');
// //   }
// //   const queue = store.waitlists.get(tierId);
// //   queue.enqueue({ userId, quantity });
// //   return { position: queue.size };
// // }

// // // Strict first-in-first-out: only the person at the head of the line is considered.
// // // Discussion question for class: what happens if the head wants 4 seats and only 1 is free?

// // export function offerNextOnWaitlist(store, tierId) {
// //   const tier = getTier(store, tierId);
// //   const queue = store.waitlists.get(tierId);
// //   const head = queue.peek();
// //   if (!head || seatsLeft(tier) < head.quantity) return undefined;
// //   return queue.dequeue();
// // }


// //   const event = {

// //   const [, yearText, monthText, dayText, hourText, minuteText, secondText, , zone] = match;
// //   const year = Number(yearText);
// //   const month = Number(monthText);
// //   const day = Number(dayText);
// //   const date = new Date(0);
// //   date.setUTCFullYear(year, month - 1, day);

// //   if (
// //     date.getUTCFullYear() !== year
// //     || date.getUTCMonth() !== month - 1
// //     || date.getUTCDate() !== day
// //   ) {
// //     return false;
// //   }

// //   if (hourText === undefined) {
// //     return true;
// //   }

// //   const hour = Number(hourText);
// //   const minute = Number(minuteText);
// //   const second = Number(secondText ?? 0);
// //   if (hour > 23 || minute > 59 || second > 59) {
// //     return false;
// //   }

// //   if (zone !== 'Z') {
// //     const [, offsetHourText, offsetMinuteText] = /[+-](\d{2}):(\d{2})$/.exec(zone);
// //     if (Number(offsetHourText) > 23 || Number(offsetMinuteText) > 59) {
// //       return false;
// //     }
// //   }

// //   return Number.isFinite(Date.parse(value));
// // }

// // function requiredPositiveInteger(value, fieldName) {
// //   if (!Number.isSafeInteger(value) || value <= 0) {
// //     throw validationError(`${fieldName} must be a positive whole number.`);
// //   }
// // }

// // function getTier(store, tierId) {
// //   if (typeof tierId !== 'string' || tierId.trim().length === 0) {
// //     throw validationError('tierId must be a non-empty string.');
// //   }

// //   const tier = store.tiers.get(tierId);
// //   if (tier === undefined) {
// //     throw new DomainError(`Ticket tier "${tierId}" was not found.`, 'NOT_FOUND');
// //   }

// //   return tier;
// // }

// // function getBookingByReference(store, reference) {
// //   if (typeof reference !== 'string' || reference.trim().length === 0) {
// //     throw validationError('reference must be a non-empty string.');
// //   }

// //   const booking = store.bookingsByReference.get(reference.trim());
// //   if (booking === undefined) {
// //     throw new DomainError(`Booking "${reference}" was not found.`, 'NOT_FOUND');
// //   }

// //   return booking;
// // }

// // export function createStore() {
// //   return {
// //     events: new Map(),
// //     tiers: new Map(),
// //     bookings: new Map(),
// //     bookingsByReference: new Map(),
// //     waitlists: new Map(),
// //   };
// // }

// // export function createEvent(store, options = {}) {
// //   assertStore(store);
// //   assertOptions(options, 'event');
// //   const { title, city, venue = '', startsAt } = options;

// //   const eventTitle = requiredText(title, 'title');
// //   const eventCity = requiredText(city, 'city');
// //   const eventVenue = optionalText(venue, 'venue');

// //   if (!isValidDate(startsAt)) {
// //     throw validationError('startsAt must be a valid ISO date or date-time.');
// //   }

// //   const event = {
// //     id: newId(),
// //     title: eventTitle,
// //     city: eventCity,
// //     venue: eventVenue,
// //     startsAt,
// //     published: false,
// //     tierIds: [],
// //   };

// //   store.events.set(event.id, event);
// //   return event;
// // }

// // export function addTier(store, eventId, options = {}) {
// //   assertStore(store);
// //   assertOptions(options, 'ticket tier');
// //   const { name, priceCents, capacity } = options;

// //   if (typeof eventId !== 'string' || eventId.trim().length === 0) {
// //     throw validationError('eventId must be a non-empty string.');
// //   }

// //   const event = store.events.get(eventId);
// //   if (event === undefined) {
// //     throw new DomainError(`Event "${eventId}" was not found.`, 'NOT_FOUND');
// //   }

// //   const tierName = requiredText(name, 'name');
// //   if (!Number.isSafeInteger(priceCents) || priceCents < 0) {
// //     throw validationError('priceCents must be a non-negative whole number.');
// //   }
// //   requiredPositiveInteger(capacity, 'capacity');

// //   const tier = {
// //     id: newId(),
// //     eventId: event.id,
// //     name: tierName,
// //     priceCents,
// //     capacity,
// //     sold: 0,
// //   };

// //   store.tiers.set(tier.id, tier);
// //   event.tierIds.push(tier.id);
// //   return tier;
// // }

// // export function bookTickets(store, options = {}) {
// //   assertStore(store);
// //   assertOptions(options, 'booking');
// //   const { tierId, attendeeName, quantity } = options;

// //   const tier = getTier(store, tierId);
// //   const name = requiredText(attendeeName, 'attendeeName');
// //   if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_TICKETS_PER_BOOKING) {
// //     throw validationError(`quantity must be a whole number from 1 to ${MAX_TICKETS_PER_BOOKING}.`);
// //   }

// //   if (tier.sold + quantity > tier.capacity) {
// //     throw new DomainError('There are not enough tickets left in this tier.', 'SOLD_OUT');
// //   }

// //   const totalCents = tier.priceCents * quantity;
// //   if (!Number.isSafeInteger(totalCents)) {
// //     throw validationError('The booking total exceeds the supported whole-cent amount.');
// //   }

// //   let reference = newReference();
// //   while (store.bookingsByReference.has(reference)) {
// //     reference = newReference();
// //   }

// //   const booking = {
// //     id: newId(),
// //     reference,
// //     eventId: tier.eventId,
// //     tierId: tier.id,
// //     attendeeName: name,
// //     quantity,
// //     unitPriceCents: tier.priceCents,
// //     totalCents,
// //     status: 'pending',
// //     createdAt: new Date().toISOString(),
// //   };

// //   tier.sold += quantity;
// //   store.bookings.set(booking.id, booking);
// //   store.bookingsByReference.set(booking.reference, booking);
// //   return booking;
// // }

// // export function cancelBooking(store, reference) {
// //   assertStore(store);

// //   const booking = getBookingByReference(store, reference);
// //   if (booking.status === 'cancelled') {
// //     throw new DomainError('This booking has already been cancelled.', 'INVALID_STATE');
// //   }

// //   const tier = store.tiers.get(booking.tierId);
// //   if (tier === undefined) {
// //     throw new DomainError('The booking ticket tier was not found.', 'NOT_FOUND');
// //   }
// //   if (!Number.isSafeInteger(tier.sold) || tier.sold < booking.quantity) {
// //     throw new DomainError('The ticket tier inventory is inconsistent.', 'INVALID_STATE');
// //   }

// //   booking.status = 'cancelled';
// //   tier.sold -= booking.quantity;
// //   return booking;
// // }

// // export function findBookingByReference(store, reference) {
// //   assertStore(store);
// //   return getBookingByReference(store, reference);
// // }

// // export function joinWaitlist(store, options = {}) {
// //   assertStore(store);
// //   assertOptions(options, 'waitlist entry');
// //   const { tierId, attendeeName } = options;

// //   const tier = getTier(store, tierId);
// //   const name = requiredText(attendeeName, 'attendeeName');
// //   if (tier.sold < tier.capacity) {
// //     throw new DomainError('The ticket tier is not sold out.', 'NOT_SOLD_OUT');
// //   }

// //   let queue = store.waitlists.get(tier.id);
// //   if (queue === undefined) {
// //     queue = new Queue();
// //     store.waitlists.set(tier.id, queue);
// //   }

// //   const entry = {
// //     id: newId(),
// //     tierId: tier.id,
// //     attendeeName: name,
// //     joinedAt: new Date().toISOString(),
// //   };

// //   queue.enqueue(entry);
// //   return entry;
// // }
