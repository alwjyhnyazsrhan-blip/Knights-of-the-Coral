import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import firebaseAppletConfig from '../firebase-applet-config.json';

export const firebaseConfig = {
  ...firebaseAppletConfig,
  recaptchaSiteKey: firebaseAppletConfig.recaptchaSiteKey || '',
};

// Initialize Firebase App strictly for Authentication (all game data is 100% Supabase)
export const app = initializeApp(firebaseConfig);

// Initialize Firebase Auth strictly once
export const auth = getAuth(app);
