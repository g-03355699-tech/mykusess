// Agihan tugas guru bertugas yang adil (tiada Firestore di sini — fungsi tulen, mudah diuji).
//
// Keutamaan (paling penting dahulu):
//   1. Beban seimbang dalam minggu itu (beza bilangan tugas antara ahli sekecil mungkin).
//   2. Elak guru diberi tugas yang SAMA seperti minggu bertugasnya yang lepas
//      (cth. Ucapan Pagi dua minggu bertugas berturut-turut).
//   3. Seimbang sepanjang tahun: bagi setiap jenis tugas, kiraan terkumpul setiap guru serata mungkin.
//   4. Elak tugas sama berulang dlm minggu yang sama, dan guru sama dua tugas sehari.
// Kaedah: greedy dgn hingar rawak diulang beratus kali; setiap calon dinilai dgn fungsi objektif
// dan yang terbaik dipilih. Tekan semula → calon terbaik lain (jika ada yang sama baik).

export const TASK_3K = "3K";
export const TASK_PR = "PERHIMPUNAN RASMI";

// Mulai 2027, Ucapan Perhimpunan Rasmi bukan lagi tugas guru bertugas mingguan (V1.64): tidak diagih, tidak dikira dan tidak
// dipaparkan, walaupun jadual yang disimpan sebelum perubahan ini masih menyimpannya. Rekod tahun sebelumnya kekal.
export const TAHUN_TANPA_UPR = 2027;
export function uprRoster(roster) {
  const tahun = Number(roster?.tahun || String(roster?.mondayDate || "").slice(0, 4));
  return roster?.perhimpunanRasmi?.guru && tahun < TAHUN_TANPA_UPR ? roster.perhimpunanRasmi : null;
}

// Semua tugasan seorang guru dlm satu jadual: tugasan harian + "3K" (setiap tingkatan) + PR (sebelum 2027).
export function rosterTasks(roster) {
  const out = new Map();
  const add = (name, task) => {
    if (!name) return;
    if (!out.has(name)) out.set(name, []);
    out.get(name).push(task);
  };
  Object.values(roster.days || {}).forEach((list) => list.forEach((e) => add(e.guru, e.tugasan)));
  Object.values(roster.threeK || {}).forEach((g) => add(g, TASK_3K));
  const upr = uprRoster(roster);
  if (upr) add(upr.guru, TASK_PR);
  return out;
}

// Sejarah drpd jadual yang disimpan SEBELUM minggu `beforeMonday` (YYYY-MM-DD).
//   cum   : nama → Map(tugasan → kiraan)       total : nama → jumlah tugas
//   weeks : nama → bil. minggu bertugas         last  : nama → Set tugasan minggu bertugas terakhir
export function buildHistory(rosters, beforeMonday) {
  const cum = new Map();
  const total = new Map();
  const weeks = new Map();
  const last = new Map();
  rosters
    .filter((r) => r.mondayDate && r.mondayDate < beforeMonday)
    .sort((a, b) => (a.mondayDate < b.mondayDate ? -1 : 1))
    .forEach((r) => {
      rosterTasks(r).forEach((tasks, name) => {
        if (!cum.has(name)) cum.set(name, new Map());
        tasks.forEach((t) => cum.get(name).set(t, (cum.get(name).get(t) || 0) + 1));
        total.set(name, (total.get(name) || 0) + tasks.length);
        weeks.set(name, (weeks.get(name) || 0) + 1);
        last.set(name, new Set(tasks)); // susunan menaik → yang terakhir menang
      });
    });
  return { cum, total, weeks, last };
}

const EMPTY_HISTORY = { cum: new Map(), total: new Map(), weeks: new Map(), last: new Map() };

function variance(values) {
  if (!values.length) return 0;
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  return values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
}

