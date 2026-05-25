/* MIRA Voice-Controlled AI Brain */

const SESSION_ID = 'mira_' + Math.random().toString(36).slice(2);

// DOM refs
const brainCore = document.getElementById('brainCore');
const waveform = document.getElementById('waveform');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const transcriptBox = document.getElementById('transcriptBox');
const transcriptLive = document.getElementById('transcriptLive');
const transcriptPlaceholder = document.getElementById('transcriptPlaceholder');
const conversation = document.getElementById('conversation');
const micBtn = document.getElementById('micBtn');
const micLabel = document.getElementById('micLabel');
const textInput = document.getElementById('textInput');
const sendBtn = document.getElementById('sendBtn');
const clearBtn = document.getElementById('clearBtn');
const autoSpeak = document.getElementById('autoSpeak');
const continuousMode = document.getElementById('continuousMode');
const speakingIndicator = document.getElementById('speakingIndicator');
const stopSpeechBtn = document.getElementById('stopSpeechBtn');

// State
let isListening = false;
let isThinking = false;
let isSpeaking = false;
let recognition = null;
let currentUtterance = null;

// ── Speech Recognition Setup ──
function setupRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    setStatus('ready', 'Voice not supported — use text input');
    micBtn.disabled = true;
    micBtn.title = 'Speech recognition not supported in this browser';
    return null;
  }

  const rec = new SpeechRecognition();
  rec.continuous = false;
  rec.interimResults = true;
  rec.lang = 'en-US';
  rec.maxAlternatives = 1;

  rec.onstart = () => {
    isListening = true;
    micBtn.classList.add('active');
    micLabel.textContent = 'Listening...';
    brainCore.classList.add('listening');
    waveform.classList.add('active');
    transcriptBox.classList.add('active');
    transcriptLive.textContent = '';
    transcriptPlaceholder.textContent = 'Listening...';
    setStatus('listening', 'Listening — speak now');
  };

  rec.onresult = (e) => {
    let interim = '';
    let final = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript;
      if (e.results[i].isFinal) final += t;
      else interim += t;
    }
    transcriptLive.textContent = final || interim;
    if (final) {
      transcriptLive.textContent = final;
    }
  };

  rec.onend = () => {
    const spoken = transcriptLive.textContent.trim();
    stopListening();
    if (spoken) sendMessage(spoken);
  };

  rec.onerror = (e) => {
    stopListening();
    if (e.error !== 'no-speech' && e.error !== 'aborted') {
      setStatus('ready', `Mic error: ${e.error}`);
    } else {
      setStatus('ready', 'Say something or type below');
    }
  };

  return rec;
}

function stopListening() {
  isListening = false;
  micBtn.classList.remove('active');
  micLabel.textContent = 'Hold to Speak';
  brainCore.classList.remove('listening');
  waveform.classList.remove('active');
  transcriptBox.classList.remove('active');
  transcriptLive.textContent = '';
}

// ── Mic Button ──
micBtn.addEventListener('mousedown', startVoice);
micBtn.addEventListener('touchstart', (e) => { e.preventDefault(); startVoice(); });
micBtn.addEventListener('mouseup', endVoice);
micBtn.addEventListener('mouseleave', endVoice);
micBtn.addEventListener('touchend', (e) => { e.preventDefault(); endVoice(); });

function startVoice() {
  if (isSpeaking) stopSpeech();
  if (isThinking) return;

  if (continuousMode.checked) {
    if (isListening) {
      recognition?.stop();
    } else {
      recognition = setupRecognition();
      if (recognition) {
        recognition.continuous = true;
        recognition.start();
      }
    }
    return;
  }

  recognition = setupRecognition();
  if (recognition) recognition.start();
}

function endVoice() {
  if (!isListening) return;
  if (!continuousMode.checked) {
    recognition?.stop();
  }
}

// ── Send Message ──
async function sendMessage(text) {
  if (!text.trim() || isThinking) return;
  transcriptBox.classList.remove('active');

  addMessage('user', text);
  textInput.value = '';

  const typingId = addTyping();
  setThinking(true);

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text, sessionId: SESSION_ID }),
    });

    if (!res.ok) throw new Error(`Server error ${res.status}`);

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let fullText = '';
    let msgEl = null;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value);
      const lines = chunk.split('\n').filter(l => l.startsWith('data: '));

      for (const line of lines) {
        const data = JSON.parse(line.slice(6));

        if (data.type === 'text') {
          if (!msgEl) {
            removeElement(typingId);
            msgEl = addMessage('assistant', '');
          }
          fullText += data.content;
          setMessageText(msgEl, fullText);
          scrollToBottom();
        }

        if (data.type === 'done') {
          setThinking(false);
          setStatus('ready', 'Say something or type below');
          if (autoSpeak.checked && fullText) speak(fullText);
          if (continuousMode.checked && !isSpeaking) {
            setTimeout(() => { recognition = setupRecognition(); recognition?.start(); }, 600);
          }
        }

        if (data.type === 'error') {
          removeElement(typingId);
          addMessage('assistant', `Sorry, I encountered an error: ${data.content}`);
          setThinking(false);
          setStatus('ready', 'Error — please try again');
        }
      }
    }
  } catch (err) {
    removeElement(typingId);
    addMessage('assistant', `Connection error: ${err.message}. Make sure the server is running with your API key.`);
    setThinking(false);
    setStatus('ready', 'Connection error');
  }
}

// ── Text Input ──
sendBtn.addEventListener('click', () => sendMessage(textInput.value));
textInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(textInput.value); }
});

