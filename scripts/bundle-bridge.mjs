import { copyFile, readFile } from 'node:fs/promises';

const output = 'apps/auris-bridge/.output';
const { version } = JSON.parse(await readFile(output + '/chrome-mv3/manifest.json', 'utf8'));
await copyFile(
  output + '/aurisbridge-' + version + '-chrome.zip',
  'apps/auris-app/public/AURIS-Bridge.zip',
);
