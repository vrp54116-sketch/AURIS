package `in`.auris.app

import android.content.Intent
import android.os.Bundle
import androidx.activity.enableEdgeToEdge

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    AurisBridge.init(applicationContext)
    AurisSharedText.capture(intent)
    super.onCreate(savedInstanceState)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    // ACTION_SEND only fires on explicit user selection in another app.
    AurisSharedText.capture(intent)
  }
}
