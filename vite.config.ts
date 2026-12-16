import { defineConfig, loadEnv, type Plugin, type PreviewServer, type ViteDevServer } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { handleRecipesRequest, type AiConfig } from './server/openai.ts'
import { handleAccountRequest } from './server/account.ts'

/** Mounts the API (recipes, auth, history) on the dev and preview servers. The key stays server-side. */
function recipesApi(cfg: AiConfig): Plugin {
  const mount = (server: ViteDevServer | PreviewServer) => {
    server.middlewares.use((req, res, next) => {
      handleRecipesRequest(req, res, cfg)
        .then((handled) => handled || handleAccountRequest(req, res))
        .then((handled) => !handled && next(), next)
    })
  }
  return { name: 'recipes-api', configureServer: mount, configurePreviewServer: mount }
}

export default defineConfig(({ mode }) => {
  // Load all vars (not only VITE_*) for the server side; they are not exposed to the client.
  const env = loadEnv(mode, process.cwd(), '')
  // server/db.ts reads these from process.env (as it does on Vercel and in `npm start`).
  for (const key of ['DATABASE_URL', 'POSTGRES_URL', 'DATABASE_PATH']) {
    if (env[key] && !process.env[key]) process.env[key] = env[key]
  }
  return {
    // './' so the build also works when hosted from a sub-path or as static files.
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      recipesApi({
        apiKey: env.OPENAI_API_KEY,
        model: env.OPENAI_MODEL || 'gpt-5.4-mini',
        reasoningEffort: env.OPENAI_REASONING_EFFORT ?? 'low',
      }),
    ],
  }
})
