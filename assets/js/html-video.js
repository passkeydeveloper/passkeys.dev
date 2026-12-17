// Behavior for the local video shortcode (layouts/_shortcodes/video.html).
// Hinode bundles every assets/js/*.js file into the core bundle, so this exits
// early on pages without matching videos.
//
// - data-autoplay-inview: play while at least half the video is on screen,
//   pause when it scrolls away. Skipped when the user prefers reduced motion.
// - .html-video-bare (controls="false"): click, Enter or Space toggles play/pause,
//   and the sibling .html-video-restart button jumps back to the start and plays.
//   A manual pause sticks: the video won't resume when scrolled back into view.

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

function syncPausedClass (video) {
  video.classList.toggle('html-video-paused', video.paused)
}

function initBare (video) {
  const toggle = () => {
    if (video.paused) {
      delete video.dataset.userPaused
      video.play().catch(() => {})
    } else {
      video.dataset.userPaused = 'true'
      video.pause()
    }
  }
  video.addEventListener('click', toggle)
  video.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      toggle()
    }
  })
  video.parentElement.querySelector('.html-video-restart')?.addEventListener('click', () => {
    delete video.dataset.userPaused
    video.currentTime = 0
    video.play().catch(() => {})
  })
  video.addEventListener('play', () => syncPausedClass(video))
  video.addEventListener('pause', () => syncPausedClass(video))
  syncPausedClass(video)
}

function initInView (videos) {
  if (reducedMotion.matches || !('IntersectionObserver' in window)) return
  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) {
        if (!target.dataset.userPaused) target.play().catch(() => {})
      } else if (!target.paused) {
        target.pause()
      }
    }
  }, { threshold: 0.5 })
  videos.forEach((video) => observer.observe(video))
}

document.querySelectorAll('video.html-video-bare').forEach(initBare)
initInView(document.querySelectorAll('video[data-autoplay-inview]'))
