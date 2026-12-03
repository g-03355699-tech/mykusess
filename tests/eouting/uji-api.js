/* Ujian API e-Outing (apps-script/eouting/Eouting.gs: rekod outing dan balik bermalam) dalam Node dengan Google tiruan.
 * Guna: node tests/eouting/uji-api.js */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { muatPelayan, isiData, tokenUji, KEPALA_KEHADIRAN } = require('./mock-gas');

let lulus = 0; const gagalList = [];
function uji(nama, fn) {
  try { fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 14).join('\n      ')); }
}
function tolak(fn, pola) {
  let err = null;
  try { fn(); } catch (e) { err = e; }
  assert.ok(err, 'sepatutnya ditolak');
  assert.ok(err.api, 'ralat mesti datang daripada API: ' + err.message);
  assert.ok(pola.test(err.message), 'mesej "' + err.message + '" tidak sepadan ' + pola);
  return err.message;
}
const sama = (a, b) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b);

const CIKGU = 'cikgu@kusess.edu.my', WARDEN = 'g-10000003@moe-dl.edu.my', PONDOK = 'pondok@kusess.edu.my';
const AHMAD = 'm-1000001@moe-dl.edu.my', SITI = 'm-1000002@moe-dl.edu.my', IMAN = 'm-1000004@moe-dl.edu.my', ZAKI = 'm-0900006@moe-dl.edu.my';
const IBU = 'ibu.ahmad@gmail.com', ASING = 'm-7777777@moe-dl.edu.my';
function baharu(opts) { const p = isiData(muatPelayan(), opts); p.jam = '2026-12-03 10:00:00'; p.sandbox.console = { error() {}, log() {}, warn() {} }; return p; }
const ringkas = (d) => d.rekod.map((r) => [r.nama, r.sebab, r.dK, r.mK, r.dM, r.mM].join('|'));

console.log('\n== Akses: log masuk wajib ==');
{
  const p = baharu();
  uji('tanpa token, token palsu, token projek lain (cth MyKUSESS) atau bukan log masuk Google: ditolak tanpa membuka Sheet', () => {
    tolak(() => p.panggil('', 'rekod'), /^SESI_TAMAT/);
    tolak(() => p.panggil(tokenUji(CIKGU, { __sig: 'palsu' }), 'rekod'), /^SESI_TAMAT/);
    tolak(() => p.panggil(tokenUji(CIKGU, { aud: 'mykusess', iss: 'https://securetoken.google.com/mykusess' }), 'rekod'), /^AKSES_DITOLAK: Token bukan untuk e-Outing/);
    tolak(() => p.panggil(tokenUji(CIKGU, { exp: 1000 }), 'rekod'), /^SESI_TAMAT/);
    tolak(() => p.panggil(tokenUji(CIKGU, { firebase: { sign_in_provider: 'password' } }), 'rekod'), /^AKSES_DITOLAK/);
    tolak(() => p.panggil(tokenUji(CIKGU, { email_verified: false }), 'rekod'), /^AKSES_DITOLAK: Emel akaun ini belum disahkan/);
    sama(p.stat.dibuka, []);
  });
  uji('fungsi dalaman tidak boleh dipanggil', () => {
    ['siapa_', 'murid_', 'kehadiran_', 'perananStaf_', 'sahToken_', 'eoutingUji', 'doPost', 'constructor', ''].forEach((f) => tolak(() => p.panggil(tokenUji(CIKGU), f), /Fungsi tidak dikenali/));
  });
  uji('GET /exec memulangkan versi sahaja', () => sama(JSON.parse(p.doGet().teks), { ok: true, app: 'e-Outing MyKUSESS API', versi: '1.1.0' }));
  uji('akaun yang bukan staf dan bukan murid (cth ibu bapa, ID DELIMa yang tiada dalam Users, peranti pondok jaga): peranan TIADA tanpa sebarang rekod', () => {
    [IBU, ASING, PONDOK, 'kosong@kusess.edu.my'].forEach((e) => {
      sama(p.panggil(tokenUji(e), 'rekod', { q: 'AHMAD' }), { versi: '1.1.0', sekolah: 'SM Sains Kuala Selangor', peranan: 'TIADA', emel: e, sebab: 'BUKAN_WARGA' });
    });
  });
  uji('murid bertanda TPS (telah pindah sekolah): peranan TIADA dengan sebab PINDAH', () => {
    sama(p.panggil(tokenUji(ZAKI), 'rekod'), { versi: '1.1.0', sekolah: 'SM Sains Kuala Selangor', peranan: 'TIADA', emel: ZAKI, sebab: 'PINDAH' });
  });
}

