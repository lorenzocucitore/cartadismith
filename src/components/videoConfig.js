/**
 * Configurazione degli embed YouTube per le pagine "Come si usa" ed "Esempi applicativi".
 * Quando i video saranno pubblicati su YouTube, incollare qui i rispettivi ID (o URL)
 * per mostrarli automaticamente all'apertura delle pagine.
 */
export const VIDEO_CONFIG = {
  usageYoutubeId: 'qPXWvS4D-OI',
  examplesYoutubeId: '',
};

function extractYouTubeId(input) {
  const raw = (input || '').trim();
  if (!raw) return '';
  if (/^[A-Za-z0-9_-]{11}$/.test(raw)) return raw;
  try {
    const u = new URL(raw);
    if (u.hostname.includes('youtu.be')) {
      return u.pathname.replace('/', '').slice(0, 11);
    }
    const v = u.searchParams.get('v');
    if (v) return v.slice(0, 11);
    const parts = u.pathname.split('/').filter(Boolean);
    const embedIdx = parts.indexOf('embed');
    if (embedIdx >= 0 && parts[embedIdx + 1]) return parts[embedIdx + 1].slice(0, 11);
  } catch {
    return '';
  }
  return '';
}

export function renderYouTubeSlot(container, slotKey = 'usage') {
  if (!container) return;

  const configId = slotKey === 'examples' ? VIDEO_CONFIG.examplesYoutubeId : VIDEO_CONFIG.usageYoutubeId;
  const storageKey = slotKey === 'examples' ? 'smith_youtube_id_examples' : 'smith_youtube_id';

  function renderIframe(id) {
    container.innerHTML = `
      <div class="youtube-box">
        <div class="video-aspect">
          <iframe
            src="https://www.youtube-nocookie.com/embed/${id}?rel=0"
            title="Guida operativa — Carta di Smith"
            referrerpolicy="strict-origin-when-cross-origin"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowfullscreen
          ></iframe>
        </div>
      </div>
    `;
  }

  const savedId = configId || localStorage.getItem(storageKey) || '';
  if (savedId) {
    renderIframe(savedId);
    return;
  }

  container.innerHTML = `
    <div class="youtube-box">
      <div class="youtube-box__empty">
        <div class="youtube-box__title">Spazio dedicato al video YouTube</div>
        <div class="youtube-box__controls">
          <input type="text" class="yt-url-input" placeholder="Incolla l’URL o l’ID del video YouTube per visualizzarlo" aria-label="URL o ID YouTube" />
          <button type="button" class="btn btn--sm btn--primary yt-load-btn">Carica video</button>
        </div>
      </div>
    </div>
  `;

  const inp = container.querySelector('.yt-url-input');
  const btn = container.querySelector('.yt-load-btn');
  btn.addEventListener('click', () => {
    const id = extractYouTubeId(inp.value);
    if (id) {
      localStorage.setItem(storageKey, id);
      renderIframe(id);
    } else {
      inp.focus();
    }
  });
}
