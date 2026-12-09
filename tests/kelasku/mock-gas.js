/* Persekitaran Apps Script tiruan untuk Kelasku: Sheet KusessApp (UsersGuru + APDM), ruang guru yang dicipta, Drive dan Sheet Kelasku lama. */
const path = require('path');
const crypto = require('crypto');
const asas = require('../erelief/mock-gas');

const ID_INDUK = asas.ID_GURU;
const EMEL_PELAYAN = 'pelayan@kusess.edu.my';
const KEPALA_APDM = ['BIL', 'NAMA', 'NO. PENGENALAN', 'JANTINA', 'TAHUN / TINGKATAN', 'NAMA KELAS', 'STATUS PENGAJIAN',
  'PENJAGA 1', 'HUBUNGAN PENJAGA 1', 'PENDAPATAN PENJAGA 1', 'NO. TEL. BIMBIT PENJAGA 1',
  'PENJAGA 2', 'HUBUNGAN PENJAGA 2', 'PENDAPATAN PENJAGA 2', 'NO. TEL. BIMBIT PENJAGA 2'];

function muatPelayan(opts) {
  opts = opts || {};
  const buku = new Map();          // id → spreadsheet (ruang guru yang dicipta dan Sheet Kelasku lama)
  let alat = null, bil = 0;
  const p = asas.muatPelayan({
    skrip: opts.skrip || path.join(__dirname, '..', '..', 'apps-script', 'kelasku', 'Kelasku.gs'),     // opts.skrip: API lain dengan Sheet KusessApp yang sama (PdPcku)
    satuSheet: true,
    tambah(sandbox, a) {
      alat = a;
      const idBaru = (awalan) => awalan + (++bil) + crypto.randomBytes(14).toString('hex');
      const lengkapSs = (ss, id) => Object.assign(ss, { namaBaharu: '', rename(n) { ss.namaBaharu = n; }, getId: () => id, getUrl: () => 'https://docs.google.com/spreadsheets/d/' + id + '/edit', tiadaAkses: false });
      const lengkapFolder = (f, indukId) => Object.assign(f, {
        indukId, sub: [], editor: [], tanpaNotis: [],
        getUrl: () => 'https://drive.google.com/drive/folders/' + f.id,
        createFolder(nama) { if (f.bacaSahaja) throw new Error('Access denied: DriveApp.'); const anak = lengkapFolder(a.buatFolder(idBaru('folder'), nama), f.id); f.sub.push(anak.id); return anak; },
        createFile: ((cipta) => (blob) => { if (f.bacaSahaja) throw new Error('Access denied: DriveApp.'); return cipta(blob); })(f.createFile),     // bacaSahaja = akaun deploy hanya Viewer
        getFoldersByName(nama) { const j = f.sub.map((s) => a.drive.folder.get(s)).filter((x) => x.nama === nama); let i = 0; return { hasNext: () => i < j.length, next: () => j[i++] }; },
        getParents() { const j = f.indukId ? [a.drive.folder.get(f.indukId)] : []; let i = 0; return { hasNext: () => i < j.length, next: () => j[i++] }; },
        removeEditor(emel) { f.editor.splice(0, f.editor.length, ...f.editor.filter((x) => x !== emel)); return f; },
        addEditor(emel) { if (a.p.kongsiGagal && a.p.kongsiGagal.test(emel)) throw new Error('Sharing outside the domain is not allowed'); f.editor.push(emel); return f; },
      });
      const failSs = (id) => {
        const fail = { id, folder: null, orang: [], pemilik: EMEL_PELAYAN, dibuang: false,
          getId: () => id, moveTo(folder) { fail.folder = folder.getId(); return fail; },
          getParents() { const j = fail.folder ? [a.drive.folder.get(fail.folder)] : []; let i = 0; return { hasNext: () => i < j.length, next: () => j[i++] }; },
          getEditors: () => fail.orang.map((e) => ({ getEmail: () => e })), getViewers: () => [],
          getOwner: () => ({ getEmail: () => fail.pemilik }) };
        a.drive.fail.set(id, fail);
        return fail;
      };
      a.folderPenuh = (id, nama) => lengkapFolder(a.buatFolder(id, nama), null);     // folder Drive dengan ID tertentu (cth folder MOEIS sekolah)
      a.daftarBuku = (nama, id) => { const ss = lengkapSs(a.buatSpreadsheet(nama), id || idBaru('buku')); buku.set(ss.getId(), ss); failSs(ss.getId()); return ss; };
      lengkapSs(a.ssGuru, ID_INDUK);
      sandbox.SpreadsheetApp.openById = (id) => {
        a.stat.dibuka.push(id);
        const s = id === ID_INDUK ? a.ssGuru : buku.get(id);
        if (!s || s.tiadaAkses) throw new Error('You do not have permission to access the requested document.');
        return s;
      };
      sandbox.SpreadsheetApp.create = (nama) => { const ss = a.daftarBuku(nama); ss.insertSheet('Sheet1'); return ss; };
      sandbox.DriveApp.createFolder = (nama) => lengkapFolder(a.buatFolder(idBaru('akar'), nama), null);
      const blobAsal = sandbox.Utilities.newBlob;
      // HTML → PDF tiruan: bait '%PDF' + HTML asal supaya ujian boleh menyemak kandungan penyata / resit
      sandbox.Utilities.newBlob = (data, jenis, nama) => Object.assign(blobAsal(data, jenis, nama), {
        getAs: (sasaran) => { const b = blobAsal(Array.from(Buffer.from('%PDF-1.4\n' + String(data), 'utf8')).map((x) => (x > 127 ? x - 256 : x)), sasaran, nama); let n = nama; b.getName = () => n; b.setName = (x) => { n = x; return b; }; return b; },
      });
      sandbox.DriveApp.Access = { ANYONE_WITH_LINK: 'awam' }; sandbox.DriveApp.Permission = { VIEW: 'lihat' };
      sandbox.Session = { getEffectiveUser: () => ({ getEmail: () => EMEL_PELAYAN }) };
      sandbox.Drive = {
        Files: {
          // folder: metadata sebenar (nama, jenis, kebenaran menulis); folder tanpa akses dan folder MOEIS yang tiada = ralat seperti Drive
          get(id) {
            const f = a.drive.folder.get(id);
            if ((f && f.tiadaAkses) || (!f && id === ID_MOEIS)) throw new Error('File not found: ' + id);
            return f ? { id, name: f.nama, mimeType: 'application/vnd.google-apps.folder', trashed: false, capabilities: { canAddChildren: !f.bacaSahaja } } : { id };
          },
          // files.list tiruan: `'<id>' in parents` (boleh berbilang, OR), mimeType folder / PDF, createdTime > '…'. Folder tanpa akses = senarai kosong.
          // a.p.saizHalaman: pecahkan hasil kepada halaman (nextPageToken)
          list(o) {
            a.stat.driveList = (a.stat.driveList || 0) + 1;
            if (a.p.senaraiGagal) throw new Error('API call to drive.files.list failed');
            const q = String(o.q || ''), ids = [...q.matchAll(/'([^']+)' in parents/g)].map((m) => m[1]);
            // Drive sebenar memulangkan hasil TIDAK LENGKAP apabila beberapa `in parents` digabungkan dengan OR (disahkan 9 Dis 2026)
            if (ids.length > 1) throw new Error('UJIAN: jangan gabungkan beberapa "in parents" dalam satu pertanyaan Drive');
            const mahuFolder = /mimeType = 'application\/vnd\.google-apps\.folder'/.test(q), mahuPdf = /mimeType = 'application\/pdf'/.test(q);
            const mahuFail = /mimeType != 'application\/vnd\.google-apps\.folder'/.test(q);     // semua fail (apa-apa jenis), tanpa folder
            const sejak = (/createdTime > '([^']+)'/.exec(q) || [])[1];
            const files = [];
            ids.forEach((id) => {
              const f = a.drive.folder.get(id);
              if (!f || f.tiadaAkses) return;
              if (mahuFolder) (f.sub || []).forEach((s) => { const x = a.drive.folder.get(s); files.push({ id: x.id, name: x.nama, parents: [id] }); });
              if (mahuPdf || mahuFail) [...a.drive.fail.values()].filter((x) => x.folder === id && !x.dibuang && (mahuFail || x.jenis === 'application/pdf'))
                .filter((x) => !sejak || new Date(x.dicipta).toISOString().slice(0, 19) > sejak)
                .forEach((x) => files.push({ id: x.id, name: x.nama, createdTime: new Date(x.dicipta).toISOString(), description: x.huraian || undefined,
                  owners: x.pemilikNama ? [{ displayName: x.pemilikNama }] : undefined, webViewLink: 'https://drive.google.com/file/d/' + x.id + '/view' }));
            });
            const saiz = a.p.saizHalaman || 1000, mula = Number(o.pageToken || 0);
            return { files: files.slice(mula, mula + saiz), nextPageToken: mula + saiz < files.length ? String(mula + saiz) : undefined };
          },
          // OCR tiruan: fail Doc sementara; teksnya ialah a.p.teksOcr
          create(meta, blob, o) {
            if (a.p.tiadaDriveLanjutan) throw new Error('Drive is not defined');
            if (/spreadsheet/.test(meta.mimeType)) {     // fail xls / csv ditukar kepada Sheet sementara; isinya a.p.failApdm
              const ss = a.daftarBuku(meta.name, 'imp-' + (++bil) + 'x'.repeat(26));
              ss.insertSheet('Sheet1').d = (a.p.failApdm || []).map((r) => r.slice());
              a.stat.import = (a.stat.import || []).concat([{ id: ss.getId(), jenis: blob.getContentType() }]);
              return { id: ss.getId() };
            }
            return this.ocr(meta, blob, o);
          },
          ocr(meta, blob, o) { a.stat.ocr = (a.stat.ocr || []).concat([{ nama: meta.name, jenis: blob.getContentType(), bahasa: o && o.ocrLanguage }]); return { id: 'doc-ocr-' + (++bil) }; },
          export() { return a.p.teksOcr || ''; },
          remove(id) { a.stat.ocrDibuang = (a.stat.ocrDibuang || []).concat([id]); if (/^imp-/.test(id)) buku.delete(id); },
          // kemas kini kandungan fail sedia ada (pautan penyata kekal sama)
          update(meta, id, blob) { const f = a.drive.fail.get(id); if (!f || f.dibuang || a.p.kemasGagal) throw new Error('File not found: ' + id); if (blob) { f.bait = blob.getBytes(); f.nama = (meta && meta.name) || f.nama; f.bilKemas = (f.bilKemas || 0) + 1; } return { id }; },
        },
        Permissions: {
          create(res, id, o) {
            if (a.p.tiadaDriveLanjutan) throw new Error('Drive is not defined');
            if (res.type === 'anyone') { if (a.p.awamDilarang) throw new Error('Sharing to anyone is disabled by the domain administrator'); a.drive.fail.get(id).awam = true; return; }
            if (a.p.kongsiGagal && a.p.kongsiGagal.test(res.emailAddress)) throw new Error('Sharing outside the domain is not allowed');
            const f = a.drive.folder.get(id);
            f.editor.push(res.emailAddress);
            if (o && o.sendNotificationEmail === false) f.tanpaNotis.push(res.emailAddress);
          },
        },
      };
      // Drive REST v3 files.list (Hantar MOEIS: satu pertanyaan bagi satu folder, dihantar serentak dengan fetchAll)
      const ambilAsal = sandbox.UrlFetchApp.fetch;
      sandbox.UrlFetchApp.fetch = (url, o) => {
        if (!a.p.rest && /^https:\/\/www\.googleapis\.com\/drive\/v3\/files\?/.test(url) && /includeItemsFromAllDrives=true/.test(url)) {
          const jawab = (kod, badan) => ({ getResponseCode: () => kod, getContentText: () => JSON.stringify(badan) });
          if (!o || !o.headers || o.headers.Authorization !== 'Bearer token-oauth-uji') return jawab(401, { error: { message: 'tiada token' } });
          if (a.p.senaraiGagal) return jawab(500, { error: { message: 'Internal Error' } });
          const u = new URL(url);
          return jawab(200, sandbox.Drive.Files.list({ q: u.searchParams.get('q'), pageToken: u.searchParams.get('pageToken') || undefined }));
        }
        return ambilAsal.call(sandbox.UrlFetchApp, url, o);
      };
      sandbox.PropertiesService = { getScriptProperties: () => ({
        getProperty: (k) => (a.props.has(k) ? a.props.get(k) : null),
        setProperty(k, v) { a.props.set(k, String(v)); return this; },
        deleteProperty(k) { a.props.delete(k); return this; },
        getProperties: () => Object.fromEntries(a.props),
      }) };
    },
  });
  return Object.assign(p, { buku, daftarBuku: alat.daftarBuku, folderPenuh: alat.folderPenuh, EMEL_PELAYAN });
}

