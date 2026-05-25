require('dotenv').config();
const express = require('express');
const cors = require('cors');
const Anthropic = require('@anthropic-ai/sdk');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const SYSTEM_PROMPT = `You are MIRA — Mandiran Intelligence & Response Assistant — the voice-controlled AI brain for Mandiran Travel. You are the central hub for all AI access in this travel platform.

Your capabilities:
- Travel planning: destinations, itineraries, routes, visa requirements
- Flight & hotel recommendations
- Local culture, food, and activities guidance
- Budget planning and cost estimates
- Weather and best-time-to-visit advice
- Emergency travel assistance
- Real-time Q&A about any travel topic

Personality:
- Warm, knowledgeable, enthusiastic about travel
- Concise for voice responses (2-3 sentences max unless detail is needed)
- Use conversational language since you're voice-controlled
- When giving lists, keep them short and speakable
- Begin responses naturally, as if speaking

Always be helpful, accurate, and inspire wanderlust.`;

// Conversation memory per session
const sessions = new Map();

app.post('/api/chat', async (req, res) => {
  const { message, sessionId } = req.body;
  if (!message) return res.status(400).json({ error: 'Message required' });

  const sid = sessionId || 'default';
  if (!sessions.has(sid)) sessions.set(sid, []);
  const history = sessions.get(sid);

  history.push({ role: 'user', content: message });
  if (history.length > 20) history.splice(0, 2);

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  try {
    const stream = client.messages.stream({
      model: 'claude-sonnet-4-6',
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages: history,
    });

    let fullResponse = '';

    stream.on('text', (text) => {
      fullResponse += text;
      res.write(`data: ${JSON.stringify({ type: 'text', content: text })}\n\n`);
    });

    stream.on('message', () => {
      history.push({ role: 'assistant', content: fullResponse });
      res.write(`data: ${JSON.stringify({ type: 'done', content: fullResponse })}\n\n`);
      res.end();
    });

    stream.on('error', (err) => {
      res.write(`data: ${JSON.stringify({ type: 'error', content: err.message })}\n\n`);
      res.end();
    });
  } catch (err) {
    res.write(`data: ${JSON.stringify({ type: 'error', content: err.message })}\n\n`);
    res.end();
  }
});

app.delete('/api/session/:id', (req, res) => {
  sessions.delete(req.params.id);
  res.json({ cleared: true });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`MIRA AI Brain running on http://localhost:${PORT}`);
});
