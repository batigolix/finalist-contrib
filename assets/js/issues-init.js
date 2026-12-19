// AI generated
(function () {
  const { esc, renderStats, renderChips, fillSelect, gridDefaults, setMeta, muted, pct } = window.App;
  const data = window.issuesData;
  if (!data) {
    setMeta('FOUT: issues.js niet gevonden of leeg. Run update-issues.sh eerst.');
    return;
  }

  // Default sort: newest "changed" first (ISO strings sort correctly).
  const allIssues = data.issues.slice().sort((a, b) => b.changed.localeCompare(a.changed));
  const gen = new Date(data.generated_at);
  setMeta(`${data.issues_count} open issues in ${data.projects_count} projecten · gegenereerd ${gen.toLocaleString('nl-NL')}`);

  // ── Status → Tabler colour ─────────────────────────────────────
  const RTBC = 'Reviewed & tested by the community';
  const statusColor = {
    'Active':                                 'blue',
    'Needs review':                           'yellow',
    'Needs work':                             'red',
    [RTBC]:                                   'green',
    'Postponed':                              'secondary',
    'Postponed (maintainer needs more info)': 'secondary',
    'Patch (to be ported)':                   'purple',
  };
  const colorOf = (s) => statusColor[s] || 'secondary';

  // ── Dropdowns ──────────────────────────────────────────────────
  const projectSelect = document.getElementById('filter-project');
  const statusSelect  = document.getElementById('filter-status');
  const projectTitles = new Map(allIssues.map(i => [i.project, i.project_title]));
  fillSelect(projectSelect, [...projectTitles].sort((a, b) => a[1].localeCompare(b[1])));
  fillSelect(statusSelect, [...new Set(allIssues.map(i => i.status_label))].sort().map(s => [s, s]));

  // Preselect from URL hash: #project=<slug>
  const initialProject = new URLSearchParams(location.hash.slice(1)).get('project');
  if (initialProject) projectSelect.value = initialProject;

  // ── Stat cards (click = filter on status) ──────────────────────
  const total = allIssues.length;
  const countBy = (s) => allIssues.filter(i => i.status_label === s).length;
  const statusCard = (label, status, color) => {
    const n = countBy(status);
    return {
      label, value: n, color, pct: pct(n, total), hint: `${pct(n, total)}% van totaal`,
      onClick: () => { statusSelect.value = status; applyFilters(); },
    };
  };
  renderStats(document.getElementById('stats'), [
    {
      label: 'Open issues', value: total, color: 'primary', pct: 100,
      hint: `${data.projects_count} projecten`,
      onClick: () => { statusSelect.value = ''; applyFilters(); },
    },
    statusCard('Needs review', 'Needs review', 'yellow'),
    statusCard('Needs work', 'Needs work', 'red'),
    statusCard('RTBC', RTBC, 'green'),
  ]);

  // ── Grid ───────────────────────────────────────────────────────
  // Hidden helper cells are read via row.cells[n]; keep indexes in sync.
  const grid = new gridjs.Grid({
    ...gridDefaults('issues', 'Zoek in titels...', 'Geen issues gevonden'),
    columns: [
      {
        id: 'project_title',
        name: 'Project',
        width: '200px',
        formatter: (v, row) => gridjs.html(
          `<a href="https://www.drupal.org/project/${esc(row.cells[1].data)}" target="_blank" rel="noopener" class="fw-medium">${esc(v)}</a>`
        )
      },
      { id: 'project', hidden: true },
      {
        id: 'status_label',
        name: 'Status',
        width: '190px',
        formatter: (v) => gridjs.html(
          `<span class="badge bg-${colorOf(v)}-lt"><span class="status-dot status-${colorOf(v)} me-1" aria-hidden="true"></span>${esc(v)}</span>`
        )
      },
      {
        id: 'title',
        name: 'Titel',
        formatter: (v, row) => gridjs.html(
          `<a href="${esc(row.cells[4].data)}" target="_blank" rel="noopener" class="text-reset">${esc(v)}</a>`
        )
      },
      { id: 'url', hidden: true },
      {
        id: 'version',
        name: 'Versie',
        width: '120px',
        formatter: (v) => gridjs.html(v ? `<code>${esc(v)}</code>` : muted('—'))
      },
      {
        id: 'changed',
        name: 'Gewijzigd',
        width: '120px',
        formatter: (v) => gridjs.html(`<span class="text-secondary" title="${esc(v)}">${esc(v.slice(0, 10))}</span>`)
      },
    ],
    data: allIssues,
  }).render(document.getElementById('table'));

  // ── Filters ────────────────────────────────────────────────────
  const chips = document.getElementById('active-filters');
  function applyFilters() {
    const p = projectSelect.value;
    const s = statusSelect.value;
    grid.updateConfig({
      data: allIssues.filter(i => (!p || i.project === p) && (!s || i.status_label === s)),
    }).forceRender();
    renderChips(chips, [
      p && { label: `Project: ${projectTitles.get(p) || p}`, clear: () => { projectSelect.value = ''; applyFilters(); } },
      s && { label: `Status: ${s}`, clear: () => { statusSelect.value = ''; applyFilters(); } },
    ].filter(Boolean));
  }

  projectSelect.addEventListener('change', applyFilters);
  statusSelect.addEventListener('change', applyFilters);
  document.getElementById('filter-clear').addEventListener('click', () => {
    projectSelect.value = '';
    statusSelect.value = '';
    applyFilters();
  });

  if (initialProject) applyFilters();
})();