console.log('\n== Murid: rekod sendiri sahaja ==');
{
  const p = baharu();
  uji('murid melihat rekodnya sahaja, terbaharu dahulu; tarikh dan masa dinormalkan; rekod murid lain yang senama (ID berbeza) tidak disertakan', () => {
    const d = p.panggil(tokenUji(AHMAD), 'rekod');
    sama([d.peranan, d.emel, d.murid, d.jumlah], ['murid', AHMAD, { nama: 'AHMAD BIN ALI', kelas: '4 BESTARI' }, 4]);
    sama(ringkas(d), [
      'AHMAD BIN ALI|Klinik|||2026-11-29|09:15',                                  // masuk tanpa rekod keluar
      'AHMAD BIN ALI|Outing|2026-11-28|13:02|2026-11-28|17:55',                   // tanpa ID: dipadankan dengan nama
      'AHMAD BIN ALI|Balik Bermalam|2026-11-20|14:10|2026-11-22|18:15',
      'AHMAD BIN ALI|Outing|2026-11-14|12:37|2026-11-14|17:51']);
    sama(Object.keys(d.rekod[0]).sort(), ['dK', 'dM', 'kelas', 'mK', 'mM', 'nama', 'sebab']);      // tiada ID kad / kod QR dihantar
    assert.ok(!('jumlahSemua' in d) && !('q' in d));
  });
  uji('emel dalam Users dipadankan tanpa mengira huruf besar; rekod dipadankan dengan ID walaupun nama dieja berbeza; belum masuk = tarikh masuk kosong', () => {
    const d = p.panggil(tokenUji(SITI), 'rekod');
    sama([d.murid.nama, d.jumlah], ['SITI BINTI ABU', 2]);
    sama(ringkas(d), ['SITI BT ABU|Outing|2026-11-28|12:31||', 'SITI BINTI ABU|Balik Bermalam|2026-11-20|14:05|2026-11-22|17:40']);
  });
  uji('murid tanpa rekod: senarai kosong, bukan ralat; carian dan halaman yang dihantar murid diabaikan', () => {
    sama([p.panggil(tokenUji(IMAN), 'rekod').jumlah, p.panggil(tokenUji(IMAN), 'rekod').rekod], [0, []]);
    const d = p.panggil(tokenUji(AHMAD), 'rekod', { q: 'SITI', mula: 2, tarikh: '2026-11-20', nama: true });
    sama([d.peranan, d.jumlah, d.rekod.length, d.rekod.every((r) => /AHMAD/.test(r.nama)), 'hari' in d, 'nama' in d], ['murid', 4, 4, true, false, false]);
  });
}

