// AI generated
(function () {
  const data = window.mrsData;
  if (!data) {
    document.getElementById('meta').textContent =
      'FOUT: mrs.js niet gevonden of leeg. Run update-gitlab-mrs.sh eerst.';
    return;
  }

  // MR titles and usernames come from an external source: always escape.
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);

  // Default sort: most recently updated first (ISO strings sort correctly).
  const allMrs = data.mrs.slice().sort((a, b) => b.changed.localeCompare(a.changed));
  const gen = new Date(data.generated_at);
  document.getElementById('meta').textContent =
    `${data.mrs_count} open merge requests in ${data.projects_count} projecten · gegenereerd ${gen.toLocaleString('nl-NL')}`;

  // ── Merge status labels (GitLab detailed_merge_status) ─────────
  const statusInfo = {
    mergeable:                 ['Mergeable', 'status-ok'],
    conflict:                  ['Conflict', 'status-conflict'],
    need_rebase:               ['Rebase nodig', 'status-conflict'],
    draft_status:              ['Draft', 'status-draft'],
    not_approved:              ['Niet approved', 'status-blocked'],
    requested_changes:         ['Changes requested', 'status-blocked'],
    discussions_not_resolved:  ['Open discussies', 'status-blocked'],
    ci_must_pass:              ['CI moet slagen', 'status-blocked'],
    ci_still_running:          ['CI loopt', 'status-blocked'],
    blocked_status:            ['Geblokkeerd', 'status-blocked'],
    checking:                  ['Wordt gecontroleerd', 'status-closed'],
    unchecked:                 ['Niet gecontroleerd', 'status-closed'],
  };
  const statusLabel = (s) => (statusInfo[s] || [s])[0];
  const statusClass = (s) => (statusInfo[s] || [null, 'status-closed'])[1];

  // ── Populate dropdowns ──────────────────────────────────────────
  const projectSelect = document.getElementById('filter-project');
  const authorSelect  = document.getElementById('filter-author');
  const draftSelect   = document.getElementById('filter-draft');
  const statusSelect  = document.getElementById('filter-status');
  const hideBots      = document.getElementById('filter-hide-bots');

  [...new Map(allMrs.map(m => [m.project, m.project_title]))]
    .sort((a, b) => a[1].localeCompare(b[1]))
    .forEach(([slug, title]) => {
      const opt = document.createElement('option');
      opt.value = slug; opt.textContent = title;
      projectSelect.appendChild(opt);
    });
  [...new Set(allMrs.map(m => m.merge_status))]
    .sort((a, b) => statusLabel(a).localeCompare(statusLabel(b)))
    .forEach(s => {
      const opt = document.createElement('option');
      opt.value = s; opt.textContent = statusLabel(s);
      statusSelect.appendChild(opt);
    });

  // Preselect from URL hash: #project=<slug>&author=finalist
  const hashParams = new URLSearchParams(location.hash.slice(1));
  if (hashParams.get('project')) projectSelect.value = hashParams.get('project');
  if (hashParams.get('author'))  authorSelect.value  = hashParams.get('author');

  // ── Grid ───────────────────────────────────────────────────────
  // Hidden helper cells are read via row.cells[n]; keep indexes in sync.
  const grid = new gridjs.Grid({
    columns: [
      {
        id: 'project_title',
        name: 'Project',
        width: '170px',
        formatter: (v, row) => gridjs.html(
          `<a href="https://git.drupalcode.org/project/${esc(row.cells[1].data)}/-/merge_requests" target="_blank" rel="noopener">${esc(v)}</a>`
        )
      },
      { id: 'project', hidden: true },
      {
        id: 'title',
        name: 'Titel',
        formatter: (v, row) => gridjs.html(
          `<span class="mr-ref">!${esc(row.cells[4].data)}</span>` +
          `<a href="${esc(row.cells[3].data)}" target="_blank" rel="noopener">${esc(v)}</a>`
        )
      },
      { id: 'url', hidden: true },
      { id: 'iid', hidden: true },
      {
        id: 'issue_nid',
        name: 'Issue',
        width: '100px',
        formatter: (v) => v
          ? gridjs.html(`<a href="https://www.drupal.org/i/${esc(v)}" target="_blank" rel="noopener">#${esc(v)}</a>`)
          : gridjs.html('<span class="zero">—</span>')
      },
      {
        id: 'author',
        name: 'Auteur',
        width: '170px',
        formatter: (v, row) => gridjs.html(
          `<a href="https://git.drupalcode.org/${esc(v)}" target="_blank" rel="noopener">${esc(v)}</a>` +
          (row.cells[7].data ? '<span class="finalist-tag">Finalist</span>' : '')
        )
      },
      { id: 'finalist', hidden: true },
      {
        id: 'merge_status',
        name: 'Status',
        width: '200px',
        formatter: (v, row) => {
          const draft = row.cells[9].data;
          const dr = draft
            ? '<span class="badge status-draft">Draft</span>'
            : '<span class="badge status-ready">Ready</span>';
          // Avoid "Draft Draft" when GitLab's merge status is itself draft_status.
          const ms = v === 'draft_status' ? ''
            : `<span class="badge ${statusClass(v)}">${esc(statusLabel(v))}</span>`;
          return gridjs.html(dr + ms);
        }
      },
      { id: 'draft', hidden: true },
      {
        id: 'target_branch',
        name: 'Branch',
        width: '110px',
        formatter: (v) => gridjs.html(`<span class="machine">${esc(v)}</span>`)
      },
      {
        id: 'notes',
        name: 'Reacties',
        width: '95px',
        formatter: (v) => v ? String(v) : gridjs.html('<span class="zero">0</span>')
      },
      {
        id: 'changed',
        name: 'Gewijzigd',
        width: '115px',
        formatter: (v) => gridjs.html(`<span title="${esc(v)}">${esc(v.slice(0, 10))}</span>`)
      },
    ],
    data: [],
    sort: true,
    search: { placeholder: 'Zoek in titels...' },
    pagination: { limit: 25, summary: true },
    language: {
      search: { placeholder: 'Zoek in titels...' },
      pagination: {
        previous: 'Vorige', next: 'Volgende',
        showing: 'Toont', of: 'van', to: 'tot', results: "MR's"
      },
      noRecordsFound: "Geen merge requests gevonden",
    }
  });

  // ── Filter logic ────────────────────────────────────────────────
  function filtered() {
    const p = projectSelect.value;
    const a = authorSelect.value;
    const d = draftSelect.value;
    const s = statusSelect.value;
    return allMrs.filter(m =>
      (!p || m.project === p) &&
      (!a || (a === 'finalist') === m.finalist) &&
      (!d || (d === 'draft') === m.draft) &&
      (!s || m.merge_status === s) &&
      (!hideBots.checked || !m.bot)
    );
  }

  function applyFilters() {
    grid.updateConfig({ data: filtered() }).forceRender();
  }

  grid.updateConfig({ data: filtered() }).render(document.getElementById('table'));

  [projectSelect, authorSelect, draftSelect, statusSelect, hideBots]
    .forEach(el => el.addEventListener('change', applyFilters));
  document.getElementById('filter-clear').addEventListener('click', () => {
    projectSelect.value = '';
    authorSelect.value = '';
    draftSelect.value = '';
    statusSelect.value = '';
    hideBots.checked = true;
    applyFilters();
  });
})();