// Nilai satu calon agihan (lebih rendah = lebih adil). Pulangkan juga metrik utk paparan.
export function evaluate(names, assignments, history = EMPTY_HISTORY) {
  const weekLoad = new Map(names.map((n) => [n, 0]));
  const weekType = new Map(names.map((n) => [n, new Map()]));
  assignments.forEach(({ guru, task }) => {
    if (!weekLoad.has(guru)) return;
    weekLoad.set(guru, weekLoad.get(guru) + 1);
    weekType.get(guru).set(task, (weekType.get(guru).get(task) || 0) + 1);
  });
  const loads = [...weekLoad.values()];
  const spread = loads.length ? Math.max(...loads) - Math.min(...loads) : 0;

  let repeats = 0; // (guru, tugasan) yang sama dgn minggu bertugas lepas
  let weekDup = 0; // tugasan sama > sekali dlm minggu ini
  weekType.forEach((types, n) => {
    const last = history.last.get(n) || new Set();
    types.forEach((c, t) => {
      if (last.has(t)) repeats++;
      if (c > 1) weekDup += c - 1;
    });
  });

  const tasks = new Set(assignments.map((a) => a.task));
  let seasonVar = 0;
  tasks.forEach((t) => {
    seasonVar += variance(names.map((n) => (history.cum.get(n)?.get(t) || 0) + (weekType.get(n).get(t) || 0)));
  });
  const totalVar = variance(names.map((n) => (history.total.get(n) || 0) + weekLoad.get(n)));

  const score = spread * 1000 + repeats * 150 + weekDup * 120 + seasonVar * 100 + totalVar * 2;
  return { score, spread, repeats, weekDup, seasonVar, totalVar };
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// names         : ahli kumpulan
// harianByHari  : {ISNIN: [tugasan], ...}
// dates         : [{date, hari, cuti}]
// tahap         : ["T1", ...] (seorang guru 3K bagi setiap tingkatan)
// tidakHadir    : {date: [nama]} — guru tidak dapat bertugas hari itu
// history       : buildHistory(...)
// tidakBoleh    : {nama: [tugasan]} — PENGECUALIAN: guru tidak boleh diberi tugasan ini (syarat mutlak).
//                 Keadilan dikekalkan kerana beban mingguan masih diseimbangkan dgn tugasan lain.
export function agihAutomatik({ names, harianByHari, dates, tahap, tidakHadir = {}, history = EMPTY_HISTORY, runs = 400, tidakBoleh = {} }) {
  const larang = new Map(Object.entries(tidakBoleh).map(([n, l]) => [n, new Set(l || [])]));
  const boleh = (n, task) => !larang.get(n)?.has(task);
  // Slot: tugasan harian (ikut hari), kemudian 3K (mingguan, tidak terikat hari).
  const daySlots = dates
    .filter((d) => !d.cuti)
    .map((d) => ({ ...d, tasks: harianByHari[d.hari] || [], off: new Set(tidakHadir[d.date] || []) }));

  let best = null;
  for (let run = 0; run < runs; run++) {
    const noise = run === 0 ? 0.5 : 5 + Math.random() * 60;
    const weekLoad = new Map(names.map((n) => [n, 0]));
    const weekType = new Map(names.map((n) => [n, new Map()]));
    const assignments = [];
    const pick = (task, usedToday, off) => {
      const avail = names.filter((n) => !off.has(n) && boleh(n, task));
      if (!avail.length) return "";
      const fresh = avail.filter((n) => !usedToday.has(n));
      const pool = fresh.length ? fresh : avail;
      let bestN = null;
      let bestS = Infinity;
      for (const n of pool) {
        const wt = weekType.get(n).get(task) || 0;
        const ct = history.cum.get(n)?.get(task) || 0;
        const s =
          weekLoad.get(n) * 100 +
          ((history.last.get(n) || new Set()).has(task) ? 60 : 0) +
          (ct + wt) * 12 +
          wt * 20 +
          (history.total.get(n) || 0) * 0.5 +
          Math.random() * noise;
        if (s < bestS) {
          bestS = s;
          bestN = n;
        }
      }
      weekLoad.set(bestN, weekLoad.get(bestN) + 1);
      weekType.get(bestN).set(task, (weekType.get(bestN).get(task) || 0) + 1);
      return bestN;
    };

    const days = {};
    dates.forEach((d) => (days[d.date] = []));
    // Proses hari dlm susunan rawak supaya hari awal minggu tidak sentiasa dapat "pilihan pertama".
    shuffle(daySlots).forEach((d) => {
      const used = new Set();
      // Tugasan dgn paling sedikit guru layak diisi dahulu (elak ia tiada calon di hujung).
      const layak = (t) => names.filter((n) => !d.off.has(n) && boleh(n, t)).length;
      const list = shuffle(d.tasks)
        .sort((a, b) => layak(a) - layak(b))
        .map((task) => {
        const guru = pick(task, used, d.off);
        if (guru) used.add(guru);
        assignments.push({ guru, task });
        return { guru, tugasan: task };
      });
      // Kekalkan susunan tugasan ikut Tetapan dlm paparan.
      days[d.date] = d.tasks.map((t) => {
        const i = list.findIndex((x) => x.tugasan === t);
        return list.splice(i, 1)[0];
      });
    });
    const threeK = {};
    shuffle(tahap).forEach((t) => {
      threeK[t] = pick(TASK_3K, new Set(), new Set());
      assignments.push({ guru: threeK[t], task: TASK_3K });
    });

    const metrics = evaluate(names, assignments, history);
    if (!best || metrics.score < best.metrics.score - 1e-9 || (Math.abs(metrics.score - best.metrics.score) < 1e-9 && Math.random() < 0.5)) {
      best = { days, threeK, metrics };
    }
  }
  return best;
}
