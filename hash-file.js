const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

function keccak256(bytes) {
  if (require.resolve.paths('ethers').some(dir => fs.existsSync(path.join(dir, 'ethers', 'package.json')))) {
    return require('ethers').keccak256(bytes);
  }

  // Git for Windows includes OpenSSL. Use its Keccak digest for offline runs.
  const gitOpenSSL = path.join(process.env.ProgramFiles || '', 'Git', 'usr', 'bin', 'openssl.exe');
  const openssl = process.platform === 'win32' && fs.existsSync(gitOpenSSL) ? gitOpenSSL : 'openssl';
  const digest = execFileSync(openssl, ['dgst', '-keccak-256', '-binary'], { input: bytes });
  return '0x' + digest.toString('hex');
}

if (require.main === module) {
  const filename = process.argv[2] || path.join(__dirname, 'candidate-dossier.enc');
  console.log('Portfolio hash:', keccak256(fs.readFileSync(filename)));
}

module.exports = { keccak256 };
