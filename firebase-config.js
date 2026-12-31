// إعدادات Firebase - المركز الرئيسي للمستودع (Central Commissary Warehouse)
// يستخدم Firebase JS SDK v10+ عبر CDN (بدون خطوات build)

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  writeBatch,
  runTransaction,
  serverTimestamp,
  increment,
  Timestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

export const firebaseConfig = {
  apiKey: "AIzaSyAI6W4unT9h5UzC5xZD_KEMfqlnMBzvS-E",
  authDomain: "restaurant-warehouse-d4694.firebaseapp.com",
  projectId: "restaurant-warehouse-d4694",
  storageBucket: "restaurant-warehouse-d4694.firebasestorage.app",
  messagingSenderId: "273742103726",
  appId: "1:273742103726:web:dc1eb0d5ec2d60c758593f",
  measurementId: "G-R7F4E9FNHS"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export {
  // Auth
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  // Firestore
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  writeBatch,
  runTransaction,
  serverTimestamp,
  increment,
  Timestamp
};
