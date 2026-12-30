const STORAGE_KEY = 'rp_seen_history_v1';

// Carga el historial guardado (o devuelve listas vacías si es la primera vez)
function loadSeenHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : { topics: [], hashes: [] };
  } catch {
    return { topics: [], hashes: [] };
  }
}

// Genera una firma corta y rápida a partir del texto del párrafo
function hashParagraph(text) {
  const normalized = text.toLowerCase().replace(/[^a-z0-9]/g, '');
  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36);
}

// Guarda el tema y la firma del párrafo
function markAsSeen(topic, paragraphText) {
  const history = loadSeenHistory();
  const hash = hashParagraph(paragraphText);

  if (topic && !history.topics.includes(topic)) {
    history.topics.push(topic);
  }
  if (!history.hashes.includes(hash)) {
    history.hashes.push(hash);
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
}