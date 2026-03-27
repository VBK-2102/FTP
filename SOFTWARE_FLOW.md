# Software Flow — DocShare (Sequence / Data Flow)

This document describes the high-level sequence of actions and data flows across the system: sender UI → server → email → recipient UI → download/verify.

## Actors
- Sender: uploads or selects a stored document and chooses a recipient email.
- Backend (DocsenderB): stores files/metadata, generates tokens, stores hash on-chain (optionally), generates stego images, emails images, resolves tokens and streams files.
- Receiver: receives two stego images, extracts token, resolves and downloads file, verifies integrity.
- Blockchain: immutable store of (receiverHash, docHash) pairs for proof of integrity.

## Sequence — step-by-step
1. Sender chooses to upload new file or select stored file.
2. Client computes docHashHex (keccak256(file bytes)) and receiverHashHex (keccak256(emailLowerCase)).
3. Client optionally writes an on-chain record (MetaMask) by calling storeDocument(receiverHashHex, docHashHex).
4. Sender triggers /api/send: includes docId OR file data plus toEmail and hashes.
5. Server (POST /api/send):
   - If file: store file in GridFS and insert documents metadata
   - Generate a UUID token and create `links` DB entry { token, fileId, originalname, createdAt, expiresAt }
   - Attempt to store docHash + receiverHash on-chain using configured RPC + wallet (if not already present)
   - Use generateSplitSteganographicImages(token) to produce two LSB-stego images (image1, image2)
   - Email both images to recipient using nodemailer, embedding the images as inline attachments
   - If email fails, return images in JSON so the sender can deliver them manually
6. Recipient receives email (image1.png, image2.png)
7. Recipient opens Combiner UI → uploads both images → front-end extracts part1 & part2 from LSB, concatenates into token
8. Frontend calls /api/resolve?token to receive downloadUrl, filename, and onChainDocHash
9. Frontend calls /api/verify?token to trigger server verification of docHash on-chain (contract.verifyDocument) → returns validity & chain details
10. Recipient downloads via downloadUrl → server validates token and expiry and streams from GridFS

## Data items & transformations
- docHashHex = keccak256(fileBytes) (keccak256 returns 0x-prefixed hex)
- receiverHashHex = keccak256(utf8Lowercase(email)) (used as recipient binding in contract)
- token = uuid (random 128-bit type value with dashes removed) used to create access links
- Stego images contain LSB payloads (first 32 bits = length; next bits = token part)

## Failure modes & fallback behavior
- Email delivery failure → server returns images in API response
- Blockchain unconfigured (RPC_URL or PRIVATE_KEY missing) → server continues to operate without chain verification; verify endpoint returns maintenance-mode result
- Token expired (default 7 days) → /api/resolve returns 410

## Which files implement each step
- Frontend -> UI: `DocsenderF/src/sender.jsx`, `DocsenderF/src/combiner.jsx`, `DocsenderF/src/steganography.js`
- Backend -> APIs + stego: `DocsenderB/src/index.js`, `DocsenderB/src/steganography.js`, `DocsenderB/src/verify.js`, `DocsenderB/src/contract.js`

---

(Use this document as the canonical sequence for design, testing, and onboarding.)