if (window.location.hostname === 'passkeys.dev') {
  window.plausible = window.plausible || function () {
    (window.plausible.q = window.plausible.q || []).push(arguments)
  }
  window.plausible.init = window.plausible.init || function (options) {
    window.plausible.o = options || {}
  }
  window.plausible.init({ endpoint: '/bits/send' })

  const script = document.createElement('script')
  script.async = true
  script.src = '/bits/main.js'
  document.head.appendChild(script)
}
