import { MongoClient } from 'mongodb';
import dotenv from 'dotenv';

dotenv.config();

async function checkRecords() {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017';
  const dbName = process.env.DB_NAME || 'qr_doc2';
  
  const client = new MongoClient(mongoUri);
  
  try {
    await client.connect();
    console.log('Connected to MongoDB');
    
    const db = client.db(dbName);
    
    // Check the links collection
    const links = await db.collection('links').find().toArray();
    console.log('\nLinks collection records:');
    console.log(JSON.stringify(links, null, 2));
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await client.close();
  }
}

checkRecords().catch(console.error);
