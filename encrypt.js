const fs = require('node:fs');
const path = require('node:path');
const { createCipheriv, randomBytes } = require('node:crypto');

function encryptDossier() {
  const archive = fs.readFileSync(path.join(__dirname, 'candidate-dossier.zip'));
  const key = randomBytes(32);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(archive), cipher.final()]);

  // File format: 12-byte IV, 16-byte authentication tag, then ciphertext.
  const encrypted = Buffer.concat([iv, cipher.getAuthTag(), ciphertext]);
  const keyPath = path.join(__dirname, 'candidate-key.hex');
  const filePath = path.join(__dirname, 'candidate-dossier.enc');
  const created = [];
  try {
    for (const [target, data] of [[keyPath, key.toString('hex')], [filePath, encrypted]]) {
      const fd = fs.openSync(target, 'wx', 0o600);
      created.push(target);
      try {
        fs.writeFileSync(fd, data);
      } finally {
        fs.closeSync(fd);
      }
    }
  } catch (error) {
    for (const target of created) fs.unlinkSync(target);
    throw error;
  }
  console.log('Encrypted candidate-dossier.zip using AES-256-GCM.');
  console.log('IPFS upload: candidate-dossier.enc');
  console.log('Private key file: candidate-key.hex');
}

try {
  encryptDossier();
} catch (error) {
  console.error(error.code === 'EEXIST' ? 'Output already exists. Preserve the existing encrypted file and key together before generating another pair.' : error.message);
  process.exitCode = 1;
}
