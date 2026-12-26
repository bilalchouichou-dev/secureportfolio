const fs = require('node:fs');
const path = require('node:path');
const { keccak256 } = require('./hash-file');

try {
  const [expected, file = path.join(__dirname, 'candidate-dossier.enc')] = process.argv.slice(2);
  if (!/^0x[0-9a-f]{64}$/i.test(expected || '')) {
    throw new Error('Usage: node verify-hash.js <on-chain bytes32 hash> [encrypted-file]');
  }
  const actual = keccak256(fs.readFileSync(file));
  console.log('Downloaded file hash:', actual);
  if (actual !== expected.toLowerCase()) throw new Error('Integrity check failed: hash mismatch.');
  console.log('Integrity verified: the file matches the supplied on-chain hash.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
