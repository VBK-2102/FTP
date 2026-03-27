# DocShare Blockchain Setup Guide

## 🔗 Blockchain Overview

DocShare uses **Ethereum (Sepolia Testnet)** for immutable document verification and non-repudiation. When you send a document, the system:

1. Computes `Keccak256` hash of the document
2. Computes `Keccak256` hash of recipient email
3. Stores both hashes on-chain via smart contract
4. Records sender wallet address and timestamp
5. Returns blockchain proof for verification

---

## 📋 Prerequisites

Before setting up blockchain, you need:

1. **MetaMask Browser Extension** — For wallet connection
   - Download: https://metamask.io/
   - Install and create account

2. **Sepolia Testnet ETH** — For paying transaction gas fees
   - Get free testnet ETH: https://sepoliafaucet.com/
   - Note: You'll need actual ETH (~$0.50–$2.00 per transaction)

3. **Alchemy RPC Provider** — To connect to Ethereum
   - Sign up: https://www.alchemy.com/
   - Create free account and app

4. **Private Key** — From your MetaMask wallet
   - Used by backend to sign transactions

---

## 🔧 Step 1: Create Alchemy App (RPC Provider)

### What is Alchemy?
Alchemy provides a remote procedure call (RPC) endpoint to interact with Ethereum blockchain without running your own node.

### Steps:

1. Go to **https://www.alchemy.com/**
2. Click **Sign Up** (top right)
3. Create account with email/password
4. Verify email
5. Dashboard → **Create App**
6. Set:
   - **Chain**: Ethereum
   - **Network**: Sepolia
   - **Name**: DocShare (or similar)
7. Click **Create App**
8. Click on your app
9. Click **API Key** button (top right)
10. Copy the **HTTPS URL** — This is your `RPC_URL`

**Example RPC URL:**
```
https://eth-sepolia.g.alchemy.com/v2/YOUR_API_KEY_HERE
```

---

## 💰 Step 2: Get Sepolia Testnet ETH

### Why do you need testnet ETH?
Each blockchain transaction costs "gas" (transaction fee). Sepolia ETH is free but only works on testnet.

### Steps to Get Free Testnet ETH:

1. **Open MetaMask** → Select account
2. **Copy wallet address** (click icon next to account name)
3. Go to **https://sepoliafaucet.com/**
4. Paste wallet address
5. Click **Send Me ETH**
6. Wait ~1 minute
7. MetaMask will show balance update

**Alternative Faucets:**
- https://www.infura.io/faucet/sepolia
- https://ethereum-sepolia.publicnode.com/ (use PoW faucet)

**Expected Balance:**
- 0.05 Sepolia ETH (from sepoliafaucet.com)
- Enough for ~25 transactions

---

## 🔑 Step 3: Get Your Private Key from MetaMask

### ⚠️ WARNING: SECURITY CRITICAL
**Never share your private key. Anyone with it can steal all your funds.**

### Steps:

1. Open **MetaMask** extension
2. Click **three dots** (⋯) → **Account Details**
3. Click **Show Private Key**
4. Enter password
5. **Copy private key** (starts with `0x`)

**Format:**
```
0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef
```

---

## 📝 Step 4: Configure Backend `.env`

Edit `DocsenderB/.env` and add/update:

```dotenv
# ========== BLOCKCHAIN CONFIGURATION ==========

# RPC Provider (from Alchemy)
# Get from: https://www.alchemy.com/ → Your App → API Key
RPC_URL=https://eth-sepolia.g.alchemy.com/v2/YOUR_ALCHEMY_API_KEY

# Private Key (from MetaMask)
# Get from: MetaMask → Account Details → Show Private Key
# ⚠️ NEVER commit this to git!
PRIVATE_KEY=0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef

# Smart Contract Address (already deployed)
# This is the DocShare contract on Sepolia testnet
CONTRACT_ADDRESS=0x121B48de8BE585ffe1a7B4f5A7dfe24bc792A34f

# ========== EXISTING CONFIGURATION ==========
PORT=5000
MONGODB_URI=mongodb+srv://admin123:WHDwvBqNBUVwQcqn@cluster0.7ttpes6.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0
SMTP_HOST=smtp.gmail.com
# ... other env vars
```

