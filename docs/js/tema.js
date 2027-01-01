// Prima del primo disegno: colori scelti (stessi valori di applyTheme in ui.js) e avviso se il programma non si carica.
(function () {
  var t = {}; try { t = JSON.parse(localStorage.tema || '{}') || {}; } catch (e) {}
  var r = document.documentElement, m = t.mode || 'auto';
  r.dataset.mode = m === 'dark' || (m === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  if (isFinite(t.h)) r.style.setProperty('--h', Number(t.h)); if (isFinite(t.c)) r.style.setProperty('--c', Number(t.c));
  addEventListener('error', function (e) {
    if (!e.target || e.target.id !== 'avvio') return;
    var b = document.querySelector('.ap-boot'), k = document.createElement('button'); if (!b) return;
    b.textContent = 'Non riesco a caricare il Tronometro. Controlla la rete.';
    k.className = 'btn'; k.textContent = 'Riprova'; k.onclick = function () { location.reload(); }; b.append(k);
  }, true);
})();
