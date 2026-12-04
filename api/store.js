import { Redis } from '@upstash/redis';

const STORE_KEY = 'ptechfc:historical_db:v1';

function getRedisClient() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

  if (!url || !token) {
    return null;
  }

  return new Redis({ url, token });
}

function isAuthorizedWrite(req) {
  const requiredKey = process.env.STORE_API_KEY;
  if (!requiredKey) return true; // Se não configurou STORE_API_KEY, permite PUT

  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const headerKey = req.headers['x-api-key'] || bearerToken;

  return headerKey === requiredKey;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-api-key');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const redis = getRedisClient();
  if (!redis) {
    return res.status(500).json({
      error: 'Banco Redis/KV não configurado nas variáveis de ambiente da Vercel.'
    });
  }

  try {
    if (req.method === 'GET') {
      const data = await redis.get(STORE_KEY);
      if (!data) {
        return res.status(404).json({ error: 'Nenhum dado salvo no servidor ainda.' });
      }
      return res.status(200).json(data);
    }

    if (req.method === 'PUT') {
      if (!isAuthorizedWrite(req)) {
        return res.status(401).json({ error: 'Não autorizado para gravar dados.' });
      }

      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      if (!body || typeof body !== 'object') {
        return res.status(400).json({ error: 'Payload JSON inválido.' });
      }

      body.meta = {
        ...(body.meta || {}),
        updatedAt: new Date().toISOString()
      };

      await redis.set(STORE_KEY, body);
      return res.status(200).json({ ok: true, updatedAt: body.meta.updatedAt });
    }

    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (err) {
    console.error('Erro em /api/store:', err);
    return res.status(500).json({ error: 'Erro interno ao acessar o armazenamento.' });
  }
}