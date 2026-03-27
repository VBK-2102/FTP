# DocShare Project Guide

## 📋 Project Overview

**DocShare** is a full-stack blockchain document transfer system with steganography. It enables secure document sharing with immutable blockchain verification and hidden data delivery via email.

### Two Main Components

- **DocsenderB** — Backend (Node.js + Express) — Handles storage, image generation, email, blockchain
- **DocsenderF** — Frontend (React + Vite) — Web UI for document management and transfer

---

## 🏗️ Architecture & How It Works

### **The Complete Flow**

#### 1. **User Uploads a Document** (Sender Page)
- Frontend sends `POST /api/documents` with file, category, description
- Backend stores file in MongoDB GridFS
- Keccak256 hash computed for integrity
- Response includes document ID and hash

#### 2. **User Selects Document to Send**
- Frontend fetches list from `GET /api/documents`
- User enters recipient email
- User connects MetaMask wallet
- User clicks "Upload & Send"

#### 3. **Backend Generates Steganographic Images**
- Creates random UUID token
- Splits token into two halves
- Embeds each half into colorful PNG using LSB (Least Significant Bit) steganography
- Returns images as base64 data URLs

#### 4. **Blockchain Storage** (Optional)
- If wallet connected, calls smart contract `storeDocument(receiverHash, docHash)`
- Records immutable proof on Sepolia testnet

#### 5. **Email Delivery**
- Sends email to recipient with both steganographic images embedded
- Includes link to Combiner page

#### 6. **Receiver Extracts Token from Images**
- Uploads both images to Combiner page (`/combine`)
- Frontend extracts embedded token from LSB of pixel data
- Combines both halves to reconstruct full UUID token

#### 7. **Receiver Downloads Document**
- Token sent to `GET /api/resolve?token=...` to get download URL
- `GET /api/download/:id?token=...` serves file from GridFS

#### 8. **Verification** (Optional)
- Call `GET /api/verify?token=...` to confirm authenticity on blockchain

---

## 🗂️ Project Structure

```
FTP/
├── DocsenderB/                  # Backend
│   ├── src/
│   │   ├── index.js             # Main Express app, all API routes
│   │   ├── steganography.js     # LSB steganography (Jimp fallback)
│   │   ├── contract.js          # Smart contract ABI & address
│   │   ├── verify.js            # Blockchain verification
│   │   ├── check-db.js          # MongoDB utilities
│   │   └── restore-hashes.js    # Hash recovery tool
│   ├── package.json
│   ├── package-lock.json
│   ├── .env                     # DB, SMTP, blockchain credentials
│   ├── .gitignore
│   └── DEPLOY.md                # Deployment guide
│
└── DocsenderF/                  # Frontend
    ├── src/
    │   ├── main.jsx             # React Router (BrowserRouter)
    │   ├── sender.jsx           # Upload & send documents
    │   ├── combiner.jsx         # Extract token from images
    │   ├── Leading.jsx          # Landing/hero page
    │   ├── components.jsx       # UI components (Button, Card, Input)
    │   ├── config.js            # API_BASE_URL config
    │   ├── steganography.js     # Browser LSB extraction
    │   ├── index.css            # Styling
    │   └── vite-plugin-react-swc.d.ts
    ├── index.html               # Entry point
    ├── package.json
    ├── package-lock.json
    ├── postcss.config.cjs
    ├── vite.config.js
    ├── .env                     # Frontend env (optional)
    ├── .gitignore
    ├── vercel.json              # Vercel SPA rewrite config
    └── DEPLOY.md                # Deployment guide
```

---

## 🔐 Key Components Explained

### **Backend: DocsenderB/src/index.js**

#### API Routes

| Route | Method | Purpose |
|-------|--------|---------|
| `/api/health` | GET | Server health check |
| `/api/documents` | GET | List all stored documents |
| `/api/documents` | POST | Upload new document (multipart) |
| `/api/send` | POST | Generate images, email, blockchain storage |
| `/api/resolve` | GET | Get download URL from token |
| `/api/download/:id` | GET | Download file from GridFS (requires token) |
| `/api/verify` | GET | Check blockchain authenticity |
| `/api/transfer` | POST | Transfer document ownership on-chain |

#### Key Setup Components

