const admin = require('firebase-admin');
const serviceAccount = require('C:/Users/jnsid/skillbridge-admin-key.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

async function listTestUsers() {
  try {
    const listUsersResult = await admin.auth().listUsers(100);
    const users = listUsersResult.users;
    
    console.log(`Found ${users.length} total users.\n`);
    
    for (const user of users) {
      if (
        user.email?.includes('test') || 
        user.email?.includes('student') || 
        user.email?.includes('industry') || 
        user.email?.includes('institution')
      ) {
        console.log(`Email: ${user.email}`);
        console.log(`UID: ${user.uid}`);
        console.log(`Custom Claims:`, user.customClaims);
        console.log('---');
      }
    }
  } catch (error) {
    console.error('Error listing users:', error);
  }
}

listTestUsers();
