// AI generated
(function () {
  const { esc, renderStats, renderChips, fillSelect, gridDefaults, setMeta, muted, pct } = window.App;
  const data = window.projectsData;
  if (!data) {
    setMeta('FOUT: projects.js niet gevonden of leeg. Run update-issues.sh eerst.');
    return;
  }

  const gen = new Date(data.generated_at);
  setMeta(`${data.projects_count} projecten · ${data.issues_count} open issues · gegenereerd ${gen.toLocaleString('nl-NL')}`);

  // Open MR count per project from mrs.js (optional). Bots are excluded to
  // match the default view of mrs.html. null = no MR data available.
  const mrData = window.mrsData;
  const mrCounts = {};
  if (mrData) {
    mrData.mrs.filter(m => !m.bot).forEach(m => {
      mrCounts[m.project] = (mrCounts[m.project] || 0) + 1;
    });
  }

  // Default sort: most open issues first.
  const allProjects = data.projects
    .map(p => ({ ...p, open_mrs: mrData ? (mrCounts[p.machine_name] || 0) : null }))
    .sort((a, b) => b.open_issues - a.open_issues);
  const isActive = (p) => (p.status || 'active') === 'active';

  // ── Dropdowns ──────────────────────────────────────────────────
  const kindSelect     = document.getElementById('filter-kind');
  const finalistSelect = document.getElementById('filter-finalist');
  const statSelect     = document.getElementById('filter-maintenance');
  const issuesSelect   = document.getElementById('filter-issues');
  const sourceSelect   = document.getElementById('filter-issues-source');
  const activeOnly     = document.getElementById('filter-active-only');

  const uniq = (xs) => [...new Set(xs)].sort().map(x => [x, x]);
  fillSelect(kindSelect, uniq(allProjects.map(p => p.kind)));
  fillSelect(finalistSelect, uniq(allProjects.flatMap(p => p.finalist_maintainers || [])));
  fillSelect(statSelect, uniq(allProjects.map(p => p.maintenance_status).filter(Boolean)));

  // ── Stat cards (over active projects) ──────────────────────────
  const active = allProjects.filter(isActive);
  const nActive = active.length;
  const withIssues = active.filter(p => p.open_issues > 0).length;
  const d11 = active.filter(p => (p.supported_cores || []).includes(11)).length;
  const covered = active.filter(p => p.security_coverage === 'covered').length;
  const totalMrs = mrData ? active.reduce((n, p) => n + (p.open_mrs || 0), 0) : null;

  renderStats(document.getElementById('stats'), [
    {
      label: 'Actieve projecten', value: nActive, color: 'primary', pct: pct(nActive, allProjects.length),
      hint: `van ${allProjects.length} in totaal`,
    },
    {
      label: 'Met open issues', value: withIssues, color: 'yellow', pct: pct(withIssues, nActive),
      hint: `${pct(withIssues, nActive)}% van actieve projecten`,
      onClick: () => { issuesSelect.value = '>0'; activeOnly.checked = true; applyFilters(); },
    },
    {
      label: 'Drupal 11-compatibel', value: d11, color: 'green', pct: pct(d11, nActive),
      hint: `${pct(d11, nActive)}% van actieve projecten`,
    },
    {
      label: 'Security coverage', value: covered, color: 'azure', pct: pct(covered, nActive),
      hint: `${pct(covered, nActive)}% van actieve projecten`,
    },
    {
      label: "Open MR's", value: totalMrs == null ? '—' : totalMrs, color: 'purple', pct: null,
      hint: totalMrs == null ? 'mrs.js ontbreekt' : 'zonder bots, actieve projecten',
    },
  ]);

  // ── Formatting helpers ─────────────────────────────────────────
  const kindColor = { module: 'blue', theme: 'pink', distribution: 'orange' };
  const coreColor = { 10: 'azure', 11: 'blue', 12: 'purple' };
  function maintenanceColor(s) {
    if (!s) return null;
    if (s.includes('Actively'))    return 'green';
    if (s.includes('Minimally'))   return 'yellow';
    if (s.includes('Seeking'))     return 'red';
    if (s.includes('Unsupported')) return 'secondary';
    return 'secondary';
  }
  const countLink = (n, href) => n === 0
    ? muted('0')
    : `<a href="${href}" class="badge bg-primary-lt count-link">${n}</a>`;

  // ── Grid ───────────────────────────────────────────────────────
  // Hidden helper cells are read via row.cells[n]; keep indexes in sync.
  const grid = new gridjs.Grid({
    ...gridDefaults('projecten', 'Zoek in project-namen...', 'Geen projecten gevonden'),
    columns: [
      {
        id: 'title',
        name: 'Project',
        width: '220px',
        formatter: (v, row) => gridjs.html(
          `<a href="${esc(row.cells[6].data)}" target="_blank" rel="noopener" class="fw-medium">${esc(v)}</a>` +
          `<div class="text-secondary small font-monospace">${esc(row.cells[7].data)}</div>`
        )
      },
      {
        id: 'kind',
        name: 'Type',
        width: '120px',
        formatter: (v) => gridjs.html(`<span class="badge bg-${kindColor[v] || 'secondary'}-lt text-uppercase">${esc(v)}</span>`)
      },
      {
        id: 'latest_version',
        name: 'Versie',
        width: '120px',
        formatter: (v) => gridjs.html(v ? `<code>${esc(v)}</code>` : muted('—'))
      },
      {
        id: 'supported_cores',
        name: 'Drupal',
        width: '130px',
        // Sort by highest supported major so newest-supporting projects float up.
        sort: { compare: (a, b) => (b?.[b.length - 1] || 0) - (a?.[a.length - 1] || 0) },
        formatter: (v) => gridjs.html(!v || v.length === 0
          ? muted('—')
          : v.map(c => `<span class="badge bg-${coreColor[c] || 'secondary'}-lt font-monospace">${esc(c)}</span>`).join(' '))
      },
      {
        id: 'maintenance_status',
        name: 'Maintenance',
        width: '180px',
        formatter: (v) => {
          const c = maintenanceColor(v);
          return gridjs.html(c
            ? `<span class="d-inline-flex align-items-center"><span class="status-dot status-${c} me-2" aria-hidden="true"></span>${esc(v)}</span>`
            : '');
        }
      },
      {
        id: 'security_coverage',
        name: 'Security',
        width: '120px',
        formatter: (v) => {
          if (v === 'covered')     return gridjs.html('<span class="badge bg-green-lt" title="Covered by security advisory policy">✓ covered</span>');
          if (v === 'not-covered') return gridjs.html('<span class="badge bg-red-lt" title="Not covered by SA policy">not covered</span>');
          return '';
        }
      },
      { id: 'url', hidden: true },
      { id: 'machine_name', hidden: true },
      {
        id: 'open_issues',
        name: 'Issues',
        width: '90px',
        formatter: (v, row) => gridjs.html(countLink(v, `issues.html#project=${encodeURIComponent(row.cells[7].data)}`))
      },
      {
        id: 'open_mrs',
        name: "MR's",
        width: '90px',
        formatter: (v, row) => gridjs.html(v === null
          ? '<span class="text-secondary" title="mrs.js ontbreekt — run update-gitlab-mrs.sh">—</span>'
          : countLink(v, `mrs.html#project=${encodeURIComponent(row.cells[7].data)}`))
      },
      {
        id: 'issues_source',
        name: 'Issue queue',
        width: '120px',
        formatter: (v, row) => {
          const src = v || 'drupal.org';
          const slug = encodeURIComponent(row.cells[7].data);
          const href = src === 'gitlab'
            ? `https://git.drupalcode.org/project/${slug}/-/issues`
            : `https://www.drupal.org/project/issues/${slug}`;
          return gridjs.html(
            `<a href="${href}" target="_blank" rel="noopener" class="badge ${src === 'gitlab' ? 'bg-orange-lt' : 'bg-secondary-lt'}">${esc(src)}</a>`
          );
        }
      },
      {
        id: 'finalist_maintainers',
        name: 'Finalist maintainers',
        sort: { compare: (a, b) => (a?.length || 0) - (b?.length || 0) },
        formatter: (v) => (!v || v.length === 0)
          ? ''
          : gridjs.html(`<div class="d-flex flex-wrap gap-1">${v.map(u => `<span class="badge bg-secondary-lt">${esc(u)}</span>`).join('')}</div>`)
      },
    ],
    data: allProjects,
  }).render(document.getElementById('table'));

  // ── Filters ────────────────────────────────────────────────────
  const chips = document.getElementById('active-filters');
  const issuesLabel = { '>0': 'met open issues', '=0': 'zonder open issues' };

  function applyFilters() {
    const k = kindSelect.value;
    const f = finalistSelect.value;
    const s = statSelect.value;
    const i = issuesSelect.value;
    const src = sourceSelect.value;
    const onlyActive = activeOnly.checked;
    const filtered = allProjects.filter(p => {
      if (onlyActive && !isActive(p)) return false;
      if (k && p.kind !== k) return false;
      if (f && !(p.finalist_maintainers || []).includes(f)) return false;
      if (s && p.maintenance_status !== s) return false;
      if (i === '>0' && p.open_issues === 0) return false;
      if (i === '=0' && p.open_issues > 0) return false;
      if (src && (p.issues_source || 'drupal.org') !== src) return false;
      return true;
    });
    grid.updateConfig({ data: filtered }).forceRender();

    const clear = (el) => () => { el.value = ''; applyFilters(); };
    renderChips(chips, [
      onlyActive && { label: 'Alleen actieve', clear: () => { activeOnly.checked = false; applyFilters(); } },
      k   && { label: `Type: ${k}`, clear: clear(kindSelect) },
      f   && { label: `Maintainer: ${f}`, clear: clear(finalistSelect) },
      s   && { label: `Maintenance: ${s}`, clear: clear(statSelect) },
      src && { label: `Issue queue: ${src}`, clear: clear(sourceSelect) },
      i   && { label: `Projecten ${issuesLabel[i]}`, clear: clear(issuesSelect) },
    ].filter(Boolean));
  }

  [kindSelect, finalistSelect, statSelect, issuesSelect, sourceSelect, activeOnly]
    .forEach(el => el.addEventListener('change', applyFilters));
  document.getElementById('filter-clear').addEventListener('click', () => {
    [kindSelect, finalistSelect, statSelect, issuesSelect, sourceSelect].forEach(el => { el.value = ''; });
    activeOnly.checked = false;
    applyFilters();
  });

  // Apply the default "only active" filter on load.
  applyFilters();
})();
