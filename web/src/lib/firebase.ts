import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

export const DATABASE_ID = "ai-studio-android-khoonset-c1dbf02f-8efb-44f3-b9b2-089dd1406828";
export const VERIFIED_ADMIN_EMAIL = "krishpatil1625@gmail.com";

export function isAuthorizedAdmin(email?: string | null, emailVerified?: boolean): boolean {
  return Boolean(emailVerified && email && email.trim().toLowerCase() === VERIFIED_ADMIN_EMAIL);
}

const firebaseConfig = {
  apiKey: "AIzaSyB6Qkw8KwFckEz2vx1d68SCeVsMzCJkjpg",
  authDomain: "gen-lang-client-0568313005.firebaseapp.com",
  projectId: "gen-lang-client-0568313005",
  storageBucket: "gen-lang-client-0568313005.firebasestorage.app",
  messagingSenderId: "1090327323970",
  appId: "1:1090327323970:android:c9fe6c6ef278c5cc20d4db",
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export const db = getFirestore(app, DATABASE_ID);
