package com.dfhproductions.tronometro

import android.annotation.TargetApi
import android.content.ContentValues
import android.content.Intent
import android.graphics.Color
import android.os.Build
import android.os.Environment
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.MediaStore
import android.util.Base64
import android.webkit.JavascriptInterface

/** window.TronoApp: i metodi arrivano da un thread del WebView, mai da quello dell'interfaccia. */
class Ponte(private val a: MainActivity) {

    @JavascriptInterface
    fun share(testo: String?) {
        val t = testo?.trim()?.take(4000).orEmpty()
        if (t.isEmpty()) return
        a.runOnUiThread {
            val invio = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t)
            a.avvia(Intent.createChooser(invio, a.getString(R.string.invita)))
        }
    }

    /** Dalla 4.1. Se manca, e' l'app vecchia: niente scatto diretto. */
    @JavascriptInterface
    fun versione(): Int = BuildConfig.VERSION_CODE

    @JavascriptInterface
    fun fotoPersa(): String = a.fotoPersa()

    @JavascriptInterface
    fun vibrate(ms: Int) {
        if (ms <= 0) return
        val v = if (Build.VERSION.SDK_INT >= 31) a.getSystemService(VibratorManager::class.java)?.defaultVibrator
        else a.getSystemService(Vibrator::class.java)
        runCatching { v?.vibrate(VibrationEffect.createOneShot(ms.coerceAtMost(200).toLong(), VibrationEffect.DEFAULT_AMPLITUDE)) }
    }

    @JavascriptInterface
    fun theme(hex: String?, scuro: Boolean) {
        if (hex == null || !COLORE.matches(hex)) return
        val c = Color.parseColor(hex)
        a.runOnUiThread { a.tema(c, scuro) }
    }

    /** Dalla 2.0: colore in alto (scena del sito) diverso da quello in basso (pagina). */
    @JavascriptInterface
    fun barre(alto: String?, basso: String?, scuro: Boolean) {
        if (alto == null || basso == null || !COLORE.matches(alto) || !COLORE.matches(basso)) return
        val su = Color.parseColor(alto)
        val giu = Color.parseColor(basso)
        a.runOnUiThread { a.tema(giu, scuro, su) }
    }

    @JavascriptInterface
    fun save(nome: String?, mime: String?, base64: String?) {
        val tipo = mime?.substringBefore(';')?.trim()?.lowercase()
        val est = TIPI[tipo]
        val dati = if (base64 == null || base64.length > MAX_BASE64) null
        else runCatching { Base64.decode(base64, Base64.DEFAULT) }.getOrNull()?.takeIf { it.isNotEmpty() }
        if (tipo == null || est == null || dati == null) return a.avvisa(R.string.non_salvato)
        val file = nomePulito(nome, est)
        if (Build.VERSION.SDK_INT < 29) return a.runOnUiThread { a.salvaConScelta(file, tipo, dati) }
        if (inDownload(file, tipo, dati)) a.avvisa(R.string.salvato, file) else a.avvisa(R.string.non_salvato)
    }

    @TargetApi(29)
    private fun inDownload(file: String, tipo: String, dati: ByteArray): Boolean {
        val cr = a.contentResolver
        val valori = ContentValues().apply {
            put(MediaStore.MediaColumns.DISPLAY_NAME, file)
            put(MediaStore.MediaColumns.MIME_TYPE, tipo)
            put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
            put(MediaStore.MediaColumns.IS_PENDING, 1)
        }
        val uri = runCatching { cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, valori) }.getOrNull() ?: return false
        return runCatching {
            cr.openOutputStream(uri)!!.use { it.write(dati) }
            cr.update(uri, ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }, null, null)
        }.onFailure { runCatching { cr.delete(uri, null, null) } }.isSuccess
    }

    /** Niente cartelle o caratteri strani; l'estensione la decide il tipo, non la pagina. */
    private fun nomePulito(nome: String?, est: String): String {
        val pulito = nome.orEmpty().substringAfterLast('/').substringAfterLast('\\').substringBeforeLast('.')
            .replace(Regex("[^\\p{L}\\p{N} _-]"), "_").trim(' ', '_').take(60)
        return pulito.ifEmpty { "caccometro" } + "." + est
    }

    private companion object {
        const val MAX_BASE64 = 16 * 1024 * 1024 // circa 12 MB di file
        val COLORE = Regex("#[0-9a-fA-F]{6}")
        val TIPI = mapOf(
            "image/png" to "png", "image/jpeg" to "jpg", "image/webp" to "webp",
            "application/json" to "json", "text/csv" to "csv", "text/plain" to "txt",
        )
    }
}
