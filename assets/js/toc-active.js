// Highlights the right-hand TOC entry for the section currently being read.
// Hinode bundles every assets/js/*.js file into the core bundle, so this exits
// early on pages without a TOC.
//
// The active section is the last heading that has scrolled past the fixed navbar.
// At the very bottom of the page the last heading wins, so short final sections
// still get highlighted. Collapsed ("Show N more") entries are not expanded.
// The "toc-active" class is safelisted in config/postcss.config.js.

// The page renders the TOC twice (mobile dropdown and sidebar), so each heading
// maps to every link that points at it.
const tocLinks = [...document.querySelectorAll('.toc a.toc-item[href*="#"]')]
  .filter((link) => new URL(link.href).pathname === window.location.pathname)

const byId = new Map()
for (const link of tocLinks) {
  const id = decodeURIComponent(new URL(link.href).hash.slice(1))
  if (!byId.has(id)) byId.set(id, [])
  byId.get(id).push(link)
}

const entries = [...byId]
  .map(([id, links]) => ({ links, heading: document.getElementById(id) }))
  .filter((entry) => entry.heading !== null)
  .sort((a, b) => (a.heading.compareDocumentPosition(b.heading) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))

if (entries.length > 0) {
  let current = null
  let scheduled = false

  const offset = () => {
    const navbar = document.querySelector('.fixed-top')
    return (navbar ? navbar.getBoundingClientRect().height : 0) + 16
  }

  const setActive = (entry) => {
    if (entry === current) return
    if (current) {
      for (const link of current.links) {
        link.classList.remove('toc-active')
        link.removeAttribute('aria-current')
      }
    }
    if (entry) {
      for (const link of entry.links) {
        link.classList.add('toc-active')
        link.setAttribute('aria-current', 'true')
      }
    }
    current = entry
  }

  const update = () => {
    scheduled = false
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
    if (atBottom) {
      setActive(entries[entries.length - 1])
      return
    }
    const limit = offset()
    let active = null
    for (const entry of entries) {
      if (entry.heading.getBoundingClientRect().top <= limit) active = entry
      else break
    }
    setActive(active)
  }

  const schedule = () => {
    if (!scheduled) {
      scheduled = true
      window.requestAnimationFrame(update)
    }
  }

  window.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('resize', schedule)
  update()
}
