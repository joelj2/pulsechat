import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

function getAdminApp(): App {
  if (getApps().length > 0) {
    return getApps()[0];
  }

  const jsonRaw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (jsonRaw) {
    const parsed = JSON.parse(jsonRaw);
    return initializeApp({ credential: cert(parsed) });
  }

  const projectId =
    process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (projectId && clientEmail && privateKey) {
    return initializeApp({
      credential: cert({ projectId, clientEmail, privateKey }),
    });
  }

  if (projectId) {
    return initializeApp({ projectId });
  }

  throw new Error(
    'Firebase Admin SDK is not configured. Set FIREBASE_SERVICE_ACCOUNT_JSON or FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY.'
  );
}

export async function verifyFirebaseIdToken(
  idToken: string
): Promise<{ uid: string; phone: string }> {
  const app = getAdminApp();
  const decoded = await getAuth(app).verifyIdToken(idToken);
  if (!decoded.phone_number) {
    throw new Error('Firebase token does not contain a verified phone number.');
  }
  return {
    uid: decoded.uid,
    phone: decoded.phone_number,
  };
}
