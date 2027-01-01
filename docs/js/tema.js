// Prima del primo disegno: chiaro o scuro e avviso se il programma non si carica.
(function () {
  var scuro = false; try { scuro = localStorage.aspetto === 'scuro'; } catch (e) {}
  document.documentElement.dataset.mode = scuro ? 'dark' : 'light';
  addEventListener('error', function (e) {
    if (!e.target || e.target.id !== 'avvio') return;
    var b = document.querySelector('.boot'), k = document.createElement('button'); if (!b) return;
    b.textContent = 'Non riesco a caricare il Caccometro. Controlla la rete.';
    k.className = 'btn'; k.textContent = 'Riprova'; k.onclick = function () { location.reload(); }; b.append(k);
  }, true);
})();
