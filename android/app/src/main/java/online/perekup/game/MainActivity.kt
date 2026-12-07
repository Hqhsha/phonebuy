package online.perekup.game

import android.app.Activity
import android.os.Bundle
import android.view.View
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.*
import android.graphics.Color
import android.graphics.Typeface
import android.view.Gravity
import android.view.WindowManager
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

class MainActivity : Activity() {
    private lateinit var web: WebView
    private lateinit var root: FrameLayout
    private var accessToken: String? = null
    private val gameUrl = "https://perekypich.online/"
    private val supabaseUrl = "https://xgeoxjepaggwdlnimhuz.supabase.co"
    private val supabaseKey = "sb_publishable_CUDMXG6wd-rl7RmKl8rz6g_29QtD_Af"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.rgb(10,20,23)
        window.navigationBarColor = Color.rgb(10,20,23)
        root = FrameLayout(this)
        web = WebView(this)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.loadsImagesAutomatically = true
        web.settings.allowFileAccess = false
        web.settings.allowContentAccess = false
        web.webViewClient = object : WebViewClient() {
            override fun onReceivedError(view: WebView?, request: android.webkit.WebResourceRequest?, error: android.webkit.WebResourceError?) {
                if (request?.isForMainFrame == true) showOffline()
            }
        }
        web.webChromeClient = WebChromeClient()
        root.addView(web, FrameLayout.LayoutParams(-1,-1))
        val mod = TextView(this).apply {
            text = "MOD"
            textSize = 12f
            setTextColor(Color.rgb(35,24,8))
            setTypeface(null, Typeface.BOLD)
            gravity = Gravity.CENTER
            setBackgroundColor(Color.rgb(244,190,75))
            elevation = 14f
            setOnClickListener { showModMenu() }
        }
        val lp = FrameLayout.LayoutParams(dp(54),dp(48),Gravity.RIGHT or Gravity.CENTER_VERTICAL)
        lp.rightMargin = dp(8)
        root.addView(mod,lp)
        setContentView(root)
        if (savedInstanceState == null) web.loadUrl(gameUrl) else web.restoreState(savedInstanceState)
    }

    private fun showModMenu() {
        val box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(20),dp(18),dp(20),dp(16)); setBackgroundColor(Color.rgb(24,23,20)) }
        val title = TextView(this).apply { text="PEREKUPYCH MOD"; textSize=20f; setTextColor(Color.rgb(246,199,99)); setTypeface(null,Typeface.BOLD) }
        box.addView(title)
        val subtitle = TextView(this).apply { text="Закрытая панель владельца"; textSize=12f; setTextColor(Color.LTGRAY) }
        box.addView(subtitle)
        val email = field("Email владельца")
        val password = field("Пароль")
        box.addView(email); box.addView(password)
        val status = TextView(this).apply { setTextColor(Color.LTGRAY); textSize=12f; text="Войди под аккаунтом с серверной ролью owner." }
        box.addView(status)
        val login = Button(this).apply { text="ВОЙТИ" }
        box.addView(login)
        val playerId = field("UUID игрока")
        val amount = field("Сумма ₽ — любое целое число")
        val reason = field("Причина выдачи")
        val give = Button(this).apply { text="ВЫДАТЬ ДЕНЬГИ" }
        val businesses = Button(this).apply { text="ОБНОВИТЬ СПИСОК БИЗНЕСОВ" }
        val businessId = field("ID бизнеса")
        val grantBusiness = Button(this).apply { text="ВЫДАТЬ БИЗНЕС ИГРОКУ" }
        box.addView(playerId); box.addView(amount); box.addView(reason); box.addView(give)
        box.addView(businesses); box.addView(businessId); box.addView(grantBusiness)
        playerId.visibility=View.GONE; amount.visibility=View.GONE; reason.visibility=View.GONE
        give.visibility=View.GONE; businesses.visibility=View.GONE; businessId.visibility=View.GONE; grantBusiness.visibility=View.GONE

        val dialog = android.app.AlertDialog.Builder(this).setView(box).setNegativeButton("Закрыть",null).create()
        login.setOnClickListener {
            status.text="Проверяем вход…"
            request("POST","/auth/v1/token?grant_type=password",JSONObject().put("email",email.text.toString()).put("password",password.text.toString()),null) { result ->
                if (result.optString("access_token").isNotBlank()) {
                    accessToken=result.getString("access_token")
                    runOnUiThread {
                        status.text="Сессия получена. Проверяем права владельца…"
                        playerId.visibility=View.VISIBLE; amount.visibility=View.VISIBLE; reason.visibility=View.VISIBLE
                        give.visibility=View.VISIBLE; businesses.visibility=View.VISIBLE; businessId.visibility=View.VISIBLE; grantBusiness.visibility=View.VISIBLE
                    }
                    callAdmin(JSONObject().put("action","dashboard")) { check ->
                        runOnUiThread { status.text=if(check.optString("error").isBlank()) "Доступ подтверждён сервером." else "Доступ запрещён: "+check.optString("error") }
                    }
                } else runOnUiThread { status.text="Ошибка входа: "+result.optString("error_description",result.optString("msg","проверь email и пароль")) }
            }
        }
        give.setOnClickListener {
            val n=amount.text.toString().toLongOrNull()
            if(playerId.text.isBlank() || n==null || n<=0 || reason.text.isBlank()) { status.text="Укажи ID, положительную сумму и причину."; return@setOnClickListener }
            callAdmin(JSONObject().put("action","adjust_balance").put("player_id",playerId.text.toString()).put("amount",n).put("reason",reason.text.toString())) { out ->
                runOnUiThread { status.text=if(out.optBoolean("ok")) "Баланс изменён: "+out.optString("balance")+" ₽" else "Ошибка: "+out.optString("error") }
            }
        }
        businesses.setOnClickListener { status.text="Каталог бизнесов пока не подключён к серверной базе." }
        grantBusiness.setOnClickListener { status.text="Выдача бизнеса станет доступна после добавления бизнесов в игровую базу." }
        dialog.window?.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
        dialog.show()
    }

    private fun callAdmin(body: JSONObject, done:(JSONObject)->Unit) {
        request("POST","/functions/v1/perekup-admin",body,accessToken,done)
    }
    private fun request(method:String,path:String,body:JSONObject,token:String?,done:(JSONObject)->Unit) {
        thread {
            val result=try {
                val c=URL(supabaseUrl+path).openConnection() as HttpURLConnection
                c.requestMethod=method; c.connectTimeout=12000; c.readTimeout=12000
                c.setRequestProperty("apikey",supabaseKey); c.setRequestProperty("Content-Type","application/json")
                if(token!=null)c.setRequestProperty("Authorization","Bearer "+token)
                c.doOutput=true; c.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
                val stream=if(c.responseCode in 200..299)c.inputStream else c.errorStream
                val raw=stream.bufferedReader().use{it.readText()}
                c.disconnect(); JSONObject(raw)
            } catch(e:Exception) { JSONObject().put("error",e.message ?: "network error") }
            done(result)
        }
    }
    private fun field(hintText:String)=EditText(this).apply {
        hint=hintText; setHintTextColor(Color.GRAY); setTextColor(Color.WHITE); textSize=14f
        setPadding(dp(10),dp(8),dp(10),dp(8)); setBackgroundColor(Color.rgb(39,37,32))
        val p=LinearLayout.LayoutParams(-1,dp(48)); p.topMargin=dp(7); layoutParams=p
    }
    private fun dp(v:Int)=(v*resources.displayMetrics.density).toInt()
    private fun showOffline() {
        val message=TextView(this).apply { text="Не удалось загрузить игру. Проверь подключение к интернету."; textSize=17f; gravity=Gravity.CENTER; setTextColor(Color.WHITE); setBackgroundColor(Color.rgb(13,23,26)); setPadding(32,32,32,32) }
        root.removeView(web); root.addView(message,FrameLayout.LayoutParams(-1,-1))
    }
    override fun onSaveInstanceState(outState:Bundle) { web.saveState(outState); super.onSaveInstanceState(outState) }
    @Deprecated("Deprecated in Android")
    override fun onBackPressed() { if(::web.isInitialized && web.canGoBack()) web.goBack() else super.onBackPressed() }
    override fun onDestroy() { if(::web.isInitialized) web.destroy(); super.onDestroy() }
}
