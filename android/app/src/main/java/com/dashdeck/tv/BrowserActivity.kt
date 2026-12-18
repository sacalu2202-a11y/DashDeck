package com.dashdeck.tv

import android.annotation.SuppressLint
import android.app.Activity
import android.graphics.Bitmap
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.view.InputDevice
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputConnection
import android.view.inputmethod.InputMethodManager
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject

/**
 * Browserul DashDeck: o pagina web (WebView) cu bara DashDeck deasupra (al doilea WebView, transparent).
 * Controlerul e citit aici, nativ, ca focusul sa ramana pe pagina; bara primeste starea lui prin [Hub.pad].
 * Cursorul, tastatura de pe ecran si butoanele sunt desenate de bara (aceleasi fisiere ca pe Windows).
 */
class BrowserActivity : Activity() {

    companion object {
        const val ORIGIN = "https://appassets.androidplatform.net"
        const val HOME = "$ORIGIN/assets/ui/browser/home.html"
        const val CHROME = "$ORIGIN/assets/ui/browser/browser.html"
        private const val BAR_DP = 64
        private const val KB_DP = 380
        private const val SEARCH = "https://duckduckgo.com/?q="
    }

    /** Pagina web: cand folosim controlerul nu vrem tastatura Android peste tastatura DashDeck. */
    private inner class PageView(ctx: Activity) : WebView(ctx) {
        override fun onCreateInputConnection(outAttrs: EditorInfo): InputConnection? =
            if (padMode) null else super.onCreateInputConnection(outAttrs)
    }

    private lateinit var root: FrameLayout
    private lateinit var page: PageView
    private lateinit var chrome: WebView
    private var density = 1f
    private var lang = "ro"

    private var fsView: View? = null
    private var fsCb: WebChromeClient.CustomViewCallback? = null
    private var kbOpen = false
    @Volatile private var padMode = false
    private var loading = false

    // starea controlerului (citita de bara)
    @Volatile private var lx = 0f
    @Volatile private var ly = 0f
    @Volatile private var rx = 0f
    @Volatile private var ry = 0f
    @Volatile private var keyMask = 0
    @Volatile private var hatMask = 0
    @Volatile private var trigMask = 0
    @Volatile private var padSeen = false

    // cursor controlat din bara
    private var mouseDown = false
    private var mouseDownTime = 0L
    private var touchTarget: View? = null

