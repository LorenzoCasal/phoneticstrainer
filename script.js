const STORAGE_KEY = "rp_seen_history_v2";
const CUSTOM_API_URL = "";

const state = {
  words: [],
  ipaText: "",
  currentTopic: "",
  currentWordIndex: 0,
  isListening: false,
  showIpa: false,
  recognition: null,
  processedFinalWordsByResult: new Map(),
  isLoadingParagraph: false
};

const el = {
  paragraphContainer: document.getElementById("paragraph-container"),
  ipaContainer: document.getElementById("ipa-container"),
  topicBadge: document.getElementById("topic-badge"),
  micBtn: document.getElementById("mic-btn"),
  ipaBtn: document.getElementById("ipa-btn"),
  nextBtn: document.getElementById("next-btn"),
  statusText: document.getElementById("status-text")
};

function loadSeenHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : { topics: [], hashes: [] };
  } catch {
    return { topics: [], hashes: [] };
  }
}

function hashText(text) {
  const clean = text.toLowerCase().replace(/[^a-z0-9]/g, "");
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36);
}

function markAsSeen(topic, text) {
  const history = loadSeenHistory();
  const hash = hashText(text);

  if (topic && !history.topics.includes(topic)) {
    history.topics.push(topic);
  }
  if (!history.hashes.includes(hash)) {
    history.hashes.push(hash);
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
}

function parseJsonResponse(raw) {
  const cleaned = raw.replace(/```json|```/gi, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) {
    throw new Error("La respuesta no contiene JSON válido");
  }
  const parsed = JSON.parse(cleaned.slice(start, end + 1));
  if (!parsed.text) throw new Error("Falta el texto del párrafo");
  return {
    topic: parsed.topic || "General topic",
    text: parsed.text.trim(),
    ipa: parsed.ipa || ""
  };
}

async function fetchInfiniteParagraph() {
  const history = loadSeenHistory();
  const avoidTopics = history.topics.slice(-80).join(", ") || "none";
  const randomSeed = Math.floor(Math.random() * 1_000_000_000);

  const prompt = [
    "Generate ONE original paragraph of 4-5 lines (about 55-75 words) in natural British English (UK spelling).",
    `Choose a fresh, concrete, everyday or interesting topic. Do NOT repeat any of these topics: ${avoidTopics}.`,
    `Random seed: ${randomSeed}.`,
    "Return ONLY valid JSON with this exact shape (no markdown, no extra text):",
    '{"topic":"Short 2-4 word topic","text":"The British English paragraph here.","ipa":"Full British English IPA transcription (Longman style, wrapped in /.../)" }'
  ].join("\n");

  if (CUSTOM_API_URL) {
    const res = await fetch(CUSTOM_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, avoidTopics })
    });
    if (!res.ok) throw new Error("Custom API error");
    return await res.json();
  }

  const url = `https://text.pollinations.ai/${encodeURIComponent(prompt)}?seed=${randomSeed}&json=true`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("API de generación no disponible");

  const rawText = await res.text();
  return parseJsonResponse(rawText);
}

async function loadNewParagraph(retryCount = 0) {
  if (state.isLoadingParagraph && retryCount === 0) return;
  state.isLoadingParagraph = true;
  stopListening();
  setStatus("Generando nuevo párrafo...");

  if (el.paragraphContainer) {
    el.paragraphContainer.innerHTML =
      '<span style="opacity:.6">Cargando nuevo párrafo en inglés británico...</span>';
  }

  try {
    const data = await fetchInfiniteParagraph();
    const history = loadSeenHistory();

    if (history.hashes.includes(hashText(data.text)) && retryCount < 3) {
      state.isLoadingParagraph = false;
      return loadNewParagraph(retryCount + 1);
    }

    markAsSeen(data.topic, data.text);
    renderParagraph(data);
    setStatus("Listo para leer");
  } catch (err) {
    console.error(err);
    if (retryCount < 2) {
      state.isLoadingParagraph = false;
      return loadNewParagraph(retryCount + 1);
    }
    setStatus('Error al conectar con la API. Tocá "Siguiente" para reintentar.');
  } finally {
    state.isLoadingParagraph = false;
  }
}

