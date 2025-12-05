import { initializeApp } from "firebase/app";
import {
  getFirestore,
  collection,
  addDoc,
  serverTimestamp,
  query,
  orderBy,
  onSnapshot,
  CollectionReference,
  DocumentData,
} from "firebase/firestore";
import {
  getAuth,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL,
} from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyBXSVkY6klXMpvlBXhAEEsxeTTDfkdMpkI",
  authDomain: "chatapp-c05e0.firebaseapp.com",
  projectId: "chatapp-c05e0",
  storageBucket: "chatapp-c05e0.firebasestorage.app",
  messagingSenderId: "583966682602",
  appId: "1:583966682602:web:2061f103eb8548d2da9693",
  measurementId: "G-Z6G3BT7RBL"
};

const app = initializeApp(firebaseConfig);

// Initialize Auth
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export const messagesCollection =
  collection(db, "messages") as CollectionReference<DocumentData>;

export {
  collection,
  addDoc,
  serverTimestamp,
  query,
  orderBy,
  onSnapshot,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  ref,
  uploadBytes,
  getDownloadURL,
};