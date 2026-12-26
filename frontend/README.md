# SecurePortfolio frontend

Use Node.js 22.12 or newer and a browser with the Rabby extension enabled. From this directory, set `PINATA_JWT` in `.env.local` to a Pinata token with `org:files:write` permission, then run:

```powershell
npm.cmd install
npm.cmd run dev
```

Open http://localhost:3000 in that browser and click **Connect Rabby**. The app selects Ethereum Sepolia (chain 11155111). The candidate account from the workshop, `0x1160b3e9539df7534ace9dab9f74dd7679072fd6`, can use the server’s Pinata upload quota by default. To use another candidate account, set `UPLOAD_WALLETS` in the same environment file to a comma-separated list of candidate addresses and restart the server. This server setting only controls upload sponsorship. Recruiter permissions are managed by the deployed contract.

## Candidate

Import the existing `Candidate_Dossier` folder, or edit the JSON and add PDFs from scratch. Folder import keeps the relative paths. Edit the profile or replace supporting documents, encrypt the dossier and save the new private AES key. **Upload & publish** asks Rabby for an upload signature, sends the ciphertext to Pinata, then prompts for a contract transaction. It creates a portfolio the first time and updates the existing version afterward. If the transaction is rejected after upload, retry on the same screen to reuse the CID. Keep the private key for each version and share it privately with authorized recruiters.

Enter the recruiter's address to grant, revoke or check permission. To edit an existing archive, decrypt it using its version key, extract the ZIP locally and import the folder containing `candidate-portfolio.json`.

## Recruiter and verification

Switch to the recruiter account in Rabby, reconnect and enter the candidate wallet address. Loading checks contract access, fetches the registered CID through the configured Pinata gateway and compares the encrypted bytes with the current on-chain hash. Download the ciphertext or select the privately received key to decrypt the verified ZIP. The Verification tab can also check a separately downloaded encrypted file. After revocation, a fresh contract read should fail.

## Deployment

Use `frontend` as the Next.js project root on Vercel. Set the server environment variables there and run the normal Next.js build. The frontend uses the gateway `rose-definite-hedgehog-155.mypinata.cloud`. The Pinata JWT stays on the server. The browser downloads from the public gateway and needs read access to its pinned CIDs.

| Deployment detail | Value |
| --- | --- |
| Contract | `0x547F3bC1b2Ce29f626c371824a0f0b9d370742f1` |
| Deployer | `0x1160B3E9539Df7534ACe9dAB9F74DD7679072fD6` |
| Transaction | `0x6922ee757dcde63c2fd8a573a2ce644e1afce296aba126927d4a123f9746f343` |
| Block | 12336384 |
| Block hash | `0x6eb1d969d792bdf81c28a00dd9f8617f92a324907c21e9a27bd73291bdf68a43` |
