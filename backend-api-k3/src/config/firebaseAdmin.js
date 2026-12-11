const path = require('path');
const { initializeApp, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getMessaging } = require('firebase-admin/messaging');

// Lazy-initialized so the server can still boot (and every non-auth route
// still work) before FIREBASE_SERVICE_ACCOUNT_PATH is configured — only the
// firebase-exchange endpoint needs this, and it throws a clear error instead
// of crashing the whole process at startup.
let app;

function getFirebaseAdmin() {
  if (app) return app;

  // Vercel's serverless filesystem is read-only and doesn't include
  // gitignored files (the service account JSON is gitignored on purpose —
  // it's a secret), so deployed environments set the whole JSON as one env
  // var instead. Local dev keeps using a file path since that's easier to
  // manage day-to-day.
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;

  let serviceAccount;
  if (serviceAccountJson) {
    serviceAccount = JSON.parse(serviceAccountJson);
  } else if (serviceAccountPath) {
    // Resolve relative to the project root (where .env lives and the app is
    // started from), not relative to this file's own directory — a bare
    // require('./x.json') would otherwise look inside src/config/.
    const resolvedPath = path.isAbsolute(serviceAccountPath)
      ? serviceAccountPath
      : path.resolve(process.cwd(), serviceAccountPath);
    // eslint-disable-next-line import/no-dynamic-require, global-require
    serviceAccount = require(resolvedPath);
  } else {
    throw new Error(
      'Neither FIREBASE_SERVICE_ACCOUNT_JSON nor FIREBASE_SERVICE_ACCOUNT_PATH is set. ' +
        'Download a service account key from Firebase Console > Project Settings > ' +
        'Service Accounts, then either save it in this project and point ' +
        'FIREBASE_SERVICE_ACCOUNT_PATH at it (local dev), or set its full JSON contents ' +
        'as FIREBASE_SERVICE_ACCOUNT_JSON (Vercel/serverless).',
    );
  }

  app = initializeApp({ credential: cert(serviceAccount) });
  return app;
}

async function verifyFirebaseIdToken(idToken) {
  return getAuth(getFirebaseAdmin()).verifyIdToken(idToken);
}

// Push notifications (SOS alerts, chat messages) — sent server-side only via
// this Admin SDK connection using each device's registered FCM token (see
// tbl_device_tokens / utils/pushNotifications.js).
function getMessagingService() {
  return getMessaging(getFirebaseAdmin());
}

module.exports = { verifyFirebaseIdToken, getMessagingService };