**Important Notes:**
- Replace `YOUR_ALCHEMY_API_KEY` with actual key from Alchemy
- Replace `0x1234...` with actual private key from MetaMask
- **Keep in `.gitignore`** — Never commit `.env`

---

## ✅ Step 5: Verify Blockchain Setup

### Test 1: Check Backend Logs

1. Start backend:
```powershell
cd DocsenderB
npm run dev
```

2. Look for this output:
```
[Blockchain] Setup complete with contract at: 0x121B48de8BE585ffe1a7B4f5A7dfe24bc792A34f
```

✅ If you see this, blockchain is configured correctly!

❌ If you see `[Blockchain] Setup failed`, check:
- RPC_URL is correct
- PRIVATE_KEY is valid 32-byte hex string (starts with 0x)
- CONTRACT_ADDRESS is correct

### Test 2: Send a Document with Blockchain

1. Start frontend:
```powershell
cd DocsenderF
npm run dev
```

2. Navigate to http://localhost:5173/send
3. Upload a document
4. **Connect MetaMask wallet**
5. Click "Send Document"
6. Backend response should include:
```json
{
  "success": true,
  "blockchainStored": true,
  "docHashHex": "0x...",
  "receiverHashHex": "0x...",
  "message": "Steganographic images emailed. Document hash stored on blockchain"
}
```

✅ If `blockchainStored: true`, transaction succeeded!

### Test 3: Verify on Sepolia Explorer

1. Copy `docHashHex` from response (e.g., `0xabc123...`)
2. Go to **https://sepolia.etherscan.io/**
3. Search for contract address: `0x121B48de8BE585ffe1a7B4f5A7dfe24bc792A34f`
4. Click **Contract** tab
5. Go to **Read Contract**
6. Find `verifyDocument` function
7. Enter your `docHashHex` and click **Query**
8. Should return `true`

✅ Document is on blockchain!

---

## 🔐 How Blockchain Works in DocShare

### **Flow Diagram**

```
1. User Uploads Document
   ↓
2. Backend computes hashes:
   - docHash = Keccak256(file_content)
   - receiverHash = Keccak256(recipient_email)
   ↓
3. Backend calls smart contract:
   contract.storeDocument(receiverHash, docHash)
   ↓
4. Transaction signed with private key
   ↓
5. Transaction broadcast to Sepolia network
   ↓
6. Block mined (~12 seconds)
   ↓
7. Document record stored on blockchain forever
   ↓
8. Anyone can verify at any time:
   contract.verifyDocument(docHash) → true
```

### **Smart Contract Functions**

#### `storeDocument(receiverHash, docHash)`
- **Purpose**: Record document transfer on-chain
- **Called by**: Backend after generating images
- **Records**: `sender` (wallet address), `timestamp` (block time), document hashes
- **Gas cost**: ~50,000 gas (~$0.50–$2.00 with Sepolia ETH)

#### `verifyDocument(docHash)`
- **Purpose**: Check if document exists on-chain
- **Called by**: `/api/verify` endpoint (read-only, no gas cost)
- **Returns**: `true` if document stored, `false` otherwise

#### `getDocument(docHash)`
- **Purpose**: Retrieve document details from blockchain
- **Returns**: `(sender, receiverHash, docHash, timestamp)`
- **Called by**: `/api/verify` for audit trail

---

## 📡 API Endpoints Using Blockchain

### **POST /api/send** — Store document on blockchain

**Request:**
```bash
curl -X POST "http://localhost:5000/api/send" \
  -F "file=@document.pdf" \
  -F "toEmail=recipient@example.com" \
  -F "walletAddress=0x..." # MetaMask address
```

**Response:**
```json
{
  "success": true,
  "message": "Steganographic images emailed. Document hash stored on blockchain",
  "fileId": "ObjectId...",
  "docHashHex": "0xabc123...",
  "receiverHashHex": "0xdef456...",
  "blockchainStored": true,
  "image1": "data:image/png;base64,...",
  "image2": "data:image/png;base64,..."
}
```

