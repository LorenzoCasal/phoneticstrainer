const STORAGE_KEY = "rp_seen_history_v3";
const CUSTOM_API_URL = ""; // Opcional: '/api/paragraph' en Vercel
const REQUEST_TIMEOUT_MS = 9000;

const TOPIC_POOL = [
  "London Underground etiquette",
  "Harbour ferries in Portsmouth",
  "Botanical glasshouses at Kew",
  "Canal narrowboats in Birmingham",
  "Hill walking in Snowdonia",
  "Sunday markets in Bristol",
  "Lighthouse keepers' history",
  "Rainwater harvesting rooftops",
  "Public libraries in Edinburgh",
  "Sourdough bakeries in Leeds",
  "Coastal tide pools in Devon",
  "Vintage tramways in Blackpool",
  "Orchard pruning in Kent",
  "Acoustic guitars in Liverpool",
  "Night trains across Europe",
  "Ceramic studios in Stoke",
  "Wind turbines in the North Sea",
  "Chess clubs in coffee shops",
  "Stone walls in Yorkshire",
  "Astronomy societies in rural towns"
];

const UK_IPA_MAP = {
  the: "ðə",
  a: "ə",
  an: "ən",
  and: "ənd",
  of: "əv",
  to: "tə",
  in: "ɪn",
  on: "ɒn",
  for: "fɔː",
  with: "wɪð",
  from: "frəm",
  at: "ət",
  by: "baɪ",
  as: "əz",
  is: "ɪz",
  are: "ɑː",
  was: "wɒz",
  were: "wɜː",
  be: "bi",
  been: "biːn",
  have: "hæv",
  has: "hæz",
  had: "hæd",
  that: "ðæt",
  this: "ðɪs",
  it: "ɪt",
  its: "ɪts",
  they: "ðeɪ",
  their: "ðeə",
  there: "ðeə",
  along: "əˈlɒŋ",
  quiet: "ˈkwaɪət",
  outskirts: "ˈaʊtskɜːts",
  morning: "ˈmɔːnɪŋ",
  mist: "mɪst",
  lingered: "ˈlɪŋɡəd",
  over: "ˈəʊvə",
  damp: "dæmp",
  hedges: "ˈhedʒɪz",
  while: "waɪl",
  cyclists: "ˈsaɪklɪsts",
  hurried: "ˈhʌrid",
  past: "pɑːst",
  brick: "brɪk",
  cottages: "ˈkɒtɪdʒɪz",
  baker: "ˈbeɪkə",
  unlocked: "ʌnˈlɒkt",
  corner: "ˈkɔːnə",
  shop: "ʃɒp",
  filling: "ˈfɪlɪŋ",
  lane: "leɪn",
  warm: "wɔːm",
  crust: "krʌst",
  aromas: "əˈrəʊməz",
  before: "bɪˈfɔː",
  first: "fɜːst",
  commuter: "kəˈmjuːtə",
  buses: "ˈbʌsɪz",
  arrived: "əˈraɪvd",
  visitors: "ˈvɪzɪtəz",
  exploring: "ɪkˈsplɔːrɪŋ",
  often: "ˈɒfən",
  pause: "pɔːz",
  beside: "bɪˈsaɪd",
  weathered: "ˈweðəd",
  stone: "stəʊn",
  benches: "ˈbentʃɪz",
  compare: "kəmˈpeə",
  old: "əʊld",
  maps: "mæps",
  changing: "ˈtʃeɪndʒɪŋ",
  skyline: "ˈskaɪlaɪn",
  seagulls: "ˈsiːɡʌlz",
  wheel: "wiːl",
  overhead: "ˌəʊvəˈhed",
  sharp: "ʃɑːp",
  arcs: "ɑːks",
  distant: "ˈdɪstənt",
  bells: "belz",
  carry: "ˈkæri",
  clearly: "ˈklɪəli",
  across: "əˈkrɒs",
  cool: "kuːl",
  breezy: "ˈbriːzi",
  square: "skweə",
  inside: "ˌɪnˈsaɪd",
  local: "ˈləʊkəl",
  archive: "ˈɑːkaɪv",
  dedicated: "ˈdedɪkeɪtɪd",
  neatly: "ˈniːtli",
  catalogued: "ˈkætəlɒɡd",
  notebooks: "ˈnəʊtbʊks",
  preserve: "prɪˈzɜːv",
  decades: "ˈdekeɪdz",
  modest: "ˈmɒdɪst",
  field: "fiːld",
  observations: "ˌɒbzəˈveɪʃənz",
  sunlight: "ˈsʌnlaɪt",
  slants: "slɑːnts",
  through: "θruː",
  tall: "tɔːl",
  sash: "sæʃ",
  windows: "ˈwɪndəʊz",
  onto: "ˈɒntu",
  brass: "brɑːs",
  instruments: "ˈɪnstrəmənts",
  turning: "ˈtɜːnɪŋ",
  routine: "ruːˈtiːn",
  tuesday: "ˈtjuːzdeɪ",
  into: "ˈɪntu",
  study: "ˈstʌdi"
};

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

function pickFreshTopic(seenTopics) {
  const unused = TOPIC_POOL.filter((t) => !seenTopics.includes(t));
  if (unused.length > 0) {
    return unused[Math.floor(Math.random() * unused.length)];
  }
  const base = TOPIC_POOL[Math.floor(Math.random() * TOPIC_POOL.length)];
  return `${base} #${Math.floor(Math.random() * 900 + 100)}`;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res;
  } finally {
    clearTimeout(timer);
  }
}

