// Turns public GitHub activity into the two lists on the page.
// Imported by index.html for live data, and run by the sync workflow to bake the lists into the HTML.
const USER = 'CodeReb00t'
const HIDE = ['CodeReb00t', 'CodeReb00t.github.io', 'AWS_Educational_Video_Generator']
const MIN_DESCRIPTION = 40 // repos with a shorter description stay off the site

const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt()};`)
const firstSentence = s => s.split(/\s[—–-]\s|—|[.:](?=\s|$)/)[0].trim()
const prTitle = s => s.replace(/^\w+(\([^)]*\))?!?:\s*/, '').replace(/^./, c => c.toUpperCase())

export async function load(token) {
  const get = async path => {
    const res = await fetch('https://api.github.com/' + path, token ? { headers: { authorization: `Bearer ${token}` } } : {})
    if (!res.ok) throw new Error(`GitHub returned ${res.status} for ${path}`)
    return res.json()
  }
  const [repos, prs] = await Promise.all([
    get(`users/${USER}/repos?per_page=100&sort=pushed`),
    get(`search/issues?q=author:${USER}+type:pr+is:merged+is:public+-user:${USER}&per_page=50`)
  ])
  return {
    repos: repos
      .filter(r => !r.fork && !r.archived && !HIDE.includes(r.name) && (r.description || '').length >= MIN_DESCRIPTION)
      .map(r => ({ url: r.html_url, name: r.name, ball: r.name, kind: r.language || 'Project', text: firstSentence(r.description) })),
    prs: prs.items
      .map(p => ({ p, repo: p.repository_url.split('/').pop() }))
      .filter(({ repo }) => !HIDE.includes(repo))
      .map(({ p, repo }) => ({ url: p.html_url, name: `${repo} #${p.number}`, ball: `${repo} #${p.number}`, kind: 'Merged', text: prTitle(p.title) }))
  }
}

export const list = items => items.map(i =>
  `<li data-kind="${esc(i.kind)}" data-ball="${esc(i.ball)}"><a href="${esc(i.url)}">${esc(i.name)}</a><p>${esc(i.text)}</p><small>${esc(i.kind)}</small></li>`).join('\n')

if (typeof process !== 'undefined') {
  const { readFileSync, writeFileSync } = await import('node:fs')
  const data = await load(process.env.GITHUB_TOKEN)
  let html = readFileSync('index.html', 'utf8')
  for (const key of ['repos', 'prs'])
    html = html.replace(new RegExp(`(<ul id="${key}">)[^]*?(</ul>)`), (_, open, close) => `${open}\n${list(data[key])}\n${close}`)
  writeFileSync('index.html', html)
}
