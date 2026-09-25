const admin = require('firebase-admin');

try {
  admin.initializeApp();
  console.log("Firebase Admin Initialized");
  admin.auth().listUsers(1).then((users) => {
    console.log("Success! Found users: " + users.users.length);
    process.exit(0);
  }).catch(e => {
    console.error("Error listing users: " + e.message);
    process.exit(1);
  });
} catch(e) {
  console.error("Init error: " + e.message);
  process.exit(1);
}
