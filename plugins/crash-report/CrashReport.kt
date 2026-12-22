package __PACKAGE__

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.os.Build
import android.os.Bundle
import android.os.Process
import android.text.method.ScrollingMovementMethod
import android.view.Gravity
import android.view.WindowInsets
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import java.io.File
import java.io.PrintWriter
import java.io.StringWriter
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.system.exitProcess

/**
 * Çökme raporu. Yakalanmamış her hata (JS'in ölümcül hataları da Android'e bu yoldan gelir)
 * uygulamanın dosyalarına yazılır ve ayrı bir süreçte (":crash") çalışan [CrashActivity] açılır.
 * Bu ekran React'i hiç yüklemediği için uygulama her açılışta çökse bile görünür.
 * Kayıt telefondan dışarı kendiliğinden gönderilmez; kullanıcı kopyalar ya da paylaşır.
 */
object CrashReport {
  private const val FILE = "lonca-crash.txt"

  fun file(context: Context) = File(context.filesDir, FILE)

  fun isCrashProcess(context: Context): Boolean {
    val name = if (Build.VERSION.SDK_INT >= 28) android.app.Application.getProcessName() else readProcessName()
    return name?.endsWith(":crash") == true
  }

  private fun readProcessName(): String? =
    try { File("/proc/self/cmdline").readText().trim('\u0000', ' ', '\n') } catch (_: Throwable) { null }

  fun install(context: Context) {
    val app = context.applicationContext
    val previous = Thread.getDefaultUncaughtExceptionHandler()
    Thread.setDefaultUncaughtExceptionHandler { thread, error ->
      try {
        file(app).writeText(describe(app, thread, error))
        app.startActivity(
          Intent(app, CrashActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
        )
        Process.killProcess(Process.myPid())
        exitProcess(10)
      } catch (_: Throwable) {
        previous?.uncaughtException(thread, error)
      }
    }
  }

  /** Ana ekran açılırken: önceki açılıştan kalan bir rapor varsa React'i başlatmadan onu göster. */
  fun openIfPending(activity: Activity): Boolean {
    if (!file(activity).exists()) return false
    activity.startActivity(Intent(activity, CrashActivity::class.java))
    return true
  }

  private fun describe(context: Context, thread: Thread, error: Throwable): String {
    val trace = StringWriter().also { error.printStackTrace(PrintWriter(it)) }.toString()
    val info = context.packageManager.getPackageInfo(context.packageName, 0)
    @Suppress("DEPRECATION")
    val code = if (Build.VERSION.SDK_INT >= 28) info.longVersionCode else info.versionCode.toLong()
    val time = SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US).format(Date())
    return "Lonca Online ${info.versionName} ($code) · Android ${Build.VERSION.RELEASE} (API ${Build.VERSION.SDK_INT})" +
      " · ${Build.MANUFACTURER} ${Build.MODEL}\n$time · ${thread.name}\n\n${trace.take(60_000)}"
  }
}

class CrashActivity : Activity() {
  @Suppress("DEPRECATION")
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val report = try { CrashReport.file(this).readText() } catch (_: Throwable) { "" }
    val dp = resources.displayMetrics.density
    fun px(v: Int) = (v * dp).toInt()

    val title = TextView(this).apply {
      text = "Lonca Online kapandı"
      textSize = 22f
      setTypeface(typeface, Typeface.BOLD)
      setTextColor(Color.WHITE)
    }
    val hint = TextView(this).apply {
      text = "Bir hata yüzünden uygulama kapandı. Aşağıdaki kaydı kopyalayıp geliştiriciye gönderirsen sorunu çözebiliriz. Kayıtta şifren ya da lonca bilgilerin yok."
      textSize = 15f
      setTextColor(Color.parseColor("#B8BDC7"))
      setPadding(0, px(8), 0, px(12))
    }
    val log = TextView(this).apply {
      text = report.ifBlank { "Kayıt okunamadı." }
      textSize = 11f
      typeface = Typeface.MONOSPACE
      setTextColor(Color.parseColor("#E6E8EC"))
      setBackgroundColor(Color.parseColor("#161A22"))
      setPadding(px(10), px(10), px(10), px(10))
      setTextIsSelectable(true)
      movementMethod = ScrollingMovementMethod()
    }
    fun button(label: String, onClick: () -> Unit) = Button(this).apply {
      text = label
      isAllCaps = false
      setOnClickListener { onClick() }
    }
    val copy = button("Kopyala") {
      val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
      clipboard.setPrimaryClip(ClipData.newPlainText("Lonca Online hata kaydı", report))
      Toast.makeText(this, "Kopyalandı", Toast.LENGTH_SHORT).show()
    }
    val share = button("Paylaş") {
      val send = Intent(Intent.ACTION_SEND).setType("text/plain")
        .putExtra(Intent.EXTRA_SUBJECT, "Lonca Online hata kaydı")
        .putExtra(Intent.EXTRA_TEXT, report)
      startActivity(Intent.createChooser(send, "Hata kaydını paylaş"))
    }
    val restart = button("Uygulamayı yeniden aç") {
      CrashReport.file(this).delete()
      packageManager.getLaunchIntentForPackage(packageName)?.let {
        startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK))
      }
      finishAndRemoveTask()
      Process.killProcess(Process.myPid())
    }
    val row = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER
      addView(copy, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f))
      addView(share, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f))
    }
    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setBackgroundColor(Color.parseColor("#0B0D12"))
      setPadding(px(20), px(40), px(20), px(24))
      addView(title)
      addView(hint)
      addView(log, LinearLayout.LayoutParams(MATCH_PARENT, 0, 1f))
      addView(row, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = px(12) })
      addView(restart, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
    }
    // Android 15+ uygulamayı kenardan kenara çizer: durum ve gezinme çubuğu kadar boşluk bırak.
    root.setOnApplyWindowInsetsListener { view, insets ->
      val (top, bottom) = if (Build.VERSION.SDK_INT >= 30) {
        insets.getInsets(WindowInsets.Type.systemBars()).let { it.top to it.bottom }
      } else {
        insets.systemWindowInsetTop to insets.systemWindowInsetBottom
      }
      view.setPadding(px(20), top + px(16), px(20), bottom + px(16))
      insets
    }
    setContentView(root)
  }
}