console.log('\n== Guru: semua rekod ==');
{
  const p = baharu();
  uji('guru (peranan guru / warden dalam staffRoles Wardenku): ringkasan semua tarikh dengan bilangan rekod, terbaharu dahulu, dan rekod tarikh terkini; baris tanpa nama atau tarikh dilangkau', () => {
    const d = p.panggil(tokenUji(CIKGU), 'rekod');
    sama([d.peranan, d.emel, d.jumlahSemua, d.q, d.tarikh, d.jumlah], ['guru', CIKGU, 7, '', '2026-11-29', 1]);
    sama(d.hari, [{ t: '2026-11-29', bil: 1 }, { t: '2026-11-28', bil: 2 }, { t: '2026-11-21', bil: 1 }, { t: '2026-11-20', bil: 2 }, { t: '2026-11-14', bil: 1 }]);
    sama(ringkas(d), ['AHMAD BIN ALI|Klinik|||2026-11-29|09:15']);          // rekod masuk tanpa keluar dikumpulkan pada tarikh masuk
    assert.ok(!('murid' in d) && !('nama' in d));
    sama(p.panggil(tokenUji(WARDEN), 'rekod').peranan, 'guru');           // ID DELIMa guru yang ada peranan staf: guru, bukan murid
  });
  uji('rekod satu tarikh: semua rekod tarikh itu, terbaharu dahulu; tarikh tanpa rekod = senarai kosong; tarikh yang tidak sah ditolak', () => {
    const d = p.panggil(tokenUji(CIKGU), 'rekod', { tarikh: '2026-11-20' });
    sama([d.tarikh, d.jumlah, d.jumlahSemua, d.hari.length], ['2026-11-20', 2, 7, 5]);
    sama(d.rekod.map((r) => [r.nama, r.kelas, r.mK].join('|')), ['AHMAD BIN ALI|4 BESTARI|14:10', 'SITI BINTI ABU|5 NILAM|14:05']);
    sama(p.panggil(tokenUji(CIKGU), 'rekod', { tarikh: '2026-11-28' }).rekod.map((r) => r.nama), ['AHMAD BIN ALI', 'SITI BT ABU']);
    const kosong = p.panggil(tokenUji(CIKGU), 'rekod', { tarikh: '2026-01-01' });
    sama([kosong.tarikh, kosong.jumlah, kosong.rekod], ['2026-01-01', 0, []]);
    ['20-11-2026', '2026-11-2', 'semalam', 20261120].forEach((t) => tolak(() => p.panggil(tokenUji(CIKGU), 'rekod', { tarikh: t }), /^Tarikh tidak sah/));
  });
  uji('senarai nama murid untuk cadangan carian: hanya apabila diminta, unik dan tersusun; tidak pernah dihantar kepada murid', () => {
    sama(p.panggil(tokenUji(CIKGU), 'rekod', { nama: true }).nama, ['AHMAD BIN ALI', 'SITI BINTI ABU', 'SITI BT ABU']);
    assert.ok(!('nama' in p.panggil(tokenUji(CIKGU), 'rekod', { nama: 1 })) && !('nama' in p.panggil(tokenUji(AHMAD), 'rekod', { nama: true })));
  });
  uji('carian nama murid: tidak mengira huruf besar dan ruang; kurang daripada 3 huruf ditolak; tiada padanan = senarai kosong', () => {
    const d = p.panggil(tokenUji(CIKGU), 'rekod', { q: '  siti   b' });
    sama([d.q, d.jumlah, d.jumlahSemua, d.rekod.map((r) => r.nama), 'tarikh' in d], ['SITI B', 2, 7, ['SITI BT ABU', 'SITI BINTI ABU'], false]);
    sama(p.panggil(tokenUji(CIKGU), 'rekod', { q: 'ahmad', tarikh: '2026-11-20' }).jumlah, 5);          // carian nama mendahului tarikh
    tolak(() => p.panggil(tokenUji(CIKGU), 'rekod', { q: 'si' }), /^Taip sekurang-kurangnya 3 huruf nama murid/);
    sama([p.panggil(tokenUji(CIKGU), 'rekod', { q: 'tiada orang' }).jumlah, p.panggil(tokenUji(CIKGU), 'rekod', { q: 'tiada orang' }).rekod], [0, []]);
  });
  uji('carian yang banyak hasilnya: 100 rekod setiap panggilan; `mula` di luar julat atau bukan nombor tidak menyebabkan ralat; satu tarikh memulangkan semua rekodnya', () => {
    const tambahan = Array.from({ length: 230 }, (_, i) => ['x' + i, '', 'APDM5' + i, 'MURID ' + String(i).padStart(3, '0'), '1', 'DELIMA', 'Outing',
      String(1 + (i % 28)).padStart(2, '0') + '-10-2026', '12:30:00 pm', '', '', '', '', '']);
    const q = baharu({ tambahan });
    const d0 = q.panggil(tokenUji(CIKGU), 'rekod', { q: 'murid' }), d1 = q.panggil(tokenUji(CIKGU), 'rekod', { q: 'murid', mula: 100 }), d2 = q.panggil(tokenUji(CIKGU), 'rekod', { q: 'murid', mula: 200 });
    sama([d0.jumlah, d0.jumlahSemua, d0.had, d0.rekod.length, d1.mula, d1.rekod.length, d2.rekod.length], [230, 237, 100, 100, 100, 100, 30]);
    const semua = d0.rekod.concat(d1.rekod, d2.rekod), kunci = semua.map((r) => r.dK || r.dM);
    sama(kunci, kunci.slice().sort().reverse());                                         // tertib tarikh menurun merentas halaman
    sama([semua.length, new Set(semua.map((r) => [r.nama, r.kelas, r.sebab, r.dK, r.mK, r.dM].join('|'))).size], [230, 230]);      // tiada rekod berulang atau tertinggal
    sama([q.panggil(tokenUji(CIKGU), 'rekod', { q: 'murid', mula: 9999 }).rekod, q.panggil(tokenUji(CIKGU), 'rekod', { q: 'murid', mula: 'abc' }).mula, q.panggil(tokenUji(CIKGU), 'rekod', { q: 'murid', mula: -5 }).mula], [[], 0, 0]);
    const ringkasan = q.panggil(tokenUji(CIKGU), 'rekod', { nama: true });
    sama([ringkasan.hari.reduce((a, h) => a + h.bil, 0), ringkasan.hari.map((h) => h.t).join() === ringkasan.hari.map((h) => h.t).sort().reverse().join(), ringkasan.nama.length], [237, true, 233]);
    const sehari = q.panggil(tokenUji(CIKGU), 'rekod', { tarikh: '2026-10-05' });
    sama([sehari.jumlah, sehari.rekod.length, sehari.rekod.every((r) => r.dK === '2026-10-05')], [ringkasan.hari.find((h) => h.t === '2026-10-05').bil, sehari.jumlah, true]);
  });
  uji('peranan staf dibaca dengan token pengguna sendiri dan dicache 5 minit; perubahan peranan berkuat kuasa selepas itu', () => {
    const q = baharu();
    q.panggil(tokenUji(CIKGU), 'rekod'); q.panggil(tokenUji(CIKGU), 'rekod', { q: 'AHMAD' });
    sama(q.url, ['staffRoles/' + CIKGU]);
    delete q.staf[CIKGU];
    sama(q.panggil(tokenUji(CIKGU), 'rekod').peranan, 'guru');
    q.cache.clear();
    sama(q.panggil(tokenUji(CIKGU), 'rekod').peranan, 'TIADA');
  });
  uji('kunci API disekat (accounts:lookup gagal): token disahkan melalui Firestore; token palsu tetap ditolak', () => {
    const q = baharu(); q.lookup = false;
    sama(q.panggil(tokenUji(CIKGU), 'rekod').peranan, 'guru');
    tolak(() => q.panggil(tokenUji(AHMAD, { __sig: 'palsu' }), 'rekod'), /^SESI_TAMAT/);
  });
}

