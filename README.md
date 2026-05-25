# Mandiran Travel — MIRA AI Brain

**MIRA** (Mandiran Intelligence & Response Assistant) is a voice-controlled AI brain that serves as the central AI hub for Mandiran Travel.

## Features

- **Voice control** — hold the mic button or press Space to speak
- **Streaming AI responses** — powered by Claude (claude-sonnet-4-6)
- **Text-to-speech** — MIRA speaks her answers back
- **Continuous mode** — hands-free conversation loop
- **Conversation memory** — context-aware multi-turn dialogue
- **Travel AI** — specialized in travel planning, destinations, itineraries, flights, hotels, and more

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Set your API key
cp .env.example .env
# Edit .env and add your ANTHROPIC_API_KEY

# 3. Run
npm start
# → Open http://localhost:3000
```

## Voice Controls

| Action | How |
|--------|-----|
| Speak | Hold mic button or hold Space |
| Continuous mode | Toggle "Continuous" switch |
| Stop speech | Click "Stop" or toggle off |
| Clear chat | Trash icon top right |

## Browser Support

Voice recognition requires **Chrome** or **Edge** (Web Speech API). Text input works in all browsers.
