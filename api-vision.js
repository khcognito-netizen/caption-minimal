// File: api/vision.js
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'method_not_allowed' });
    return;
  }
  try {
    const body = await new Promise((resolve, reject) => {
      let data = '';
      req.on('data', (chunk) => (data += chunk));
      req.on('end', () => resolve(data || '{}'));
      req.on('error', reject);
    });
    const { url, fileBase64 } = JSON.parse(body);

    if (!url && !fileBase64) {
      res.status(400).json({ error: 'no_image' });
      return;
    }

    const imagePart = url
      ? { type: 'image_url', image_url: String(url) }
      : { type: 'image', image_base64: String(fileBase64) };

    const prompt = `Return ONLY a JSON array (no prose) of up to 8 short, lowercase tokens describing this accommodation photo (e.g. "king bed", "balcony", "river view").`;

    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0.2,
        messages: [
          { role: 'user', content: [{ type: 'text', text: prompt }, imagePart] },
        ],
      }),
    });

    const data = await resp.json();
    let tokens = [];
    try {
      const content = data?.choices?.[0]?.message?.content ?? '[]';
      const parsed = JSON.parse(content);
      tokens = Array.isArray(parsed) ? parsed : parsed.tokens ?? [];
    } catch {}

    tokens = (tokens ?? []).map((t) => String(t).toLowerCase()).slice(0, 8);
    res.setHeader('Content-Type', 'application/json');
    res.status(200).send(JSON.stringify({ tokens }));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'vision_failed' });
  }
}
