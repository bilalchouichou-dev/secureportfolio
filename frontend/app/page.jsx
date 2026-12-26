'use client';
import { useEffect, useRef, useState } from 'react';
import { BrowserProvider, Contract, getAddress, keccak256 } from 'ethers';
import { zipSync, strToU8 } from 'fflate';
import { ABI, ADDRESS, CHAIN, GATEWAY, MAX_BYTES, uploadMessage } from '../lib/contract.js';
import { decrypt, encrypt } from '../lib/crypto.js';

const starter = JSON.stringify({ personal: { name: '', email: '' }, academic: { institution: '', programme: '' }, professional: { objective: '' }, documents: [] }, null, 2);
const roles = ['Candidate', 'Recruiter', 'Verification'];
const descriptions = ['Prepare your application, publish a version and manage recruiter access.', 'Open a candidate’s authorized portfolio and retrieve its documents.', 'Compare the encrypted archive with its current on-chain record.'];

function saveFile(name, data) {
  const url = URL.createObjectURL(new Blob([data]));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function walletError(error) {
  if (error.code === 4001 || error.code === 'ACTION_REJECTED') return 'Wallet request cancelled.';
  if (error.code === 'BAD_DATA' && error.info?.method) {
    return 'The contract at ' + ADDRESS + ' returned an unreadable result for ' + error.info.method + ' on Ethereum Sepolia. Check that the deployed address and ABI match the instance used in Remix.';
  }
  return error.reason || error.shortMessage || error.message || 'Operation failed.';
}

function walletAddress(text) {
  return getAddress(text.trim());
}

async function ciphertext(record) {
  if (!/^(b[a-z2-7]+|Qm[1-9A-HJ-NP-Za-km-z]{44})$/.test(record.ipfsCID)) throw new Error('The contract returned an unsupported CID.');
  const response = await fetch('https://' + GATEWAY + '/ipfs/' + record.ipfsCID, { cache: 'no-store' });
  if (!response.ok) throw new Error('Gateway download failed (HTTP ' + response.status + ').');
  return new Uint8Array(await response.arrayBuffer());
}

function Card({ title, children }) {
  return <section className="card"><h2>{title}</h2>{children}</section>;
}

export default function Portfolio() {
  const [role, setRole] = useState('Candidate');
  const [account, setAccount] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [failed, setFailed] = useState(false);
  const [profile, setProfile] = useState(starter);
  const [documents, setDocuments] = useState([]);
  const [draft, setDraft] = useState(null);
  const [target, setTarget] = useState('');
  const [recruiter, setRecruiter] = useState('');
  const [result, setResult] = useState(null);
  const [keyFile, setKeyFile] = useState(null);
  const [verifyFile, setVerifyFile] = useState(null);
  const [receipt, setReceipt] = useState('');
  const wallet = useRef(null);

  const [injected, setInjected] = useState(null);
  useEffect(() => {
    function announce(event) {
      if (event.detail?.info?.rdns === 'io.rabby') setInjected(event.detail.provider);
    }
    if (window.ethereum?.isRabby) setInjected(window.ethereum);
    window.addEventListener('eip6963:announceProvider', announce);
    window.dispatchEvent(new Event('eip6963:requestProvider'));
    return () => window.removeEventListener('eip6963:announceProvider', announce);
  }, []);

  useEffect(() => {
    const provider = injected;
    if (!provider) return;
    function reset() {
      wallet.current = null;
      setAccount(''); setDraft(null); setResult(null); setReceipt(''); setKeyFile(null);
      setProfile(starter); setDocuments([]); setVerifyFile(null); setTarget(''); setRecruiter('');
      setStatus('Wallet changed. Connect the active account.'); setFailed(false);
    }
    provider.on?.('accountsChanged', reset);
    provider.on?.('chainChanged', reset);
    return () => {
      provider.removeListener?.('accountsChanged', reset);
      provider.removeListener?.('chainChanged', reset);
    };
  }, [injected]);

  async function connect() {
    if (!injected) throw new Error('Enable the Rabby browser extension for this site, then reload the page.');
    await injected.request({ method: 'eth_requestAccounts' });
    if (await injected.request({ method: 'eth_chainId' }) !== CHAIN) {
      try {
        await injected.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: CHAIN }] });
      } catch (error) {
        if (error.code !== 4902) throw error;
        await injected.request({ method: 'wallet_addEthereumChain', params: [{
          chainId: CHAIN, chainName: 'Ethereum Sepolia', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
          rpcUrls: ['https://ethereum-sepolia-rpc.publicnode.com'], blockExplorerUrls: ['https://sepolia.etherscan.io']
        }] });
      }
    }
    const provider = new BrowserProvider(injected);
    if ((await provider.getNetwork()).chainId !== BigInt(CHAIN)) throw new Error('Select Ethereum Sepolia and reconnect.');
    const signer = await provider.getSigner();
    wallet.current = { contract: new Contract(ADDRESS, ABI, signer), signer, address: await signer.getAddress() };
    setAccount(wallet.current.address);
    setStatus('Wallet connected.');
  }

  async function run(action) {
    if (busy) return;
    setBusy(true); setStatus(''); setFailed(false); setReceipt('');
    try { await action(); }
    catch (error) { setFailed(true); setStatus(walletError(error)); }
    finally { setBusy(false); }
  }

  function session() {
    if (!wallet.current) throw new Error('Connect your Rabby wallet first.');
    return wallet.current;
  }
  function check(active) {
    if (active !== wallet.current) throw new Error('Wallet changed. Reconnect and try again.');
  }
  async function confirm(tx, active) {
    setStatus('Waiting for transaction confirmation…');
    const mined = await tx.wait();
    check(active); setReceipt(mined.hash);
  }

  async function importFiles(files, folder) {
    const items = Array.from(files);
    if (!items.length) return;
    let nextProfile = profile;
    const next = new Map(folder ? [] : documents.map(doc => [doc.path, doc]));
    for (const file of items) {
      const path = folder ? file.webkitRelativePath.split('/').slice(1).join('/') : file.name;
      if (path === 'candidate-portfolio.json') {
        const parsed = JSON.parse(await file.text());
        if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object') throw new Error('Expected a JSON portfolio object.');
        nextProfile = JSON.stringify(parsed, null, 2);
      } else if (/\.pdf$/i.test(path)) next.set(path, { path, file });
    }
    setProfile(nextProfile); setDocuments([...next.values()]); setDraft(null);
    setStatus(next.size + ' PDF documents in the dossier.');
  }

  async function prepare() {
    const active = session();
    const json = JSON.parse(profile);
    if (!json?.personal?.name?.trim()) throw new Error('Enter the candidate name in personal.name.');
    if (!documents.length) throw new Error('Add at least one PDF.');
    if (documents.reduce((n, d) => n + d.file.size, 0) > MAX_BYTES) throw new Error('The dossier exceeds 50 MiB.');
    const titles = new Map((json.documents || []).map(doc => [doc.file, doc.title]));
    json.documents = documents.map(d => ({ title: titles.get(d.path) || d.file.name, file: d.path }));
    const files = { 'candidate-portfolio.json': strToU8(JSON.stringify(json, null, 2)) };
    for (const d of documents) files[d.path] = new Uint8Array(await d.file.arrayBuffer());
    const encrypted = await encrypt(zipSync(files, { level: 0 }));
    if (encrypted.file.length > MAX_BYTES) throw new Error('Encrypted dossier exceeds the upload limit of 50 MiB.');
    check(active);
    setDraft({ ...encrypted, digest: keccak256(encrypted.file), cid: '', saved: false });
    setStatus('Archive encrypted. Save its private key before publishing.');
  }

  async function publish() {
    const active = session();
    setStatus('Checking the deployed contract on Ethereum Sepolia…');
    const provider = active.signer.provider;
    if ((await provider.getNetwork()).chainId !== BigInt(CHAIN)) throw new Error('Select Ethereum Sepolia (chain 11155111) in Rabby and reconnect.');
    if (await provider.getCode(ADDRESS) === '0x') {
      throw new Error('Rabby returned no contract code at ' + ADDRESS + ' on Ethereum Sepolia (11155111). Check the deployment network and address in Remix. Upload stopped before Pinata.');
    }
    let update = true;
    try { await active.contract.getPortfolio(active.address); }
    catch (error) {
      if (error.reason !== 'Portfolio not found' && !String(error.shortMessage).includes('Portfolio not found')) throw error;
      update = false;
    }
    let cid = draft.cid;
    if (!cid) {
      setStatus('Sign the upload request in Rabby.');
      const time = Date.now();
      const signature = await active.signer.signMessage(uploadMessage(location.origin, active.address, draft.digest, time));
      const response = await fetch('/api/upload', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account: active.address, digest: draft.digest, time, signature }) });
      const signed = await response.json();
      if (!response.ok) throw new Error(signed.error || 'Upload authorization failed.');
      check(active); setStatus('Uploading encrypted archive to Pinata…');
      const form = new FormData();
      form.append('network', 'public');
      form.append('file', new Blob([draft.file], { type: 'application/octet-stream' }), 'candidate-dossier.enc');
      const upload = await fetch(signed.url, { method: 'POST', body: form });
      if (!upload.ok) throw new Error('Pinata upload failed (HTTP ' + upload.status + ').');
      cid = (await upload.json()).data?.cid;
      if (!cid) throw new Error('Pinata did not return a CID.');
      check(active); setDraft({ ...draft, cid });
    }
    check(active); setStatus('Confirm the portfolio transaction in Rabby.');
    const tx = update ? await active.contract.updatePortfolio(cid, draft.digest) : await active.contract.createPortfolio(cid, draft.digest);
    await confirm(tx, active);
    setDraft(null); setStatus('Portfolio published. CID: ' + cid);
  }

  async function access(action) {
    const active = session();
    const address = walletAddress(recruiter);
    if (action !== 'check') {
      const tx = action === 'grant' ? await active.contract.authorizeRecruiter(address) : await active.contract.revokeRecruiter(address);
      await confirm(tx, active);
    }
    const allowed = await active.contract.isRecruiterAuthorized(active.address, address);
    check(active); setStatus(allowed ? 'Recruiter access is authorized.' : 'Recruiter access is revoked or has never been granted.');
  }

  async function read(mode) {
    setResult(null);
    const active = session();
    const address = walletAddress(target);
    const record = await active.contract.getPortfolio(address);
    setStatus('Checking the encrypted archive against the contract…');
    const bytes = mode === 'verify' && verifyFile ? new Uint8Array(await verifyFile.arrayBuffer()) : await ciphertext(record);
    const digest = keccak256(bytes);
    const valid = digest === record.portfolioHash && await active.contract.isPortfolioHashValid(address, digest);
    check(active);
    setResult({ cid: record.ipfsCID, hash: record.portfolioHash, digest, version: String(record.version), valid });
    if (!valid) throw new Error('Integrity check failed. The encrypted file differs from the current portfolio.');
    if (mode === 'decrypt') {
      if (!keyFile) throw new Error('Select the AES key for this version.');
      const archive = await decrypt(bytes, await keyFile.text());
      check(active); saveFile('candidate-dossier-decrypted.zip', archive);
    } else if (mode === 'download') saveFile('candidate-dossier.enc', bytes);
    setStatus(mode === 'decrypt' ? 'Integrity verified. Decrypted ZIP downloaded.' : 'Integrity verified.');
  }

  function switchRole(value) {
    setRole(value); setStatus(''); setFailed(false); setResult(null); setReceipt(''); setKeyFile(null); setVerifyFile(null);
  }
  function fileInput(event, folder) {
    const files = Array.from(event.target.files); event.target.value = '';
    run(() => importFiles(files, folder));
  }
  return <main>
    <header><div className="brand"><span className="mark" aria-hidden="true">S</span> SecurePortfolio</div>
      <button className="wallet" disabled={busy} title={account || 'Connect Rabby'} onClick={() => run(connect)}>{account ? account.slice(0, 6) + '…' + account.slice(-4) : 'Connect Rabby'}</button></header>
    <nav aria-label="Workspaces">{roles.map(value => <button key={value} aria-current={value === role ? 'page' : undefined} disabled={busy} onClick={() => switchRole(value)}>{value}</button>)}</nav>
    <div className="heading"><div><h1>{role} workspace</h1><p>{descriptions[roles.indexOf(role)]}</p></div><span className="network">Ethereum Sepolia</span></div>
    <fieldset disabled={busy}>
    {role === 'Candidate' ? <div className="grid">
      <Card title="Application dossier">
        <label>Import dossier folder<input type="file" ref={el => el?.setAttribute('webkitdirectory', '')} multiple onChange={e => fileInput(e, true)}/></label>
        <label>Candidate profile · JSON<textarea value={profile} spellCheck={false} rows={10} onChange={e => { setProfile(e.target.value); setDraft(null); }}/></label>
        <label>Add supporting PDFs<input type="file" multiple accept=".pdf" onChange={e => fileInput(e, false)}/></label>
        {!!documents.length && <ul>{documents.map(d => <li key={d.path}><span>{d.path}</span><button className="link" aria-label={'Remove ' + d.path} onClick={() => { setDocuments(documents.filter(item => item !== d)); setDraft(null); }}>Remove</button></li>)}</ul>}
        <button disabled={!account} onClick={() => run(prepare)}>Encrypt dossier</button>
      </Card>
      <div className="stack"><Card title="Publish version"><p>Save the AES key for this version. The encrypted archive goes to IPFS; its CID and hash go to your contract.</p>
        {draft && <p className="mono">{draft.cid || draft.digest}</p>}
        <div className="actions"><button className="secondary" disabled={!draft} onClick={() => { saveFile('candidate-key-' + draft.digest.slice(2, 12) + '.hex', draft.key); setDraft({ ...draft, saved: true }); }}>Save AES key</button>
        <button disabled={!account || !draft?.saved} onClick={() => run(publish)}>Upload &amp; publish</button></div></Card>
        <Card title="Recruiter permissions"><label>Recruiter wallet<input value={recruiter} placeholder="0x…" onChange={e => setRecruiter(e.target.value)}/></label>
        <div className="actions">{[['grant','Authorize'],['revoke','Revoke'],['check','Check access']].map(([id,label]) => <button className={id === 'grant' ? '' : 'secondary'} key={id} disabled={!account || !recruiter} onClick={() => run(() => access(id))}>{label}</button>)}</div></Card></div>
    </div> : <div className="grid">
      <Card title={role === 'Recruiter' ? 'Open a portfolio' : 'Check file integrity'}>
        <label>Candidate wallet<input value={target} placeholder="0x…" onChange={e => { setTarget(e.target.value); setResult(null); setStatus(''); }}/></label>
        {role === 'Recruiter' ? <>
          <div className="actions"><button disabled={!account || !target} onClick={() => run(() => read('load'))}>Load portfolio</button>
          <button className="secondary" disabled={!account || !target} onClick={() => run(() => read('download'))}>Download encrypted file</button></div>
          <label>Private AES key (.hex)<input type="file" accept=".hex,text/plain" onChange={e => setKeyFile(e.target.files[0])}/></label>
          <button disabled={!keyFile || !account || !target} onClick={() => run(() => read('decrypt'))}>Verify &amp; decrypt ZIP</button>
        </> : <><label>Encrypted file (optional)<input type="file" accept=".enc" onChange={e => { setVerifyFile(e.target.files[0]); setResult(null); }}/></label>
          <p>Leave the file empty to verify the archive directly from the Pinata gateway.</p><button disabled={!account || !target} onClick={() => run(() => read('verify'))}>Verify integrity</button></>}
      </Card>
      <Card title="Verification result">{result ? <dl>{Object.entries({ Status: result.valid ? 'Verified' : 'Mismatch', Version: result.version, CID: result.cid, 'Registered Keccak-256': result.hash, 'File Keccak-256': result.digest }).map(([k,v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl> : <p>Load or verify a portfolio to see its CID, version and hash comparison.</p>}</Card>
    </div>}
    </fieldset>
    <div role="status" className={'status ' + (failed ? 'error' : '')}>{status || (busy ? 'Working…' : account ? 'Connected to Rabby.' : 'Connect Rabby to use the contract.')}{receipt && <div className="mono">Transaction · {receipt}</div>}</div>
    <footer>SecurePortfolio <span>Chain 11155111 · Contract {ADDRESS.slice(0,8)}…{ADDRESS.slice(-6)}</span></footer>
  </main>;
}