1. **MongoDB Connection**
   - Stores documents metadata, file chunks (GridFS), and access tokens
   - Collections: `documents`, `docs.files`, `docs.chunks`, `links`

2. **Email (Nodemailer)**
   - Sends steganographic images embedded in HTML email
   - SMTP configured via environment variables

3. **Blockchain (ethers.js)**
   - Connects to Sepolia testnet via Alchemy RPC
   - Calls smart contract to store/verify document hashes
   - Requires private key for wallet signing

4. **Steganography (Jimp/Canvas)**
   - Tries native `canvas` first for performance
   - Falls back to pure JavaScript `jimp` for compatibility
   - Uses LSB encoding for hidden data

### **Frontend: DocsenderF/src/**

#### Main Files

1. **main.jsx** — React Router Setup
   - BrowserRouter with routes: `/`, `/send`, `/combine`
   - Layout component with header navigation
   - Leading component for landing page

2. **sender.jsx** — Upload & Send Logic
   - Document list fetched from API
   - File upload with category/description
   - MetaMask wallet connection
   - Send flow: document → steganographic images → email

3. **combiner.jsx** — Extract & Download
   - Upload two steganographic images
   - Extract LSB bits to reconstruct token
   - Call `/api/resolve` to get download link
   - Download file from `/api/download/:id`

4. **config.js** — Configuration
   - `API_BASE_URL` from `process.env.REACT_APP_API_BASE_URL`
   - Falls back to `http://localhost:5000` for local dev

5. **steganography.js** — Browser-side LSB Extraction
   - Reads pixel data from canvas
   - Extracts LSB bits
   - Reconstructs original data

---

## 💾 Data & Storage

### **MongoDB (Atlas)**

| Collection | Purpose |
|-----------|---------|
| `documents` | File metadata (name, category, hash) |
| `docs.files` | GridFS file metadata |
| `docs.chunks` | GridFS file binary chunks |
| `links` | Access tokens with expiration (7 days) |

### **Blockchain (Sepolia Testnet)**

Smart contract stores:
- `docHash` — Keccak256 of document
- `receiverHash` — Keccak256 of recipient email
- `sender` — Wallet address that stored it
- `timestamp` — Block timestamp

---

## 🚀 How to Run Locally

### **Prerequisites**
- Node.js 16+ and npm
- MongoDB Atlas account (or local MongoDB)
- MetaMask browser extension
- Gmail account with app password (optional, for local email testing)
- Sepolia testnet ETH (for blockchain testing)

---

### **Step 1: Setup Backend**

#### Install Dependencies
```powershell
cd c:\Users\Admin\Desktop\FTP\DocsenderB
npm ci
```

#### Configure `.env`

Edit `DocsenderB/.env`:

```dotenv
# Server
PORT=5000
CLIENT_URL=http://localhost:5173

# MongoDB
MONGODB_URI=mongodb+srv://admin123:WHDwvBqNBUVwQcqn@cluster0.7ttpes6.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0
DB_NAME=qr_doc2

# SMTP (Email) — Optional for local testing
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SENDER_EMAIL=your-email@gmail.com

# Blockchain (Sepolia Testnet)
RPC_URL=https://eth-sepolia.g.alchemy.com/v2/YOUR_ALCHEMY_KEY
PRIVATE_KEY=0x... (your private key)
CONTRACT_ADDRESS=0x121B48de8BE585ffe1a7B4f5A7dfe24bc792A34f
```

**Notes:**
- **MongoDB**: Use provided URI or create your own Atlas account
- **Gmail App Password**: Go to Account → Security → App Passwords (Mail)
- **Alchemy Key**: Sign up at alchemy.com, create Sepolia app, copy API key
- **Private Key**: Get from MetaMask (Settings → Security & Privacy → Show Private Key)
- **Keep `.env` in `.gitignore`** — Never commit secrets

#### Start Backend

```powershell
cd DocsenderB
npm run dev
```

**Expected Output:**
```
[MongoDB] Connected
[Blockchain] Setup complete with contract at: 0x121B48de8BE585ffe1a7B4f5A7dfe24bc792A34f
Server listening on 5000
```

---

### **Step 2: Setup Frontend**

In a **new PowerShell terminal**:

