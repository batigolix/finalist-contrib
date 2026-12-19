// AI generated
(function () {
  const { esc, renderStats, renderChips, fillSelect, gridDefaults, setMeta, muted, pct } = window.App;
  const data = window.mrsData;
  if (!data) {
    setMeta('FOUT: mrs.js niet gevonden of leeg. Run update-gitlab-mrs.sh eerst.');
    return;
  }

  // Default sort: most recently updated first (ISO strings sort correctly).
  const allMrs = data.mrs.slice().sort((a, b) => b.changed.localeCompare(a.changed));
  const gen = new Date(data.generated_at);
  setMeta(`${data.mrs_count} open merge requests in ${data.projects_count} projecten · gegenereerd ${gen.toLocaleString('nl-NL')}`);

  // ── Merge status labels (GitLab detailed_merge_status) ─────────
  const statusInfo = {
    mergeable:                 ['Mergeable', 'green'],
    conflict:                  ['Conflict', 'red'],
    need_rebase:               ['Rebase nodig', 'red'],
    draft_status:              ['Draft', 'secondary'],
    not_approved:              ['Niet approved', 'yellow'],
    requested_changes:         ['Changes requested', 'yellow'],
    discussions_not_resolved:  ['Open discussies', 'yellow'],
    ci_must_pass:              ['CI moet slagen', 'yellow'],
    ci_still_running:          ['CI loopt', 'yellow'],
    blocked_status:            ['Geblokkeerd', 'yellow'],
    checking:                  ['Wordt gecontroleerd', 'secondary'],
    unchecked:                 ['Niet gecontroleerd', 'secondary'],
  };
  const statusLabel = (s) => (statusInfo[s] || [s])[0];
  const statusColor = (s) => (statusInfo[s] || [null, 'secondary'])[1];

  // ── Dropdowns ──────────────────────────────────────────────────
  const projectSelect = document.getElementById('filter-project');
  const authorSelect  = document.getElementById('filter-author');
  const draftSelect   = document.getElementById('filter-draft');
  const statusSelect  = document.getElementById('filter-status');
  const hideBots      = document.getElementById('filter-hide-bots');

  const projectTitles = new Map(allMrs.map(m => [m.project, m.project_title]));
  fillSelect(projectSelect, [...projectTitles].sort((a, b) => a[1].localeCompare(b[1])));
  fillSelect(statusSelect, [...new Set(allMrs.map(m => m.merge_status))]
    .sort((a, b) => statusLabel(a).localeCompare(statusLabel(b)))
    .map(s => [s, statusLabel(s)]));

  // Preselect from URL hash: #project=<slug>&author=finalist
  const hashParams = new URLSearchParams(location.hash.slice(1));
  if (hashParams.get('project')) projectSelect.value = hashParams.get('project');
  if (hashParams.get('author'))  authorSelect.value  = hashParams.get('author');

  // ── Stat cards (humans only, click = filter) ───────────────────
  const humans = allMrs.filter(m => !m.bot);
  const n = humans.length;
  const finalist = humans.filter(m => m.finalist).length;
  const ready = humans.filter(m => !m.draft).length;
  const mergeable = humans.filter(m => m.merge_status === 'mergeable').length;
  const conflict = humans.filter(m => ['conflict', 'need_rebase'].includes(m.merge_status)).length;
  const reset = () => {
    projectSelect.value = ''; authorSelect.value = ''; draftSelect.value = ''; statusSelect.value = '';
    hideBots.checked = true;
  };
  const card = (label, value, color, hint, apply) => ({
    label, value, color, pct: pct(value, n), hint,
    onClick: () => { reset(); apply(); applyFilters(); },
  });
  renderStats(document.getElementById('stats'), [
    card("Open MR's", n, 'primary', `${allMrs.length - n} van bots verborgen`, () => {}),
    card('Van Finalist', finalist, 'blue', `${pct(finalist, n)}% van totaal`, () => { authorSelect.value = 'finalist'; }),
    card('Ready', ready, 'azure', `${n - ready} in draft`, () => { draftSelect.value = 'ready'; }),
    card('Mergeable', mergeable, 'green', `${pct(mergeable, n)}% van totaal`, () => { statusSelect.value = 'mergeable'; }),
    // Covers two merge statuses; the single status dropdown can't express
    // that, so this card is informational only.
    { label: 'Conflict / rebase', value: conflict, color: 'red', pct: pct(conflict, n), hint: `${pct(conflict, n)}% van totaal` },
  ]);

  // ── Grid ───────────────────────────────────────────────────────
  // Hidden helper cells are read via row.cells[n]; keep indexes in sync.
  const badge = (color, text) => `<span class="badge bg-${color}-lt">${esc(text)}</span>`;
  const grid = new gridjs.Grid({
    ...gridDefaults("MR's", 'Zoek in titels...', 'Geen merge requests gevonden'),
    columns: [
      {
        id: 'project_title',
        name: 'Project',
        width: '170px',
        formatter: (v, row) => gridjs.html(
          `<a href="https://git.drupalcode.org/project/${esc(row.cells[1].data)}/-/merge_requests" target="_blank" rel="noopener" class="fw-medium">${esc(v)}</a>`
        )
      },
      { id: 'project', hidden: true },
      {
        id: 'title',
        name: 'Titel',
        formatter: (v, row) => gridjs.html(
          `<span class="text-secondary font-monospace me-1">!${esc(row.cells[4].data)}</span>` +
          `<a href="${esc(row.cells[3].data)}" target="_blank" rel="noopener" class="text-reset">${esc(v)}</a>`
        )
      },
      { id: 'url', hidden: true },
      { id: 'iid', hidden: true },
      {
        id: 'issue_nid',
        name: 'Issue',
        width: '100px',
        formatter: (v) => gridjs.html(v
          ? `<a href="https://www.drupal.org/i/${esc(v)}" target="_blank" rel="noopener">#${esc(v)}</a>`
          : muted('—'))
      },
      {
        id: 'author',
        name: 'Auteur',
        width: '170px',
        formatter: (v, row) => gridjs.html(
          `<a href="https://git.drupalcode.org/${esc(v)}" target="_blank" rel="noopener">${esc(v)}</a>` +
          (row.cells[7].data ? ' <span class="badge bg-blue text-blue-fg">Finalist</span>' : '')
        )
      },
      { id: 'finalist', hidden: true },
      {
        id: 'merge_status',
        name: 'Status',
        width: '210px',
        formatter: (v, row) => {
          const dr = row.cells[9].data ? badge('secondary', 'Draft') : badge('azure', 'Ready');
          // Avoid "Draft Draft" when GitLab's merge status is itself draft_status.
          const ms = v === 'draft_status' ? '' : badge(statusColor(v), statusLabel(v));
          return gridjs.html(`<div class="d-flex flex-wrap gap-1">${dr}${ms}</div>`);
        }
      },
      { id: 'draft', hidden: true },
      {
        id: 'target_branch',
        name: 'Branch',
        width: '110px',
        formatter: (v) => gridjs.html(`<code>${esc(v)}</code>`)
      },
      {
        id: 'notes',
        name: 'Reacties',
        width: '95px',
        formatter: (v) => gridjs.html(v ? esc(v) : muted('0'))
      },
      {
        id: 'changed',
        name: 'Gewijzigd',
        width: '115px',
        formatter: (v) => gridjs.html(`<span class="text-secondary" title="${esc(v)}">${esc(v.slice(0, 10))}</span>`)
      },
    ],
    data: [],
  });

  // ── Filters ────────────────────────────────────────────────────
  const chips = document.getElementById('active-filters');
  const authorLabel = { finalist: 'Finalist', external: 'Extern' };
  const draftLabel = { ready: 'Ready', draft: 'Draft' };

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

  function updateChips() {
    const clear = (el) => () => { el.value = ''; applyFilters(); };
    renderChips(chips, [
      projectSelect.value && { label: `Project: ${projectTitles.get(projectSelect.value) || projectSelect.value}`, clear: clear(projectSelect) },
      authorSelect.value  && { label: `Auteur: ${authorLabel[authorSelect.value]}`, clear: clear(authorSelect) },
      draftSelect.value   && { label: draftLabel[draftSelect.value], clear: clear(draftSelect) },
      statusSelect.value  && { label: `Status: ${statusLabel(statusSelect.value)}`, clear: clear(statusSelect) },
      hideBots.checked    && { label: 'Zonder bots', clear: () => { hideBots.checked = false; applyFilters(); } },
    ].filter(Boolean));
  }

  function applyFilters() {
    grid.updateConfig({ data: filtered() }).forceRender();
    updateChips();
  }

  grid.updateConfig({ data: filtered() }).render(document.getElementById('table'));
  updateChips();

  [projectSelect, authorSelect, draftSelect, statusSelect, hideBots]
    .forEach(el => el.addEventListener('change', applyFilters));
  document.getElementById('filter-clear').addEventListener('click', () => {
    reset();
    applyFilters();
  });
})();
