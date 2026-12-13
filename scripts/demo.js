// Run with: npm run demo
// A guided tour of the Build 1 domain logic in the terminal.

import {
  createStore,
  createEvent,
  addTier,
  bookTickets,
  cancelBooking,
  joinWaitlist,
  offerNextOnWaitlist,
  findBookingByReference,
  seatsLeft,
} from '../src/domain/inventory.js';
import { DomainError } from '../src/domain/errors.js';

const store = createStore();

const event = createEvent(store, {
  title: 'Lagos Tech Meetup',
  city: 'Lagos',
  venue: 'Yaba Hub',
  startsAt: '2026-12-05T17:00:00Z',
  organizerId: 'organizer-1',
});
const tier = addTier(store, event.id, { name: 'General', priceCents: 500_000, capacity: 3 });
console.log(`Created "${event.title}" with ${tier.capacity} seats in ${tier.name}.\n`);

function attempt(label, action) {
  try {
    const result = action();
    console.log(`OK    ${label}`);
    return result;
  } catch (error) {
    if (!(error instanceof DomainError)) throw error;
    console.log(`FAIL  ${label} -> ${error.code}: ${error.message}`);
    return undefined;
  }
}

const ada = attempt('Ada books 2 tickets', () => bookTickets(store, tier.id, 'ada', 2));
attempt('Bayo books 2 tickets (only 1 left)', () => bookTickets(store, tier.id, 'bayo', 2));
attempt('Bayo books 1 ticket', () => bookTickets(store, tier.id, 'bayo', 1));
console.log(`\nSeats left: ${seatsLeft(tier)}\n`);

attempt('Chidi joins the waitlist for 2 seats', () => joinWaitlist(store, tier.id, 'chidi', 2));
attempt('Dayo joins the waitlist for 1 seat', () => joinWaitlist(store, tier.id, 'dayo', 1));

console.log(`\nLooking Ada's booking up by reference ${ada.reference}:`);
console.log(findBookingByReference(store, ada.reference));

console.log();
attempt('Ada cancels', () => cancelBooking(store, ada.reference));
console.log(`Seats left: ${seatsLeft(tier)}`);

const offer = offerNextOnWaitlist(store, tier.id);
console.log('Next on the waitlist:', offer);









// import {
//   addTier,
//   bookTickets,
//   cancelBooking,
//   createEvent,
//   createStore,
//   findBookingByReference,
//   joinWaitlist,
//   offerNextOnWaitlist,
//   seatsLeft,
// } from '../src/domain/inventory.js';
// import { DomainError } from '../src/domain/errors.js';

// const store = createStore();
// const event = createEvent(store, {
//   title: 'Lagos Summer Music Festival',
//   city: 'Lagos',
//   venue: 'Waterfront Arena',
//   startsAt: '2027-07-18T18:00:00Z',
//   organizerId: 'organizer-1',
// });
// const general = addTier(store, event.id, {
//   name: 'General',
//   priceCents: 25000,
//   capacity: 3,
// });

// console.log(`Event: ${event.title} - ${general.capacity} seats in ${general.name} tickets. \n`);

// function attempt(label, action) {
//   try{
//     const result = action();
//     console.log(`OK   ${label}`);
//     return result;
//   } catch (error) {
//     if(!(error instanceof DomainError)) throw error;
//     console.error(`FAILED ${label} -> ${error.code}: ${error.message}`);
//     return undefined;
//   }
// }

// const ada = attempt('Ada books 2 tickets', () => bookTickets(store, general.id, 'Ada', 2));
// attempt('Bayo books 2 tickets', () => bookTickets(store, general.id, 'Bayo', 2));
// attempt('bayo books 1 ticket', () => bookTickets(store, general.id, 'Chidi', 1));
// console.log(`\nSeats left: ${seatsLeft(general.id)}\n`);

// attempt('Chidi joins the waitlist for 2 seats', () => joinWaitlist(store, general.id, 'Chidi', 2));
// attempt('Dayo joins the waitlists for 1 seats', ()=> joinWaitlist(store, general.id, 'Dayo', 1));

// console.log(`\nLooking Ada's booking by reference: ${ada.reference}:`);
// console.log(findBookingByReference(store, ada.reference));


// console.log();
// console.log('Ada cancels her booking', () => cancelBooking(store, ada.reference));
// console.log(`\nSeats left: ${seatsLeft(general.id)}\n`);

// const offer = offerNextOnWaitlist(store, general.id);
// console.log('\nOffer next on waitlist:', offer);







// const adaBooking = bookTickets(store, {
//   tierId: general.id,
//   attendeeName: 'Ada',
//   quantity: 2,
// });
// console.log(`Ada booked ${adaBooking.quantity}; reference ${adaBooking.reference}.`);
// console.log(`${general.capacity - general.sold} ticket left.`);

// try {
//   bookTickets(store, {
//     tierId: general.id,
//     attendeeName: 'Bayo',
//     quantity: 2,
//   });
// } catch (error) {
//   if (!(error instanceof DomainError)) {
//     throw error;
//   }
//   console.log(`Bayo's request for 2 was refused: ${error.code}.`);
// }

// bookTickets(store, {
//   tierId: general.id,
//   attendeeName: 'Chidi',
//   quantity: 1,
// });
// console.log('The event is sold out.');

// joinWaitlist(store, { tierId: general.id, attendeeName: 'Dara' });
// joinWaitlist(store, { tierId: general.id, attendeeName: 'Efe' });
// console.log('Dara and Efe joined the waitlist.');

// const foundBooking = findBookingByReference(store, adaBooking.reference);
// console.log(`Lookup ${adaBooking.reference}: ${foundBooking.attendeeName}'s booking.`);

// cancelBooking(store, adaBooking.reference);
// const nextInLine = store.waitlists.get(general.id).peek();
// console.log(`Ada cancelled; ${general.capacity - general.sold} tickets are available again.`);
// console.log(`Next in line: ${nextInLine.attendeeName}.`);
