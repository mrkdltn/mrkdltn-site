// The place's name travels in the sticky section bar once the page's own heading has scrolled away (29 Nov 2026).
// The bar names its source heading in data-carry; the heading may carry data-carry-place and data-carry-fig for the short line beside the name.
(() => {
  const bar = document.querySelector('[data-carry]'); if (!bar) return;
  const src = document.querySelector(bar.dataset.carry), row = bar.querySelector('.in') || bar; if (!src) return;
  const tag = document.createElement('button'); tag.type = 'button'; tag.className = 'carry'; tag.tabIndex = -1; tag.setAttribute('aria-hidden', 'true');
  tag.innerHTML = '<i></i><span class="carry-t"><b></b><small><span class="carry-p"></span><span class="carry-f"></span></small></span>';
  row.insertBefore(tag, row.firstChild);
  const q = (s) => tag.querySelector(s), named = () => { const t = src.dataset.carryName || src.textContent.trim(); return !!t && t !== '—' && t !== '–'; };
  const fill = () => { const n = src.dataset.carryName || src.textContent.trim(), p = src.dataset.carryPlace || '', f = src.dataset.carryFig || '';
    q('b').textContent = n; q('.carry-p').textContent = p; q('.carry-f').textContent = f; q('small').hidden = !(p || f); tag.title = n;
    tag.classList.toggle('has-f', !!f); };
  fill(); new MutationObserver(() => { fill(); soon(); }).observe(src, {childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['data-carry-place', 'data-carry-fig']});
  const show = (on) => { if (on === bar.classList.contains('carrying')) return; bar.classList.toggle('carrying', on); };
  tag.addEventListener('click', () => window.scrollTo({top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'}));
  // follows scrolling directly (an IntersectionObserver missed instant jumps down the page on the preview)
  const soon = () => show(src.getBoundingClientRect().bottom < bar.offsetHeight && named());
  addEventListener('scroll', soon, {passive: true}); addEventListener('resize', soon); soon();
})();