/** Isi UsersGuru dan APDM. */
function isiInduk(p) {
  const g = p.ssGuru.insertSheet('UsersGuru', 92582127);
  g.d = [
    ['Bil', 'Nama', 'ID DELIMa', 'Emel KUSESS', 'Emel Pejabat'],
    [1, 'AMINAH BINTI ALI', 'g-11111111@moe-dl.edu.my', 'aminah@kusess.edu.my', 'pejabat@kusess.edu.my'],
    [2, 'BADRUL BIN HASSAN', 'g-22222222@moe-dl.edu.my', '', 'pejabat@kusess.edu.my'],
    [3, 'IBRAHIM BIN KADRI', 'g-03355699@moe-dl.edu.my', 'ibrahim.kadri@kusess.edu.my', ''],
  ];
  const a = p.ssGuru.insertSheet('APDM');
  const murid = (bil, nama, kp, jan, ting, kelas, status, b, pb, tb, i, pi, ti) =>
    [bil, nama, kp, jan, ting, kelas, status || 'BERSEKOLAH', b, 'BAPA', pb, tb, i, 'IBU', pi, ti];
  a.d = [
    ['SENARAI MURID APDM'],
    KEPALA_APDM,
    murid(1, 'ADAM BIN ZAKI', '100101101111', 'LELAKI', 'TINGKATAN TIGA', 'BERLIAN', '', 'ZAKI BIN OMAR', 'RM 2,000.00', '0123456789', 'SITI BINTI ALI', '1500', '0198765432'),
    murid(2, 'BALQIS BINTI AZMAN', '100202102222', 'PEREMPUAN', 'TINGKATAN TIGA', 'BERLIAN', '', 'AZMAN BIN ALI', '4000', '0131112222', 'ROS BINTI DIN', '3000', '0142223333'),
    murid(3, 'CHONG WEI', '100303103333', 'LELAKI', 'TINGKATAN TIGA', 'BERLIAN', '', 'CHONG AH', '', '0171234567', '', '', ''),
    murid(4, 'DANIA BINTI ISA', '100404104444', 'PEREMPUAN', 'TINGKATAN TIGA', 'INTAN', '', 'ISA BIN ALI', '6000', '0125550000', 'ANI', '0', ''),
    murid(5, 'EJAZ BIN PINDAH', '100505105555', 'LELAKI', 'TINGKATAN TIGA', 'BERLIAN', 'BERPINDAH', 'X', '0', '', '', '', ''),
    murid(6, 'FARAH BINTI JALIL', '090606106666', 'PEREMPUAN', 'TINGKATAN EMPAT', 'BERLIAN', '', 'JALIL', '1000', '0111000000', 'MAH', '500', ''),
  ];
  return p;
}

