import { ethers } from 'ethers';

export async function verifyDocument(contract, record) {
    if (!contract) {
        throw new Error('Contract not configured');
    }

    try {
        // First try to verify
        const isValid = await contract.verifyDocument(record.docHashHex);
        console.log('[/api/verify] Initial verification result:', isValid);

        if (isValid) {
            // If valid, get the details
            const [sender, storedReceiverHash, storedDocHash, timestamp] = await contract.getDocument(record.docHashHex);
            console.log('[/api/verify] Document found on chain:');
            console.log('- Sender:', sender);
            console.log('- Receiver Hash:', storedReceiverHash);
            console.log('- Doc Hash:', storedDocHash);
            console.log('- Timestamp:', timestamp.toString());

            return {
                success: true,
                isValid: true,
                docHashHex: record.docHashHex,
                details: {
                    sender,
                    timestamp: new Date(Number(timestamp) * 1000).toISOString()
                }
            };
        }

        // If not valid, store the document
        console.log('[/api/verify] Document not found on chain, storing it...');
        const tx = await contract.storeDocument(record.receiverHashHex, record.docHashHex);
        await tx.wait();
        console.log('[/api/verify] Document stored on chain');

        // Get the details of the newly stored document
        const [newSender, , , newTimestamp] = await contract.getDocument(record.docHashHex);
        console.log('[/api/verify] Stored document details:');
        console.log('- Sender:', newSender);
        console.log('- Timestamp:', newTimestamp.toString());

        return {
            success: true,
            isValid: true,
            docHashHex: record.docHashHex,
            details: {
                sender: newSender,
                timestamp: new Date(Number(newTimestamp) * 1000).toISOString()
            }
        };
    } catch (error) {
        console.error('[/api/verify] Error:', error);
        console.error('[/api/verify] Error stack:', error.stack);
        throw error;
    }
}
