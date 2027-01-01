// 第二步：核对校验码，换取令牌，只交给同一个网址打开的后台窗口。
const clear = '__Host-cms_state=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0';

function page(origin, result, content) {
  const safe = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
  const nonce = crypto.randomUUID();
  const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>登录</title>
<p>${result === 'success' ? '登录成功，正在返回后台……' : '登录没有成功，请关闭这个窗口再试一次。'}</p>
<script nonce="${nonce}">
  const origin = ${safe(origin)};
  const message = ${safe(`authorization:github:${result}:${JSON.stringify(content)}`)};
  addEventListener('message', (e) => {
    if (e.origin === origin && e.source === opener && e.data === 'authorizing:github') opener.postMessage(message, origin);
  });
  opener?.postMessage('authorizing:github', origin);
</script>`;
  return new Response(html, {
    status: result === 'success' ? 200 : 400,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'set-cookie': clear,
      'cache-control': 'no-store',
      'referrer-policy': 'no-referrer',
      'content-security-policy': `default-src 'none'; script-src 'nonce-${nonce}'`,
    },
  });
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const state = url.searchParams.get('state');
  const code = url.searchParams.get('code');
  const saved = request.headers.get('cookie')?.match(/(?:^|;\s*)__Host-cms_state=([\w-]+)/)?.[1];
  const fail = (error, errorCode) => page(url.origin, 'error', { provider: 'github', error, errorCode });
  if (!state || !saved || state !== saved) return fail('登录已过期，请重新登录。', 'CSRF_DETECTED');
  if (!code) return fail('GitHub 没有返回授权码。', 'AUTH_CODE_REQUEST_FAILED');
  let data;
  try {
    const r = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code, redirect_uri: `${url.origin}/api/callback` }),
    });
    data = await r.json();
  } catch {
    return fail('连接 GitHub 失败，请稍后再试。', 'TOKEN_REQUEST_FAILED');
  }
  if (!data.access_token) return fail('GitHub 没有同意这次登录。', 'TOKEN_REQUEST_FAILED');
  return page(url.origin, 'success', { provider: 'github', token: data.access_token });
}
