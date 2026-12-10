// version.js
'use strict';
let v = '1.0.0';
try {
  v = require('../../package.json').version || v;
} catch {}
module.exports = v;
