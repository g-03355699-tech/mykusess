/* Ujian peraturan Firestore Guruku untuk ucapanPagi (V1.63), dalam emulator. Tiada data sebenar disentuh.
 * Dari folder repo HadirKUSESS:
 *   firebase emulators:exec --only firestore --project demo-guruku "node ../../tests/guruku/uji-peraturan.js" */
const assert = require('assert');

const HOS = process.env.FIRESTORE_EMULATOR_HOST;
const DOK = `http://${HOS}/v1/projects/demo-guruku/databases/(default)/documents`;
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (uid) => {
  const kini = Math.floor(Date.now() / 1000);
  const isi = { sub: uid, user_id: uid, email: uid + '@kusess.edu.my', iat: kini, exp: kini + 3600, aud: 'demo-guruku', iss: 'https://securetoken.google.com/demo-guruku', firebase: { sign_in_provider: 'google.com', identities: {} } };
  return `${b64({ alg: 'none', typ: 'JWT' })}.${b64(isi)}.`;
};
const medan = (o) => ({ fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? { integerValue: String(v) } : { stringValue: v }])) });

async function minta(uid, kaedah, laluan, data, topeng) {
  const kepala = { 'Content-Type': 'application/json' };
  if (uid) kepala.Authorization = 'Bearer ' + (uid === 'owner' ? 'owner' : token(uid));
  const tanya = topeng ? '?' + topeng.map((f) => 'updateMask.fieldPaths=' + f).join('&') : '';
  const r = await fetch(`${DOK}/${laluan}${tanya}`, { method: kaedah, headers: kepala, body: data ? JSON.stringify(data) : undefined });
  return r.status;
}

(async () => {
  for (const [uid, role] of [['admin', 'admin'], ['ketua', 'ketua'], ['guru', 'guru'], ['guru2', 'guru'], ['viewer', 'viewer']]) {
    assert.strictEqual(await minta('owner', 'PATCH', `users/${uid}`, medan({ role })), 200);
  }
  const rekod = (by, lain = {}) => medan({ date: '2027-01-05', nama: 'Pengetua', ucapan: 'Selamat pagi', by, byName: 'X', ...lain });
  const cipta = (uid, data) => minta(uid, 'POST', 'ucapanPagi', data);
  const ubah = (uid, data, topeng) => minta(uid, 'PATCH', 'ucapanPagi/r1', medan(data), topeng);
  const semak = [];
  const jangka = async (nama, janji, kod) => {
    const dapat = await janji;
    semak.push(dapat === kod);
    console.log(`${dapat === kod ? '  ok  ' : 'GAGAL '}${nama} (${dapat})`);
  };

  await jangka('guru mencipta atas nama sendiri', cipta('guru', rekod('guru')), 200);
  await jangka('admin mencipta', cipta('admin', rekod('admin')), 200);
  await jangka('ketua mencipta', cipta('ketua', rekod('ketua')), 200);
  await jangka('guru mencipta atas nama orang lain ditolak', cipta('guru', rekod('guru2')), 403);
  await jangka('viewer mencipta ditolak', cipta('viewer', rekod('viewer')), 403);
  await jangka('tanpa log masuk ditolak', cipta(null, rekod('guru')), 403);
  await jangka('ucapan kosong ditolak', cipta('guru', rekod('guru', { ucapan: '' })), 403);
  await jangka('ucapan terlalu panjang ditolak', cipta('guru', rekod('guru', { ucapan: 'x'.repeat(6001) })), 403);
  await jangka('tarikh tidak sah ditolak', cipta('guru', rekod('guru', { date: '5/1/2027' })), 403);

  assert.strictEqual(await minta('owner', 'PATCH', 'ucapanPagi/r1', rekod('guru')), 200);
  await jangka('guru lain membaca', minta('guru2', 'GET', 'ucapanPagi/r1'), 200);
  await jangka('viewer membaca ditolak', minta('viewer', 'GET', 'ucapanPagi/r1'), 403);
  await jangka('tanpa log masuk membaca ditolak', minta(null, 'GET', 'ucapanPagi/r1'), 403);
  await jangka('pencatat mengubah', ubah('guru', { ucapan: 'Baharu' }, ['ucapan']), 200);
  await jangka('ketua mengubah', ubah('ketua', { ucapan: 'Ketua' }, ['ucapan']), 200);
  await jangka('guru lain mengubah ditolak', ubah('guru2', { ucapan: 'Cubaan' }, ['ucapan']), 403);
  await jangka('menukar pencatat ditolak', ubah('guru', { by: 'guru2' }, ['by']), 403);
  await jangka('menukar tarikh ditolak', ubah('guru', { date: '2027-01-06' }, ['date']), 403);
  await jangka('guru lain memadam ditolak', minta('guru2', 'DELETE', 'ucapanPagi/r1'), 403);
  await jangka('pencatat memadam', minta('guru', 'DELETE', 'ucapanPagi/r1'), 200);
  await jangka('peraturan lama kekal: guru membaca jadual', minta('guru', 'GET', 'dutyRoster/tiada'), 404);
  await jangka('peraturan lama kekal: guru menulis jadual ditolak', minta('guru', 'PATCH', 'dutyRoster/2027_1', medan({ minggu: 1 })), 403);

  const gagal = semak.filter((x) => !x).length;
  console.log(`\n${semak.length - gagal} lulus, ${gagal} gagal`);
  process.exit(gagal ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