### **GET /api/verify?token=...** — Verify document authenticity

**Request:**
```bash
curl "http://localhost:5000/api/verify?token=550e8400-e29b-41d4-a716-446655440000"
```

**Response:**
```json
{
  "success": true,
  "isValid": true,
  "docHashHex": "0xabc123...",
  "details": {
    "sender": "0x742d35Cc6634C0532925a3b844Bc2e6f64f0f5A3",
    "timestamp": "2025-11-21T14:23:45.000Z"
  }
}
```

---

## 🔗 Frontend Integration (MetaMask)

### **How Frontend Connects Wallet**

The frontend (`sender.jsx`) uses ethers.js to connect MetaMask:

```javascript
// Connect wallet
const provider = new ethers.BrowserProvider(window.ethereum);
const signer = await provider.getSigner();
const address = await signer.getAddress();

// Send to backend with walletAddress parameter
const response = await fetch('/api/send', {
  method: 'POST',
  body: formData, // includes walletAddress
});
```

### **User Experience**

1. Click "Connect Wallet" on frontend
2. MetaMask popup appears → User approves
3. Connected address shows in UI
4. Click "Send Document"
5. MetaMask shows transaction approval popup
6. User clicks **Confirm** in MetaMask
7. Transaction sent to blockchain
8. UI shows confirmation after ~12 seconds

---

## 💡 Transaction Costs & Considerations

### **Gas Fees on Sepolia**

| Operation | Gas Used | Cost (Sepolia ETH) | Cost (USD) |
|-----------|----------|-------------------|-----------|
| `storeDocument()` | ~50,000 gas | 0.001–0.005 ETH | $0.50–$2.00 |
| `verifyDocument()` | 0 gas (read-only) | 0 ETH | $0.00 |

### **Cost Optimization**

- **Batch multiple documents**: Combine into single transaction
- **Use L2 solutions**: Polygon, Arbitrum, Optimism (cheaper gas)
- **Schedule off-peak**: Lower gas prices at certain times

---

## 🧪 Testing Blockchain Locally

### **Test 1: Verify Smart Contract is Deployed**

```powershell
# Using ethers.js CLI (if installed globally)
ethers-cli provider --network sepolia getCode 0x121B48de8BE585ffe1a7B4f5A7dfe24bc792A34f
```

Expected: Non-empty hex string (proof of code at that address)

### **Test 2: Call Contract Function**

```powershell
# Test storeDocument with dummy hash
curl -X POST "http://localhost:5000/api/send" \
  -H "Content-Type: multipart/form-data" \
  -F "file=@test.txt" \
  -F "toEmail=test@example.com" \
  -F "walletAddress=0x742d35Cc6634C0532925a3b844Bc2e6f64f0f5A3"
```

Check backend logs for transaction hash:
```
[Blockchain] storeDocument tx sent: 0xabc123def456...
[Blockchain] tx confirmed!
```

### **Test 3: Verify on Etherscan**

1. Copy transaction hash from logs
2. Go to https://sepolia.etherscan.io/
3. Paste hash in search bar
4. See all transaction details: gas used, timestamp, contract called, etc.

---

## 🐛 Troubleshooting Blockchain

### **Issue: "[Blockchain] Setup failed"**

**Check 1: RPC_URL is valid**
```powershell
$url = "https://eth-sepolia.g.alchemy.com/v2/YOUR_KEY"
curl -X POST $url `
  -H "Content-Type: application/json" `
  -d '{"jsonrpc":"2.0","method":"eth_chainId","params":[],"id":1}'
```
Expected response: `{"result":"0xaa36a7"}` (Sepolia chain ID)

**Check 2: PRIVATE_KEY is valid**
- Must start with `0x`
- Must be 66 characters total (0x + 64 hex digits)
- Get fresh copy from MetaMask

