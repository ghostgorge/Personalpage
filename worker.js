// 部署成 Worker 时的入口：处理后台的 GitHub 登录，其余请求交给静态文件。
// 部署成 Pages 时不用这个文件，Cloudflare 会直接读取 functions 目录。
import { onRequestGet as auth } from './functions/api/auth.js';
import { onRequestGet as callback } from './functions/api/callback.js';

const routes = { '/api/auth': auth, '/api/callback': callback };

export default {
  fetch(request, env) {
    const handler = routes[new URL(request.url).pathname];
    if (handler && request.method === 'GET') return handler({ request, env });
    return env.ASSETS.fetch(request);
  },
};
