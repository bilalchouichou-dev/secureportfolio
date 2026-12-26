import { verifyMessage } from 'ethers';
import { MAX_BYTES, uploadMessage } from '../../../lib/contract.js';

export async function POST(request) {
  const origin = new URL(request.url).origin;
  if (request.headers.get('origin') !== origin) return Response.json({ error: 'Invalid origin.' }, { status: 403 });
  if (!process.env.PINATA_JWT) return Response.json({ error: 'Set PINATA_JWT in .env.local and restart the server.' }, { status: 503 });
  try {
    const { account, digest, time, signature } = await request.json();
    if (!Number.isSafeInteger(time) || Math.abs(Date.now() - time) > 120000 || !/^0x[\da-f]{64}$/i.test(digest)) {
      throw new Error('Invalid upload request.');
    }
    const signer = verifyMessage(uploadMessage(origin, account, digest, time), signature);
    const allowed = (process.env.UPLOAD_WALLETS || '0x1160b3e9539df7534ace9dab9f74dd7679072fd6').toLowerCase().split(',').map(a => a.trim());
    if (signer.toLowerCase() !== account.toLowerCase() || !allowed.includes(signer.toLowerCase())) {
      return Response.json({ error: 'This wallet is not configured for uploads. Check UPLOAD_WALLETS on the server.' }, { status: 403 });
    }
  } catch {
    return Response.json({ error: 'The wallet upload signature is invalid or expired.' }, { status: 400 });
  }
  let response;
  try {
    response = await fetch('https://uploads.pinata.cloud/v3/files/sign', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + process.env.PINATA_JWT, 'Content-Type': 'application/json' },
      body: JSON.stringify({ network: 'public', date: Math.floor(Date.now() / 1000), expires: 120, filename: 'candidate-dossier.enc', max_file_size: MAX_BYTES }),
      signal: AbortSignal.timeout(15000),
      cache: 'no-store'
    });
  } catch {
    return Response.json({ error: 'The app server could not reach uploads.pinata.cloud to request an upload URL.' }, { status: 502 });
  }
  if (!response.ok) {
    const hint = response.status === 401 ? ' Check the Pinata JWT.' : response.status === 403 ? ' Check the token’s org:files:write permission.' : '';
    return Response.json({ error: 'Pinata rejected the signing request (HTTP ' + response.status + ').' + hint }, { status: 502 });
  }
  try {
    const { data } = await response.json();
    if (typeof data !== 'string' || new URL(data).origin !== 'https://uploads.pinata.cloud') throw new Error();
    return Response.json({ url: data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ error: 'Pinata responded, but the signing response did not contain a valid upload URL.' }, { status: 502 });
  }
}
