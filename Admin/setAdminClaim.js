const admin = require('firebase-admin');

const serviceAccount = require('./serviceAccountKey.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

// Replace with the UID of the user you want to make admin
const uid = '9xuq4u3uMqas3zvzG92OQE08G5B3';

admin.auth().setCustomUserClaims(uid, { admin: true })
  .then(() => {
    console.log('Admin claim set!');
    process.exit();
  })
  .catch(error => {
    console.error(error);
    process.exit(1);
  });