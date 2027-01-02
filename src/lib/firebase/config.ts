import { initializeApp, getApps } from "firebase/app";
import { browserLocalPersistence, browserSessionPersistence, getAuth, indexedDBLocalPersistence, initializeAuth } from "firebase/auth";
import { bornerLaRestauration } from "@/lib/firebase/restauration";

const firebaseConfig = {
  apiKey:            process.env.NEXT_PUBLIC_FIREBASE_API_KEY            ,
  authDomain:        process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN        ,
  projectId:         process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID         ,
  storageBucket:     process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET     ,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ,
  appId:             process.env.NEXT_PUBLIC_FIREBASE_APP_ID             ,
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

// Firestore est consommé via l'API REST (voir lib/firebase/setlists.ts) —
// seul le module Auth du SDK est utilisé.
/** Au navigateur : les mêmes stockages que `getAuth`, sans la connexion par fenêtre Google (jamais utilisée), dont le
 *  script se chargeait avant de rendre le compte de l'appareil. Restauration bornée : voir restauration.ts. */
function authNavigateur() {
  const rendre = bornerLaRestauration();
  const a = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence] });
  void a.authStateReady().catch(() => {}).then(rendre);
  return a;
}
export const auth = typeof window === "undefined" ? getAuth(app) : authNavigateur();