console.log('\n== Format Sheet dan ketahanan ==');
{
  uji('tarikh "26/11/2026", "2026-11-26" dan masa "13:05", "5:51 PTG", "12:05 am" dibaca; masa yang tidak dikenali dibiarkan kosong', () => {
    const p = baharu({ tambahan: [
      ['y1', '', 'APDM004', 'IMAN BINTI DAUD', '2', 'INTAN', 'Outing', '26/11/2026', '13:05', '2026-11-26', '5:51 PTG', '', '', ''],
      ['y2', '', 'APDM004', 'IMAN BINTI DAUD', '2', 'INTAN', 'Balik Bermalam', '27.11.2026', '12:05:09 am', '30-11-2026', 'petang', '', '', '']] });
    sama(ringkas(p.panggil(tokenUji(IMAN), 'rekod')), ['IMAN BINTI DAUD|Balik Bermalam|2026-11-27|00:05|2026-11-30|', 'IMAN BINTI DAUD|Outing|2026-11-26|13:05|2026-11-26|17:51']);
  });
  uji('tab atau lajur wajib tiada: mesej yang jelas', () => {
    const p = baharu(); p.ss.deleteSheet(p.ss.getSheetByName('Kehadiran'));
    tolak(() => p.panggil(tokenUji(CIKGU), 'rekod'), /^Tab "Kehadiran" tidak dijumpai/);
    const q = baharu(); q.ss.getSheetByName('Kehadiran').d[0] = KEPALA_KEHADIRAN.map((k) => (k === 'Tarikh Keluar' ? 'Tarikh' : k));
    tolak(() => q.panggil(tokenUji(CIKGU), 'rekod'), /^Lajur Nama \/ Tarikh Keluar \/ Tarikh Masuk tidak dijumpai/);
    const r = baharu(); r.ss.tiadaAkses = true;
    tolak(() => r.panggil(tokenUji(CIKGU), 'rekod'), /permission/);
  });
  uji('skop OAuth minimum; skrip tidak memanggil sebarang kaedah tulis pada Sheet', () => {
    const akar = path.join(__dirname, '..', '..', 'apps-script', 'eouting');
    const kod = fs.readFileSync(path.join(akar, 'Eouting.gs'), 'utf8'), manifest = JSON.parse(fs.readFileSync(path.join(akar, 'appsscript.json'), 'utf8'));
    sama(manifest.oauthScopes, ['https://www.googleapis.com/auth/spreadsheets', 'https://www.googleapis.com/auth/script.external_request']);
    sama(manifest.webapp, { executeAs: 'USER_DEPLOYING', access: 'ANYONE_ANONYMOUS' });
    sama(kod.match(/\.(setValues?|appendRow|deleteRow|insertSheet|createFile|setTrashed|setName|moveTo|setSharing|addEditor|clearContent)\(/g), null);
    const p = baharu(), sebelum = JSON.stringify([p.ss.getSheetByName('Kehadiran').d, p.ss.getSheetByName('Users').d]);
    p.panggil(tokenUji(CIKGU), 'rekod'); p.panggil(tokenUji(AHMAD), 'rekod');
    sama(JSON.stringify([p.ss.getSheetByName('Kehadiran').d, p.ss.getSheetByName('Users').d]), sebelum);
  });
  uji('eoutingUji berjalan tanpa ralat dan tidak melog nama murid', () => {
    const p = baharu(), log = [];
    p.sandbox.Logger.log = (...a) => log.push(a.join(' '));
    p.nilai('eoutingUji()');
    assert.ok(log.length >= 5 && !/AHMAD|SITI|IMAN/.test(log.join('\n')), log.join('\n'));
  });
}

console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal');
if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
