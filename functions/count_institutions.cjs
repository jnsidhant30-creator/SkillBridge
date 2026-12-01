const admin = require('firebase-admin');
const serviceAccount = require('../firebase-service-account-key.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function countDocs() {
  try {
    const coll = db.collection('institutionDirectory');
    
    // Total documents
    const totalSnap = await coll.count().get();
    const total = totalSnap.data().count;
    
    // Active documents
    const activeSnap = await coll.where('isActive', '==', true).count().get();
    const active = activeSnap.data().count;
    
    console.log(`Total institutionDirectory documents: ${total}`);
    console.log(`Active institutionDirectory documents: ${active}`);
    
    // Check sample to see if it's the Rajasthan dataset
    const sample = await coll.limit(1).get();
    if (!sample.empty) {
      const data = sample.docs[0].data();
      console.log(`Sample institution state: ${data.state}, ID: ${data.id}`);
    } else {
      console.log("No documents found in institutionDirectory.");
    }
  } catch (err) {
    console.error('Error counting documents:', err);
  } finally {
    process.exit(0);
  }
}

countDocs();
