import { createClient } from 'redis';

let clientPromise = null;

async function getRedisClient() {
  if (!process.env.REDIS_URL) {
    throw new Error('REDIS_URL não configurada nas variáveis de ambiente.');
  }

  if (!clientPromise) {
    const client = createClient({ url: process.env.REDIS_URL });
    client.on('error', (err) => console.error('Erro no cliente Redis:', err));
    clientPromise = client.connect().then(() => client);
  }

  return clientPromise;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const key = '3_ptech_fc_store';

  try {
    const client = await getRedisClient();

    if (req.method === 'GET') {
      const raw = await client.get(key);
      const data = raw ? JSON.parse(raw) : null;
      return res.status(200).json({ data });
    }

    if (req.method === 'POST') {
      const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const dataToSave = payload && 'data' in payload ? payload.data : payload;
      await client.set(key, JSON.stringify(dataToSave ?? null));
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (error) {
    console.error('Erro em /api/store:', error);
    return res.status(500).json({ error: error.message || 'Erro interno no servidor.' });
  }
}
