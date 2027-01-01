// 首页地球的数据：国际空间站前后几十分钟的位置（Where the ISS at），和过去一天的地震（美国地质调查局）。
const get = async (url, ttl) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(9000), cf: { cacheTtl: ttl, cacheEverything: true } });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
};

export async function onRequestGet() {
  // 时间取整到 5 分钟，这样同一时段的访客共用一份缓存
  const base = Math.floor(Date.now() / 300000) * 300;
  const times = Array.from({ length: 10 }, (_, i) => base + (i - 3) * 300).join(',');
  const [iss, quakes] = await Promise.all([
    get(`https://api.wheretheiss.at/v1/satellites/25544/positions?timestamps=${times}&units=kilometers`, 300)
      .then((l) => l.map((p) => ({ t: p.timestamp, lat: p.latitude, lon: p.longitude, alt: p.altitude, v: p.velocity })))
      .catch(() => []),
    get('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson', 600)
      .then((d) => d.features.slice(0, 60).map((f) => ({ m: f.properties.mag, t: f.properties.time, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], km: f.geometry.coordinates[2] })))
      .catch(() => null),
  ]);
  const ok = iss.length > 1 || quakes;
  return Response.json({ iss, quakes }, { status: ok ? 200 : 502, headers: { 'Cache-Control': ok ? 'public, max-age=120' : 'no-store' } });
}