function normalizeWord(word) {
  return (word || "").toLowerCase().replace(/[^a-z']/g, "").trim();
}

function renderParagraph(data) {
  state.currentTopic = data.topic;
  state.ipaText = data.ipa || "Transcripción IPA no disponible para este párrafo.";
  state.currentWordIndex = 0;
  state.processedFinalWordsByResult.clear();

  const rawWords = data.text.split(/\s+/).filter(Boolean);
  state.words = rawWords.map((word) => ({
    raw: word,
    clean: normalizeWord(word),
    status: "pending"
  }));

  if (el.topicBadge) el.topicBadge.textContent = data.topic;
  if (el.ipaContainer) {
    el.ipaContainer.textContent = state.ipaText;
    el.ipaContainer.style.display = state.showIpa ? "block" : "none";
  }

  paintWords();
}

function paintWords() {
  if (!el.paragraphContainer) return;
  el.paragraphContainer.innerHTML = state.words
    .map((w, idx) => {
      const classes = ["word-chip", w.status];
      if (idx === state.currentWordIndex) classes.push("current");
      return `<span class="${classes.join(" ")}" data-idx="${idx}">${w.raw}</span>`;
    })
    .join(" ");
}

function similarity(a, b) {
  if (a === b) return 1;
  if (!a || !b) return 0;
  const matrix = Array.from({ length: b.length + 1 }, (_, i) => [i]);
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      matrix[i][j] =
        b[i - 1] === a[j - 1]
          ? matrix[i - 1][j - 1]
          : Math.min(
              matrix[i - 1][j - 1] + 1,
              matrix[i][j - 1] + 1,
              matrix[i - 1][j] + 1
            );
    }
  }
  const maxLen = Math.max(a.length, b.length);
  return 1 - matrix[b.length][a.length] / maxLen;
}

function evaluateSingleWord(spokenRaw) {
  if (state.currentWordIndex >= state.words.length) return;

  const spoken = normalizeWord(spokenRaw);
  if (!spoken) return;

  const target = state.words[state.currentWordIndex];
  const score = similarity(spoken, target.clean);

  if (score >= 0.85) target.status = "good";
  else if (score >= 0.55) target.status = "warn";
  else target.status = "bad";

  state.currentWordIndex += 1;
  paintWords();

  if (state.currentWordIndex >= state.words.length) {
    setStatus("¡Párrafo completado! Cargando el siguiente...");
    setTimeout(() => loadNewParagraph(), 900);
  }
}

function setupRecognition() {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) return null;

  const rec = new SpeechRecognition();
  rec.lang = "en-GB";
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 1;

  rec.onresult = (event) => {
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      const transcript = (result[0]?.transcript || "").trim();
      if (!transcript) continue;

      if (!result.isFinal) {
        setStatus(`Escuchando: "${transcript}"`);
        continue;
      }

      const words = transcript.split(/\s+/).filter(Boolean);
      const alreadyProcessed = state.processedFinalWordsByResult.get(i) || 0;
      const newWords = words.slice(alreadyProcessed);

      state.processedFinalWordsByResult.set(i, words.length);
      newWords.forEach((w) => evaluateSingleWord(w));
    }
  };

  rec.onerror = (event) => {
    console.warn("SpeechRecognition error:", event.error);
    if (event.error === "not-allowed") {
      setStatus("Permiso de micrófono denegado en el navegador.");
      stopListening();
    }
  };

  rec.onend = () => {
    state.processedFinalWordsByResult.clear();
    if (state.isListening) {
      try {
        rec.start();
      } catch {
        stopListening();
      }
    }
  };

  return rec;
}

async function startListening() {
  if (!window.isSecureContext && location.hostname !== "localhost") {
    setStatus("El micrófono requiere HTTPS o localhost.");
    return;
  }

  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    setStatus(
      "Tu navegador no soporta reconocimiento de voz (usá Chrome o Edge)."
    );
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
  } catch {
    setStatus(
      "No se pudo acceder al micrófono. Revisá los permisos del navegador."
    );
    return;
  }

  if (!state.recognition) state.recognition = setupRecognition();
  state.processedFinalWordsByResult.clear();
  state.isListening = true;
  updateMicButton();
  setStatus("Escuchando (en-GB)...");

  try {
    state.recognition.start();
  } catch {
    // Ya iniciado
  }
}

function stopListening() {
  state.isListening = false;
  state.processedFinalWordsByResult.clear();
  updateMicButton();
  if (state.recognition) {
    try {
      state.recognition.stop();
    } catch {}
  }
}

function updateMicButton() {
  if (!el.micBtn) return;
  el.micBtn.classList.toggle("listening", state.isListening);
  el.micBtn.setAttribute("aria-pressed", String(state.isListening));
}

function setStatus(msg) {
  if (el.statusText) el.statusText.textContent = msg;
}

el.micBtn?.addEventListener("click", () => {
  if (state.isListening) stopListening();
  else startListening();
});

el.ipaBtn?.addEventListener("click", () => {
  state.showIpa = !state.showIpa;
  el.ipaBtn.setAttribute("aria-pressed", String(state.showIpa));
  if (el.ipaContainer) {
    el.ipaContainer.style.display = state.showIpa ? "block" : "none";
  }
});

el.nextBtn?.addEventListener("click", () => loadNewParagraph());

document.addEventListener("DOMContentLoaded", () => {
  loadNewParagraph();
});