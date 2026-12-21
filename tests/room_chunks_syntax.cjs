'use strict';
// Lazy room chunks are compiled as complete manifest sections when opened.
// A source fragment can start or end inside a closure owned by its section.
const { Script } = require('node:vm');
const { readSection } = require('./helpers/load_section.cjs');

for (const section of ['js-020b-xen-room-multitrack', 'js-020c-xen-room-psylab', 'js-020d-xen-room-xenpolar']) {
  new Script(readSection(section), { filename: section + '.js' });
  console.log('syntax ok', section);
}