function parseJsonResponse(raw, fallbackTopic) {
  const cleaned = raw.replace(/```json|```/gi, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");

  if (start !== -1 && end !== -1) {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    if (parsed.text) {
      return {
        topic: (parsed.topic || fallbackTopic).trim(),
        text: parsed.text.trim(),
        ipa: (parsed.ipa || "").trim()
      };
    }
  }

  const plain = cleaned.replace(/^["']|["']$/g, "").trim();
  if (plain.split(/\s+/).length >= 25) {
    return { topic: fallbackTopic, text: plain, ipa: "" };
  }

  throw new Error("Respuesta inválida");
}

async function fetchFromApis(topic, avoidTopics, seed) {
  const prompt = [
    `Write ONE original 4-5 line paragraph (55-75 words) in British English (UK spelling) about: ${topic}.`,
    `Avoid these topics: ${avoidTopics}.`,
    'Return ONLY JSON: {"topic":"...","text":"...","ipa":"/.../"}'
  ].join(" ");

  if (CUSTOM_API_URL) {
    const res = await fetchWithTimeout(CUSTOM_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic, prompt, avoidTopics, seed })
    });
    const data = await res.json();
    if (data?.text) return data;
  }

  const getUrl = `https://text.pollinations.ai/${encodeURIComponent(prompt)}?seed=${seed}`;
  const resGet = await fetchWithTimeout(getUrl, {}, REQUEST_TIMEOUT_MS);
  const rawGet = await resGet.text();
  return parseJsonResponse(rawGet, topic);
}

function buildLocalFallback(topic) {
  const templates = [
    `Along the quiet outskirts of ${topic.toLowerCase()}, morning mist lingered over damp hedges while cyclists hurried past brick cottages. A baker unlocked the corner shop, filling the lane with warm crust aromas before the first commuter buses arrived.`,
    `Visitors exploring ${topic.toLowerCase()} often pause beside weathered stone benches to compare old maps with the changing skyline. Seagulls wheel overhead in sharp arcs, and distant bells carry clearly across the cool, breezy square.`,
    `Inside the local archive dedicated to ${topic.toLowerCase()}, neatly catalogued notebooks preserve decades of modest field observations. Sunlight slants through tall sash windows onto brass instruments, turning a routine Tuesday morning into a quiet study.`
  ];
  const text = templates[Math.floor(Math.random() * templates.length)];
  return {
    topic,
    text,
    ipa: ""
  };
}

async function loadNewParagraph(retryCount = 0) {
  if (state.isLoadingParagraph && retryCount === 0) return;
  state.isLoadingParagraph = true;
  stopListening();

  const history = loadSeenHistory();
  const topic = pickFreshTopic(history.topics);
  const avoidTopics = history.topics.slice(-50).join(", ") || "none";
  const seed = Math.floor(Math.random() * 1_000_000_000);

  setStatus("Generando nuevo párrafo...");
  if (el.paragraphContainer) {
    el.paragraphContainer.innerHTML =
      '<span style="opacity:.6">Cargando nuevo párrafo en inglés británico...</span>';
  }

  try {
    const data = await fetchFromApis(topic, avoidTopics, seed);

    if (history.hashes.includes(hashText(data.text)) && retryCount < 2) {
      state.isLoadingParagraph = false;
      return loadNewParagraph(retryCount + 1);
    }

    markAsSeen(data.topic, data.text);
    renderParagraph(data);
    setStatus("Listo para leer");
  } catch (err) {
    console.warn("Fallback activado por timeout/error de API:", err);
    const fallback = buildLocalFallback(topic);
    markAsSeen(fallback.topic, fallback.text);
    renderParagraph(fallback);
    setStatus("API lenta o sin respuesta: párrafo generado localmente.");
  } finally {
    state.isLoadingParagraph = false;
  }
}

function normalizeWord(word) {
  return (word || "").toLowerCase().replace(/[^a-z']/g, "").trim();
}

function approximateBritishIpa(text) {
  const tokens = text
    .split(/\s+/)
    .filter(Boolean)
    .map((raw) => {
      const clean = normalizeWord(raw);
      if (!clean) return raw;
      if (UK_IPA_MAP[clean]) return UK_IPA_MAP[clean];

      return clean
        .replace(/tion$/g, "ʃən")
        .replace(/sion$/g, "ʒən")
        .replace(/ous$/g, "əs")
        .replace(/ing$/g, "ɪŋ")
        .replace(/ed$/g, "d")
        .replace(/ph/g, "f")
        .replace(/ch/g, "tʃ")
        .replace(/sh/g, "ʃ")
        .replace(/th/g, "θ")
        .replace(/ck/g, "k")
        .replace(/ar/g, "ɑː")
        .replace(/or/g, "ɔː")
        .replace(/er$/g, "ə");
    });

  return `/${tokens.join(" ")}/`;
}

function isCompleteIpa(ipa, text) {
  if (!ipa) return false;
  const cleanIpa = ipa.replace(/^\/|\/$/g, "").trim();
  const ipaTokens = cleanIpa.split(/\s+/).filter(Boolean).length;
  const textTokens = text.split(/\s+/).filter(Boolean).length;
  return ipaTokens >= Math.max(8, Math.floor(textTokens * 0.6));
}

function renderParagraph(data) {
  state.currentTopic = data.topic;
  state.ipaText = isCompleteIpa(data.ipa, data.text)
    ? data.ipa
    : approximateBritishIpa(data.text);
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

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => loadNewParagraph());
} else {
  loadNewParagraph();
}