    private val barPx get() = (BAR_DP * density).toInt()

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        density = resources.displayMetrics.density
        lang = intent.getStringExtra("lang") ?: "ro"
        window.setBackgroundDrawable(android.graphics.drawable.ColorDrawable(Color.BLACK))
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN)

        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        // ---------- pagina web ----------
        page = PageView(this)
        page.setBackgroundColor(Color.BLACK)
        page.overScrollMode = View.OVER_SCROLL_NEVER
        page.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = false
            setSupportMultipleWindows(false)
            setGeolocationEnabled(false)
            builtInZoomControls = false
            setSupportZoom(false)
            useWideViewPort = true
            loadWithOverviewMode = true
        }
        CookieManager.getInstance().apply {
            setAcceptCookie(true)
            setAcceptThirdPartyCookies(page, true)
        }
        page.setDownloadListener { _, _, _, _, _ -> /* descarcarile nu sunt permise */ }
        page.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val u = request.url
                // Din assets se serveste doar pagina de start; restul adreselor merg pe retea.
                if (u.host == "appassets.androidplatform.net") {
                    val p = u.path ?: ""
                    return if (p == "/assets/ui/browser/home.html" || p == "/assets/ui/browser/home.js")
                        loader.shouldInterceptRequest(u)
                    else WebResourceResponse("text/plain", "utf-8", 404, "Not found", emptyMap(), java.io.ByteArrayInputStream(ByteArray(0)))
                }
                return null
            }
            // Doar pagini web; schemele de aplicatii (intent:, market:, ...) sunt blocate.
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
                !allowed(request.url)
            override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) { loading = true; pushState() }
            override fun onPageFinished(view: WebView, url: String?) { loading = false; pushState() }
            override fun doUpdateVisitedHistory(view: WebView, url: String?, isReload: Boolean) { pushState() }
        }
        page.webChromeClient = object : WebChromeClient() {
            override fun onReceivedTitle(view: WebView, title: String?) { pushState() }
            override fun onPermissionRequest(request: PermissionRequest) { request.deny() }
            override fun onShowCustomView(view: View, callback: CustomViewCallback) {
                if (fsView != null) { callback.onCustomViewHidden(); return }
                fsView = view; fsCb = callback
                page.visibility = View.INVISIBLE
                root.addView(view, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
                chrome.bringToFront()
                pushState()
            }
            override fun onHideCustomView() {
                fsView?.let { root.removeView(it) }
                fsView = null; fsCb = null
                page.visibility = View.VISIBLE
                pushState()
            }
        }

        // ---------- bara DashDeck (transparenta, deasupra) ----------
        chrome = WebView(this)
        chrome.setBackgroundColor(Color.TRANSPARENT)
        chrome.isFocusable = false
        chrome.isFocusableInTouchMode = false
        chrome.overScrollMode = View.OVER_SCROLL_NEVER
        chrome.settings.apply {
            javaScriptEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            setSupportZoom(false)
        }
        chrome.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                loader.shouldInterceptRequest(request.url)
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean = true
        }
        chrome.addJavascriptInterface(Hub(), "DashDeckBrowser")

        root = FrameLayout(this)
        root.setBackgroundColor(Color.BLACK)
        root.addView(page, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT).apply { topMargin = barPx })
        root.addView(chrome, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        setContentView(root)

        chrome.loadUrl(CHROME)
        val start = intent.getStringExtra("url")
        page.loadUrl(if (start != null && allowed(Uri.parse(start))) start else home())
        page.requestFocus()
    }

    private fun home() = "$HOME?lang=$lang"

    private fun allowed(u: Uri): Boolean {
        val s = u.scheme ?: return false
        if (s == "http" || s == "https") return true
        return false
    }

    /** Ce a scris omul -> adresa de deschis, sau cautare pe web (aceleasi reguli ca pe Windows). */
    private fun normalize(text: String): String {
        val t = text.trim()
        if (t.isEmpty()) return ""
        if (Regex("^https?://\\S+$", RegexOption.IGNORE_CASE).matches(t)) return t
        if (Regex("^(localhost|\\d{1,3}(\\.\\d{1,3}){3})(:\\d{1,5})?([/?#]\\S*)?$", RegexOption.IGNORE_CASE).matches(t)) return "http://$t"
        if (Regex("^[a-z0-9-]+(\\.[a-z0-9-]+)*\\.[a-z]{2,}(:\\d{1,5})?([/?#]\\S*)?$", RegexOption.IGNORE_CASE).matches(t)) return "https://$t"
        return SEARCH + Uri.encode(t)
    }

    // ================= stare spre bara =================

    private fun pushState() {
        runOnUiThread {
            if (!::chrome.isInitialized) return@runOnUiThread
            val cur = page.url ?: ""
            val o = JSONObject()
            o.put("url", if (cur.startsWith(HOME)) "" else cur)
            o.put("title", page.title ?: "")
            o.put("canBack", page.canGoBack())
            o.put("canFwd", page.canGoForward())
            o.put("loading", loading)
            o.put("fs", fsView != null)
            o.put("lang", lang)
            chrome.evaluateJavascript("window.__xbState&&window.__xbState(" + o.toString() + ")", null)
        }
    }

    /** Ce poate apela bara (JS) din partea nativa. */
    private inner class Hub {
        @JavascriptInterface fun ready() { pushState() }

        @JavascriptInterface fun pad(): String {
            if (!padSeen) return ""
            val m = keyMask or hatMask or trigMask
            return "$lx,$ly,$rx,$ry,$m"
        }

        @JavascriptInterface fun nav(action: String, value: String) {
            runOnUiThread {
                when (action) {
                    "back" -> if (fsView != null) fsCb?.onCustomViewHidden() else if (page.canGoBack()) page.goBack()
                    "forward" -> if (page.canGoForward()) page.goForward()
                    "reload" -> page.reload()
                    "stop" -> page.stopLoading()
                    "home" -> page.loadUrl(home())
                    "close" -> finish()
                    "go" -> { val u = normalize(value); if (u.isNotEmpty()) page.loadUrl(u) }
                    "zoom" -> value.toFloatOrNull()?.let { page.settings.textZoom = (it * 100).toInt().coerceIn(50, 250) }
                    "kb" -> kbOpen = value == "1"
                }
            }
        }

        @JavascriptInterface fun input(json: String) {
            val o = try { JSONObject(json) } catch (e: Exception) { return }
            runOnUiThread { injectPointer(o.optString("type"), o.optDouble("x", 0.0).toFloat(), o.optDouble("y", 0.0).toFloat(), o.optDouble("dy", 0.0).toFloat(), o.optDouble("dx", 0.0).toFloat()) }
        }

        @JavascriptInterface fun key(name: String) {
            val code = when (name) {
                "Enter" -> KeyEvent.KEYCODE_ENTER
                "Backspace" -> KeyEvent.KEYCODE_DEL
                "Delete" -> KeyEvent.KEYCODE_FORWARD_DEL
                "Tab" -> KeyEvent.KEYCODE_TAB
                "Escape" -> KeyEvent.KEYCODE_ESCAPE
                "ArrowUp" -> KeyEvent.KEYCODE_DPAD_UP
                "ArrowDown" -> KeyEvent.KEYCODE_DPAD_DOWN
                "ArrowLeft" -> KeyEvent.KEYCODE_DPAD_LEFT
                "ArrowRight" -> KeyEvent.KEYCODE_DPAD_RIGHT
                "PageUp" -> KeyEvent.KEYCODE_PAGE_UP
                "PageDown" -> KeyEvent.KEYCODE_PAGE_DOWN
                "Home" -> KeyEvent.KEYCODE_MOVE_HOME
                "End" -> KeyEvent.KEYCODE_MOVE_END
                else -> return
            }
            runOnUiThread {
                val t = target()
                t.dispatchKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, code))
                t.dispatchKeyEvent(KeyEvent(KeyEvent.ACTION_UP, code))
            }
        }

        @JavascriptInterface fun text(t: String) {
            // scrie in elementul activ din pagina
            val js = "(function(t){var e=document.activeElement;if(e&&e.tagName==='IFRAME'){try{e=e.contentDocument.activeElement}catch(x){}}" +
                "if(!document.execCommand('insertText',false,t)&&e&&'value' in e){var s=e.selectionStart||0,n=e.selectionEnd||0;" +
                "e.value=e.value.slice(0,s)+t+e.value.slice(n);e.selectionStart=e.selectionEnd=s+t.length;" +
                "e.dispatchEvent(new Event('input',{bubbles:true}));}})(" + JSONObject.quote(t) + ")"
            runOnUiThread { page.evaluateJavascript(js, null) }
        }
    }

    // ================= cursor -> pagina =================

    private fun target(): View = fsView ?: page

    private fun mk(action: Int, x: Float, y: Float, downTime: Long, buttons: Int, vscroll: Float = 0f, hscroll: Float = 0f, touch: Boolean = false): MotionEvent {
        val pp = MotionEvent.PointerProperties().apply { id = 0; toolType = if (touch) MotionEvent.TOOL_TYPE_FINGER else MotionEvent.TOOL_TYPE_MOUSE }
        val pc = MotionEvent.PointerCoords().apply {
            this.x = x; this.y = y; pressure = if (buttons != 0 || touch) 1f else 0f; size = 1f
            setAxisValue(MotionEvent.AXIS_VSCROLL, vscroll); setAxisValue(MotionEvent.AXIS_HSCROLL, hscroll)
        }
        return MotionEvent.obtain(downTime, SystemClock.uptimeMillis(), action, 1, arrayOf(pp), arrayOf(pc),
            0, if (touch) 0 else buttons, 1f, 1f, 0, 0, if (touch) InputDevice.SOURCE_TOUCHSCREEN else InputDevice.SOURCE_MOUSE, 0)
    }

    private fun injectPointer(type: String, cx: Float, cy: Float, dy: Float, dx: Float) {
        val t = target()
        val x = cx * density - t.left
        val y = cy * density - t.top
        when (type) {
            "move" -> {
                if (mouseDown) {
                    val e = mk(MotionEvent.ACTION_MOVE, x, y, mouseDownTime, MotionEvent.BUTTON_PRIMARY, touch = true)
                    t.dispatchTouchEvent(e); e.recycle()
                } else {
                    val e = mk(MotionEvent.ACTION_HOVER_MOVE, x, y, SystemClock.uptimeMillis(), 0)
                    t.dispatchGenericMotionEvent(e); e.recycle()
                }
            }
            "down" -> {
                mouseDown = true; mouseDownTime = SystemClock.uptimeMillis()
                page.requestFocus()
                val e = mk(MotionEvent.ACTION_DOWN, x, y, mouseDownTime, MotionEvent.BUTTON_PRIMARY, touch = true)
                t.dispatchTouchEvent(e); e.recycle()
                if (padMode) hideIme()
            }
            "up" -> {
                if (!mouseDown) return
                mouseDown = false
                val e = mk(MotionEvent.ACTION_UP, x, y, mouseDownTime, 0, touch = true)
                t.dispatchTouchEvent(e); e.recycle()
                if (padMode) hideIme()
            }
            "wheel" -> {
                val fac = ViewConfiguration.get(this).scaledVerticalScrollFactor.coerceAtLeast(1f)
                val e = mk(MotionEvent.ACTION_SCROLL, x, y, SystemClock.uptimeMillis(), 0, dy * density / fac, dx * density / fac)
                t.dispatchGenericMotionEvent(e); e.recycle()
            }
        }
    }

    private fun hideIme() {
        try { (getSystemService(INPUT_METHOD_SERVICE) as InputMethodManager).hideSoftInputFromWindow(page.windowToken, 0) } catch (_: Exception) { }
    }

    // ================= intrari: controler, atingere, mouse =================

    private fun isPadSource(s: Int) =
        (s and InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD || (s and InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK

    private fun padBit(code: Int, fromPad: Boolean): Int = when (code) {
        KeyEvent.KEYCODE_BUTTON_A -> 0
        KeyEvent.KEYCODE_BUTTON_B -> 1
        KeyEvent.KEYCODE_BUTTON_X -> 2
        KeyEvent.KEYCODE_BUTTON_Y -> 3
        KeyEvent.KEYCODE_BUTTON_L1 -> 4
        KeyEvent.KEYCODE_BUTTON_R1 -> 5
        KeyEvent.KEYCODE_BUTTON_L2 -> 6
        KeyEvent.KEYCODE_BUTTON_R2 -> 7
        KeyEvent.KEYCODE_BUTTON_SELECT -> 8
        KeyEvent.KEYCODE_BUTTON_START -> 9
        KeyEvent.KEYCODE_BUTTON_THUMBL -> 10
        KeyEvent.KEYCODE_BUTTON_THUMBR -> 11
        KeyEvent.KEYCODE_DPAD_UP -> if (fromPad) 12 else -1
        KeyEvent.KEYCODE_DPAD_DOWN -> if (fromPad) 13 else -1
        KeyEvent.KEYCODE_DPAD_LEFT -> if (fromPad) 14 else -1
        KeyEvent.KEYCODE_DPAD_RIGHT -> if (fromPad) 15 else -1
        else -> -1
    }

    override fun dispatchKeyEvent(e: KeyEvent): Boolean {
        val fromPad = isPadSource(e.source)
        val bit = padBit(e.keyCode, fromPad)
        if (bit >= 0) {
            padSeen = true; padMode = true
            keyMask = if (e.action == KeyEvent.ACTION_DOWN) keyMask or (1 shl bit) else if (e.action == KeyEvent.ACTION_UP) keyMask and (1 shl bit).inv() else keyMask
            return true
        }
        if (e.keyCode == KeyEvent.KEYCODE_BUTTON_MODE) return true
        if (e.keyCode == KeyEvent.KEYCODE_BACK) {
            if (e.action == KeyEvent.ACTION_UP) goBackOrClose()
            return true
        }
        if (!fromPad) padMode = false
        return super.dispatchKeyEvent(e)
    }

    private fun goBackOrClose() {
        when {
            fsView != null -> fsCb?.onCustomViewHidden()
            page.canGoBack() -> page.goBack()
            else -> finish()
        }
    }

    private fun axis(e: MotionEvent, a: Int): Float {
        val v = e.getAxisValue(a)
        return if (Math.abs(v) < 0.02f) 0f else v
    }

    override fun dispatchGenericMotionEvent(ev: MotionEvent): Boolean {
        if (isPadSource(ev.source) && ev.action == MotionEvent.ACTION_MOVE) {
            padSeen = true; padMode = true
            lx = axis(ev, MotionEvent.AXIS_X); ly = axis(ev, MotionEvent.AXIS_Y)
            val zx = axis(ev, MotionEvent.AXIS_Z); val zy = axis(ev, MotionEvent.AXIS_RZ)
            val ax = axis(ev, MotionEvent.AXIS_RX); val ay = axis(ev, MotionEvent.AXIS_RY)
            if (Math.abs(zx) + Math.abs(zy) >= Math.abs(ax) + Math.abs(ay)) { rx = zx; ry = zy } else { rx = ax; ry = ay }
            val hx = ev.getAxisValue(MotionEvent.AXIS_HAT_X); val hy = ev.getAxisValue(MotionEvent.AXIS_HAT_Y)
            var h = 0
            if (hy < -0.5f) h = h or (1 shl 12)
            if (hy > 0.5f) h = h or (1 shl 13)
            if (hx < -0.5f) h = h or (1 shl 14)
            if (hx > 0.5f) h = h or (1 shl 15)
            hatMask = h
            val l2 = Math.max(ev.getAxisValue(MotionEvent.AXIS_LTRIGGER), ev.getAxisValue(MotionEvent.AXIS_BRAKE))
            val r2 = Math.max(ev.getAxisValue(MotionEvent.AXIS_RTRIGGER), ev.getAxisValue(MotionEvent.AXIS_GAS))
            trigMask = (if (l2 > 0.5f) 1 shl 6 else 0) or (if (r2 > 0.5f) 1 shl 7 else 0)
            return true
        }
        // mouse real (ex. air mouse): hover si rotita merg direct unde e cursorul
        if ((ev.source and InputDevice.SOURCE_CLASS_POINTER) != 0) {
            padMode = false
            val t = route(ev.y)
            val e = MotionEvent.obtain(ev)
            e.offsetLocation(-t.left.toFloat(), -t.top.toFloat())
            val r = t.dispatchGenericMotionEvent(e); e.recycle()
            return r
        }
        return super.dispatchGenericMotionEvent(ev)
    }

    /** Bara (sus) si tastatura de pe ecran (jos, cand e deschisa) primesc atingerea; restul merge la pagina. */
    private fun route(y: Float): View {
        val h = root.height
        val inBar = fsView == null && y < barPx
        val inKb = kbOpen && y > h - KB_DP * density
        return if (inBar || inKb) chrome else target()
    }

    override fun dispatchTouchEvent(ev: MotionEvent): Boolean {
        if (ev.actionMasked == MotionEvent.ACTION_DOWN) {
            padMode = false
            touchTarget = route(ev.y)
        }
        val t = touchTarget ?: return true
        val e = MotionEvent.obtain(ev)
        e.offsetLocation(-t.left.toFloat(), -t.top.toFloat())
        val r = t.dispatchTouchEvent(e); e.recycle()
        if (ev.actionMasked == MotionEvent.ACTION_UP || ev.actionMasked == MotionEvent.ACTION_CANCEL) touchTarget = null
        return r
    }

    // ================= ciclu de viata =================

    override fun onResume() {
        super.onResume()
        hideSystemBars()
        page.onResume()
    }

    override fun onPause() {
        page.onPause()
        super.onPause()
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideSystemBars()
    }

    @Suppress("DEPRECATION")
    private fun hideSystemBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            window.insetsController?.let {
                it.hide(WindowInsets.Type.statusBars() or WindowInsets.Type.navigationBars())
                it.systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            window.decorView.systemUiVisibility = (View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_FULLSCREEN
                or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY)
        }
    }

    override fun onDestroy() {
        chrome.removeJavascriptInterface("DashDeckBrowser")
        chrome.destroy()
        page.destroy()
        super.onDestroy()
    }
}
