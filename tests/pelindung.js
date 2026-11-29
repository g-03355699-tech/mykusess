/* Pelindung ujian pelayar (dimuat oleh setiap tests/<app>/uji-ui.js).
 * Edge 158+ membuka sasaran sementara untuk muat turun dan menutupnya sebelum navigasi pertama; playwright-core 1.49
 * lalu menolak janji dalaman tanpa pengendali (TargetClosedError dari crPage.js) dan Node menamatkan ujian di tengah
 * jalan. Ralat itu sahaja diabaikan; penolakan lain tetap menggagalkan ujian. */
process.on('unhandledRejection', (e) => {
  if (e && e.name === 'TargetClosedError' && /crPage\.js/.test(String(e.stack || ''))) return;
  throw e;
});
