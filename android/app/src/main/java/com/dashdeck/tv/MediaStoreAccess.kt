package com.dashdeck.tv

import android.Manifest
import android.content.ContentResolver
import android.content.ContentUris
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.Uri
import android.os.Build
import android.os.ParcelFileDescriptor
import android.provider.MediaStore
import android.util.Size
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.FileInputStream
import java.io.FilterInputStream
import java.io.InputStream

/**
 * Poze, muzica si video din telefon (MediaStore) si servirea lor catre interfata, cu suport pentru derulare (Range).
 * Adresele sunt de forma https://appassets.androidplatform.net/media/<photos|music|videos>/<id>[?t=1 = miniatura].
 */
class MediaStoreAccess(private val ctx: Context) {

    companion object {
        val KINDS = listOf("photos", "music", "videos")
        fun permissions(): Array<String> =
            if (Build.VERSION.SDK_INT >= 33)
                arrayOf(Manifest.permission.READ_MEDIA_IMAGES, Manifest.permission.READ_MEDIA_VIDEO, Manifest.permission.READ_MEDIA_AUDIO)
            else arrayOf(Manifest.permission.READ_EXTERNAL_STORAGE)
    }

    private val cr: ContentResolver get() = ctx.contentResolver

    /** Avem acces la cel putin un fel de fisiere? */
    fun hasAccess(): Boolean = permissions().any { ctx.checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED }

    private fun baseUri(kind: String): Uri? = when (kind) {
        "photos" -> MediaStore.Images.Media.EXTERNAL_CONTENT_URI
        "music" -> MediaStore.Audio.Media.EXTERNAL_CONTENT_URI
        "videos" -> MediaStore.Video.Media.EXTERNAL_CONTENT_URI
        else -> null
    }

    /** [{id, name, sub}] pentru o categorie; gol daca nu avem voie. */
    fun list(kind: String): String {
        val out = JSONArray()
        val base = baseUri(kind) ?: return out.toString()
        if (!hasAccess()) return out.toString()
        val projection: Array<String>
        var selection: String? = null
        val order: String
        when (kind) {
            "music" -> {
                projection = arrayOf(MediaStore.Audio.Media._ID, MediaStore.Audio.Media.TITLE, MediaStore.Audio.Media.ARTIST, MediaStore.Audio.Media.DISPLAY_NAME)
                selection = MediaStore.Audio.Media.IS_MUSIC + " != 0"
                order = MediaStore.Audio.Media.TITLE + " COLLATE LOCALIZED ASC"
            }
            "videos" -> {
                projection = arrayOf(MediaStore.Video.Media._ID, MediaStore.Video.Media.DISPLAY_NAME, MediaStore.Video.Media.BUCKET_DISPLAY_NAME)
                order = MediaStore.Video.Media.DATE_ADDED + " DESC"
            }
            else -> {
                projection = arrayOf(MediaStore.Images.Media._ID, MediaStore.Images.Media.DISPLAY_NAME, MediaStore.Images.Media.BUCKET_DISPLAY_NAME)
                order = MediaStore.Images.Media.DATE_ADDED + " DESC"
            }
        }
        try {
            cr.query(base, projection, selection, null, order)?.use { c ->
                val idCol = c.getColumnIndexOrThrow(projection[0])
                while (c.moveToNext() && out.length() < 1500) {
                    val o = JSONObject()
                    o.put("id", c.getLong(idCol))
                    if (kind == "music") {
                        val title = c.getString(1)
                        val artist = c.getString(2)
                        val file = c.getString(3) ?: ""
                        o.put("name", if (!title.isNullOrBlank()) title else file.substringBeforeLast('.'))
                        o.put("sub", if (artist.isNullOrBlank() || artist == "<unknown>") "" else artist)
                    } else {
                        val file = c.getString(1) ?: ""
                        o.put("name", file.substringBeforeLast('.').replace('_', ' '))
                        o.put("sub", c.getString(2) ?: "")
                    }
                    out.put(o)
                }
            }
        } catch (e: Exception) { /* lista ramane cat s-a citit */ }
        return out.toString()
    }

    private class Limited(inp: InputStream, private var left: Long, private val onClose: () -> Unit) : FilterInputStream(inp) {
        override fun read(): Int {
            if (left <= 0) return -1
            val r = super.read(); if (r >= 0) left--; return r
        }
        override fun read(b: ByteArray, off: Int, len: Int): Int {
            if (left <= 0) return -1
            val r = super.read(b, off, Math.min(len.toLong(), left).toInt())
            if (r > 0) left -= r
            return r
        }
        override fun close() { try { super.close() } finally { onClose() } }
    }

    private fun notFound() = WebResourceResponse("text/plain", "utf-8", 404, "Not found", emptyMap(), ByteArrayInputStream(ByteArray(0)))

    /** Raspunsul pentru /media/<tip>/<id>. */
    fun serve(req: WebResourceRequest): WebResourceResponse {
        val seg = req.url.pathSegments
        if (seg.size != 3 || !hasAccess()) return notFound()
        val base = baseUri(seg[1]) ?: return notFound()
        val id = seg[2].toLongOrNull() ?: return notFound()
        val uri = ContentUris.withAppendedId(base, id)

        // miniatura (liste de poze): mult mai usoara decat poza intreaga
        if (req.url.getQueryParameter("t") != null && seg[1] == "photos" && Build.VERSION.SDK_INT >= 29) {
            try {
                val bmp = cr.loadThumbnail(uri, Size(360, 360), null)
                val bo = ByteArrayOutputStream()
                bmp.compress(Bitmap.CompressFormat.JPEG, 82, bo)
                return WebResourceResponse("image/jpeg", null, 200, "OK", mapOf("Cache-Control" to "max-age=3600"), ByteArrayInputStream(bo.toByteArray()))
            } catch (e: Exception) { /* cade pe poza intreaga */ }
        }

        val pfd: ParcelFileDescriptor = (try { cr.openFileDescriptor(uri, "r") } catch (e: Exception) { null }) ?: return notFound()
        val total = pfd.statSize
        val mime = cr.getType(uri) ?: "application/octet-stream"
        val fis = FileInputStream(pfd.fileDescriptor)

        var start = 0L
        var end = total - 1
        var partial = false
        val range = req.requestHeaders["Range"] ?: req.requestHeaders["range"]
        if (range != null && range.startsWith("bytes=") && total > 0) {
            val m = Regex("bytes=(\\d*)-(\\d*)").find(range)
            if (m != null) {
                val a = m.groupValues[1]; val b = m.groupValues[2]
                if (a.isEmpty() && b.isNotEmpty()) { start = Math.max(0, total - b.toLong()) }
                else if (a.isNotEmpty()) { start = a.toLong(); if (b.isNotEmpty()) end = Math.min(end, b.toLong()) }
                if (start in 0..end) partial = true else { start = 0; end = total - 1 }
            }
        }
        try { if (start > 0) fis.channel.position(start) } catch (e: Exception) { try { pfd.close() } catch (_: Exception) { }; return notFound() }
        val len = if (total > 0) end - start + 1 else 0
        val headers = HashMap<String, String>()
        headers["Accept-Ranges"] = "bytes"
        headers["Content-Length"] = len.toString()
        if (partial) headers["Content-Range"] = "bytes $start-$end/$total"
        val stream = Limited(fis, len) { try { pfd.close() } catch (_: Exception) { } }
        return WebResourceResponse(mime, null, if (partial) 206 else 200, if (partial) "Partial Content" else "OK", headers, stream)
    }
}
