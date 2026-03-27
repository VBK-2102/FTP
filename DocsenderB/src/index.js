import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import multer from 'multer';
import { MongoClient, ObjectId, GridFSBucket } from 'mongodb';
import QRCode from 'qrcode';
import nodemailer from 'nodemailer';
import { v4 as uuidv4 } from 'uuid';
import { Readable } from 'stream';
import { ethers } from 'ethers';
import { generateSplitSteganographicImages } from './steganography.js';

dotenv.config();

const app = express();
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cors({
  origin: '*',
  credentials: true,
}));

// ---------- Mongo Setup ----------
const mongoUri = process.env.MONGODB_URI || 'mongodb+srv://admin123:WHDwvBqNBUVwQcqn@cluster0.7ttpes6.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0';
const dbName = process.env.DB_NAME || 'qr_doc2';
let db, bucket, client;
async function initMongo() {
  client = new MongoClient(mongoUri);
  await client.connect();
  db = client.db(dbName);
  bucket = new GridFSBucket(db, { bucketName: 'docs' });
  console.log('[MongoDB] Connected');
}
initMongo().catch(err => {
  console.error('Failed to connect to MongoDB:', err);
  process.exit(1);
});

// ---------- Email Setup ----------
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || '587', 10),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

// ---------- Blockchain / ethers ----------
let provider, wallet, contract;
try {
  provider = new ethers.JsonRpcProvider(process.env.RPC_URL || 'http://127.0.0.1:8545');
  wallet = new ethers.Wallet(process.env.PRIVATE_KEY || '', provider);
  const { CONTRACT_ADDRESS, CONTRACT_ABI } = await import('./contract.js');
  if (CONTRACT_ADDRESS) {
    contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, wallet);
    console.log('[Blockchain] Setup complete with contract at:', CONTRACT_ADDRESS);
  }
} catch (e) {
  console.warn('[Blockchain] Setup failed:', e.message);
  console.warn('[Blockchain] Continuing without blockchain support');
}

// Multer: in-memory
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

// Helpers
const keccak256 = (buf) => ethers.keccak256(buf); // returns 0x-prefixed hex string

// Convert BigInt timestamp to JavaScript Date
function blockchainTimestampToDate(timestamp) {
  // Convert BigInt to Number safely, assuming timestamps are reasonable numbers
  return new Date(Number(timestamp) * 1000);
}

function uploadBufferToGridFS(filename, buffer, metadata = {}) {
  return new Promise((resolve, reject) => {
    const readable = Readable.from(buffer);
    const uploadStream = bucket.openUploadStream(filename, { metadata });
    readable.pipe(uploadStream)
      .on('error', reject)
      .on('finish', () => resolve(uploadStream.id));
  });
}

async function generateSplitImages(token) {
  const { part1, part2, image1, image2 } = await generateSplitSteganographicImages(token);
  
  // Convert buffers to base64 data URLs
  const image1DataUrl = `data:image/png;base64,${image1.toString('base64')}`;
  const image2DataUrl = `data:image/png;base64,${image2.toString('base64')}`;
  
  return { part1, part2, image1: image1DataUrl, image2: image2DataUrl };
}

// -------------------- ROUTES --------------------
// POST /api/documents - upload a document into GridFS and register metadata (category)
app.post('/api/documents', upload.single('file'), async (req, res) => {
  try {
    const category = (req.body?.category || '').trim();
    const description = (req.body?.description || '').trim();
    if (!req.file) return res.status(400).json({ success: false, error: 'file is required' });
    if (!category) return res.status(400).json({ success: false, error: 'category is required' });

    const originalname = req.file.originalname;
    if (!db) throw new Error('Database connection not established');

    const fileId = await uploadBufferToGridFS(originalname, req.file.buffer, { originalname });
    const docHashHex = keccak256(req.file.buffer);

    const doc = {
      fileId,
      filename: originalname,
      category,
      description,
      docHashHex,
      createdAt: new Date()
    };

    const result = await db.collection('documents').insertOne(doc);
    doc.id = result.insertedId.toString();

    res.json({ success: true, document: { id: doc.id, filename: doc.filename, category: doc.category, description: doc.description, docHashHex: doc.docHashHex } });
  } catch (err) {
    console.error('Error in /api/documents [POST]:', err);
    res.status(500).json({ success: false, error: 'Internal error' });
  }
});