#### Install Dependencies
```powershell
cd c:\Users\Admin\Desktop\FTP\DocsenderF
npm ci
```

#### Configure `.env` (Optional)

Create `DocsenderF/.env` if you want to override API URL:

```dotenv
REACT_APP_API_BASE_URL=http://localhost:5000
```

(If not set, defaults to `http://localhost:5000` for local dev)

#### Start Frontend

```powershell
cd DocsenderF
npm run dev
```

**Expected Output:**
```
  VITE v5.4.0  ready in XXX ms

  ➜  Local:   http://localhost:5173/
  ➜  Press q to quit
```

---

### **Step 3: Open in Browser**

1. Go to `http://localhost:5173`
2. You'll see the landing page
3. Click "Open Sender" or navigate to `/send`
4. Click "Connect Wallet" (MetaMask will pop up)
5. Select account and approve connection

---

## 📤 Testing the Full Flow Locally

### **Test 1: Upload a Document**

1. On `/send` page, click "Upload Document"
2. Select a file (PDF, image, doc, etc.)
3. Choose category (e.g., "Legal")
4. Add description (optional)
5. Click "Upload"
6. Wait for success message
7. Document appears in the list

**Backend checks:**
- File saved to MongoDB GridFS
- Hash computed (Keccak256)
- Metadata stored in `documents` collection

---

### **Test 2: Send a Document**

1. On `/send` page, select an uploaded document from the list
2. Enter recipient email: `test@example.com` (any email works locally)
3. Ensure wallet is connected (shows connected address)
4. Click "Upload & Send"

**What Happens:**
- Backend generates 2 steganographic images (colorful PNGs with hidden token)
- Token stored in MongoDB `links` collection (7-day expiration)
- Blockchain transaction executed (if wallet has testnet ETH)
- Email sent (if SMTP configured; otherwise images returned in response)

**Backend Response:**
```json
{
  "success": true,
  "message": "Steganographic images emailed. Document hash stored on blockchain",
  "fileId": "ObjectId...",
  "emailId": "message-id@gmail.com",
  "docHashHex": "0x...",
  "receiverHashHex": "0x...",
  "blockchainStored": true,
  "image1": "data:image/png;base64,...",
  "image2": "data:image/png;base64,..."
}
```

---

### **Test 3: Extract & Download Document**

