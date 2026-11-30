// Isi nilai di bawah dengan konfigurasi projek Firebase anda sendiri.
// Cara dapatkan: Firebase Console > Project Settings (ikon gear) > General
//                > "Your apps" > web app (</>) > SDK setup and configuration
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, GoogleAuthProvider } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyA-DNdMcscbF2cqH92yH8azi3Ah6PfWfvw",
  authDomain: "hadirkusess.firebaseapp.com",
  projectId: "hadirkusess",
  storageBucket: "hadirkusess.firebasestorage.app",
  messagingSenderId: "734536265330",
  appId: "1:734536265330:web:e99912cd85b67ead87dceb",
  measurementId: "G-ZKGLT56S9R"
};


//const firebaseConfig = {
//  apiKey: "GANTI_DENGAN_API_KEY",
//  authDomain: "GANTI_DENGAN_PROJECT_ID.firebaseapp.com",
//  projectId: "GANTI_DENGAN_PROJECT_ID",
//  storageBucket: "GANTI_DENGAN_PROJECT_ID.appspot.com",
//  messagingSenderId: "GANTI_DENGAN_SENDER_ID",
//  appId: "GANTI_DENGAN_APP_ID",
//};

// Domain e-mel yang dibenarkan log masuk. Tambah/buang domain di sini jika perlu.
export const ALLOWED_EMAIL_DOMAINS = ["kusess.edu.my", "moe-dl.edu.my"];

// Subset drpd ALLOWED_EMAIL_DOMAINS di atas — akaun baharu dari domain ini automatik
// dapat role "guru" bila log masuk kali pertama. Domain lain (cth. moe-dl.edu.my, yang
// turut dikongsi dgn murid) automatik dapat role "viewer" sahaja; Admin kena naikkan
// taraf secara manual dari tab Guru.
export const AUTO_GURU_EMAIL_DOMAINS = ["kusess.edu.my"];

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
// Nota: parameter "hd" Google cuma sokong SATU domain, jadi tak digunakan di sini bila
// ada >1 domain dibenarkan — semakan domain dibuat selepas log masuk (lihat auth.js).
