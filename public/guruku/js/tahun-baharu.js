import { db } from "./firebase-config.js";
import { loadStaff } from "./staff.js";
import { addDays } from "./weeks.js";
import { doc, getDoc, getDocs, collection, query, where, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// Admin → Minggu → "Sediakan tahun baharu": satu senarai ditampal, disemak, kemudian ditulis dalam SATU batch.
//   Kumpulan 1 | NAMA KETUA | AHLI; AHLI; AHLI
//   Minggu 1 | 4/1/2027 | Kumpulan 1 | Pentadbir bertugas
//   Minggu 6 | 8/2/2027 | Cuti | Sebab cuti
// Menulis: weeks (minggu tahun itu), dutyTeams/{tahun}_{staffId ketua}, dutySettings/{tahun}.giliran. Minggu, kumpulan dan jadual tahun lain
// tidak disentuh. Selamat dijalankan semula: minggu tahun yang sama dikemas kini, kumpulan sedia ada dikemas kini (pengecualian tugasan kekal).

const GELARAN = /^(PN|PUAN|EN|ENCIK|CIK|TN|TUAN|HJ|HJH|HAJI|HAJAH|DR|USTAZ|USTAZAH|CIKGU|BIN|BINTI|BNTI|BT|BTE|B|AP|AL)$/;
export function kunciNama(n) {
  return String(n || "")
    .toUpperCase()
    .replace(/A\/([PL])/g, " A$1 ")
    .replace(/[^A-Z ]/g, " ")
    .split(/\s+/)
    .filter((x) => x && !GELARAN.test(x))
    .map((x) => (/^(MOHD|MUHD|MOHAMAD|MOHAMMAD|MOHAMED|MUHAMAD|MUHAMMAD)$/.test(x) ? "MUHAMMAD" : /^(ABD|AB)$/.test(x) ? "ABDUL" : x))
    .join("");
}

function jarak(a, b) {
  let d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const e = [i];
    for (let j = 1; j <= b.length; j++) e[j] = Math.min(d[j] + 1, e[j - 1] + 1, d[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    d = e;
  }
  return d[b.length];
}

// Guru dlm Senarai Guru: sama tepat selepas diselaraskan, atau SATU calon sahaja yang berbeza paling banyak dua huruf.
function padanGuru(nama, staff) {
  const k = kunciNama(nama);
  if (!k) return null;
  const s = staff.map((g) => ({ g, j: jarak(k, kunciNama(g.name)) }));
  const tepat = s.filter((x) => x.j === 0);
  const hampir = tepat.length ? tepat : s.filter((x) => x.j <= 2);
  return hampir.length === 1 ? { guru: hampir[0].g, hampir: hampir[0].j > 0 } : null;
}

function tarikhIso(s) {
  s = String(s || "").trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  let y, b, h;
  if (m) [y, b, h] = [+m[1], +m[2], +m[3]];
  else if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s))) [h, b, y] = [+m[1], +m[2], +m[3]];
  else return "";
  const d = new Date(Date.UTC(y, b - 1, h));
  return d.getUTCMonth() === b - 1 && d.getUTCDate() === h ? d.toISOString().slice(0, 10) : "";
}
const isIsnin = (iso) => new Date(iso + "T00:00:00Z").getUTCDay() === 1;
const samaNama = (a, b) => a.toUpperCase().replace(/\s+/g, " ").trim() === b.toUpperCase().replace(/\s+/g, " ").trim();

