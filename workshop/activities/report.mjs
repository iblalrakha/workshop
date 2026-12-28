import { readFileSync, writeFileSync } from 'node:fs'

const escape = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

export function report({ headline, summary, items }, files = {}, totals = []) {
  if (
    !Array.isArray(items) ||
    !items.length ||
    ![
      headline,
      summary,
      ...items.flatMap((row) => [row.title, row.detail, row.evidence, row.action]),
    ].every((s) => typeof s === 'string' && s.trim())
  ) {
    throw Error(
      'Use the results.json example in RUN.md. Include a source and next action for each item.',
    )
  }
  const css = readFileSync(new URL('style.css', import.meta.url), 'utf8')
  const max = Math.max(...totals.map((t) => t.value), 1)
  const chart = totals.length
    ? `<div class="panel">
    <h2>Known completions by team</h2>
    <p class="note">Choose a team to see the checks behind its figure.</p>
    ${totals
      .map(
        ({ name, value }, i) => `<button class="team" data-team="${i}">
      <span>${escape(name)}</span><span class="bar"><i style="width:${(100 * value) / max}%"></i></span>
      <b>${value}</b></button>`,
      )
      .join('')}
    </div>`
    : ''
  const page = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(headline)}</title><style>${css}</style></head>
<body><main><header><span class="brand">Northbank / Briefing</span><small>Fictional exercise</small></header>
<h1>${escape(headline)}</h1><p class="lead">${escape(summary)}</p>
${chart}
<nav aria-label="Report actions"><button id="toggle" class="primary">Collapse all</button>
<button onclick="document.querySelectorAll('details').forEach(d=>d.open=true);window.print()">Print report</button>
${Object.entries(files)
  .map(
    ([name, data]) =>
      '<a class="button" download="' +
      escape(name) +
      '" href="data:text/csv;charset=utf-8,' +
      encodeURIComponent(data) +
      '">Download ' +
      escape(name) +
      '</a>',
  )
  .join('')}</nav>
${items
  .map(
    ({ title, detail, action, evidence }, i) =>
      `<details open><summary>${i + 1}. ${escape(title)}</summary><p>${escape(detail)}</p>
    <p><strong>Next step</strong> · ${escape(action)}</p><small>Source · ${escape(evidence)}</small></details>`,
  )
  .join('')}
<footer>Check the evidence before acting. Nothing has been sent.</footer></main>
<script>
const toggle=document.getElementById('toggle'), entries=[...document.querySelectorAll('details')];
function sync(){toggle.textContent=entries.every(d=>d.open)?'Collapse all':'Expand all'}
toggle.onclick=()=>{const open=!entries.every(d=>d.open);entries.forEach(d=>d.open=open);sync()};
entries.forEach(d=>d.ontoggle=sync)
document.querySelectorAll('.team').forEach(button=>button.onclick=()=>{
  const row=entries[Number(button.dataset.team)]
  entries.forEach(entry=>entry.open=entry===row)
  row.scrollIntoView({block:'center'})
})
</script></body></html>`
  writeFileSync(new URL('index.html', import.meta.url), page)
}
