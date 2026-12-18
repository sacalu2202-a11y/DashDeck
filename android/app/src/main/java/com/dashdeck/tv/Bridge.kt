package com.dashdeck.tv

import android.app.UiModeManager
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Canvas
import android.media.AudioManager
import android.view.KeyEvent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.BatteryManager
import android.provider.Settings
import android.util.Base64
import android.webkit.JavascriptInterface
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream

/** Ce stie sa faca partea nativa. Interfata (JS) o apeleaza prin obiectul `DashDeckNative`. */
class Bridge(private val ctx: Context) {

    private val iconCache = HashMap<String, String>()

    fun clearCache() { synchronized(iconCache) { iconCache.clear() } }

    /** Lista aplicatiilor care se pot porni, ca JSON: [{pkg, name, hint, icon}] */
    @JavascriptInterface
    fun apps(): String {
        val pm = ctx.packageManager
        val seen = HashMap<String, JSONObject>()
        val cats = listOf(Intent.CATEGORY_LEANBACK_LAUNCHER, Intent.CATEGORY_LAUNCHER)
        for (c in cats) {
            val q = Intent(Intent.ACTION_MAIN).addCategory(c)
            val list = try { pm.queryIntentActivities(q, 0) } catch (e: Exception) { emptyList() }
            for (ri in list) {
                val ai = ri.activityInfo?.applicationInfo ?: continue
                val pkg = ai.packageName
                if (pkg == ctx.packageName || seen.containsKey(pkg)) continue
                val o = JSONObject()
                o.put("pkg", pkg)
                o.put("name", ri.loadLabel(pm).toString())
                o.put("hint", hintOf(ai))
                o.put("icon", iconOf(pkg, ri.loadIcon(pm)))
                seen[pkg] = o
            }
        }
        val arr = JSONArray()
        seen.values.sortedBy { it.optString("name").lowercase() }.forEach { arr.put(it) }
        return arr.toString()
    }

    @Suppress("DEPRECATION")
    private fun hintOf(ai: ApplicationInfo): String {
        if (android.os.Build.VERSION.SDK_INT >= 26) {
            return when (ai.category) {
                ApplicationInfo.CATEGORY_GAME -> "games"
                ApplicationInfo.CATEGORY_AUDIO, ApplicationInfo.CATEGORY_VIDEO, ApplicationInfo.CATEGORY_IMAGE -> "media"
                else -> ""
            }
        }
        return if ((ai.flags and ApplicationInfo.FLAG_IS_GAME) != 0) "games" else ""
    }

