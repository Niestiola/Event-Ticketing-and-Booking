import { referenceCode } from '../src/domain/ids.js';

const BOOKINGS = 100_000;
const LOOKUPS = 500;
// const bookings = Array.from({ length: BOOKINGS }, (_, index) => ({
//   reference: `BOOK-${index}`,
// }));
const list = [];
const map = new Map();
for (let i = 0; i < BOOKINGS; i+=1) {
  const booking = { reference: referenceCode(), number: i };
  list.push(booking);
  map.set(booking.reference, booking);
}

const targets = Array.from({ length: LOOKUPS }, () => list[Math.floor(Math.random() * BOOKINGS)].reference);

function time(label, lookup){
  const start = performance.now();
  for (const reference of targets) {
    lookup(reference);
  }
  const ms = performance.now() - start;
  console.log(`${label.padEnd(12)}: ${ms.toFixed(2).padStart(10)} ms for ${LOOKUPS} lookups`);
  return ms;
}

console.log(`${BOOKINGS.toLocaleString()} bookings in memory\n`);
const listMs = time('Array.find', (ref) => list.find((b) => b.reference === ref));
const mapMs = time('Map.get', (ref) => map.get(ref));
console.log(`\nThe Map was about ${Math.round(listMs / Math.max(mapMs, 0.001)).toLocaleString()}x faster than the Array.find`);
console.log('Now double BOOKINGS and run it again. Which number grows,and which one stay flat')

// const bookingsByReference = new Map(
//   bookings.map((booking) => [booking.reference, booking]),
// );
// const references = Array.from(
//   { length: LOOKUPS },
//   (_, index) => `BOOK-${BOOKINGS - 1 - ((index * 197) % BOOKINGS)}`,
// );

// const arrayStart = performance.now();
// for (const reference of references) {
//   bookings.find((booking) => booking.reference === reference);
// }
// const arrayMilliseconds = performance.now() - arrayStart;

// const mapStart = performance.now();
// for (const reference of references) {
//   bookingsByReference.get(reference);
// }
// const mapMilliseconds = performance.now() - mapStart;

// console.log(`Bookings: ${BOOKINGS.toLocaleString()}`);
// console.log(`Lookups: ${LOOKUPS.toLocaleString()}`);
// console.log(`Array.find: ${arrayMilliseconds.toFixed(2)} ms`);
// console.log(`Map.get:    ${mapMilliseconds.toFixed(2)} ms`);
// console.log(`Map speedup: ${(arrayMilliseconds / Math.max(mapMilliseconds, 0.001)).toFixed(1)}x`);