1. Save the two images from the response (right-click → Save Image As)
2. Navigate to `/combine` page in browser
3. Upload both images (order doesn't matter)
4. Click "Extract & Download"
5. Click the download link

**What Happens:**
- Frontend reads LSB from both images
- Extracts the two token halves
- Combines them to form UUID token
- Calls `/api/resolve?token=...` to get download URL
- Calls `/api/download/...?token=...` to download file

---

## 🔗 API Quick Reference (Testing with Curl)

### **Health Check**
```powershell
curl http://localhost:5000/api/health
# {"ok":true}
```

### **List Documents**
```powershell
curl http://localhost:5000/api/documents
# {"success":true,"documents":[{"id":"...","filename":"...","category":"...","docHashHex":"0x..."}]}
```

### **Upload Document**
```powershell
curl -X POST "http://localhost:5000/api/documents" `
  -F "file=@C:\path\to\file.pdf" `
  -F "category=Legal" `
  -F "description=Important document"
```

### **Send Document** (with stored docId)
```powershell
curl -X POST "http://localhost:5000/api/send" `
  -F "docId=<document-id>" `
  -F "toEmail=recipient@example.com" `
  -F "walletAddress=0x..."
```

### **Send Document** (upload new file)
```powershell
curl -X POST "http://localhost:5000/api/send" `
  -F "file=@C:\path\to\file.pdf" `
  -F "toEmail=recipient@example.com" `
  -F "walletAddress=0x..."
```

### **Resolve Token to Download URL**
```powershell
curl "http://localhost:5000/api/resolve?token=<uuid-token>"
# {"success":true,"downloadUrl":"http://localhost:5000/api/download/...?token=...","filename":"..."}
```

### **Verify Document on Blockchain**
```powershell
curl "http://localhost:5000/api/verify?token=<uuid-token>"
# {"success":true,"isValid":true,"docHashHex":"0x...","details":{"sender":"0x...","timestamp":"..."}}
```

---

## 🐛 Troubleshooting

### **Backend Fails to Start**

**Issue:** `Failed to connect to MongoDB`
- **Fix:** Check `MONGODB_URI` in `.env`; verify MongoDB Atlas is accessible; check firewall

**Issue:** `Blockchain Setup failed`
- **Fix:** This is non-fatal; blockchain features will be disabled; ensure RPC_URL is valid if needed

### **Frontend Shows "Failed to fetch"**

**Issue:** `Failed to load documents TypeError: Failed to fetch`
- **Fix:** Ensure backend is running on `http://localhost:5000`; check `REACT_APP_API_BASE_URL` in `.env` or config.js

### **MetaMask Connection Fails**

**Issue:** MetaMask popup won't appear or connection denied
- **Fix:** Install MetaMask extension; unlock your account; refresh page; ensure you're on the correct chain (or MetaMask will show switch chain prompt)

### **Email Doesn't Send**

**Issue:** Send succeeds but `emailError` in response
- **Fix:** Check SMTP credentials in `.env`; Gmail requires app password; use a transactional email service (SendGrid, Mailgun) if preferred
- **Workaround:** Images are returned in response; frontend can show download buttons

### **Image Extraction Fails**

**Issue:** Combiner page shows error extracting token
- **Fix:** Ensure both images came from the same `/api/send` response; try re-uploading or regenerating images

### **Blockchain Transaction Fails**

**Issue:** `Blockchain storeDocument failed` in logs
- **Fix:** Ensure wallet has testnet ETH; get Sepolia ETH from faucet (https://sepoliafaucet.com); verify `PRIVATE_KEY` and `CONTRACT_ADDRESS` are correct

### **Build Issues**

**Issue:** `npm ci` fails or dependency conflicts
- **Fix:** Delete `node_modules` and `package-lock.json`; run `npm ci` again; ensure Node version is 16+

```powershell
rm -r node_modules
rm package-lock.json
npm ci
```

---

## 📝 Development Notes

### **Local Development Workflow**

1. **Backend Hot Reload:** `npm run dev` with nodemon — restarts on file changes
2. **Frontend Hot Reload:** `npm run dev` with Vite — auto-reloads on file changes
3. **Testing:** Use Postman/Insomnia or curl for API endpoint testing before frontend
4. **Browser DevTools:** Network tab shows all API calls; Console shows errors

### **Building for Production**

**Backend:** No build step; deploy `src/` directly with Node

**Frontend:** Build distribution
```powershell
cd DocsenderF
npm run build
# Creates `dist/` folder ready for Vercel/hosting
```

### **Environment Variables Checklist**

**Backend `.env` Required:**
- ✅ `MONGODB_URI` — MongoDB connection string
- ✅ `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` — Email configuration
- ✅ `RPC_URL` — Blockchain RPC endpoint
- ✅ `PRIVATE_KEY` — Wallet private key for blockchain

**Frontend (Optional):**
- ✅ `REACT_APP_API_BASE_URL` — Backend URL (defaults to `http://localhost:5000`)

---

## 🔒 Security Notes

1. **Never commit `.env`** — Use `.gitignore`
2. **Rotate credentials** if `.env` was exposed — Change MongoDB password, Gmail app password, private key
3. **Use environment variables** in production (Vercel, Render) instead of `.env` files
4. **Private Keys:** Store securely; use dedicated wallets for production
5. **Emails:** Use transactional email services (SendGrid, Mailgun) in production instead of personal Gmail

---

## 📚 Additional Resources

- **MongoDB**: https://www.mongodb.com/docs/
- **Express.js**: https://expressjs.com/
- **React**: https://react.dev
- **ethers.js**: https://docs.ethers.org/v6/
- **Steganography Concept**: LSB (Least Significant Bit) encoding in images
- **Sepolia Testnet**: https://sepolia.etherscan.io/

---

## 🎯 Next Steps

1. **Run locally** following the setup steps above
2. **Test the full flow** (upload → send → extract → download)
3. **Explore API endpoints** with curl or Postman
4. **Check logs** for debugging (browser console, server terminal)
5. **Deploy** when ready (see `DEPLOY.md` in each folder)

---

**Questions?** Check the logs, browser DevTools, or server terminal output for error details.
