const fs = require('node:fs');
const path = require('node:path');
const { createDecipheriv } = require('node:crypto');

try {
  const [
    encryptedFile = path.join(__dirname, 'candidate-dossier.enc'),
    keyFile = path.join(__dirname, 'candidate-key.hex'),
    output = path.join(__dirname, 'candidate-dossier-decrypted.zip'),
  ] = process.argv.slice(2);

  const keyHex = fs.readFileSync(keyFile, 'utf8').trim();
  if (!/^[0-9a-f]{64}$/i.test(keyHex)) throw new Error('Expected a 32-byte hex key.');
  const data = fs.readFileSync(encryptedFile);
  if (data.length < 28) throw new Error('Incomplete encrypted file: missing IV or tag.');

  // encrypt.js stores the 12-byte IV and 16-byte tag before the ciphertext.
  const decipher = createDecipheriv('aes-256-gcm', Buffer.from(keyHex, 'hex'), data.subarray(0, 12));
  decipher.setAuthTag(data.subarray(12, 28));
  const archive = Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]);

  // final() authenticates the archive before any plaintext is written.
  const fd = fs.openSync(output, 'wx', 0o600);
  try {
    fs.writeFileSync(fd, archive);
  } catch (error) {
    fs.closeSync(fd);
    fs.unlinkSync(output);
    throw error;
  }
  fs.closeSync(fd);
  console.log('Decrypted ZIP:', output);
} catch (error) {
  console.error(error.code === 'EEXIST' ? 'Output already exists. Choose a new output path.' : error.message);
  process.exitCode = 1;
}
