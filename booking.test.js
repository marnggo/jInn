// Run with: node booking.test.js
const assert = require('assert'), { quote } = require('./booking.js');
const stay = { arrive: '2027-01-15', leave: '2027-01-16', guests: 2, rate: 32000, sleeps: 2 };
assert.deepStrictEqual(quote(stay), { nights: 1, total: 64000 });
assert.deepStrictEqual(quote({ ...stay, leave: '2027-02-02' }), { nights: 18, total: 1152000 });
assert.strictEqual(quote({ ...stay, leave: stay.arrive }), null);
assert.strictEqual(quote({ ...stay, leave: '' }), null);
assert.strictEqual(quote({ ...stay, guests: 3 }), null);
console.log('booking ok');