/** Teks + Senarai Guru → {tahun, kumpulan, minggu, ralat, amaran}. Tiada tulisan. */
export function huraiTahun(teks, staff) {
  const ralat = [];
  const amaran = [];
  const kumpulan = [];
  const minggu = [];
  String(teks || "")
    .split(/\r?\n/)
    .forEach((baris, i) => {
      if (!baris.trim()) return;
      const s = baris.split(/\t|\|/).map((x) => x.trim().replace(/\s+/g, " "));
      const no = `Baris ${i + 1}`;
      const mw = /^minggu\s*(\d{1,2})$/i.exec(s[0]);
      if (mw) {
        const mondayDate = tarikhIso(s[1]);
        if (!mondayDate) return ralat.push(`${no}: tarikh tidak sah.`);
        if (!isIsnin(mondayDate)) return ralat.push(`${no}: ${s[1]} bukan hari Isnin.`);
        if (!s[2]) return ralat.push(`${no}: kumpulan atau "Cuti" diperlukan.`);
        const cuti = /^cuti$/i.test(s[2]);
        minggu.push({ no, minggu: Number(mw[1]), mondayDate, kumpulan: cuti ? "" : s[2], cuti, pentadbir: cuti ? "" : s[3] || "", catatan: cuti ? s[3] || "" : "" });
      } else if (/^kumpulan\s*\S+/i.test(s[0])) {
        if (s.length < 3) return ralat.push(`${no}: perlu nama kumpulan, ketua dan ahli.`);
        const ketua = padanGuru(s[1], staff);
        if (!ketua) return ralat.push(`${no}: ketua "${s[1]}" tiada dalam Senarai Guru.`);
        if (ketua.hampir) amaran.push(`Ejaan berbeza: ${s[1]} → ${ketua.guru.name}`);
        if (!["ketua", "admin"].includes(ketua.guru.role)) amaran.push(`${ketua.guru.name} belum ada peranan Ketua GB. Tetapkan di tab Guru supaya beliau boleh menyusun jadual.`);
        const ahli = [ketua.guru];
        s[2]
          .split(/[;,]/)
          .map((x) => x.trim())
          .filter(Boolean)
          .forEach((n) => {
            const p = padanGuru(n, staff);
            if (!p) return amaran.push(`TIADA dalam Senarai Guru, ditinggalkan daripada ${s[0]}: ${n}`);
            if (p.hampir) amaran.push(`Ejaan berbeza: ${n} → ${p.guru.name}`);
            if (!ahli.some((a) => a.id === p.guru.id)) ahli.push(p.guru);
          });
        if (kumpulan.some((k) => samaNama(k.nama, s[0]))) return ralat.push(`${no}: ${s[0]} disenaraikan dua kali.`);
        if (kumpulan.some((k) => k.ketua.id === ketua.guru.id)) return ralat.push(`${no}: ${ketua.guru.name} sudah menjadi ketua kumpulan lain.`);
        kumpulan.push({ nama: s[0], ketua: ketua.guru, ahli });
      } else ralat.push(`${no}: mesti bermula dengan "Kumpulan" atau "Minggu".`);
    });
  const tahunSemua = [...new Set(minggu.map((w) => Number(w.mondayDate.slice(0, 4))))];
  if (!minggu.length) ralat.push("Tiada baris Minggu.");
  if (tahunSemua.length > 1) ralat.push(`Semua minggu mesti dalam satu tahun (dijumpai ${tahunSemua.join(", ")}).`);
  minggu.forEach((w, i) => {
    if (minggu.findIndex((x) => x.minggu === w.minggu) !== i) ralat.push(`${w.no}: Minggu ${w.minggu} disenaraikan dua kali.`);
    if (minggu.findIndex((x) => x.mondayDate === w.mondayDate) !== i) ralat.push(`${w.no}: tarikh ini sudah digunakan oleh minggu lain.`);
    if (!w.cuti && !kumpulan.some((k) => samaNama(k.nama, w.kumpulan))) ralat.push(`${w.no}: ${w.kumpulan} tiada dalam senarai kumpulan.`);
  });
  const pernah = new Map();
  kumpulan.forEach((k) => k.ahli.forEach((a) => (pernah.has(a.id) ? amaran.push(`${a.name} berada dalam ${pernah.get(a.id)} dan ${k.nama}.`) : pernah.set(a.id, k.nama))));
  minggu.sort((a, b) => (a.mondayDate < b.mondayDate ? -1 : 1));
  return { tahun: tahunSemua[0] || 0, kumpulan, minggu, ralat, amaran: [...new Set(amaran)] };
}