/** Sheet senarai guru kelas (tab MENTOR; fail berasingan daripada KusessApp). baris = [[KELAS, NAMA KELAS, GURU KELAS (short aSc), NAMA PENUH], …].
 *  Hanya ujian kunci guru kelas yang memanggilnya: tanpanya Sheet itu "tidak dapat dibuka", seperti akaun deploy yang tiada akses. */
const ID_MENTOR = '16SfEroeC1PDWBjzB8cIC2za9R0SuaLZYJNdZJvTWzlg';
function isiMentor(p, baris) {
  const ss = p.buku.get(ID_MENTOR) || p.daftarBuku('MENTOR KUSESS', ID_MENTOR);
  const sh = ss.sheets.MENTOR || ss.insertSheet('MENTOR', 1682467590);
  sh.d = [['KELAS', 'NAMA KELAS', 'GURU KELAS (short aSc)', 'NAMA PENUH']].concat(baris);
  p.cache.clear();
  return ss;
}

/** Folder Drive Hantar MOEIS. susun = {'TINGKATAN 3': {'3BERLIAN-PN AMINAH': [{nama, huraian, pemilik, jenis, pada: 'yyyy-MM-dd HH:mm:ss' (waktu Malaysia)}]}}.
 *  Tanpanya folder itu "tidak dapat dibuka", seperti akaun deploy yang tiada akses. */
