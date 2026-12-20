// This week's report cards: the "Copy text" button for the LinkedIn block. The text stays selectable without it.
(function () {
  var btn = document.getElementById('wk-copy-btn'), box = document.getElementById('wk-copy'),
      st = document.getElementById('wk-copy-status');
  if (!btn || !box) return;
  function done(ok) { if (st) st.textContent = ok ? 'Copied.' : 'Select the text and copy it.'; }
  btn.addEventListener('click', function () {
    var text = box.value;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { box.select(); done(false); });
    } else {
      box.focus(); box.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      done(ok);
    }
  });
})();
// Sign up for the Monday email. Until a sender is chosen the form keeps nothing and says so (data-endpoint empty).
(function () {
  var f = document.getElementById('wk-form'), st = document.getElementById('wk-form-status'), box = document.getElementById('wk-email');
  if (!f || !st || !box) return;
  f.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var v = box.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { st.textContent = 'Please enter an email address, such as name@example.org.'; box.focus(); return; }
    st.textContent = 'Thank you. Sign-up is not open yet, so your address has not been kept or sent anywhere.';
  });
})();
