package com.dfhproductions.tronometro

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ClipData
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.SharedPreferences
import android.content.res.ColorStateList
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.net.Uri
import android.net.http.SslError
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.MediaStore
import android.util.Base64
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.webkit.RenderProcessGoneDetail
import android.webkit.SslErrorHandler
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import android.window.OnBackInvokedDispatcher
import java.io.File

class MainActivity : Activity() {
    private enum class Stato { CARICA, SITO, ERRORE }

    private val indirizzi = Indirizzi(BuildConfig.SITE)
    private val mano = Handler(Looper.getMainLooper())
    private lateinit var prefs: SharedPreferences
    private lateinit var radice: FrameLayout
    private lateinit var avvio: View
    private var web: WebView? = null
    private var errore: View? = null

    private var stato = Stato.CARICA
    private var meta = BuildConfig.SITE // ultima pagina chiesta, per Riprova
    private var pulisciStoria = false
    private var ultimoCrollo = 0L
    private var sfondo = 0
    private var alto = 0
    private var scuro = false

    private var scelta: ValueCallback<Array<Uri>>? = null
    private var daSalvare: Pair<String, ByteArray>? = null
    private var scatto: File? = null // dove la fotocamera sta scrivendo
    @Volatile private var persa: File? = null // foto fatta mentre Android aveva chiuso l'app