function esc(s) {
  const d = document.createElement("div");
  d.textContent = s ?? "";
  return d.innerHTML.replace(/"/g, "&quot;");
}
const dm = (iso) => iso.split("-").reverse().slice(0, 2).join("/");

/** Pasang borang dlm tab Minggu. `writeBatch` = pembungkus admin.js (menaikkan versi cache weeks); `selesai()` memuat semula senarai minggu. */
export function pasangTahunBaharu({ writeBatch, uid, selesai }) {
  const $ = (s) => document.querySelector(s);
  const hasilEl = $("#tb-hasil");
  let hasil = null;
  $("#tb-teks").addEventListener("input", () => {
    hasil = null;
    hasilEl.innerHTML = "";
  });

  $("#btn-tb-semak").addEventListener("click", async () => {
    hasilEl.innerHTML = '<p class="muted">Menyemak...</p>';
    try {
      hasil = huraiTahun($("#tb-teks").value, await loadStaff());
    } catch (e) {
      hasilEl.innerHTML = `<p class="avail-warning">Gagal membaca Senarai Guru: ${esc(e.message)}</p>`;
      return;
    }
    const h = hasil;
    const senarai = (tajuk, l) => (l.length ? `<div class="avail-warning"><strong>${tajuk}</strong><br>${l.map(esc).join("<br>")}</div>` : "");
    hasilEl.innerHTML =
      senarai("Betulkan dahulu:", h.ralat) +
      senarai("Sila semak:", h.amaran) +
      (h.kumpulan.length ? `<h4>${h.kumpulan.length} kumpulan</h4>${h.kumpulan.map((k) => `<details class="larang-row"><summary><span class="larang-name">${esc(k.nama)}</span><span class="larang-sum">${esc(k.ketua.name)} · ${k.ahli.length} orang</span></summary><p class="muted">${k.ahli.map((a) => esc(a.name)).join("<br>")}</p></details>`).join("")}` : "") +
      (h.minggu.length ? `<h4>${h.minggu.length} minggu${h.tahun ? ` · ${h.tahun}` : ""}</h4><div class="agih-wrap"><table class="analisa-me-table"><thead><tr><th>Minggu</th><th>Tarikh</th><th>Bertugas</th></tr></thead><tbody>${h.minggu.map((w) => `<tr><td>${w.minggu}</td><td>${dm(w.mondayDate)} – ${dm(addDays(w.mondayDate, 4))}</td><td>${esc(w.cuti ? `Cuti${w.catatan ? ` — ${w.catatan}` : ""}` : w.kumpulan)}${w.pentadbir ? `<br><span class="muted">${esc(w.pentadbir)}</span>` : ""}</td></tr>`).join("")}</tbody></table></div>` : "") +
      (h.ralat.length ? "" : `<button class="btn btn-primary btn-block" id="btn-tb-simpan" type="button">Simpan tahun ${h.tahun}</button>`);
  });

  hasilEl.addEventListener("click", async (e) => {
    const btn = e.target.closest("#btn-tb-simpan");
    if (!btn || !hasil || hasil.ralat.length) return;
    const h = hasil;
    if (!confirm(`Simpan ${h.minggu.length} minggu dan ${h.kumpulan.length} kumpulan bagi tahun ${h.tahun}?\n\nRekod tahun lain tidak berubah.`)) return;
    btn.disabled = true;
    btn.textContent = "Menyimpan...";
    try {
      const [mingguSnap, kumpulanSnap, tetapanSnap, tetapanLama] = await Promise.all([
        getDocs(collection(db, "weeks")),
        getDocs(query(collection(db, "dutyTeams"), where("tahun", "==", h.tahun))),
        getDoc(doc(db, "dutySettings", String(h.tahun))),
        getDoc(doc(db, "dutySettings", String(h.tahun - 1))),
      ]);
      const ada = mingguSnap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((w) => String(w.mondayDate || "").startsWith(`${h.tahun}-`));
      const kumpulanAda = new Set(kumpulanSnap.docs.map((d) => d.id));
      const idKumpulan = (nama) => `${h.tahun}_${h.kumpulan.find((k) => samaNama(k.nama, nama)).ketua.id}`;
      const batch = writeBatch(db);
      h.minggu.forEach((w) => {
        const lama = ada.find((x) => x.week === w.minggu);
        batch.set(lama ? doc(db, "weeks", lama.id) : doc(db, "weeks", `${h.tahun}_${w.minggu}`), { week: w.minggu, mondayDate: w.mondayDate });
      });
      h.kumpulan.forEach((k) => {
        const id = `${h.tahun}_${k.ketua.id}`;
        batch.set(
          doc(db, "dutyTeams", id),
          { tahun: h.tahun, name: k.nama, ownerKey: k.ketua.id, ketuaName: k.ketua.name, members: k.ahli.map((a) => a.id), ketuaBertugas: true, ...(kumpulanAda.has(id) ? {} : { tidakBoleh: {} }), savedBy: uid(), savedAt: serverTimestamp() },
          { merge: true }
        );
      });
      // Tahun baharu bermula dengan senarai tugasan, catatan dan nota kaki tahun sebelumnya.
      const warisan = {};
      if (!tetapanSnap.exists() && tetapanLama.exists()) ["tugasan", "tugasanHarian", "catatan", "catatanVersi", "notaKaki", "notaVersi"].forEach((m) => tetapanLama.data()[m] !== undefined && (warisan[m] = tetapanLama.data()[m]));
      batch.set(
        doc(db, "dutySettings", String(h.tahun)),
        { ...warisan, giliran: h.minggu.map((w) => ({ minggu: w.minggu, mondayDate: w.mondayDate, teamId: w.cuti ? null : idKumpulan(w.kumpulan), kumpulan: w.cuti ? "" : h.kumpulan.find((k) => samaNama(k.nama, w.kumpulan)).nama, pentadbir: w.pentadbir, cuti: w.cuti, catatan: w.catatan })), savedBy: uid(), savedAt: serverTimestamp() },
        { merge: true }
      );
      await batch.commit();
      const lebih = ada.filter((x) => !h.minggu.some((w) => w.minggu === x.week)).map((x) => `M${x.week}`);
      const kumpulanLebih = kumpulanSnap.docs.filter((d) => !h.kumpulan.some((k) => d.id === `${h.tahun}_${k.ketua.id}`)).map((d) => d.data().name || d.id);
      hasil = null;
      $("#tb-teks").value = "";
      hasilEl.innerHTML = `<p class="tb-siap"><strong>Tahun ${h.tahun} disimpan</strong>: ${h.minggu.length} minggu, ${h.kumpulan.length} kumpulan.${lebih.length ? ` Minggu ${h.tahun} lain yang kekal: ${esc(lebih.join(", "))}.` : ""}${kumpulanLebih.length ? ` Kumpulan ${h.tahun} lain yang kekal: ${esc(kumpulanLebih.join(", "))}.` : ""}</p>`;
      await selesai();
    } catch (err) {
      btn.disabled = false;
      btn.textContent = `Simpan tahun ${h.tahun}`;
      alert(`Gagal simpan, tiada apa-apa ditulis: ${err.message}`);
    }
  });
}
