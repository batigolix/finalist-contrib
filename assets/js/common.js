// AI generated
// Shared helpers for the Tabler viewers (projects/issues/mrs). Exposes
// window.App; each page's *-init.js builds on it.
(function () {
  // Values come from external sources (drupal.org, GitLab): always escape.
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  function initThemeToggle() {
    const btn = document.getElementById('theme-toggle');
    if (!btn) return;
    const root = document.documentElement;
    const sync = () => btn.setAttribute('aria-pressed', String(root.getAttribute('data-bs-theme') === 'dark'));
    sync();
    btn.addEventListener('click', () => {
      const next = root.getAttribute('data-bs-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-bs-theme', next);
      localStorage.setItem('tabler-theme', next);
      sync();
    });
  }

  // Progress-bar widths via the CSSOM: inline style="" attributes are
  // blocked by Jenkins' Content-Security-Policy.
  function applyBars(scope) {
    (scope || document).querySelectorAll('.progress-bar[data-pct]').forEach((el) => {
      el.style.width = `${el.dataset.pct}%`;
    });
  }

  // cards: [{ label, value, hint, color, pct, onClick? }]. Cards with onClick
  // render as buttons (keyboard-accessible), others as plain cards.
  function renderStats(container, cards) {
    container.innerHTML = cards.map((c, idx) => {
      const tag = c.onClick ? 'button' : 'div';
      const attrs = c.onClick ? ` type="button" data-idx="${idx}"` : '';
      const cls = c.onClick ? 'card card-link card-link-pop stat-card text-start' : 'card stat-card';
      const bar = c.pct == null ? '' : `
            <div class="progress progress-sm" role="progressbar" aria-label="${esc(c.label)}"
                 aria-valuenow="${c.pct}" aria-valuemin="0" aria-valuemax="100">
              <div class="progress-bar bg-${c.color}" data-pct="${c.pct}"></div>
            </div>`;
      return `
      <div class="col-sm-6 col-lg">
        <${tag} class="${cls}"${attrs}>
          <div class="card-body">
            <div class="subheader">${esc(c.label)}</div>
            <div class="h1 mb-2">${esc(c.value)}</div>
            <div class="text-secondary small mb-1">${esc(c.hint || '')}</div>${bar}
          </div>
        </${tag}>
      </div>`;
    }).join('');
    container.querySelectorAll('button.stat-card').forEach((el) => {
      el.addEventListener('click', () => cards[Number(el.dataset.idx)].onClick());
    });
    applyBars(container);
  }

  // chips: [{ label, clear }] — removable badges for the active filters.
  function renderChips(container, chips) {
    container.innerHTML = chips.map((c, idx) => `
      <span class="badge bg-azure-lt filter-chip">
        ${esc(c.label)}
        <button type="button" class="btn-close ms-1" data-idx="${idx}"
                aria-label="Verwijder filter ${esc(c.label)}"></button>
      </span>`).join('');
    container.hidden = chips.length === 0;
    container.querySelectorAll('button').forEach((b) => {
      b.addEventListener('click', () => chips[Number(b.dataset.idx)].clear());
    });
  }

  function fillSelect(select, pairs) {
    pairs.forEach(([value, label]) => select.add(new Option(label, value)));
  }

  // Grid.js config shared by all pages: Tabler classes + Dutch labels.
  function gridDefaults(resultsLabel, searchPlaceholder, notFound) {
    return {
      sort: true,
      search: true,
      pagination: { limit: 25, summary: true },
      className: {
        table: 'table table-vcenter table-hover card-table',
        search: 'p-3 pb-0',
        footer: 'card-footer',
        paginationSummary: 'text-secondary',
        paginationButton: 'btn btn-sm',
        paginationButtonCurrent: 'btn-primary',
      },
      language: {
        search: { placeholder: searchPlaceholder },
        pagination: {
          previous: 'Vorige', next: 'Volgende',
          showing: 'Toont', of: 'van', to: 'tot', results: resultsLabel,
        },
        noRecordsFound: notFound,
      },
    };
  }

  function setMeta(text) {
    document.getElementById('meta').textContent = text;
  }

  const muted = (text) => `<span class="text-secondary">${esc(text)}</span>`;
  const pct = (n, total) => (total ? Math.round((n / total) * 100) : 0);

  window.App = { esc, initThemeToggle, applyBars, renderStats, renderChips, fillSelect, gridDefaults, setMeta, muted, pct };
  initThemeToggle();
})();
