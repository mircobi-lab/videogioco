// Adatta il progetto Android creato da "npx cap add android":
// orizzontale, versione dal numero di build, attività a tutto schermo.
import fs from 'node:fs';
import path from 'node:path';

const run = process.env.BUILD_NUMBER || '1';
const root = 'android/app';

// 1) versione
for (const f of ['build.gradle', 'build.gradle.kts']) {
  const p = path.join(root, f);
  if (!fs.existsSync(p)) continue;
  let s = fs.readFileSync(p, 'utf8');
  s = s.replace(/versionCode(\s*=?\s*)\d+/, `versionCode$1${run}`)
       .replace(/versionName(\s*=?\s*)"[^"]*"/, `versionName$1"1.0.${run}"`);
  fs.writeFileSync(p, s);
  console.log('versione 1.0.' + run + ' in', p);
}

// 2) schermo orizzontale (si gira da solo tra i due lati)
const man = path.join(root, 'src/main/AndroidManifest.xml');
let m = fs.readFileSync(man, 'utf8');
if (!m.includes('screenOrientation')) {
  m = m.replace(/(<activity\b[^>]*?android:name="\.MainActivity")/, '$1\n            android:screenOrientation="sensorLandscape"');
}
fs.writeFileSync(man, m);
console.log('orizzontale:', m.includes('sensorLandscape'));

// 3) attività a tutto schermo con lo schermo sempre acceso
function find(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { const r = find(p); if (r) return r; }
    else if (/^MainActivity\.(java|kt)$/.test(e.name)) return p;
  }
  return null;
}
const old = find(path.join(root, 'src/main'));
if (!old) throw new Error('MainActivity non trovata');
fs.rmSync(old);
fs.copyFileSync('android-extra/MainActivity.java', path.join(path.dirname(old), 'MainActivity.java'));
console.log('MainActivity sostituita in', path.dirname(old));
