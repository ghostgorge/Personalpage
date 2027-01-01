// 后台“用 GitHub 登录”的第一步：带上一次性校验码，跳到 GitHub。
export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET)
    return new Response('还没有设置 GITHUB_CLIENT_ID 和 GITHUB_CLIENT_SECRET，请看仓库说明。', {
      status: 503,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  const state = crypto.randomUUID();
  const to = new URL('https://github.com/login/oauth/authorize');
  to.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
  to.searchParams.set('redirect_uri', `${url.origin}/api/callback`);
  to.searchParams.set('scope', 'public_repo');
  to.searchParams.set('state', state);
  return new Response(null, {
    status: 302,
    headers: {
      location: to.href,
      'set-cookie': `__Host-cms_state=${state}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=600`,
      'cache-control': 'no-store',
    },
  });
}
