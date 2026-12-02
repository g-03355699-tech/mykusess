/* Google Apps Script tiruan untuk menguji apps-script/statistik/Statistik.gs dalam Node.
 * Menggunakan simulasi e-Relief (tests/erelief/mock-gas.js) dan Cloud Monitoring API tiruan (projects.timeSeries.list):
 *   p.titik[<nama metrik>] = [[ms, bilangan], …]   peristiwa mentah; dijumlahkan mengikut tempoh penjajaran yang diminta
 *   p.ralatMon = {kod, badan}                      semua panggilan Monitoring gagal dengan jawapan ini
 *   p.ralatProjekKuota = true                      panggilan DENGAN pengepala X-Goog-User-Project ditolak (USER_PROJECT_DENIED)
 *   p.ralatTanpaProjek = {kod, badan}              panggilan TANPA pengepala itu gagal dengan jawapan ini (projek tersembunyi skrip)
 *   p.mon = [{metrik, mula, tamat, saat, projekKuota, token}]   panggilan yang diterima */
const path = require('path');
const asas = require('../erelief/mock-gas');

function muatPelayan(opts) {
  const p = asas.muatPelayan(Object.assign({ skrip: path.join(__dirname, '..', '..', 'apps-script', 'statistik', 'Statistik.gs') }, opts || {}));
  p.titik = {}; p.mon = []; p.ralatMon = null; p.ralatProjekKuota = false; p.ralatTanpaProjek = null;
  const resp = (kod, badan) => ({ getResponseCode: () => kod, getContentText: () => (typeof badan === 'string' ? badan : JSON.stringify(badan)) });
  p.ambilUrl = (url, o) => {
    if (!/^https:\/\/monitoring\.googleapis\.com\/v3\/projects\/mykusess\/timeSeries\?/.test(url)) return null;
    const q = new URL(url).searchParams, kepala = o.headers || {};
    const metrik = /metric\.type="([^"]+)"/.exec(q.get('filter'))[1];
    const mula = Date.parse(q.get('interval.startTime')), tamat = Date.parse(q.get('interval.endTime')), saat = parseInt(q.get('aggregation.alignmentPeriod'), 10);
    p.mon.push({ metrik, mula, tamat, saat, projekKuota: kepala['X-Goog-User-Project'] || '', token: kepala.Authorization || '',
      penjajar: q.get('aggregation.perSeriesAligner'), pengurang: q.get('aggregation.crossSeriesReducer') });
    if (p.ralatMon) return resp(p.ralatMon.kod, p.ralatMon.badan);
    if (p.ralatProjekKuota && kepala['X-Goog-User-Project']) {
      return resp(403, { error: { code: 403, status: 'PERMISSION_DENIED', message: 'Caller does not have required permission to use project mykusess. Grant the caller the roles/serviceusage.serviceUsageConsumer role, or a custom role with the serviceusage.services.use permission.', details: [{ reason: 'USER_PROJECT_DENIED' }] } });
    }
    if (p.ralatTanpaProjek && !kepala['X-Goog-User-Project']) return resp(p.ralatTanpaProjek.kod, p.ralatTanpaProjek.badan);
    if (!Object.prototype.hasOwnProperty.call(p.titik, metrik)) {
      return resp(404, { error: { code: 404, status: 'NOT_FOUND', message: 'Cannot find metric(s) that match type = "' + metrik + '". If a metric was created recently, it could take up to a few minutes to be available.' } });
    }
    // tempoh penjajaran berakhir pada interval.endTime dan berundur; titik tanpa data tidak dipulangkan
    const baldi = {};
    p.titik[metrik].forEach(([t, n]) => { if (t < mula || t >= tamat) return; const i = Math.floor((tamat - 1 - t) / (saat * 1000)); baldi[i] = (baldi[i] || 0) + n; });
    const points = Object.keys(baldi).map(Number).sort((a, b) => a - b).map((i) => ({
      interval: { startTime: new Date(tamat - (i + 1) * saat * 1000).toISOString(), endTime: new Date(tamat - i * saat * 1000).toISOString() }, value: { int64Value: String(baldi[i]) } }));
    return resp(200, points.length ? { timeSeries: [{ metric: { type: metrik }, points }], unit: '1' } : {});
  };
  return p;
}

module.exports = { muatPelayan, tokenUji: asas.tokenUji };