**Check 3: CONTRACT_ADDRESS is correct**
- Must be `0x121B48de8BE585ffe1a7B4f5A7dfe24bc792A34f`
- Verify on Etherscan: https://sepolia.etherscan.io/address/0x121B48de8BE585ffe1a7B4f5A7dfe24bc792A34f

### **Issue: "Transaction failed: insufficient balance"**

**Solution:** Get more Sepolia ETH from faucet
```
1. Copy wallet address from MetaMask
2. Go to https://sepoliafaucet.com/
3. Paste address and request ETH
4. Wait 1-2 minutes
5. Check MetaMask balance
```

### **Issue: "Contract call failed: unauthorized"**

**Solution:** Ensure wallet address has funds
- Check: `contract.owner()` returns your wallet address
- If not, use wallet that deployed the contract

### **Issue: Transaction is stuck (pending for >5 minutes)**

**Solution:** Speed up with higher gas price
1. Open MetaMask
2. Go to **Settings** → **Advanced**
3. Enable **Customize transaction nonce**
4. Next transaction: increase gas price by 50%

---

## 📚 Blockchain Concepts

### **Keccak256 Hash**
Cryptographic hash function that creates unique 32-byte signature of data:
```
Keccak256(file_content) = 0xabc123...
Keccak256(recipient@example.com) = 0xdef456...
```
- Deterministic: Same input always produces same hash
- One-way: Cannot reverse hash to get original data
- Collision-proof: Virtually impossible to find two inputs with same hash

### **Smart Contract**
Self-executing code on blockchain:
- Stores document hashes immutably
- Runs the same way for everyone
- No single server can modify it
- Provides non-repudiation (proof of transfer)

### **Gas (Transaction Fee)**
Cost to execute operations on blockchain:
- Measured in Wei (smallest ETH unit: 1 ETH = 10^18 Wei)
- Different operations cost different gas
- User pays: `gasUsed * gasPrice`

### **Testnet vs Mainnet**
- **Testnet (Sepolia)**: Free ETH, same code as mainnet, for testing
- **Mainnet**: Real money, production, irreversible transactions

---

## 🚀 Next Steps

### **After Blockchain Setup:**

1. ✅ Test blockchain with local flow (upload → send → verify)
2. ✅ Verify transaction on Etherscan
3. ✅ Check gas costs for your transactions
4. ✅ Test wallet connection with MetaMask

### **For Production Deployment:**

1. Use mainnet instead of Sepolia
2. Require real ETH from users or use meta-transactions
3. Implement transaction sponsorship (relayer pattern)
4. Monitor gas prices and optimize contract calls
5. Add audit logging for compliance

### **Future Enhancements:**

- **L2 Scaling**: Use Polygon for 100x cheaper transactions
- **Multi-sig Wallets**: Require multiple parties for sensitive transfers
- **DAO Governance**: Let users vote on contract upgrades
- **Zero-Knowledge Proofs**: Prove document transfer without revealing content
- **NFT Certificates**: Issue blockchain-based certificates for transfer

---

## 🔗 Useful Links

- **Ethereum Docs**: https://ethereum.org/en/developers/
- **ethers.js**: https://docs.ethers.org/
- **Sepolia Faucet**: https://sepoliafaucet.com/
- **Alchemy**: https://www.alchemy.com/
- **MetaMask**: https://metamask.io/
- **Sepolia Etherscan**: https://sepolia.etherscan.io/
- **Smart Contract ABI**: See `DocsenderB/src/contract.js`

---

## 📋 Quick Checklist

- [ ] Sign up for Alchemy
- [ ] Create Alchemy app for Sepolia
- [ ] Copy RPC_URL from Alchemy
- [ ] Get wallet address from MetaMask
- [ ] Get private key from MetaMask
- [ ] Get Sepolia ETH from faucet (check MetaMask balance)
- [ ] Update `DocsenderB/.env` with RPC_URL and PRIVATE_KEY
- [ ] Start backend and verify "[Blockchain] Setup complete"
- [ ] Test by sending a document
- [ ] Verify transaction on Sepolia Etherscan
- [ ] Check gas costs and optimize if needed

---

**All set! Your DocShare project now has immutable blockchain verification. 🚀**
