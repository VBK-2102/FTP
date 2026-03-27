import { MongoClient } from 'mongodb';
import { ethers } from 'ethers';
import dotenv from 'dotenv';
import { CONTRACT_ABI } from './contract.js';

dotenv.config();

async function main() {
    // Connect to MongoDB
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017';
    const dbName = process.env.DB_NAME || 'qr_doc2';
    const client = new MongoClient(mongoUri);
    await client.connect();
    const db = client.db(dbName);
    console.log('[MongoDB] Connected');

    // Setup blockchain connection
    const provider = new ethers.JsonRpcProvider(process.env.RPC_URL || 'http://127.0.0.1:8545');
    const wallet = new ethers.Wallet(process.env.PRIVATE_KEY || '', provider);
    const contract = new ethers.Contract(process.env.CONTRACT_ADDRESS, CONTRACT_ABI, wallet);
    console.log('[Blockchain] Connected to contract at:', process.env.CONTRACT_ADDRESS);

    try {
        // Get all documents from MongoDB
        const docs = await db.collection('links').find({}).toArray();
        console.log(`Found ${docs.length} documents in database`);

        // Store each document hash on the blockchain if not already stored
        for (const doc of docs) {
            try {
                // Check if document is already verified
                const isValid = await contract.verifyDocument(doc.docHashHex);
                if (!isValid) {
                    console.log(`Storing document hash ${doc.docHashHex}`);
                    const tx = await contract.storeDocument(doc.receiverHashHex, doc.docHashHex);
                    await tx.wait();
                    console.log(`Successfully stored document hash ${doc.docHashHex}`);
                } else {
                    console.log(`Document hash ${doc.docHashHex} already stored`);
                }
            } catch (e) {
                console.log(`Error verifying/storing document ${doc.docHashHex}, storing it...`);
                try {
                    const tx = await contract.storeDocument(doc.receiverHashHex, doc.docHashHex);
                    await tx.wait();
                    console.log(`Successfully stored document hash ${doc.docHashHex}`);
                } catch (storeError) {
                    console.error(`Failed to store document hash ${doc.docHashHex}:`, storeError.message);
                }
            }
        }
    } catch (err) {
        console.error('Error:', err);
    } finally {
        await client.close();
        console.log('Done');
        process.exit(0);
    }
}

main().catch(console.error);
