package com.dfhproductions.tronometro

import android.net.Uri

/** Cosa fa parte del sito e cosa no. */
class Indirizzi(private val sito: String) {
    private val base: Uri = Uri.parse(sito)
    private val cartella = base.encodedPath.orEmpty().substringBeforeLast('/') + "/"

    fun eDelSito(u: Uri): Boolean {
        val via = u.encodedPath ?: return false
        return u.isHierarchical && u.scheme.equals(base.scheme, true) && u.userInfo == null &&
            u.host.equals(base.host, true) && porta(u) == porta(base) &&
            via.startsWith(cartella) && !TRUCCHI.containsMatchIn(via)
    }

    /** Link d'invito aperto dall'app: si tiene solo il frammento, la pagina e' sempre la nostra. */
    fun daLink(u: Uri?): String {
        val pezzo = u?.takeIf(::eDelSito)?.encodedFragment ?: return sito
        return if (FRAMMENTO.matches(pezzo)) "${sito.substringBefore('#')}#$pezzo" else sito
    }

    private fun porta(u: Uri) = if (u.port != -1) u.port else if (u.scheme.equals("https", true)) 443 else 80

    private companion object {
        val TRUCCHI = Regex("""\\|%2e|%2f|%5c|(^|/)\.\.?(/|$)""", RegexOption.IGNORE_CASE)
        val FRAMMENTO = Regex("[A-Za-z0-9/_-]{1,80}")
    }
}