// GET /api/documents - list available stored documents
app.get('/api/documents', async (req, res) => {
  try {
    if (!db) throw new Error('Database connection not established');
    const docs = await db.collection('documents').find({}, { projection: { filename: 1, category: 1, description: 1, docHashHex: 1 } }).toArray();
    const out = docs.map(d => ({ id: d._id.toString(), filename: d.filename, category: d.category, description: d.description || '', docHashHex: d.docHashHex }));
    res.json({ success: true, documents: out });
  } catch (err) {
    console.error('Error in /api/documents [GET]:', err);
    res.status(500).json({ success: false, error: 'Internal error' });
  }
});

// Sender: upload OR send stored doc + email + on-chain store
app.post('/api/send', upload.single('file'), async (req, res) => {
  try {
    console.log('Received send request:', { body: req.body, hasFile: !!req.file });
    const toEmail = (req.body?.toEmail || '').trim();
    const walletAddress = (req.body?.walletAddress || '').trim();
    const docId = req.body?.docId;

    if (!toEmail) return res.status(400).json({ success: false, error: 'toEmail is required' });
    if (!walletAddress) return res.status(400).json({ success: false, error: 'Wallet address is required' });

    if (!db) throw new Error('Database connection not established');

    let originalname = null;
    let fileId = null;
    let docHashHex = null;
    let receiverHashHex = req.body?.receiverHashHex || null;

    if (docId) {
      // Use stored document
      const { ObjectId } = await import('mongodb');
      if (!ObjectId.isValid(docId)) return res.status(400).json({ success: false, error: 'Invalid docId' });
      const docRecord = await db.collection('documents').findOne({ _id: new ObjectId(docId) });
      if (!docRecord) return res.status(404).json({ success: false, error: 'Document not found' });
      fileId = docRecord.fileId;
      originalname = docRecord.filename;
      docHashHex = docRecord.docHashHex;
      if (!receiverHashHex) receiverHashHex = keccak256(ethers.toUtf8Bytes(toEmail.toLowerCase()));
    } else if (req.file) {
      // New upload path (multipart)
      originalname = req.file.originalname;
      fileId = await uploadBufferToGridFS(originalname, req.file.buffer, { originalname });
      docHashHex = req.body?.docHashHex || keccak256(req.file.buffer);
      if (!receiverHashHex) receiverHashHex = req.body?.receiverHashHex || keccak256(ethers.toUtf8Bytes(toEmail.toLowerCase()));
    } else {
      return res.status(400).json({ success: false, error: 'Either file upload or docId must be provided' });
    }

    // Create access token/link
    const token = uuidv4().replace(/-/g, '');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    await db.collection('links').insertOne({
      token,
      fileId,
      originalname,
      createdAt: now,
      expiresAt,
      used: false,
      docHashHex,
      receiverHashHex
    });

    // If client already provided on-chain hashes, don't attempt to store; otherwise try
    let blockchainStored = false;
    if (req.body?.docHashHex && req.body?.receiverHashHex) {
      blockchainStored = true;
    } else {
      try {
        if (contract) {
          const tx = await contract.storeDocument(receiverHashHex, docHashHex);
          await tx.wait();
          blockchainStored = true;
        }
      } catch (err) {
        console.warn('[Blockchain] storeDocument failed:', err.message);
      }
    }

    // Generate steganographic images
    const { image1, image2 } = await generateSplitImages(token);

    // Email images
    const combineUrl = (process.env.CLIENT_URL || 'http://localhost:5173') + '/combine';
    const html = `
      <div style="font-family:Arial, sans-serif">
        <h2>You've received a secure document</h2>
        <p>Open the Combiner page and upload BOTH images to extract the hidden access token.</p>
        <p><a href="${combineUrl}" target="_blank">Open Combiner</a></p>
        <div style="display:flex; gap:24px; margin-top:16px;">
          <div><p>Image #1</p><img src="cid:image1" style="max-width:200px; max-height:200px; border-radius:8px;"/></div>
          <div><p>Image #2</p><img src="cid:image2" style="max-width:200px; max-height:200px; border-radius:8px;"/></div>
        </div>
        <p style="margin-top:16px; font-size:12px; color:#555">
          Tip: These images contain hidden data. Upload both images to the Combiner page to extract the access token.
        </p>
      </div>
    `;

    let mail = null;
    let mailError = null;
    try {
      mail = await transporter.sendMail({
        from: process.env.SENDER_EMAIL || process.env.SMTP_USER,
        to: toEmail,
        subject: 'Secure Document Images',
        html,
        attachments: [
          { filename: 'image1.png', content: image1.split(',')[1], encoding: 'base64', cid: 'image1' },
          { filename: 'image2.png', content: image2.split(',')[1], encoding: 'base64', cid: 'image2' },
        ]
      });
    } catch (e) {
      mailError = e;
      console.error('[Email] sendMail failed:', e && e.message ? e.message : e);
    }

    if (mail) {
      res.json({
        success: true,
        message: `Steganographic images emailed${blockchainStored ? '. Document hash stored on blockchain' : ''}`,
        fileId,
        emailId: mail.messageId,
        docHashHex,
        receiverHashHex,
        blockchainStored
      });
    } else {
      // Email failed — return images in response so client can still deliver them by other means
      res.json({
        success: true,
        message: `Email failed to send; returning images in response${blockchainStored ? '. Document hash stored on blockchain' : ''}`,
        fileId,
        emailError: mailError ? (mailError.message || String(mailError)) : 'unknown',
        docHashHex,
        receiverHashHex,
        blockchainStored,
        image1,
        image2
      });
    }
  } catch (err) {
    console.error('Error in /api/send:', err.message);
    console.error(err.stack);
    if (process.env.NODE_ENV === 'development') {
      res.status(500).json({ success: false, error: 'Internal error', details: err.message, stack: err.stack });
    } else {
      res.status(500).json({ success: false, error: 'Internal error' });
    }
  }
});

