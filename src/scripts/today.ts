type Place = { name: string; lat: number; lon: number };
type Geo = { name: string; admin1?: string; country?: string; latitude: number; longitude: number };
type Forecast = {
  utc_offset_seconds: number;
  current: { time: string; temperature_2m: number; apparent_temperature: number; relative_humidity_2m: number; weather_code: number; is_day: number; wind_speed_10m: number };
  hourly: { time: string[]; temperature_2m: number[]; weather_code: number[]; is_day: number[] };
  daily: { time: string[]; weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[] };
};

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s);
const el = (tag: string, text = '', cls = '') => Object.assign(document.createElement(tag), { textContent: text, className: cls });
/** 取数据；同一次浏览里短时间内不重复请求。 */
async function get<Data>(url: string, minutes: number): Promise<Data> {
  const key = 'w:' + url;
  try {
    const old = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (old && Date.now() - old.at < minutes * 60000) return old.data;
  } catch {}
  const r = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error(String(r.status));
  const data = await r.json();
  try {
    sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), data }));
  } catch {}
  return data;
}

/* 问候和日期 */
const LUNAR = ['初', '十', '廿', '三'];
const NUM = ['十', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
function lunar(d: Date) {
  const parts = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', { month: 'long', day: 'numeric' }).formatToParts(d);
  const month = parts.find((p) => p.type === 'month')?.value;
  const n = Number(parts.find((p) => p.type === 'day')?.value.replace(/\D/g, ''));
  if (!month || !n) return '';
  const day = n === 10 ? '初十' : n === 20 ? '二十' : n === 30 ? '三十' : LUNAR[Math.floor(n / 10)] + NUM[n % 10];
  return `，农历${/月$/.test(month) ? month : month + '月'}${day}`;
}
function greet() {
  const d = new Date();
  const h = d.getHours();
  $('#greet')!.textContent = h < 5 ? '夜深了' : h < 11 ? '早上好' : h < 13 ? '中午好' : h < 18 ? '下午好' : '晚上好';
  let old = '';
  try {
    old = lunar(d);
  } catch {}
  $('#date')!.textContent = `${d.getMonth() + 1} 月 ${d.getDate()} 日，星期${'日一二三四五六'[d.getDay()]}${old}`;
}

/* 天气 */
const KIND = (c: number) => (c === 0 ? 'sun' : c <= 2 ? 'part' : c === 3 ? 'cloud' : c <= 48 ? 'fog' : c <= 67 || (c >= 80 && c <= 82) ? 'rain' : c <= 77 || c === 85 || c === 86 ? 'snow' : 'storm');
const WORD: Record<number, string> = { 0: '晴', 1: '大致晴朗', 2: '多云', 3: '阴', 45: '雾', 48: '雾凇', 51: '毛毛雨', 53: '毛毛雨', 55: '毛毛雨', 56: '冻雨', 57: '冻雨', 61: '小雨', 63: '中雨', 65: '大雨', 66: '冻雨', 67: '冻雨', 71: '小雪', 73: '中雪', 75: '大雪', 77: '米雪', 80: '阵雨', 81: '阵雨', 82: '强阵雨', 85: '阵雪', 86: '强阵雪', 95: '雷阵雨', 96: '雷阵雨，有冰雹', 99: '强雷雨，有冰雹' };
const icon = (code: number, day: number) => {
  const kind = KIND(code);
  const name = !day && (kind === 'sun' || kind === 'part') ? (kind === 'sun' ? 'moon' : 'partn') : kind;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 48 48');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.append(use);
  return svg;
};
const deg = (n: number) => `${Math.round(n)}°`;

async function weather(place: Place) {
  const box = $('#weather')!;
  box.querySelector('.city b')!.textContent = place.name;
  box.dataset.state = 'wait';
  try {
    const q = new URLSearchParams({
      latitude: String(place.lat),
      longitude: String(place.lon),
      current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m',
      hourly: 'temperature_2m,weather_code,is_day',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min',
      timezone: 'auto',
      forecast_days: '5',
    });
    const w = await get<Forecast>(`https://api.open-meteo.com/v1/forecast?${q}`, 15);
    const c = w.current;
    box.dataset.sky = !c.is_day ? 'night' : ['sun', 'part'].includes(KIND(c.weather_code)) ? 'clear' : 'gray';
    box.querySelector('.temp')!.textContent = deg(c.temperature_2m);
    box.querySelector('.big')!.replaceChildren(icon(c.weather_code, c.is_day));
    box.querySelector('.word')!.textContent = WORD[c.weather_code] ?? '';
    box.querySelector('.feel')!.textContent = `最高 ${deg(w.daily.temperature_2m_max[0])}，最低 ${deg(w.daily.temperature_2m_min[0])}，体感 ${deg(c.apparent_temperature)}，湿度 ${c.relative_humidity_2m}%`;
    const from = Math.max(0, w.hourly.time.findIndex((t) => t > c.time));
    box.querySelector('.hours')!.replaceChildren(
      ...[0, 2, 4, 6, 8, 10].map((n) => from + n).filter((i) => w.hourly.time[i]).map((i) => {
        const li = el('li');
        li.append(el('span', `${Number(w.hourly.time[i].slice(11, 13))} 时`), icon(w.hourly.weather_code[i], w.hourly.is_day[i]), el('b', deg(w.hourly.temperature_2m[i])));
        return li;
      }),
    );
    const [low, high] = [Math.min(...w.daily.temperature_2m_min), Math.max(...w.daily.temperature_2m_max)];
    box.querySelector('.days')!.replaceChildren(
      ...w.daily.time.slice(1).map((t, n) => {
        const i = n + 1;
        const li = el('li');
        const bar = el('i');
        bar.style.cssText = `--a:${(w.daily.temperature_2m_min[i] - low) / (high - low || 1)};--b:${(w.daily.temperature_2m_max[i] - low) / (high - low || 1)}`;
        li.append(el('span', i === 1 ? '明天' : `周${'日一二三四五六'[new Date(t + 'T12:00:00Z').getUTCDay()]}`), icon(w.daily.weather_code[i], 1), el('span', deg(w.daily.temperature_2m_min[i])), bar, el('b', deg(w.daily.temperature_2m_max[i])));
        return li;
      }),
    );
    box.dataset.state = 'ok';
  } catch {
    box.dataset.state = 'fail';
  }
}
const search = (name: string) =>
  get<{ results?: Geo[] }>(`https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({ name, language: 'zh', count: '6' })}`, 1440).then((r) => r.results ?? []);

/** 先用访客自己选的城市，没有就按网络位置估算，再没有就显示北京。 */
async function locate(): Promise<Place> {
  try {
    const p = JSON.parse(localStorage.getItem('city') ?? 'null');
    if (p?.name && Number.isFinite(p.lat) && Number.isFinite(p.lon)) return p;
  } catch {}
  try {
    const h = await get<{ city: string | null; lat: number | null; lon: number | null }>('/api/here', 60);
    if (h.lat != null && h.lon != null) {
      const near = h.city ? (await search(h.city).catch(() => [])).find((g) => Math.hypot(g.latitude - h.lat!, g.longitude - h.lon!) < 2) : undefined;
      return { name: near?.name ?? h.city ?? '你附近', lat: h.lat, lon: h.lon };
    }
  } catch {}
  return { name: '北京', lat: 39.9, lon: 116.4 };
}

/* 每日一句 */
const SAVED = [
  { hitokoto: '纸上得来终觉浅，绝知此事要躬行。', from: '冬夜读书示子聿', from_who: '陆游' },
  { hitokoto: '路漫漫其修远兮，吾将上下而求索。', from: '离骚', from_who: '屈原' },
  { hitokoto: '不积跬步，无以至千里。', from: '劝学', from_who: '荀子' },
];
async function quote() {
  const box = $('#quote')!;
  box.classList.add('wait');
  const q = await fetch('https://v1.hitokoto.cn/?c=d&c=i&c=k&max_length=32', { signal: AbortSignal.timeout(6000) })
    .then((r) => (r.ok ? (r.json() as Promise<(typeof SAVED)[number]>) : Promise.reject()))
    .catch(() => SAVED[Math.floor(Math.random() * SAVED.length)]);
  box.querySelector('blockquote')!.textContent = q.hitokoto;
  box.querySelector('cite')!.textContent = `${q.from_who ? q.from_who : ''}${q.from ? `《${q.from}》` : ''}`;
  box.classList.remove('wait');
}

/* 资讯 */
async function news() {
  const box = $('#news')!;
  try {
    const { sources } = await get<{ sources: { name: string; home: string; items: { title: string; url: string; date: number | null }[] }[] }>('/api/news', 10);
    box.replaceChildren(
      ...sources.map((s) => {
        const sec = el('section');
        const h = el('h3');
        h.append(Object.assign(el('a', s.name), { href: s.home, target: '_blank', rel: 'noopener' }));
        const ul = el('ul');
        for (const x of s.items.slice(0, 5)) {
          const li = el('li');
          const a = Object.assign(el('a') as HTMLAnchorElement, { href: x.url, target: '_blank', rel: 'noopener' });
          a.append(el('span', x.title));
          const min = x.date ? Math.max(1, Math.round((Date.now() - x.date) / 60000)) : 0;
          if (min) a.append(el('time', min < 60 ? `${min} 分钟前` : min < 1440 ? `${Math.round(min / 60)} 小时前` : `${Math.round(min / 1440)} 天前`, 'dim'));
          li.append(a);
          ul.append(li);
        }
        sec.append(h, ul);
        return sec;
      }),
    );
  } catch {
    $('#newsband')!.hidden = true;
  }
}

/** 快滚动到小组件时才请求数据，不拖慢首屏。 */
export function startToday() {
  if ($('#greet')) greet();
  const near = (node: HTMLElement | null, run: () => void) => {
    if (!node) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (io.disconnect(), run()), { rootMargin: '400px' });
    io.observe(node);
  };
  let globe: ReturnType<typeof import('./globe').startGlobe>;
  let place: Promise<Place> | undefined;
  const where = () => (place ??= locate());

  near($('#weather'), () => where().then(weather));
  near($('#quote'), quote);
  near($('#newsband'), news);
  near($('#globe'), async () => {
    const box = $('#globe')!;
    const { startGlobe, issAt } = await import('./globe');
    globe = startGlobe(box);
    if (!globe) return box.classList.add('fail');
    where().then((p) => globe!.here(p.lat, p.lon));
    const load = async () => {
      if (document.hidden) return;
      const s = await get<import('./globe').Sky>('/api/sky', 4).catch(() => undefined);
      if (!s?.iss.length && !s?.quakes) return void (box.querySelector('.iss')!.textContent = '暂时取不到空间站和地震的数据。');
      globe!.sky(s);
      const tell = () => {
        const p = issAt(s.iss, Date.now() / 1000);
        if (!p) return;
        const side = (v: number, a: string, b: string) => `${v < 0 ? b : a} ${Math.abs(v).toFixed(1)}°`;
        box.querySelector('.iss')!.textContent = `空间站在${side(p.lat, '北纬', '南纬')}、${side(p.lon, '东经', '西经')}上空，高 ${Math.round(p.alt)} 公里，每秒飞 ${(p.v / 3600).toFixed(1)} 公里。`;
        box.querySelector<HTMLButtonElement>('.find')!.onclick = () => {
          const now = issAt(s.iss, Date.now() / 1000);
          if (now) globe!.face(now.lat, now.lon);
        };
        box.querySelector<HTMLElement>('.find')!.hidden = false;
      };
      tell();
      clearInterval(timer);
      timer = window.setInterval(tell, 2000);
      if (s.quakes) box.querySelector('.qk')!.textContent = s.quakes.length ? `过去一天有 ${s.quakes.length} 次 4.5 级以上地震，最强 ${Math.max(...s.quakes.map((q) => q.m)).toFixed(1)} 级。点橙色圆点看详情。` : '过去一天没有 4.5 级以上地震。';
    };
    let timer = 0;
    load();
    setInterval(load, 300000);
  });

  $('#again')?.addEventListener('click', quote);
  $('#retry')?.addEventListener('click', () => where().then(weather));
  const form = $<HTMLFormElement>('#cityform');
  const out = $('#cities');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = form.querySelector('input')!.value.trim();
    if (!name) return;
    out!.replaceChildren(el('li', '正在找'));
    const list = await search(name).catch(() => undefined);
    if (!list?.length) return out!.replaceChildren(el('li', list ? '没找到，换个写法试试。' : '暂时查不到，稍后再试。'));
    out!.replaceChildren(
      ...list.map((g) => {
        const li = el('li');
        const b = el('button', [g.name, g.admin1 !== g.name && g.admin1, g.country].filter(Boolean).join('，')) as HTMLButtonElement;
        b.type = 'button';
        b.onclick = () => {
          const p = { name: g.name, lat: g.latitude, lon: g.longitude };
          try {
            localStorage.setItem('city', JSON.stringify(p));
          } catch {}
          place = Promise.resolve(p);
          $('#citybox')!.hidePopover();
          weather(p);
          globe?.here(p.lat, p.lon);
        };
        li.append(b);
        return li;
      }),
    );
  });
  $('#auto')?.addEventListener('click', () => {
    try {
      localStorage.removeItem('city');
    } catch {}
    place = undefined;
    $('#citybox')!.hidePopover();
    where().then((p) => (weather(p), globe?.here(p.lat, p.lon)));
  });
}
