// 部署成 Worker 时的入口：处理后台的 GitHub 登录和首页小组件的数据，其余请求交给静态文件。
// 部署成 Pages 时不用这个文件，Cloudflare 会直接读取 functions 目录。
import { onRequestGet as auth } from './functions/api/auth.js';
import { onRequestGet as callback } from './functions/api/callback.js';
import { onRequestGet as here } from './functions/api/here.js';
import { onRequestGet as news } from './functions/api/news.js';
import { onRequestGet as sky } from './functions/api/sky.js';

const routes = { '/api/auth': auth, '/api/callback': callback, '/api/here': here, '/api/news': news, '/api/sky': sky };

export default {
  fetch(request, env) {
    const handler = routes[new URL(request.url).pathname];
    if (handler && request.method === 'GET') return handler({ request, env });
    return env.ASSETS.fetch(request);
  },
};
