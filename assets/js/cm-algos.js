// Search, filter and sort for the credential manager algorithm support table
// (layouts/_shortcodes/cm-algos.html). Hinode bundles every
// assets/js/*.js file into the core bundle, so this exits early on other pages.

// Import Bootstrap directly (as Hinode's tooltip.js does) to reach tooltip instances
import bootstrap from './modules/bootstrap/bootstrap.bundle.js'

function initAlgorithmTable (root) {
  const table = root.querySelector('[data-cma-table]')
  const tbody = table.tBodies[0]
  const rows = [...tbody.querySelectorAll('[data-cma-row]')]
  const emptyRow = tbody.querySelector('[data-cma-empty]')
  const search = root.querySelector('[data-cma-search]')
  const arch = root.querySelector('[data-cma-arch]')
  const alg = root.querySelector('[data-cma-alg]')
  const status = root.querySelector('[data-cma-status]')
  const count = root.querySelector('[data-cma-count]')
  const sortButtons = [...table.querySelectorAll('[data-cma-sort]')]

  let sortState = { type: 'name', key: null, dir: 1 }

  const cell = (row, key) => row.querySelector(`[data-cma-col="${CSS.escape(key)}"]`)
  const byName = (a, b) => a.dataset.name.localeCompare(b.dataset.name)

  function compare (a, b) {
    let result = 0
    if (sortState.type === 'arch') {
      result = a.dataset.archLabel.localeCompare(b.dataset.archLabel)
    } else if (sortState.type === 'alg') {
      result = Number(cell(a, sortState.key).dataset.rank) - Number(cell(b, sortState.key).dataset.rank)
    }
    // Ties (and the name column) fall back to name, always A→Z unless sorting by name
    if (result === 0) {
      return sortState.type === 'name' ? byName(a, b) * sortState.dir : byName(a, b)
    }
    return result * sortState.dir
  }

  // Zebra stripes on visible rows only (CSS :nth-child would count filtered-out rows)
  function restripe () {
    let n = 0
    rows.forEach(row => {
      if (row.classList.contains('cma-hidden')) return
      row.classList.toggle('cma-stripe', n++ % 2 === 1)
    })
  }

  function applySort () {
    rows.sort(compare).forEach(row => tbody.insertBefore(row, emptyRow))
    restripe()
    sortButtons.forEach(btn => {
      const active = btn.dataset.cmaSort === sortState.type &&
        (sortState.type !== 'alg' || btn.dataset.cmaKey === sortState.key)
      btn.classList.toggle('cma-sort-asc', active && sortState.dir === 1)
      btn.classList.toggle('cma-sort-desc', active && sortState.dir === -1)
      const th = btn.closest('th')
      if (active) {
        th.setAttribute('aria-sort', sortState.dir === 1 ? 'ascending' : 'descending')
      } else {
        th.removeAttribute('aria-sort')
      }
    })
  }

  function applyFilters () {
    const term = search.value.trim().toLowerCase()
    const archValue = arch.value
    const algValue = alg.value
    const statusValue = status.value
    let visible = 0

    rows.forEach(row => {
      let show = true
      if (term && !row.dataset.name.includes(term)) show = false
      if (show && archValue && !row.dataset.arch.split(' ').includes(archValue)) show = false
      if (show && statusValue) {
        const cells = algValue
          ? [cell(row, algValue)]
          : [...row.querySelectorAll('[data-status]')]
        show = cells.some(c => c.dataset.status === statusValue)
      }
      row.classList.toggle('cma-hidden', !show)
      if (show) visible++
    })

    // Highlight the selected algorithm column
    table.querySelectorAll('[data-cma-col]').forEach(el => {
      el.classList.toggle('cma-col-active', el.dataset.cmaCol === algValue)
    })

    restripe()
    emptyRow.classList.toggle('cma-hidden', visible > 0)
    count.textContent = visible === rows.length
      ? `${rows.length} credential managers`
      : `Showing ${visible} of ${rows.length} credential managers`
  }

  sortButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const type = btn.dataset.cmaSort
      const key = btn.dataset.cmaKey || null
      if (sortState.type === type && sortState.key === key) {
        sortState.dir *= -1
      } else {
        // Algorithm columns start with the best support first
        sortState = { type, key, dir: type === 'alg' ? -1 : 1 }
      }
      applySort()
    })
  })

  search.addEventListener('input', applyFilters)
  ;[arch, alg, status].forEach(el => el.addEventListener('change', applyFilters))
  root.querySelector('[data-cma-reset]').addEventListener('click', () => {
    search.value = ''
    arch.value = ''
    alg.value = ''
    status.value = ''
    sortState = { type: 'name', key: null, dir: 1 }
    applySort()
    applyFilters()
  })

  initAaguidModal(root)
  applySort()
  applyFilters()
  root.classList.add('cma-ready')
}

// One shared dialog; the clicked AAGUID button supplies the value
function initAaguidModal (root) {
  const modal = root.querySelector('#cma-aaguid-modal')
  if (!modal) return
  const value = modal.querySelector('[data-cma-aaguid-value]')
  const label = modal.querySelector('[data-cma-aaguid-label]')
  const copy = modal.querySelector('[data-cma-aaguid-copy]')

  modal.addEventListener('show.bs.modal', event => {
    const trigger = event.relatedTarget
    value.textContent = trigger.dataset.cmaAaguid
    label.textContent = trigger.dataset.cmaAaguidLabel
    copy.textContent = 'Copy'
    // Don't leave the hover tooltip floating over the dialog
    const tip = trigger.closest('[data-cma-aaguid-tip]')
    if (tip) bootstrap.Tooltip.getInstance(tip)?.hide()
  })

  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(value.textContent)
      copy.textContent = 'Copied'
    } catch {
      // Clipboard unavailable: select the text so it can be copied manually
      window.getSelection().selectAllChildren(value)
    }
  })
}

document.querySelectorAll('[data-cma]').forEach(initAlgorithmTable)
