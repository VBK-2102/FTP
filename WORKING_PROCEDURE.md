# Working Procedure — DocShare (How to use & Admin operations)

This file explains step-by-step operational procedures for everyday use (send / receive) and admin tasks (deployment, maintenance).

---

## Quick startup (developer / admin)
1. Create an .env file with required environment variables for backend.
   - MONGODB_URI (e.g., mongodb connection string)
   - DB_NAME (default: qr_doc2)
   - SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SENDER_EMAIL
   - RPC_URL (optional if using blockchain), PRIVATE_KEY, CONTRACT_ADDRESS
   - API_URL, CLIENT_URL, PORT

2. Start backend (DocsenderB)

```powershell
cd DocsenderB
npm install
npm run dev    # development mode (nodemon)
# or production
npm start
```

3. Start frontend (DocsenderF)

```powershell
cd DocsenderF
npm install
npm run dev    # Vite dev server
```

4. Verify services:
   - Backend health: GET /api/health
   - Frontend: open the Vite dev URL (often http://localhost:5173)

---

## Send documents (Sender UI)
1. Connect Web3 wallet (MetaMask) from the Sender page.
2. Upload a new file or select a stored document from the collection.
3. For upload flow, the client computes docHashHex and attempts to write `storeDocument(receiverHash, docHash)` to blockchain — you'll sign this via the wallet.
4. After on-chain write (optional), the client uploads file to server (GridFS). Server creates a `links` token and tries to store doc/receiver hash on-chain if not provided.
5. Server generates two steganographic images and emails them to recipient; if email fails, the server returns the images in response.

Notes:
- On-chain write reduces trust dependency on the email channel (proves integrity on-chain).
- The server sets token expiry to 7 days by default. Links expire and are no longer resolvable.

---

## Receive documents (Receiver / Combiner UI)
1. Receive two images via email.
2. Open the Combiner UI and upload both images.
3. Combiner extracts LSB data from both images and reconstructs token.
4. Click "Get Link" to call /api/resolve?token=…; you'll get a download URL and file details.
5. (Optional) Click "Verify Authenticity" to call /api/verify?token=… — server will check blockchain and return provenance (sender, timestamp, owner). If not found, server attempts to store the hash.
6. Click Download to get the file (server will validate token + expiry then stream from GridFS).

---

## Admin & maintenance
- restore-hashes.js — iterate `links` DB records and ensure docHashHex are stored on-chain.
- check-db.js — CLI script to output `links` collection for inspection.
- Changing token expiry: modify server code in `src/index.js` (expiresAt calculation) and redeploy.

---

## Troubleshooting
- Email fails: see backend logs — images are returned in API response, so sender can forward manually.
- Blockchain failures: check RPC_URL, PRIVATE_KEY, and that the wallet has gas. Server continues in non-blockchain mode when contract is not configured.
- Large files: GridFS is used; upload file size is limited in multer configuration (50 MB in server config).

---

## Security & operational notes
- Use HTTPS in production for both client and server.
- Keep PRIVATE_KEY secure; prefer dedicated node/account with limited funds for production.
- Monitor DB retention for `links` and `documents` — decide on retention policy or archival as needed.

---

This procedure file is intended to be a practical, runnable guide for developers, operators, and end users.
