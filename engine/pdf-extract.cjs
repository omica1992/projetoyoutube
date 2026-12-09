// Extrai texto plano de um PDF sem dependências (FlateDecode + streams de texto).
const fs = require('fs');
const zlib = require('zlib');

const buf = fs.readFileSync(process.argv[2] || 'C:/Users/Michel Alves/Downloads/How-To-Succeed-At-MrBeast-Production.pdf');
const raw = buf.toString('latin1');

// Acha todos os streams e tenta descomprimir
let full = '';
const re = /stream\r?\n([\s\S]*?)endstream/g;
let m;
while ((m = re.exec(raw))) {
  const data = Buffer.from(m[1], 'latin1');
  let out = data;
  try { out = zlib.inflateSync(data); } catch { /* stream sem deflate */ }
  const s = out.toString('latin1');
  if (/BT|Tj|TJ/.test(s)) full += s + '\n';
}

// Extrai strings entre parênteses (operadores Tj/TJ)
const texts = [];
const strRe = /\(((?:[^()\\]|\\.)*)\)\s*(?:Tj|TJ|')/g;
let t;
while ((t = strRe.exec(full))) {
  let s = t[1].replace(/\\(\d{3})/g, (_, o) => String.fromCharCode(parseInt(o, 8)));
  s = s.replace(/\\([()\\])/g, '$1');
  texts.push(s);
}

// também pega arrays TJ: [(a) 3 (b)] TJ — as strings acima já cobrem
const outText = texts.join(' ').replace(/\s+/g, ' ');
fs.writeFileSync('engine/out/pdf-extract.txt', outText);
console.log('caracteres extraídos:', outText.length);
console.log('--- primeiros 600 ---');
console.log(outText.slice(0, 600));
