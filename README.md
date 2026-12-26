# SecurePortfolio

SecurePortfolio is a blockchain workshop project for sharing an encrypted candidate dossier with authorized recruiters. A Next.js app prepares a ZIP archive, encrypts it with AES-256-GCM, uploads the ciphertext to IPFS through Pinata, and records its CID and Keccak-256 hash in a Solidity contract on Ethereum Sepolia. Candidates can grant or revoke recruiter access; recruiters can check the hash and decrypt the archive with a key shared privately by the candidate.

## Project structure

| Path | Purpose |
| --- | --- |
| `SecurePortfolio.sol` | Portfolio versions, recruiter permissions, and integrity checks |
| `frontend/` | Next.js candidate, recruiter, and verification interface |
| `Candidate_Dossier/` | Fictional sample profile and supporting PDFs |
| `encrypt.js`, `decrypt.js` | Command-line AES-256-GCM archive tools |
| `hash-file.js`, `verify-hash.js` | Keccak-256 hashing and file verification tools |

## Run the app

Requirements: Node.js 22.12 or newer, a browser with Rabby, an Ethereum Sepolia wallet, and a Pinata JWT with `org:files:write` permission.

1. Create `frontend/.env.local` with `PINATA_JWT=your_token`. To sponsor uploads from a different candidate wallet, add `UPLOAD_WALLETS=0xYourWalletAddress` (comma-separated for multiple wallets).
2. In `frontend/`, run `npm install` and `npm run dev`.
3. Open <http://localhost:3000>, connect Rabby, and select Ethereum Sepolia.
4. Import the fictional `Candidate_Dossier/` folder or create your own profile and PDFs. Encrypt it, save the generated AES key privately, and choose **Upload & publish**.
5. Authorize a recruiter wallet in the candidate view. The recruiter can load the portfolio, compare the ciphertext hash with the on-chain value, and decrypt it using the privately shared key.

The app defaults to the deployed Sepolia contract at `0x547F3bC1b2Ce29f626c371824a0f0b9d370742f1`. Set `NEXT_PUBLIC_CONTRACT_ADDRESS` in `frontend/.env.local` to use another deployment. See [frontend/README.md](frontend/README.md) for the full workflow and deployment details.

## Command-line archive tools

To use the scripts, create `candidate-dossier.zip` locally, then run `node encrypt.js`. This creates `candidate-dossier.enc` and `candidate-key.hex`. Run `node hash-file.js candidate-dossier.enc` to calculate the hash to record on-chain, or `node verify-hash.js <on-chain-hash> candidate-dossier.enc` to verify a downloaded file. Run `node decrypt.js` to recover the ZIP with its matching key.

Keep the key, archives, and any real candidate records outside Git. The root `.gitignore` excludes generated archives, the key, environment files, and build dependencies. The included `Candidate_Dossier/` is fictional demonstration material.
