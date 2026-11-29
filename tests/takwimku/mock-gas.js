/* Google Apps Script tiruan untuk menguji apps-script/takwimku/Takwimku.gs dalam Node.
 * Menggunakan simulasi e-Relief (tests/erelief/mock-gas.js): satu Google Sheet yang bermula KOSONG (helaian "Sheet1"),
 * dan kalendar cuti Malaysia Google (ICS) tiruan. */
const path = require('path');
const asas = require('../erelief/mock-gas');

/** ICS ringkas seperti kalendar "ms.malaysia#holiday": cuti seluruh negara, cuti negeri, perayaan (bukan cuti). */
function ics(acara) {
  return 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\n' + acara.map((a, i) => ['BEGIN:VEVENT', 'DTSTART;VALUE=DATE:' + a[0], 'DTEND;VALUE=DATE:' + a[1], 'UID:u' + i + '@google.com',
    'DESCRIPTION:' + a[3], 'SUMMARY:' + a[2], 'END:VEVENT'].join('\r\n')).join('\r\n') + '\r\nEND:VCALENDAR\r\n';
}
const ICS_LALAI = [
  ['20261208', '20261209', 'Hari Nuzul (contoh lipatan baris yang sangat panjang supaya penghurai menguji sambungan)', 'Perayaan\\nUntuk menyembunyikan perayaan\\, pergi ke Tetapan'],
  ['20261211', '20261212', 'Hari Keputeraan Sultan Selangor (cuti serantau)', 'Cuti umum di Selangor'],
  ['20261225', '20261226', 'Hari Natal (Krismas)', 'Cuti umum'],
  ['20270101', '20270102', 'Hari Tahun Baru (cuti serantau)', 'Cuti umum di Malacca\\, Negeri Sembilan\\, Pahang\\, Penang\\, Perak\\, Selangor\\, Sabah'],
  ['20270106', '20270107', 'Israk & Mikraj (cuti serantau) (tentatif)', 'Cuti umum di Kedah\\, Negeri Sembilan\\, Perlis\\, Terengganu\\nTarikh adalah tentatif dan mungkin berubah.'],
  ['20270206', '20270208', 'Tahun Baru Cina', 'Cuti umum'],
  ['20270310', '20270311', 'Hari Raya Aidil Fitri (tentatif)', 'Cuti umum\\nTarikh adalah tentatif dan mungkin berubah.'],
  ['20250831', '20250901', 'Hari Kebangsaan Malaysia', 'Cuti umum'],
  ['20290831', '20290901', 'Hari Kebangsaan Malaysia', 'Cuti umum']
];

function muatPelayan(opts) {
  const p = asas.muatPelayan(Object.assign({ satuSheet: true, idSheet: '1O2TY5aHpARGvOtQZpsvBmA4cLPZZuuxvUKQABAFw6_M', skrip: path.join(__dirname, '..', '..', 'apps-script', 'takwimku', 'Takwimku.gs') }, opts || {}));
  p.ss.insertSheet('Sheet1');                 // Google Sheet baharu yang kosong
  p.icsAcara = ICS_LALAI.slice();
  p.icsKod = 200;
  p.url = [];
  p.ambilUrl = (url) => {
    if (!/^https:\/\/calendar\.google\.com\/calendar\/ical\//.test(url)) return null;
    p.url.push('ics');
    return { getResponseCode: () => p.icsKod, getContentText: () => (p.icsKod === 200 ? ics(p.icsAcara) : 'Not found') };
  };
  // pencetus berasaskan masa (takwimkuUji)
  p.pencetus = [];
  const bina = (fn) => { const b = { timeBased: () => b, everyWeeks: () => b, onWeekDay: () => b, atHour: () => b, create: () => { p.pencetus.push(fn); return {}; } }; return b; };
  Object.assign(p.sandbox.ScriptApp, { getProjectTriggers: () => p.pencetus.map((fn) => ({ getHandlerFunction: () => fn })), newTrigger: bina, WeekDay: { MONDAY: 'MONDAY' } });
  return p;
}

module.exports = { muatPelayan, tokenUji: asas.tokenUji, ics, ICS_LALAI };
