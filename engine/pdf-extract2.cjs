// pdf-parse v2: API com classes (PDFParse).
const { PDFParse } = require('pdf-parse');
const fs = require('fs');

(async () => {
  const parser = new PDFParse({ data: new Uint8Array(fs.readFileSync(process.argv[2])) });
  const result = await parser.getText();
  fs.writeFileSync('out/beast.txt', result.text || '');
  console.log('chars:', (result.text || '').length);
  const lines = (result.text || '').split('\n').filter((l) => l.trim()).slice(0, 30);
  console.log(lines.join('\n'));
})().catch((e) => console.error('parse:', e.message.slice(0, 300)));