const ID_MOEIS = '1tgG0ccmrOzKEzlnp4eIqrYHJsLO_5kNg';
function isiMoeis(p, susun, id) {
  const induk = p.folderPenuh(id || ID_MOEIS, 'LAPORAN MOEIS');
  Object.keys(susun || {}).forEach((t) => {
    const fT = induk.createFolder(t);
    Object.keys(susun[t]).forEach((k) => {
      const fK = fT.createFolder(k);
      susun[t][k].forEach((x) => {
        const fail = fK.createFile(p.sandbox.Utilities.newBlob(p.sandbox.Utilities.base64Decode(asas.PDF_UJI), x.jenis || 'application/pdf', x.nama));
        if (x.huraian) fail.setDescription(x.huraian);
        if (x.pemilik) fail.pemilikNama = x.pemilik;     // nama pemilik fail dalam Drive (fail yang dimuat naik terus)
        if (x.pada) fail.dicipta = p.sel(x.pada).getTime();
      });
    });
  });
  p.cache.clear();
  return induk;
}

/** Sheet Kelasku lama (v2.3.2) milik seorang guru, dikongsi kepada akaun deploy. */
function isiLama(p, emelPemilik) {
  const ss = p.daftarBuku('Kelasku — SMS Kuala Selangor', 'lama-' + 'x'.repeat(30));
  const fail = p.drive.fail.get(ss.getId());
  fail.pemilik = emelPemilik; fail.orang = [p.EMEL_PELAYAN];
  const tab = (nama, baris) => { ss.insertSheet(nama).d = baris; };
  tab('Murid', [
    ['No KP', 'Nama', 'Kelas', 'Jantina', 'Rumah', 'Kebenaran Suntikan', 'Kebenaran Photo', 'Pend Bapa', 'Pend Ibu', 'Kadar Harian', 'Penaja', 'Yuran Ditaja', 'No Tel Penjaga', 'Catatan', 'Penyata ID'],
    ['100101101111', 'ADAM BIN ZAKI', '3 BERLIAN', 'L', 'MERAH', 'Y', 'Y', 2000, 1500, '', 'ZAKAT', 'YMA', '0123456789', 'Anak yatim', 'penyata-lama-1'],
    ['100202102222', 'BALQIS BINTI AZMAN', '3 BERLIAN', 'P', 'BIRU', 'Y', 'T', 4000, 3000, 2, '', '', '0131112222', '', ''],
    ['080909109999', 'ZUL BIN LAMA', '3 BERLIAN', 'L', 'HIJAU', '', '', 1000, 0, '', '', '', '0190000000', 'Tiada dalam APDM', ''],
    ['070707107777', 'KELAS LAIN', '3 NILAM', 'L', '', '', '', '', '', '', '', '', '', '', ''],
  ]);
  tab('Yuran', [
    ['Kod', 'Nama Yuran', 'Amaun Lelaki', 'Amaun Perempuan', 'Ikut Kadar Harian', 'Bil Hari', 'Susunan', 'Aktif', 'Bank Bayaran', 'No Akaun', 'Nama Akaun'],
    ['YMA', 'Yuran Makan Asrama (YMA)', 0, 0, 'Y', 200, 1, 'Y', 'BIMB', '1201 2345', 'YMA KUSESS'],
    ['KOPERASI', 'Yuran Koperasi', 30, 30, 'T', '', 2, 'Y', '', '', ''],
  ]);
  tab('Tetapan', [
    ['Kunci', 'Nilai', 'Keterangan'],
    ['NAMA_SEKOLAH', 'SMS Lama', ''], ['TAHUN', '2026', ''], ['HAD_PENDAPATAN', '4000', ''], ['KADAR_RENDAH', '1', ''], ['KADAR_BIASA', '3', ''],
    ['AMBILAN', JSON.stringify([{ id: 'A2', nama: 'Ambilan 2', hari: 150 }]), ''],
  ]);
  const t = new Date(2026, 1, 10);
  tab('Bayaran', [
    ['ID', 'No KP', 'Nama', 'Kelas', 'Kod Yuran', 'Amaun', 'Tarikh Bayar', 'No Rujukan', 'Kaedah', 'Bank', 'Resit ID', 'Resit URL', 'Catatan', 'Direkod Oleh', 'Masa Rekod', 'Dipadam', 'Dipadam Oleh'],
    ['B260210101010001', '100101101111', 'ADAM BIN ZAKI', '3 BERLIAN', 'YMA', 100, t, 'RUJ001', 'Pindahan', 'BIMB', 'resit-lama-1', 'https://drive.google.com/file/d/resit-lama-1/view', '', 'AMINAH', t, '', ''],
    ['B260210101010001', '100101101111', 'ADAM BIN ZAKI', '3 BERLIAN', 'KOPERASI', 30, t, 'RUJ001', 'Pindahan', 'BIMB', 'resit-lama-1', 'https://drive.google.com/file/d/resit-lama-1/view', '', 'AMINAH', t, '', ''],
    ['B260211101010002', '080909109999', 'ZUL BIN LAMA', '3 BERLIAN', 'YMA', 50, t, '', 'Tunai', '', '', '', '', 'AMINAH', t, t, 'AMINAH'],
    ['B260212101010003', '070707107777', 'KELAS LAIN', '3 NILAM', 'YMA', 70, t, '', 'Tunai', '', 'resit-lain', '', '', 'X', t, '', ''],
  ]);
  tab('Surat', [
    ['ID', 'No KP', 'Nama', 'Kelas', 'Tarikh Mula', 'Tarikh Akhir', 'Jenis', 'Catatan', 'Fail', 'Direkod Oleh', 'Masa Rekod', 'Dipadam', 'Dipadam Oleh'],
    ['S260215101010001', '100202102222', 'BALQIS BINTI AZMAN', '3 BERLIAN', new Date(2026, 1, 15), new Date(2026, 1, 16), 'Sijil Cuti Sakit (MC)', 'Demam', JSON.stringify([{ id: 'mc-lama-1', mime: 'image/jpeg', nama: 'mc.jpg', url: 'https://drive.google.com/file/d/mc-lama-1/view' }]), 'AMINAH', t, '', ''],
  ]);
  const data = 'data:image/jpeg;base64,' + asas.JPG_UJI;
  tab('ResitData', [
    ['Resit ID', 'Bahagian', 'Data'],
    ['resit-lama-1', 0, data.slice(0, 20)], ['resit-lama-1', 1, data.slice(20)],
    ['resit-lain', 0, 'data:image/jpeg;base64,RAHSIA'],
    ['mc-lama-1', 0, data],
  ]);
  return ss;
}

module.exports = Object.assign({}, asas, { muatPelayan, isiInduk, isiLama, isiMentor, isiMoeis, ID_INDUK, ID_MENTOR, ID_MOEIS, EMEL_PELAYAN, KEPALA_APDM });
