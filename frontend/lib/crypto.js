const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');

export async function encrypt(bytes) {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes));
  const file = new Uint8Array(12 + sealed.length);
  file.set(iv);
  file.set(sealed.slice(-16), 12);
  file.set(sealed.subarray(0, -16), 28);
  return { file, key: hex(new Uint8Array(await crypto.subtle.exportKey('raw', key))) };
}

export async function decrypt(bytes, keyHex) {
  const value = keyHex.trim();
  if (!/^[a-f\d]{64}$/i.test(value)) throw new Error('Select a 64-character hexadecimal AES key.');
  if (bytes.length < 28) throw new Error('The encrypted archive is incomplete.');
  const raw = Uint8Array.from(value.match(/../g), pair => parseInt(pair, 16));
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  const sealed = new Uint8Array(bytes.length - 12);
  sealed.set(bytes.subarray(28));
  sealed.set(bytes.subarray(12, 28), sealed.length - 16);
  try {
    return await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(0, 12) }, key, sealed);
  } catch {
    throw new Error('Decryption failed. Check that the key belongs to this portfolio version.');
  }
}
