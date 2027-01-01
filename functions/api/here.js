// 访客大致在哪座城市。由 Cloudflare 按网络地址估算，只返回给访客自己，不做记录。
export function onRequestGet({ request }) {
  const cf = request.cf ?? {};
  const num = (v) => (v == null || Number.isNaN(Number(v)) ? null : Math.round(Number(v) * 10) / 10);
  return Response.json(
    { city: cf.city ?? null, country: cf.country ?? null, lat: num(cf.latitude), lon: num(cf.longitude) },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