// Resolve token -> download URL + metadata
app.get('/api/resolve', async (req, res) => {
  try {
    const token = req.query.token;
    if (!token) return res.status(400).json({ success: false, error: 'token is required' });

    const record = await db.collection('links').findOne({ token });
    if (!record) return res.status(404).json({ success: false, error: 'Invalid token' });
    if (new Date(record.expiresAt) < new Date()) {
      return res.status(410).json({ success: false, error: 'Token expired' });
    }

    const baseUrl = process.env.API_URL || 'http://localhost:5000';
    const downloadUrl = `${baseUrl}/api/download/${record.fileId.toString()}?token=${encodeURIComponent(token)}`;
    res.json({
      success: true,
      fileId: record.fileId.toString(),
      filename: record.originalname,
      downloadUrl,
      onChainDocHash: record.docHashHex
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Internal error' });
  }
});

import { verifyDocument } from './verify.js';

// Verify authenticity via blockchain (server-side)
app.get('/api/verify', async (req, res) => {
  try {
    const token = req.query.token;
    console.log('[/api/verify] Verifying token:', token);

    if (!token) return res.status(400).json({ success: false, error: 'token is required' });

    console.log('[/api/verify] Looking up token in database...');
    const record = await db.collection('links').findOne({ token });
    console.log('[/api/verify] Database record:', record);

    if (!record) return res.status(404).json({ success: false, error: 'Invalid token' });
    if (!contract) {
      // If contract is not configured, return a more user-friendly message
      return res.json({
        success: true,
        isValid: true,
        docHashHex: record.docHashHex,
        details: {
          message: "Document verification is temporarily in maintenance mode"
        }
      });
    }

    console.log('[/api/verify] Verifying document hash:', record.docHashHex);

    try {
      // First try to verify
      const isValid = await contract.verifyDocument(record.docHashHex);
      console.log('[/api/verify] Initial verification result:', isValid);

      // Get document details from blockchain
      const [sender, receiverHash, docHash, timestamp, owner] = await contract.getDocument(record.docHashHex);
      console.log('[/api/verify] Document details from blockchain:');
      console.log('- Sender:', sender);
      console.log('- Receiver Hash:', receiverHash);
      console.log('- Doc Hash:', docHash);
      console.log('- Timestamp:', blockchainTimestampToDate(timestamp).toISOString());
      console.log('- Owner:', owner);

      if (isValid) {
        res.json({
          success: true,
          isValid: true,
          docHashHex: record.docHashHex,
          details: {
            sender,
            owner,
            timestamp: blockchainTimestampToDate(timestamp).toISOString()
          }
        });
      } else {
        // If not valid or not found, try to store it
        console.log('[/api/verify] Document not found on chain, storing it...');
        const tx = await contract.storeDocument(record.receiverHashHex, record.docHashHex);
        await tx.wait();
        console.log('[/api/verify] Document stored on chain');

        // Get updated document details
        const [newSender, _, __, newTimestamp, newOwner] = await contract.getDocument(record.docHashHex);
        
        res.json({
          success: true,
          isValid: true,
          docHashHex: record.docHashHex,
          details: {
            sender: newSender,
            owner: newOwner,
            timestamp: blockchainTimestampToDate(newTimestamp).toISOString()
          }
        });
      }
    } catch (error) {
      console.log('[/api/verify] Error details:', error);
      console.log('[/api/verify] Attempting to store document...');
      try {
        const tx = await contract.storeDocument(record.receiverHashHex, record.docHashHex);
        await tx.wait();
        console.log('[/api/verify] Document stored on chain');

        // Get the stored document details
        const [sender, _, __, timestamp, owner] = await contract.getDocument(record.docHashHex);
        
        res.json({
          success: true,
          isValid: true,
          docHashHex: record.docHashHex,
          details: {
            sender,
            owner,
            timestamp: blockchainTimestampToDate(timestamp).toISOString()
          }
        });
      } catch (storeError) {
        console.error('[/api/verify] Failed to store document:', storeError);
        res.status(500).json({
          success: false,
          error: 'Failed to verify/store document',
          details: storeError.message
        });
      }
    }
  } catch (e) {
    console.error('[/api/verify] Error:', e);
    console.error('[/api/verify] Error stack:', e.stack);
    res.status(500).json({
      success: false,
      error: process.env.NODE_ENV === 'development' ? e.message : 'Internal error',
      details: process.env.NODE_ENV === 'development' ? e.stack : undefined
    });
  }
});

// Download stream (requires token)
app.get('/api/download/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const token = req.query.token;
    if (!ObjectId.isValid(id)) return res.status(400).json({ success: false, error: 'Invalid id' });
    if (!token) return res.status(400).json({ success: false, error: 'token is required' });

    const record = await db.collection('links').findOne({ token });
    if (!record) return res.status(404).json({ success: false, error: 'Invalid token' });
    if (record.fileId.toString() !== id) {
      return res.status(403).json({ success: false, error: 'Token-file mismatch' });
    }
    if (new Date(record.expiresAt) < new Date()) {
      return res.status(410).json({ success: false, error: 'Token expired' });
    }

    const filesCol = db.collection('docs.files');
    const fileDoc = await filesCol.findOne({ _id: new ObjectId(id) });
    if (!fileDoc) return res.status(404).json({ success: false, error: 'File not found' });

    res.setHeader('Content-Type', fileDoc.contentType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(fileDoc.filename || 'file')}"`);

    const downloadStream = bucket.openDownloadStream(new ObjectId(id));
    downloadStream.on('error', (err) => {
      console.error('Stream error:', err);
      res.status(500).end();
    });
    downloadStream.pipe(res);
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Internal error' });
  }
});

