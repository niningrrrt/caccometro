package com.dfhproductions.tronometro

import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.database.Cursor
import android.database.MatrixCursor
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.provider.OpenableColumns
import java.io.File
import java.io.FileNotFoundException

/**
 * Dove la fotocamera di sistema appoggia lo scatto: cartella privata, mai in galleria.
 * Non e' esportato: la fotocamera riceve il permesso solo per quel file e solo per quella volta.
 */
class Scatti : ContentProvider() {
    override fun onCreate() = true
    override fun getType(uri: Uri) = "image/jpeg"

    override fun openFile(uri: Uri, mode: String): ParcelFileDescriptor {
        val f = file(context!!, uri.lastPathSegment) ?: throw FileNotFoundException()
        return ParcelFileDescriptor.open(f, ParcelFileDescriptor.parseMode(mode))
    }

    override fun query(uri: Uri, colonne: Array<String>?, s: String?, a: Array<String>?, o: String?): Cursor {
        val f = file(context!!, uri.lastPathSegment)
        val c = colonne ?: arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE)
        return MatrixCursor(c, 1).apply {
            addRow(c.map { if (it == OpenableColumns.DISPLAY_NAME) f?.name else if (it == OpenableColumns.SIZE) f?.length() else null })
        }
    }

    override fun insert(uri: Uri, v: ContentValues?): Uri? = null
    override fun update(uri: Uri, v: ContentValues?, s: String?, a: Array<String>?) = 0
    override fun delete(uri: Uri, s: String?, a: Array<String>?) = 0

    companion object {
        private val NOME = Regex("foto-[0-9]{1,15}\\.jpg")
        private fun cartella(c: Context) = File(c.cacheDir, "scatti")

        /** Solo nomi fatti da noi: niente percorsi che escono dalla cartella. */
        fun file(c: Context, nome: String?): File? = nome?.takeIf(NOME::matches)?.let { File(cartella(c), it) }
        fun uri(c: Context, f: File): Uri = Uri.parse("content://${c.packageName}.scatti/${f.name}")

        fun nuovo(c: Context): File {
            pulisci(c)
            cartella(c).mkdirs()
            return File(cartella(c), "foto-${System.currentTimeMillis()}.jpg")
        }

        fun pulisci(c: Context) { cartella(c).listFiles()?.forEach { it.delete() } }
    }
}
