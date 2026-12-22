package __PACKAGE__

import android.app.Activity
import android.app.ActivityManager
import android.app.ApplicationExitInfo
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.database.Cursor
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Process
import android.text.method.ScrollingMovementMethod
import android.view.Gravity
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.WindowInsets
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
 * Çökme raporu.
 *
 * - [CrashReportProvider] ana süreçte her şeyden önce (diğer başlatıcılardan, Application.onCreate'ten önce)
 *   yakalanmamış hata yakalayıcısını kurar; hata kaydı uygulamanın dosyalarına yazılır.
 * - Başlatıcı ekran [CrashActivity]'dir ve ayrı bir süreçte (":crash") çalışır: React, Firebase ve
 *   WorkManager orada hiç yüklenmez. Bekleyen bir kayıt yoksa hemen asıl uygulamayı (MainActivity) açar.
 * - Java'nın yakalayamadığı çökmeler (yerel kütüphane, sistemin öldürmesi) için Android'in kendi
 *   kaydı (ApplicationExitInfo, Android 11+) da okunur.
 * Kayıt telefondan kendiliğinden gönderilmez; kullanıcı kopyalar ya da paylaşır.
 */
object CrashReport {
  private const val FILE = "lonca-crash.txt"
  private const val PREFS = "lonca-crash"
  private const val SEEN = "seenExitTimestamp"
  @Volatile private var installed = false

  fun file(context: Context) = File(context.filesDir, FILE)

  fun isCrashProcess(): Boolean {
    val name = if (Build.VERSION.SDK_INT >= 28) android.app.Application.getProcessName() else readProcessName()
    return name?.endsWith(":crash") == true
  }

  private fun readProcessName(): String? =
    try { File("/proc/self/cmdline").readText().trim('\u0000', ' ', '\n') } catch (_: Throwable) { null }

  fun install(context: Context) {
    if (installed) return
    installed = true
    val app = context.applicationContext ?: context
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

  private fun header(context: Context): String {
    val info = context.packageManager.getPackageInfo(context.packageName, 0)
    @Suppress("DEPRECATION")
    val code = if (Build.VERSION.SDK_INT >= 28) info.longVersionCode else info.versionCode.toLong()
    return "Lonca Online ${info.versionName} ($code) · Android ${Build.VERSION.RELEASE} (API ${Build.VERSION.SDK_INT})" +
      " · ${Build.MANUFACTURER} ${Build.MODEL}"
  }

  private fun time(ms: Long) = SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US).format(Date(ms))

  private fun describe(context: Context, thread: Thread, error: Throwable): String {
    val trace = StringWriter().also { error.printStackTrace(PrintWriter(it)) }.toString()
    return "${header(context)}\n${time(System.currentTimeMillis())} · ${thread.name}\n\n${trace.take(60_000)}"
  }

  /** Gösterilecek rapor: önce kendi kaydımız, yoksa Android'in görülmemiş son çökme kaydı. */
  fun pending(context: Context): String? {
    val own = file(context).takeIf { it.exists() }?.let { runCatching { it.readText() }.getOrNull() }
    if (!own.isNullOrBlank()) return own
    return runCatching { exitReport(context) }.getOrNull()
  }

  private fun exitReport(context: Context): String? {
    if (Build.VERSION.SDK_INT < 30) return null
    val am = context.getSystemService(ActivityManager::class.java) ?: return null
    val seen = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getLong(SEEN, 0)
    val weekAgo = System.currentTimeMillis() - 7L * 24 * 3600 * 1000
    val crashes = am.getHistoricalProcessExitReasons(context.packageName, 0, 10).filter {
      it.processName == context.packageName && it.timestamp > seen && it.timestamp > weekAgo &&
        (it.reason == ApplicationExitInfo.REASON_CRASH || it.reason == ApplicationExitInfo.REASON_CRASH_NATIVE ||
          it.reason == ApplicationExitInfo.REASON_INITIALIZATION_FAILURE || it.reason == ApplicationExitInfo.REASON_ANR)
    }
    if (crashes.isEmpty()) return null
    val text = StringBuilder(header(context)).append("\nAndroid çıkış kaydı (son ${crashes.size})\n")
    for (e in crashes) {
      text.append("\n— ${time(e.timestamp)} · ${reasonName(e.reason)} · durum ${e.status}\n")
      e.description?.let { text.append(it).append('\n') }
      val trace = runCatching { e.traceInputStream?.use { it.readBytes() } }.getOrNull()
      if (trace != null) text.append(printable(trace)).append('\n')
    }
    return text.toString().take(60_000)
  }

  private fun reasonName(r: Int) = when (r) {
    ApplicationExitInfo.REASON_CRASH -> "Java çökmesi"
    ApplicationExitInfo.REASON_CRASH_NATIVE -> "yerel çökme"
    ApplicationExitInfo.REASON_INITIALIZATION_FAILURE -> "başlatma hatası"
    ApplicationExitInfo.REASON_ANR -> "yanıt vermedi (ANR)"
    else -> "neden $r"
  }

  /** Tombstone ikili (protobuf) olabilir: okunabilir parçaları ayıkla. */
  private fun printable(bytes: ByteArray): String {
    val text = String(bytes, Charsets.ISO_8859_1)
    if (text.count { it == '\n' } > 5 && text.count { it.code < 9 } < 10) return text.take(20_000)
    return Regex("[\\x20-\\x7E]{6,}").findAll(text).map { it.value }.distinct().take(300).joinToString("\n").take(20_000)
  }

  /** Rapor görüldü: kendi kaydımızı sil, Android kayıtlarını bir daha gösterme. */
  fun dismiss(context: Context) {
    file(context).delete()
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putLong(SEEN, System.currentTimeMillis()).apply()
  }
}

/** Ana süreçte ilk çalışan bileşen (initOrder en yüksek): yakalayıcıyı her şeyden önce kurar. */
class CrashReportProvider : ContentProvider() {
  override fun onCreate(): Boolean {
    context?.let { CrashReport.install(it) }
    return false
  }
  override fun query(uri: Uri, p: Array<String>?, s: String?, a: Array<String>?, o: String?): Cursor? = null
  override fun getType(uri: Uri): String? = null
  override fun insert(uri: Uri, values: ContentValues?): Uri? = null
  override fun delete(uri: Uri, s: String?, a: Array<String>?) = 0
  override fun update(uri: Uri, v: ContentValues?, s: String?, a: Array<String>?) = 0
}

/** Başlatıcı ekran (":crash" süreci). Rapor yoksa asıl uygulamayı açar, varsa raporu gösterir. */
class CrashActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val report = CrashReport.pending(this)
    if (report == null) {
      openApp()
      return
    }
    showReport(report)
  }

  private fun openApp() {
    val main = Intent(intent).setClassName(this, "__PACKAGE__.MainActivity")
    startActivity(main)
    finish()
    @Suppress("DEPRECATION")
    overridePendingTransition(0, 0)
  }

  @Suppress("DEPRECATION")
  private fun showReport(report: String) {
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
      text = report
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
    val retry = button("Uygulamayı yeniden aç") {
      CrashReport.dismiss(this)
      openApp()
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
      addView(retry, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
    }
    // Android 15+ kenardan kenara çizer: durum ve gezinme çubuğu kadar boşluk bırak.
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