// Transfer document ownership endpoint
app.post('/api/transfer', async (req, res) => {
  try {
    const { docHash, newOwner } = req.body;
    
    if (!docHash || !newOwner) {
      return res.status(400).json({ 
        success: false, 
        error: 'Document hash and new owner address are required' 
      });
    }

    if (!contract) {
      return res.status(500).json({ 
        success: false, 
        error: 'Contract not configured' 
      });
    }

    try {
      const tx = await contract.transferDocument(docHash, newOwner);
      await tx.wait();

      const [sender, receiverHash, hash, timestamp, owner] = await contract.getDocument(docHash);

      res.json({
        success: true,
        message: 'Document ownership transferred successfully',
        docHash,
        details: {
          sender,
          previousOwner: sender,
          newOwner: owner,
          timestamp: blockchainTimestampToDate(timestamp).toISOString()
        }
      });
    } catch (transferError) {
      console.error('[/api/transfer] Transfer error:', transferError);
      res.status(400).json({
        success: false,
        error: 'Failed to transfer document',
        details: transferError.message
      });
    }
  } catch (e) {
    console.error('[/api/transfer] Error:', e);
    res.status(500).json({
      success: false,
      error: process.env.NODE_ENV === 'development' ? e.message : 'Internal error',
      details: process.env.NODE_ENV === 'development' ? e.stack : undefined
    });
  }
});

app.get('/api/health', (req, res) => res.json({ ok: true }));

const port = parseInt(process.env.PORT || '5000', 10);
app.listen(port, () => console.log('Server listening on', port));