// ── Clear ──
clearBtn.addEventListener('click', async () => {
  conversation.innerHTML = '';
  addMessage('assistant', "Conversation cleared. I'm MIRA — how can I help you travel the world today?");
  try { await fetch(`/api/session/${SESSION_ID}`, { method: 'DELETE' }); } catch (_) {}
});

// ── Speech Synthesis ──
function speak(text) {
  if (!window.speechSynthesis) return;
  stopSpeech();

  const clean = text
    .replace(/[*_`#]/g, '')
    .replace(/\n+/g, '. ')
    .replace(/\s+/g, ' ')
    .trim();

  currentUtterance = new SpeechSynthesisUtterance(clean);
  currentUtterance.rate = 1.0;
  currentUtterance.pitch = 1.05;
  currentUtterance.volume = 1;

  const voices = speechSynthesis.getVoices();
  const preferred = voices.find(v =>
    v.name.includes('Google') && v.lang.startsWith('en') ||
    v.name.includes('Samantha') ||
    v.name.includes('Karen') ||
    (v.lang === 'en-US' && v.localService)
  );
  if (preferred) currentUtterance.voice = preferred;

  currentUtterance.onstart = () => {
    isSpeaking = true;
    brainCore.classList.add('speaking');
    speakingIndicator.classList.add('visible');
    setStatus('speaking', 'MIRA is speaking...');
  };

  currentUtterance.onend = () => {
    isSpeaking = false;
    brainCore.classList.remove('speaking');
    speakingIndicator.classList.remove('visible');
    setStatus('ready', 'Say something or type below');
  };

  currentUtterance.onerror = () => {
    isSpeaking = false;
    brainCore.classList.remove('speaking');
    speakingIndicator.classList.remove('visible');
  };

  speechSynthesis.speak(currentUtterance);
}

function stopSpeech() {
  if (window.speechSynthesis) speechSynthesis.cancel();
  isSpeaking = false;
  currentUtterance = null;
  brainCore.classList.remove('speaking');
  speakingIndicator.classList.remove('visible');
}

stopSpeechBtn.addEventListener('click', stopSpeech);

// ── UI Helpers ──
function setStatus(state, message) {
  statusDot.className = 'status-dot ' + state;
  statusText.textContent = message;
}

function setThinking(val) {
  isThinking = val;
  if (val) {
    brainCore.classList.add('thinking');
    setStatus('thinking', 'MIRA is thinking...');
  } else {
    brainCore.classList.remove('thinking');
  }
}

function addMessage(role, text) {
  const div = document.createElement('div');
  div.className = `message ${role}-message`;

  const avatar = document.createElement('div');
  avatar.className = 'message-avatar';
  avatar.textContent = role === 'assistant' ? 'M' : 'U';

  const bubble = document.createElement('div');
  bubble.className = 'message-bubble';
  if (text) bubble.innerHTML = formatText(text);

  div.appendChild(avatar);
  div.appendChild(bubble);
  div.dataset.id = 'msg_' + Date.now() + Math.random();
  conversation.appendChild(div);
  scrollToBottom();
  return div;
}

function setMessageText(el, text) {
  const bubble = el.querySelector('.message-bubble');
  if (bubble) bubble.innerHTML = formatText(text);
}

function addTyping() {
  const div = document.createElement('div');
  div.className = 'message assistant-message';
  const id = 'typing_' + Date.now();
  div.id = id;

  const avatar = document.createElement('div');
  avatar.className = 'message-avatar';
  avatar.textContent = 'M';

  const bubble = document.createElement('div');
  bubble.className = 'message-bubble';
  bubble.innerHTML = '<div class="typing-dots"><span></span><span></span><span></span></div>';

  div.appendChild(avatar);
  div.appendChild(bubble);
  conversation.appendChild(div);
  scrollToBottom();
  return id;
}

function removeElement(id) {
  const el = document.getElementById(id);
  if (el) el.remove();
}

function formatText(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/\n/g, '<br/>')
    .replace(/^/, '<p>')
    .replace(/$/, '</p>');
}

function scrollToBottom() {
  requestAnimationFrame(() => {
    conversation.scrollTop = conversation.scrollHeight;
    const main = document.querySelector('.main');
    main.scrollTop = main.scrollHeight;
  });
}

// ── Keyboard Shortcut: Space to speak ──
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && e.target === document.body && !isThinking) {
    e.preventDefault();
    startVoice();
  }
});
document.addEventListener('keyup', (e) => {
  if (e.code === 'Space' && e.target === document.body) {
    endVoice();
  }
});

// ── Starfield animation ──
function buildStars() {
  const sf = document.getElementById('starfield');
  for (let i = 0; i < 80; i++) {
    const s = document.createElement('div');
    s.style.cssText = `
      position:absolute;
      width:${Math.random() * 2 + 1}px;
      height:${Math.random() * 2 + 1}px;
      border-radius:50%;
      background:rgba(255,255,255,${Math.random() * 0.6 + 0.1});
      left:${Math.random() * 100}%;
      top:${Math.random() * 100}%;
      animation: twinkle ${Math.random() * 4 + 2}s ease-in-out ${Math.random() * 4}s infinite alternate;
    `;
    sf.appendChild(s);
  }
  const style = document.createElement('style');
  style.textContent = '@keyframes twinkle { from { opacity: 0.1; } to { opacity: 0.8; } }';
  document.head.appendChild(style);
}

// ── Init ──
buildStars();
setStatus('ready', 'Say something or type below');

if (!window.SpeechRecognition && !window.webkitSpeechRecognition) {
  micBtn.disabled = true;
  micBtn.style.opacity = '0.4';
  micBtn.title = 'Use Chrome or Edge for voice support';
  setStatus('ready', 'Type to chat (voice requires Chrome/Edge)');
}

speechSynthesis.onvoiceschanged = () => {};
