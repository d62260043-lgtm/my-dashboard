const fs = require('fs');
const https = require('https');

const OUT = 'deals.json';

function getJson(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'dashboard/1.0' }, timeout: 25000 }, res => {
      let d = '';
      res.setEncoding('utf8');
      res.on('data', c => d += c);
      res.on('end', () => { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } });
    }).on('error', reject);
  });
}

const rub = (f, kop) => (f || (kop / 100).toFixed(0) + ' ₽').replace(/\s+/g, ' ').trim();

(async () => {
  const feed = await getJson('https://www.cheapshark.com/api/1.0/deals?storeID=1&onSale=1&sortBy=Deal%20Rating&pageSize=30');
  const items = [];
  for (const d of feed) {
    if (items.length >= 5) break;
    const appid = d.steamAppID;
    if (!appid || Number(d.savings) < 25) continue;
    try {
      const j = await getJson('https://store.steampowered.com/api/appdetails?appids=' + appid + '&cc=ru&l=russian&filters=price_overview');
      const p = j[String(appid)]?.data?.price_overview;
      if (!p || !p.final || !p.discount_percent) continue;
      items.push({
        appid,
        title: d.title,
        photo: 'https://cdn.akamai.steamstatic.com/steam/apps/' + appid + '/capsule_616x353.jpg',
        final: rub(p.final_formatted, p.final),
        initial: rub(p.initial_formatted, p.initial),
        discount: p.discount_percent,
        url: 'https://store.steampowered.com/app/' + appid + '/',
      });
    } catch (e) {}
  }
  fs.writeFileSync(OUT, JSON.stringify({ updated: new Date().toISOString(), items }, null, 1));
  console.log('deals:', items.length);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
