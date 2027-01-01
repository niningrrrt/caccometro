package com.dfhproductions.tronometro

import android.graphics.Canvas
import android.graphics.ColorFilter
import android.graphics.Paint
import android.graphics.PixelFormat
import android.graphics.drawable.Drawable

/** Due colori: sotto la barra di stato quello della scena, nel resto quello della pagina. */
class Sfondo(private val alto: Int, private val basso: Int, private val altezza: () -> Int) : Drawable() {
    private val p = Paint()

    override fun draw(c: Canvas) {
        c.drawColor(basso)
        p.color = alto
        c.drawRect(0f, 0f, bounds.width().toFloat(), altezza().toFloat(), p)
    }

    override fun setAlpha(a: Int) = Unit
    override fun setColorFilter(f: ColorFilter?) = Unit

    @Deprecated("Deprecated in Java")
    override fun getOpacity() = PixelFormat.OPAQUE
}