    override fun onCreate(s: Bundle?) {
        super.onCreate(s)
        prefs = getPreferences(MODE_PRIVATE)
        scatto = Scatti.file(this, s?.getString("scatto"))
        if (scatto == null) Scatti.pulisci(this)
        sfondo = prefs.getInt("sfondo", 0xFFF3F6FC.toInt())
        alto = prefs.getInt("alto", sfondo)
        scuro = prefs.getBoolean("scuro", false)

        radice = FrameLayout(this)
        avvio = ImageView(this).apply {
            setImageResource(R.drawable.ic_launcher_fg)
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        }
        radice.addView(avvio, FrameLayout.LayoutParams(dp(288), dp(288), Gravity.CENTER))
        setContentView(radice)
        bordi()
        if (Build.VERSION.SDK_INT >= 33) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT) { indietro() }
        }
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG || BuildConfig.PROVA)
        // Riaperta dai recenti: l'invito e' gia' stato usato.
        val vecchio = s != null || intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0
        carica(if (vecchio) BuildConfig.SITE else indirizzi.daLink(intent.data))
    }

    override fun onSaveInstanceState(s: Bundle) {
        super.onSaveInstanceState(s)
        s.putString("scatto", scatto?.name)
    }

    override fun onNewIntent(i: Intent) {
        super.onNewIntent(i)
        setIntent(i)
        if (i.action != Intent.ACTION_VIEW || i.data?.let(indirizzi::eDelSito) != true) return
        val url = indirizzi.daLink(i.data)
        // Pagina gia' aperta: cambiare solo il frammento non la ricarica.
        if (stato == Stato.SITO) { meta = url; web?.loadUrl(url) } else carica(url)
    }

    override fun onDestroy() {
        mano.removeCallbacksAndMessages(null)
        rispondi(null)
        togliWeb()
        super.onDestroy()
    }

    // --- Pagina

    private fun carica(url: String) {
        meta = url
        mostra(Stato.CARICA)
        val w = web ?: try { nuovoWeb() } catch (_: Exception) { return mostra(Stato.ERRORE) } // WebView di sistema assente o in aggiornamento
        w.loadUrl(url)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun nuovoWeb() = WebView(this).apply {
        settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            setGeolocationEnabled(false)
            setSupportZoom(false)
        }
        overScrollMode = View.OVER_SCROLL_NEVER
        setBackgroundColor(sfondo)
        visibility = View.INVISIBLE
        webViewClient = Cliente()
        webChromeClient = Foto()
        addJavascriptInterface(Ponte(this@MainActivity), "TronoApp")
        radice.addView(this, 0, FrameLayout.LayoutParams(-1, -1))
        web = this
    }

    private fun togliWeb() {
        web?.let { radice.removeView(it); it.destroy() }
        web = null
    }

    private fun mostra(s: Stato) {
        stato = s
        web?.visibility = if (s == Stato.SITO) View.VISIBLE else View.INVISIBLE
        avvio.visibility = if (s == Stato.CARICA) View.VISIBLE else View.GONE
        errore?.let(radice::removeView)
        errore = if (s == Stato.ERRORE) schermataErrore().also { radice.addView(it, FrameLayout.LayoutParams(-1, -1)) } else null
        if (s == Stato.ERRORE) pulisciStoria = true
        dipingi()
    }

    private inner class Cliente : WebViewClient() {
        override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
            if (indirizzi.eDelSito(r.url)) return false
            if (!r.isForMainFrame) return true
            if (r.isRedirect && stato == Stato.CARICA) { v.stopLoading(); mostra(Stato.ERRORE) } // es. pagina di accesso di un Wi-Fi pubblico
            else if (r.url.scheme.equals("https", true) && stato == Stato.SITO) {
                avvia(Intent(Intent.ACTION_VIEW, r.url).addCategory(Intent.CATEGORY_BROWSABLE))
            }
            return true
        }

        override fun onPageStarted(v: WebView, url: String, icona: Bitmap?) {
            // Ricarica chiesta dalla pagina stessa: se fallisce, Riprova deve tornare qui.
            if (stato == Stato.SITO && indirizzi.eDelSito(Uri.parse(url))) meta = url
        }

        override fun onPageCommitVisible(v: WebView, url: String) {
            if (stato != Stato.CARICA) return
            mostra(Stato.SITO)
            if (pulisciStoria) { pulisciStoria = false; v.clearHistory() }
        }

        override fun onReceivedError(v: WebView, r: WebResourceRequest, e: WebResourceError) {
            if (r.isForMainFrame) mostra(Stato.ERRORE)
        }

        override fun onReceivedHttpError(v: WebView, r: WebResourceRequest, e: WebResourceResponse) {
            if (r.isForMainFrame) mostra(Stato.ERRORE)
        }

        override fun onReceivedSslError(v: WebView, h: SslErrorHandler, e: SslError) {
            h.cancel()
            if (stato == Stato.CARICA) mostra(Stato.ERRORE)
        }

        override fun onRenderProcessGone(v: WebView, d: RenderProcessGoneDetail): Boolean {
            if (v !== web) return true
            rispondi(null)
            togliWeb()
            val ora = SystemClock.elapsedRealtime()
            val diNuovo = ultimoCrollo != 0L && ora - ultimoCrollo < 15_000
            ultimoCrollo = ora
            if (diNuovo) mostra(Stato.ERRORE) else carica(meta)
            return true
        }
    }

    // --- Foto e file

    private inner class Foto : WebChromeClient() {
        override fun onShowFileChooser(v: WebView, cb: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
            rispondi(null)
            scelta = cb
            if (p.isCaptureEnabled && fotografa()) return true
            val i = Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*")
            if (!avvia(i, FOTO)) rispondi(null)
            return true
        }
    }

    /** Usa l'app fotocamera del telefono: cosi' non serve nessun permesso. false = non c'e', si ripiega sulla galleria. */
    private fun fotografa(): Boolean {
        val f = Scatti.nuovo(this)
        val dove = Scatti.uri(this, f)
        scatto = f
        val i = Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, dove)
            .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
        i.clipData = ClipData.newRawUri("", dove)
        if (avvia(i, SCATTO)) return true
        scatto = null
        return false
    }

    /** La chiede la pagina quando riapre un racconto rimasto a meta'. Una volta sola, poi il file sparisce. */
    fun fotoPersa(): String {
        val f = persa ?: return ""
        persa = null
        return runCatching { if (f.length() in 1..MAX_FOTO) Base64.encodeToString(f.readBytes(), Base64.NO_WRAP) else "" }.getOrDefault("").also { f.delete() }
    }

    private fun rispondi(u: Uri?) {
        val cb = scelta ?: return
        scelta = null
        cb.onReceiveValue(u?.let { arrayOf(it) })
    }

    /** Android 8 e 9: senza permessi sui file, il posto lo sceglie l'utente. */
    fun salvaConScelta(nome: String, tipo: String, dati: ByteArray) {
        daSalvare = nome to dati
        val i = Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(tipo).putExtra(Intent.EXTRA_TITLE, nome)
        if (!avvia(i, SALVA)) daSalvare = null
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(codice: Int, esito: Int, dati: Intent?) {
        // Solo content://: un'app scorretta potrebbe indicare un file privato della nostra.
        val uri = dati?.data?.takeIf { esito == RESULT_OK && it.scheme == "content" }
        when (codice) {
            FOTO -> rispondi(uri)
            SCATTO -> {
                val f = scatto
                scatto = null
                if (esito != RESULT_OK || f == null || f.length() == 0L) { f?.delete(); rispondi(null) }
                else if (scelta != null) rispondi(Scatti.uri(this, f))
                else persa = f // la pagina di prima non c'e' piu': la riprende quella nuova
            }
            SALVA -> {
                val (nome, byte) = daSalvare ?: return
                daSalvare = null
                if (uri == null) return
                Thread {
                    val ok = runCatching { contentResolver.openOutputStream(uri, "w")!!.use { it.write(byte) } }.isSuccess
                    if (ok) avvisa(R.string.salvato_qui, nome) else avvisa(R.string.non_salvato)
                }.start()
            }
        }
    }

    @Suppress("DEPRECATION")
    fun avvia(i: Intent, codice: Int = -1): Boolean = try {
        startActivityForResult(i, codice)
        true
    } catch (_: ActivityNotFoundException) {
        avvisa(R.string.niente_app); false
    } catch (_: SecurityException) {
        avvisa(R.string.niente_app); false
    }

    fun avvisa(testo: Int, vararg x: Any) = runOnUiThread {
        if (!isDestroyed) Toast.makeText(this, getString(testo, *x), Toast.LENGTH_LONG).show()
    }

    // --- Tasto indietro

    private fun indietro() {
        val w = web
        if (w == null || stato != Stato.SITO) { moveTaskToBack(true); return }
        var deciso = false
        fun decidi(gestito: Boolean) {
            if (deciso) return
            deciso = true
            if (gestito || isDestroyed) return
            if (w === web && w.canGoBack()) w.goBack() else moveTaskToBack(true)
        }
        w.evaluateJavascript("(function(){try{return !!(window.tronoBack&&window.tronoBack())}catch(e){return false}})()") { decidi(it == "true") }
        mano.postDelayed({ decidi(false) }, 1500) // pagina bloccata: il tasto deve funzionare lo stesso
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() = indietro() // Android 8-12

    // --- Aspetto

    fun tema(colore: Int, buio: Boolean, su: Int = colore) {
        if (isDestroyed) return
        sfondo = colore
        alto = su
        scuro = buio
        prefs.edit().putInt("sfondo", colore).putInt("alto", su).putBoolean("scuro", buio).apply()
        web?.setBackgroundColor(colore)
        dipingi()
    }

    private fun bordi() {
        if (Build.VERSION.SDK_INT < 30) return // qui il sistema tiene gia' il contenuto fuori da barre e tastiera
        window.setDecorFitsSystemWindows(false)
        window.isNavigationBarContrastEnforced = false
        radice.setOnApplyWindowInsetsListener { v, ins ->
            val b = ins.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.ime())
            v.setPadding(b.left, b.top, b.right, b.bottom)
            dipingi()
            WindowInsets.CONSUMED
        }
    }

    @Suppress("DEPRECATION")
    private fun dipingi() {
        val carica = stato == Stato.CARICA
        val colore = if (carica) getColor(R.color.porcellana) else sfondo
        val cima = if (stato == Stato.SITO) alto else colore // errore e avvio: un colore solo
        val chiare = !carica && !scuro // icone scure su fondo chiaro
        radice.background = if (cima == colore) ColorDrawable(colore) else Sfondo(cima, colore) { radice.paddingTop }
        window.statusBarColor = if (Build.VERSION.SDK_INT >= 30) Color.TRANSPARENT else cima
        window.navigationBarColor = if (Build.VERSION.SDK_INT >= 30) Color.TRANSPARENT else colore
        val su = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
        val giu = View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        val luci = if (cima == colore) su or giu else giu // la scena e' sempre scura: icone bianche in alto
        val d = window.decorView
        d.systemUiVisibility = if (chiare) (d.systemUiVisibility and (su or giu).inv()) or luci else d.systemUiVisibility and (su or giu).inv()
    }

    private fun schermataErrore(): View {
        val inchiostro = if (scuro) 0xFFF1F4FA.toInt() else 0xFF1B2230.toInt()
        fun testo(id: Int, sp: Float, alfa: Float) = TextView(this).apply {
            setText(id)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, sp)
            setTextColor(inchiostro)
            alpha = alfa
            gravity = Gravity.CENTER
        }
        val bottone = Button(this).apply {
            setText(R.string.riprova)
            isAllCaps = false
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
            setTextColor(Color.WHITE)
            typeface = Typeface.DEFAULT_BOLD
            stateListAnimator = null
            background = RippleDrawable(
                ColorStateList.valueOf(0x40FFFFFF),
                GradientDrawable().apply { setColor(getColor(R.color.porcellana)); cornerRadius = dp(16).toFloat() }, null,
            )
            setOnClickListener { carica(meta) }
        }
        val colonna = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(28), dp(24), dp(28), dp(24))
            val largo = ViewGroup.LayoutParams.WRAP_CONTENT
            addView(ImageView(context).apply { setImageResource(R.drawable.trono_triste) }, LinearLayout.LayoutParams(dp(150), dp(150)))
            addView(testo(R.string.errore_titolo, 23f, 1f).apply { typeface = Typeface.DEFAULT_BOLD }, LinearLayout.LayoutParams(largo, largo).apply { topMargin = dp(18) })
            addView(testo(R.string.errore_testo, 16f, .8f), LinearLayout.LayoutParams(largo, largo).apply { topMargin = dp(8) })
            addView(bottone, LinearLayout.LayoutParams(dp(220), dp(52)).apply { topMargin = dp(26) })
        }
        return ScrollView(this).apply { isFillViewport = true; addView(colonna) }
    }

    private fun dp(x: Int) = (x * resources.displayMetrics.density + .5f).toInt()

    private companion object {
        const val FOTO = 1
        const val SALVA = 2
        const val SCATTO = 3
        const val MAX_FOTO = 24L * 1024 * 1024
    }
}
