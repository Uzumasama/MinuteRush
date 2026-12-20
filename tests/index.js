// Node's directory test command resolves index.js; test suites remain ES modules.
const { readdirSync } = require('node:fs');
const { pathToFileURL } = require('node:url');
const { join } = require('node:path');
for (const file of readdirSync(__dirname).filter(name => name.endsWith('.test.mjs'))) {
  import(pathToFileURL(join(__dirname, file)).href);
}
