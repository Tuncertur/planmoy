// PLANMOY ikonu: net vektör çizim -> tüm PNG boyutları
const { chromium } = require('playwright');
const fs = require('fs');
const font = fs.readFileSync('/tmp/ikon/package/files/nunito-latin-900-normal.woff2').toString('base64');

const BG = `<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F1F6FE"/><stop offset="1" stop-color="#BFD7F1"/></linearGradient>
<linearGradient id="ic" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#EDF3FD"/><stop offset="1" stop-color="#D3E3F6"/></linearGradient>
<linearGradient id="yz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#DCE2F4"/></linearGradient>
<filter id="gol" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="14"/></filter>`;

function icerik() {
  const t = (s, y) => `
    <text x="518" y="${y + 8}" text-anchor="middle" font-family="N" font-weight="900" font-size="184" fill="#2E1D6B" stroke="#2E1D6B" stroke-width="20" stroke-linejoin="round" letter-spacing="4">${s}</text>
    <text x="512" y="${y}" text-anchor="middle" font-family="N" font-weight="900" font-size="184" fill="url(#yz)" stroke="#33207A" stroke-width="16" stroke-linejoin="round" paint-order="stroke" letter-spacing="4">${s}</text>`;
  return `
  <rect x="140" y="140" width="744" height="744" rx="128" fill="url(#ic)" stroke="#6A4FD3" stroke-width="18"/>
  <rect x="158" y="158" width="708" height="708" rx="112" fill="none" stroke="#FFFFFF" stroke-opacity=".7" stroke-width="5"/>
  <ellipse cx="512" cy="745" rx="210" ry="20" fill="#8FA6C8" opacity=".45" filter="url(#gol)"/>
  ${t("PLAN", 478)}${t("MOY", 668)}`;
}

// mod: full (tam kare, arka plan), fg (saydam, ölçekli), round (daire)
function svg(mod, olcek = 1) {
  const g = `<g transform="translate(512 512) scale(${olcek}) translate(-512 -512)">${icerik()}</g>`;
  let govde;
  if (mod === 'full') govde = `<rect width="1024" height="1024" fill="url(#bg)"/>${g}`;
  else if (mod === 'fg') govde = g;
  else if (mod === 'round') govde = `<clipPath id="c"><circle cx="512" cy="512" r="512"/></clipPath><g clip-path="url(#c)"><rect width="1024" height="1024" fill="url(#bg)"/>${g}</g>`;
  else if (mod === 'rounded') govde = `<clipPath id="c"><rect width="1024" height="1024" rx="180"/></clipPath><g clip-path="url(#c)"><rect width="1024" height="1024" fill="url(#bg)"/>${g}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024"><defs>${BG}</defs>${govde}</svg>`;
}

async function ciz(page, mod, olcek, boyut, dosya, opak) {
  await page.setViewportSize({ width: boyut, height: boyut });
  await page.setContent(`<html><head><style>@font-face{font-family:N;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:900}
  html,body{margin:0;background:transparent}svg{width:${boyut}px;height:${boyut}px;display:block}</style></head><body>${svg(mod, olcek)}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: dosya, omitBackground: !opak, clip: { x: 0, y: 0, width: boyut, height: boyut } });
}

(async () => {
  const out = process.argv[2];
  const b = await chromium.launch();
  const page = await b.newPage({ deviceScaleFactor: 1 });
  const P = (x) => `${out}/${x}`;
  fs.mkdirSync(out, { recursive: true });
  await ciz(page, 'full', 1, 1024, P('icon-1024.png'), true);
  await ciz(page, 'full', 1, 512, P('play-512.png'), true);
  await ciz(page, 'rounded', 1, 512, P('favicon-512.png'), false);
  await ciz(page, 'rounded', 1, 180, P('apple-touch-180.png'), false);
  await ciz(page, 'rounded', 1, 64, P('favicon-64.png'), false);
  const dp = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xhdpi_: 0, xxhdpi: 3, xxxhdpi: 4 };
  for (const [k, m] of Object.entries(dp)) {
    if (!m) continue;
    await ciz(page, 'rounded', 1, 48 * m, P(`mipmap-${k}-ic_launcher.png`), false);
    await ciz(page, 'round', 0.92, 48 * m, P(`mipmap-${k}-ic_launcher_round.png`), false);
    await ciz(page, 'fg', 0.66, 108 * m, P(`mipmap-${k}-ic_launcher_foreground.png`), false);
  }
  await b.close();
})();
