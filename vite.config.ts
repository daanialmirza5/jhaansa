import react from '@vitejs/plugin-react'
import type { IncomingMessage } from 'node:http'
import { defineConfig, loadEnv, type Plugin } from 'vite'

// In `npm run dev`, serve api/check.ts the way Vercel does in production,
// so the whole app (including the Adaption call) can be tried locally.
function localApi(): Plugin {
  return {
    name: 'local-api',
    configureServer(server) {
      server.middlewares.use('/api/check', async (req: IncomingMessage, res) => {
        const mod = await server.ssrLoadModule('/api/check.ts')
        const chunks: Buffer[] = []
        for await (const c of req) chunks.push(c as Buffer)
        const request = new Request(`http://localhost${req.url ?? ''}`, {
          method: req.method,
          headers: req.headers as Record<string, string>,
          body: req.method === 'POST' ? Buffer.concat(chunks) : undefined,
        })
        const handler = req.method === 'POST' ? mod.POST : mod.GET
        const out: Response = await handler(request)
        res.statusCode = out.status
        out.headers.forEach((v, k) => res.setHeader(k, v))
        res.end(Buffer.from(await out.arrayBuffer()))
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  // Real keys live in .env.local (git-ignored); never in the repo.
  Object.assign(process.env, loadEnv(mode, process.cwd(), 'ADAPTION_'))
  return { plugins: [react(), localApi()] }
})
