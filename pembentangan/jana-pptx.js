/* PowerPoint daripada PNG setiap slaid (png/). Setiap slaid = satu gambar penuh 16:9 (tidak boleh disunting sebagai teks).
 * Guna: node pembentangan/jana-pptx.js  (perlu: npm install pptxgenjs dalam pembentangan/.alat) */
const path = require('path');
const fs = require('fs');
module.paths.push(path.join(__dirname, '.alat', 'node_modules'));
const PptxGenJS = require('pptxgenjs');

const pptx = new PptxGenJS();
pptx.layout = 'LAYOUT_WIDE';                 // 13.333 × 7.5 inci
pptx.author = 'Cikgu Ibrahim bin Kadri';
pptx.company = 'SM Sains Kuala Selangor';
pptx.title = 'Pembentangan MyKUSESS';
const dir = path.join(__dirname, 'png');
fs.readdirSync(dir).filter((f) => /^slaid-\d+\.png$/.test(f)).sort().forEach((f) => {
  const s = pptx.addSlide();
  s.addImage({ path: path.join(dir, f), x: 0, y: 0, w: 13.333, h: 7.5 });
});
pptx.writeFile({ fileName: path.join(__dirname, 'Pembentangan-MyKUSESS.pptx') }).then((n) => console.log('siap: ' + n));