    private fun iconOf(pkg: String, d: android.graphics.drawable.Drawable): String {
        synchronized(iconCache) { iconCache[pkg]?.let { return it } }
        val s = 128
        return try {
            val bmp = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888)
            val cv = Canvas(bmp)
            d.setBounds(0, 0, s, s)
            d.draw(cv)
            val out = ByteArrayOutputStream()
            bmp.compress(Bitmap.CompressFormat.PNG, 90, out)
            bmp.recycle()
            val url = "data:image/png;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
            synchronized(iconCache) { iconCache[pkg] = url }
            url
        } catch (e: Exception) { "" }
    }

    @JavascriptInterface
    fun launch(pkg: String): Boolean {
        val pm = ctx.packageManager
        val i: Intent = pm.getLeanbackLaunchIntentForPackage(pkg) ?: pm.getLaunchIntentForPackage(pkg) ?: return false
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        return try { ctx.startActivity(i); true } catch (e: Exception) { false }
    }

    /** Deschide browserul DashDeck (alta activitate, cu pagina web si bara). */
    @JavascriptInterface
    fun openBrowser(lang: String): Boolean = try {
        val i = Intent(ctx, BrowserActivity::class.java).putExtra("lang", if (lang == "en") "en" else "ro")
        ctx.startActivity(i); true
    } catch (e: Exception) { false }

    /** {"level":0.0-1.0,"charging":true/false,"has":true/false} */
    @JavascriptInterface
    fun battery(): String {
        val o = JSONObject()
        val i = ctx.registerReceiver(null, android.content.IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        if (i == null || !i.getBooleanExtra(BatteryManager.EXTRA_PRESENT, false)) {
            o.put("has", false); o.put("level", 1.0); o.put("charging", false)
            return o.toString()
        }
        val level = i.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
        val scale = i.getIntExtra(BatteryManager.EXTRA_SCALE, 100)
        val status = i.getIntExtra(BatteryManager.EXTRA_STATUS, -1)
        o.put("has", true)
        o.put("level", if (level >= 0 && scale > 0) level.toDouble() / scale else 1.0)
        o.put("charging", status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL)
        return o.toString()
    }

    /** {"type":"wifi"|"ethernet"|"cellular"|"none"} */
    @JavascriptInterface
    fun net(): String {
        val o = JSONObject()
        var type = "none"
        try {
            val cm = ctx.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
            val caps = cm.getNetworkCapabilities(cm.activeNetwork)
            if (caps != null) {
                type = when {
                    caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) -> "ethernet"
                    caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "wifi"
                    caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "cellular"
                    else -> "other"
                }
            }
        } catch (e: Exception) { /* ramane "none" */ }
        o.put("type", type)
        return o.toString()
    }

    @JavascriptInterface
    fun openSystem(kind: String) {
        val action = when (kind) {
            "wifi" -> Settings.ACTION_WIFI_SETTINGS
            "bluetooth" -> Settings.ACTION_BLUETOOTH_SETTINGS
            "home" -> Settings.ACTION_HOME_SETTINGS
            "app" -> Settings.ACTION_APPLICATION_DETAILS_SETTINGS
            else -> Settings.ACTION_SETTINGS
        }
        try {
            val i = Intent(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            if (kind == "app") i.data = android.net.Uri.parse("package:" + ctx.packageName)
            ctx.startActivity(i)
        } catch (e: Exception) {
            try { ctx.startActivity(Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (_: Exception) { }
        }
    }


    // ---------- poze, muzica, video ----------
    private val media = MediaStoreAccess(ctx)

    @JavascriptInterface
    fun hasMedia(): Boolean = media.hasAccess()

    /** Cere acces la fisiere. Intoarce false daca sistemul nu mai afiseaza fereastra (refuzat de mai multe ori): atunci deschidem setarile aplicatiei. */
    @JavascriptInterface
    fun requestMedia(): Boolean {
        val act = ctx as? android.app.Activity ?: return false
        if (media.hasAccess()) return true
        val prefs = ctx.getSharedPreferences("dashdeck", Context.MODE_PRIVATE)
        val asked = prefs.getBoolean("askedMedia", false)
        val perms = MediaStoreAccess.permissions()
        val canShow = perms.any { act.shouldShowRequestPermissionRationale(it) }
        if (asked && !canShow) { openSystem("app"); return false }
        prefs.edit().putBoolean("askedMedia", true).apply()
        act.runOnUiThread { act.requestPermissions(perms, 77) }
        return true
    }

    /** [{id, name, sub}] */
    @JavascriptInterface
    fun listMedia(kind: String): String = media.list(kind)

    fun serveMedia(req: android.webkit.WebResourceRequest) = media.serve(req)

    /** Volum si comenzi media: volup, voldown, mute, playpause, next, prev */
    @JavascriptInterface
    fun key(action: String): Boolean {
        val am = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        return try {
            when (action) {
                "volup" -> am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_RAISE, AudioManager.FLAG_SHOW_UI)
                "voldown" -> am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_LOWER, AudioManager.FLAG_SHOW_UI)
                "mute" -> am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_TOGGLE_MUTE, AudioManager.FLAG_SHOW_UI)
                "playpause" -> media(am, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE)
                "next" -> media(am, KeyEvent.KEYCODE_MEDIA_NEXT)
                "prev" -> media(am, KeyEvent.KEYCODE_MEDIA_PREVIOUS)
                else -> return false
            }
            true
        } catch (e: Exception) { false }
    }

    private fun media(am: AudioManager, code: Int) {
        am.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, code))
        am.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, code))
    }

    /** Emulatorul Android Studio nu are placa video reala: dezactivam efectele grele. */
    @JavascriptInterface
    fun isEmulator(): Boolean {
        val b = android.os.Build.FINGERPRINT + " " + android.os.Build.HARDWARE + " " + android.os.Build.MODEL
        return b.contains("generic", true) || b.contains("ranchu", true) || b.contains("goldfish", true) ||
            b.contains("emulator", true) || b.contains("sdk_gphone", true)
    }

    @JavascriptInterface
    fun isTv(): Boolean {
        val ui = ctx.getSystemService(Context.UI_MODE_SERVICE) as UiModeManager
        return ui.currentModeType == Configuration.UI_MODE_TYPE_TELEVISION ||
            ctx.packageManager.hasSystemFeature(PackageManager.FEATURE_LEANBACK)
    }

    @JavascriptInterface
    fun version(): String = try {
        ctx.packageManager.getPackageInfo(ctx.packageName, 0).versionName ?: ""
    } catch (e: Exception) { "" }

    @JavascriptInterface
    fun device(): String = android.os.Build.MANUFACTURER + " " + android.os.Build.MODEL + " · Android " + android.os.Build.VERSION.RELEASE
}
