package online.perekup.game

import android.app.Activity
import android.os.Bundle
import android.view.View
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.TextView
import android.graphics.Color
import android.view.Gravity

class MainActivity : Activity() {
    private lateinit var web: WebView
    private val gameUrl = "https://hqhsha.github.io/phonebuy/video-reference.html"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.rgb(10, 20, 23)
        window.navigationBarColor = Color.rgb(10, 20, 23)
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LAYOUT_STABLE
        val root = FrameLayout(this)
        web = WebView(this)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.loadsImagesAutomatically = true
        web.settings.allowFileAccess = false
        web.settings.allowContentAccess = false
        web.webViewClient = object : WebViewClient() {
            override fun onReceivedError(view: WebView?, request: android.webkit.WebResourceRequest?, error: android.webkit.WebResourceError?) {
                if (request?.isForMainFrame == true) showOffline(root)
            }
        }
        web.webChromeClient = WebChromeClient()
        root.addView(web, FrameLayout.LayoutParams(-1, -1))
        setContentView(root)
        if (savedInstanceState == null) web.loadUrl(gameUrl) else web.restoreState(savedInstanceState)
    }

    private fun showOffline(root: FrameLayout) {
        val message = TextView(this).apply {
            text = "Не удалось загрузить игру.\nПроверь подключение к интернету и перезапусти приложение."
            textSize = 17f
            gravity = Gravity.CENTER
            setTextColor(Color.WHITE)
            setBackgroundColor(Color.rgb(13, 23, 26))
            setPadding(32, 32, 32, 32)
        }
        root.removeAllViews()
        root.addView(message, FrameLayout.LayoutParams(-1, -1))
    }

    override fun onSaveInstanceState(outState: Bundle) {
        web.saveState(outState)
        super.onSaveInstanceState(outState)
    }

    @Deprecated("Deprecated in Android")
    override fun onBackPressed() {
        if (::web.isInitialized && web.canGoBack()) web.goBack() else super.onBackPressed()
    }

    override fun onDestroy() {
        if (::web.isInitialized) web.destroy()
        super.onDestroy()
    }
}
