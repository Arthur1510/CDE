/*
 * Modus shell smoke test — paste into DevTools console (or run via a browser automation JS tool)
 * on any route of an app built from templates/AppShell.tsx. Re-run at >=1280, 1024-1279, <1024,
 * and once on <1024 with the drawer open. Returns { pass, results }.
 * It also checks the page's rendered Modus components (no button or badge wiped to bare text, no
 * content outside a card body, 2.0 icons masked and 1.0 icons in the icon font) and basic accessibility (one h1, no skipped
 * heading levels, named buttons). Re-run after opening a dialog and after filtering to "no results".
 * Breakpoints must match shellLayout.ts.
 */
(() => {
  const PUSH_MIN = 1024
  const XL_MIN = 1280
  const CENTER_MIN = 768
  const RAIL_MIN = 64
  const RAIL_MAX = 256

  const results = []
  const check = (name, ok, detail = '') => results.push({ check: name, result: ok ? 'PASS' : 'FAIL', detail })

  const vw = window.innerWidth
  const shell = document.querySelector('.app-shell')
  const main = document.getElementById('main-content')
  const wrapper = document.querySelector('.side-rail-wrapper')
  const sideNav = document.querySelector('modus-wc-side-navigation')
  if (!shell || !main || !wrapper || !sideNav) {
    console.error('verify-shell: missing .app-shell, #main-content, .side-rail-wrapper, or modus-wc-side-navigation')
    return { pass: false, results: [] }
  }

  const push = vw >= PUSH_MIN
  const expanded = shell.classList.contains('side-nav-expanded')
  const marginLeft = parseFloat(getComputedStyle(main).marginLeft)
  const railWidth = wrapper.getBoundingClientRect().width

  // Mode
  check('mode matches breakpoint', sideNav.mode === (push ? 'push' : 'overlay'), `vw=${vw}, mode=${sideNav.mode}`)
  check('targetContent points at #main-content', sideNav.targetContent === '#main-content', String(sideNav.targetContent))

  // Inset + rail width
  if (push) {
    const want = expanded ? RAIL_MAX : RAIL_MIN
    check('push: main margin-left reserves rail', Math.abs(marginLeft - want) < 1, `margin=${marginLeft}px, want=${want}px`)
    check('push: rail wrapper width tracks state', Math.abs(railWidth - want) < 1, `wrapper=${railWidth}px, want=${want}px`)
    // Default-expanded on XL is only true right after load; run this script before toggling the rail.
    if (vw >= XL_MIN) check('XL (fresh load): rail expanded by default', expanded)
    else check('below XL (fresh load): rail collapsed by default', !expanded)
  } else {
    check('overlay: main is full-bleed', marginLeft === 0, `margin=${marginLeft}px`)
    if (expanded) {
      check('overlay open: wrapper is 256px', Math.abs(railWidth - RAIL_MAX) < 1, `wrapper=${railWidth}px`)
      check('overlay open: wrapper not inert', !wrapper.inert)
    } else {
      check('overlay closed: wrapper is 0 width', railWidth === 0, `wrapper=${railWidth}px`)
      check('overlay closed: wrapper is inert', wrapper.inert === true)
      check('overlay closed: focus not trapped in rail', !wrapper.contains(document.activeElement))
      check('overlay closed: no aria-hidden on wrapper', !wrapper.hasAttribute('aria-hidden'))
    }
  }

  // Scroll ownership
  const doc = document.scrollingElement || document.documentElement
  check('document does not scroll', doc.scrollHeight <= window.innerHeight + 1, `doc=${doc.scrollHeight}, vh=${window.innerHeight}`)
  check('main is the scroll container', getComputedStyle(main).overflowY === 'auto', getComputedStyle(main).overflowY)

  // Hit test: a point in main, right of the rail, must land inside main (catches invisible overlays).
  const mainRect = main.getBoundingClientRect()
  const x = Math.min(window.innerWidth - 8, Math.max(mainRect.left, push ? (expanded ? RAIL_MAX : RAIL_MIN) : 0) + 40)
  const y = mainRect.top + Math.min(120, mainRect.height / 2)
  const hit = document.elementFromPoint(x, y)
  if (!push && expanded) {
    check('hit test skipped (overlay drawer open by design)', true)
  } else {
    check('click on main reaches main (no invisible overlay)', !!hit && main.contains(hit), hit ? hit.tagName.toLowerCase() + (hit.className ? '.' + String(hit.className).split(' ')[0] : '') : 'null')
  }

  // Navbar
  const navbar = document.querySelector('modus-wc-navbar')
  if (navbar) {
    check('navbar main-menu flyout closed on push', !push || navbar.mainMenuOpen === false, `mainMenuOpen=${navbar.mainMenuOpen}`)
    const center = document.querySelector('.app-shell-navbar-center')
    if (center) {
      const visible = getComputedStyle(center).display !== 'none'
      check('navbar center slot visible only >= 768', visible === vw >= CENTER_MIN, `visible=${visible}`)
    }
  }

  // Menu structure + icons
  const items = [...sideNav.querySelectorAll('modus-wc-menu-item')]
  check('menu items wrapped in modus-wc-menu', items.length > 0 && items.every((i) => i.closest('modus-wc-menu')), `${items.length} items`)
  check('every menu item has a start-icon', items.every((i) => i.querySelector('[slot="start-icon"]')))

  // Rendered Modus components (whole page, including open dialogs). Run after the page is idle,
  // and again after opening each dialog or changing a filter: these catch React updates that wipe
  // or misplace Modus markup.
  const hosts = [...document.querySelectorAll('[class~="hydrated"]')].filter((el) => el.tagName.startsWith('MODUS-WC-'))
  const label = (el) => `${el.tagName.toLowerCase()} "${(el.textContent || '').trim().slice(0, 30)}"`
  const wiped = hosts.filter((el) => el.children.length === 0 && (el.textContent || '').trim())
  check('no Modus component reduced to bare text', wiped.length === 0, wiped.slice(0, 3).map(label).join(', '))
  const buttons = [...document.querySelectorAll('modus-wc-button.hydrated')]
  const noButton = buttons.filter((b) => !b.querySelector('button'))
  check('every modus-wc-button rendered its <button>', noButton.length === 0, noButton.slice(0, 3).map(label).join(', ') || `${buttons.length} buttons`)
  const badges = [...document.querySelectorAll('modus-wc-badge.hydrated')]
  const flatBadges = badges.filter((b) => !b.querySelector('.modus-wc-badge'))
  check('every modus-wc-badge rendered its styled span', flatBadges.length === 0, flatBadges.slice(0, 3).map(label).join(', ') || `${badges.length} badges`)
  const strayCards = [...document.querySelectorAll('modus-wc-card.hydrated')].filter(
    (c) => [...c.children].some((k) => !k.matches('article.modus-wc-card')),
  )
  check('no content rendered outside a card body', strayCards.length === 0, strayCards.length ? `${strayCards.length} card(s) with stray children` : '')
  // Icons: 2.0 icons are CSS masks (need modus-icons-regular.css); 1.0 icons are a ligature font that needs
  // the .modus-icons class rules (without them the icon's name shows as plain text).
  const glyphs = [...document.querySelectorAll('modus-wc-icon i')]
  const v2 = glyphs.filter((i) => /(^|\s)modus-icon-/.test(i.className))
  const v2Blank = v2.filter((i) => { const cs = getComputedStyle(i); return (cs.maskImage || cs.webkitMaskImage || 'none') === 'none' })
  check('every 2.0 icon has its mask (modus-icons-regular.css loaded)', v2Blank.length === 0, v2Blank.length ? `${v2Blank.length} blank: ${v2Blank.slice(0, 3).map((i) => i.className.split(' ')[0]).join(', ')}` : `${v2.length} icons`)
  const v1 = glyphs.filter((i) => /(^|\s)modus-icons(-outlined|-solid)?(\s|$)/.test(i.className))
  const v1Text = v1.filter((i) => !/modus-icons/.test(getComputedStyle(i).fontFamily))
  check('every 1.0 icon uses the icon font (no names shown as text)', v1Text.length === 0, v1Text.length ? `${v1Text.length} as text: ${v1Text.slice(0, 3).map((i) => i.textContent.trim()).join(', ')}` : `${v1.length} icons`)

  // Accessibility basics on the current view (dialogs closed).
  const visible = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length) && !el.closest('dialog:not([open])')
  const h1s = [...document.querySelectorAll('h1')].filter(visible)
  check('exactly one visible h1', h1s.length === 1, `${h1s.length} h1`)
  const levels = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(visible).map((h) => Number(h.tagName[1]))
  const skip = levels.findIndex((l, i) => i > 0 && l > levels[i - 1] + 1)
  check('no skipped heading levels', skip < 0, skip < 0 ? levels.join(',') : `h${levels[skip - 1]} → h${levels[skip]}`)
  const unnamed = [...document.querySelectorAll('button, [role="button"], a[href]')].filter(visible).filter(
    (b) => !(b.getAttribute('aria-label') || b.getAttribute('aria-labelledby') || b.getAttribute('title') || (b.textContent || '').trim()),
  )
  check('every visible button and link has a name', unnamed.length === 0, unnamed.slice(0, 3).map((b) => b.outerHTML.slice(0, 60)).join(' | '))

  const pass = results.every((r) => r.result === 'PASS')
  console.table(results)
  console[pass ? 'info' : 'error'](`verify-shell: ${pass ? 'ALL PASS' : 'FAILURES'} at ${vw}px (${push ? 'push' : 'overlay'}, ${expanded ? 'expanded' : 'collapsed'})`)
  return { pass, viewport: vw, results }
})()
