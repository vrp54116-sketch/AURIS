package `in`.auris.app

import android.content.Context
import android.content.Intent
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.URL
import java.security.KeyStore
import java.security.MessageDigest
import java.security.cert.X509Certificate
import java.util.concurrent.Executors
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import javax.net.ssl.HttpsURLConnection
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLPeerUnverifiedException
import javax.net.ssl.TrustManager
import javax.net.ssl.X509TrustManager

/**
 * Native bridge for the AURIS phone client (Stage 11).
 *
 * - [vaultEncrypt]/[vaultDecrypt]: AES-GCM with a Keystore-held key.
 *   The device token + pin fingerprint live only as ciphertext here.
 * - [pinFetch]: HTTPS via the platform stack with an explicit
 *   certificate-fingerprint pin check. The presented certificate is
 *   hashed and compared to the user-verified pin BEFORE any request
 *   body is sent; a mismatch aborts with pinOk=false. The default
 *   [HttpsURLConnection] hostname verifier still runs (SAN must match
 *   auris.local), and the exact pinned self-signed certificate
 *   is the only trust anchor — validation is never disabled,
 *   cleartext is never permitted (manifest + URL scheme check).
 *
 * Nothing here reads notifications, SMS, accessibility, or other apps.
 */
object AurisBridge {
    private const val KEY_ALIAS = "auris_phone_vault_v1"
    private const val PREFS = "auris_phone_secure"
    private const val KEY_IV = "iv_b64"
    private const val KEY_CT = "ct_b64"
    private const val KEY_PIN = "pin_ct_b64"
    private const val KEY_TOKEN = "token_ct_b64"
    private const val KEY_HOST = "host"
    private const val GCM_TAG_BITS = 128
    private const val GCM_IV_BITS = 96

    private var appContext: Context? = null

    fun init(context: Context) {
        appContext = context.applicationContext
    }

    fun installedPlatforms(): String = mapOf(
        "com.whatsapp" to "WhatsApp",
        "com.discord" to "Discord",
        "com.instagram.android" to "Instagram",
        "org.telegram.messenger" to "Telegram",
        "com.facebook.orca" to "Messenger",
        "com.reddit.frontpage" to "Reddit",
        "com.google.android.gm" to "Gmail",
        "com.google.android.apps.dynamite" to "Google Chat",
    ).filterKeys { pkg ->
        try {
            ctx().packageManager.getApplicationInfo(pkg, 0)
            true
        } catch (_: android.content.pm.PackageManager.NameNotFoundException) {
            false
        }
    }.values.joinToString(",")

    private fun ctx(): Context = appContext ?: throw IllegalStateException("Bridge not initialised")

    private fun keyStore(): KeyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

    private fun secretKey(): SecretKey {
        val ks = keyStore()
        (ks.getEntry(KEY_ALIAS, null) as? KeyStore.SecretKeyEntry)?.secretKey?.let { return it }
        val gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        val spec = KeyGenParameterSpec.Builder(
            KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build()
        gen.init(spec)
        return gen.generateKey()
    }

    private fun encryptToStore(prefsKey: String, plain: String): String {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, secretKey())
        val ct = cipher.doFinal(plain.toByteArray(Charsets.UTF_8))
        ctx().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString("${prefsKey}_iv", Base64.encodeToString(cipher.iv, Base64.NO_WRAP))
            .putString("${prefsKey}_ct", Base64.encodeToString(ct, Base64.NO_WRAP))
            .apply()
        return Base64.encodeToString(ct, Base64.NO_WRAP)
    }

    private fun decryptFromStore(prefsKey: String): String? {
        val prefs = ctx().getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val ivB64 = prefs.getString("${prefsKey}_iv", null) ?: return null
        val ctB64 = prefs.getString("${prefsKey}_ct", null) ?: return null
        val iv = Base64.decode(ivB64, Base64.NO_WRAP)
        val ct = Base64.decode(ctB64, Base64.NO_WRAP)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, secretKey(), GCMParameterSpec(GCM_TAG_BITS, iv))
        return String(cipher.doFinal(ct), Charsets.UTF_8)
    }

    /** Encrypt [plaintextB64Input] (base64 of the raw secret) and store. */
    fun vaultEncrypt(prefsKey: String, plaintextB64Input: String): String {
        val plain = String(Base64.decode(plaintextB64Input, Base64.NO_WRAP), Charsets.UTF_8)
        encryptToStore(prefsKey, plain)
        return prefsKey
    }

    fun vaultDecrypt(prefsKey: String): String? = decryptFromStore(prefsKey)

    /** Persist the device token (already-obtained bearer secret). */
    fun saveToken(token: String) {
        encryptToStore(KEY_TOKEN, token)
    }

    fun loadToken(): String? = decryptFromStore(KEY_TOKEN)

    fun savePin(fingerprint: String) {
        encryptToStore(KEY_PIN, fingerprint)
    }

    fun loadPin(): String? = decryptFromStore(KEY_PIN)

    fun saveHost(host: String, port: Int) {
        ctx().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString(KEY_HOST, "$host:$port").apply()
    }

    fun loadHost(): String? =
        ctx().getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_HOST, null)

    fun clearAll() {
        ctx().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply()
        try { keyStore().deleteEntry(KEY_ALIAS) } catch (_: Exception) {}
    }

    /** ACTION_SEND text shared explicitly by the user (never harvested). */
    fun sharedTextFromIntent(intent: Intent?): String? {
        if (intent?.action != Intent.ACTION_SEND) return null
        if (intent.type != "text/plain") return null
        return intent.getStringExtra(Intent.EXTRA_TEXT)?.take(2000)
    }

    /**
     * Pinned HTTPS fetch. [expectedPin] is the user-verified SHA-256
     * fingerprint (colon-grouped or bare hex). Returns JSON:
     * {status, body, pinOk}. Aborts before sending the body when the
     * pin does not match (pinOk=false, status=0).
     */
    fun pinFetch(
        hostHeader: String,
        url: String,
        method: String,
        bodyJson: String,
        bearer: String,
        pairingHeader: String,
        expectedPin: String,
        timeoutMs: Int
    ): String {
        // Hard refusal of anything but https (no cleartext fallback).
        if (hostHeader != "auris.local:48732" || !url.startsWith("https://auris.local:48732/v1/")) {
            return JSONObject().put("status", 0).put("pinOk", false)
                .put("body", "Only HTTPS to your Mac is permitted.").toString()
        }
        val normalizedPin = expectedPin.replace(":", "").uppercase()
        if (normalizedPin.length != 64) {
            return JSONObject().put("status", 0).put("pinOk", false)
                .put("body", "No verified Mac fingerprint. Pair on the Mac first.").toString()
        }
        val io = Executors.newSingleThreadExecutor()
        return try {
            io.submit<String> {
                fetchPinned(hostHeader, url, method, bodyJson, bearer, pairingHeader, normalizedPin, timeoutMs)
            }.get()
        } catch (e: Exception) {
            JSONObject().put("status", 0).put("pinOk", false)
                .put("body", "Cannot reach your Mac. Check it is on and on the same network.").toString()
        } finally {
            io.shutdownNow()
        }
    }

    private class PinCheckingTrustManager(
        private val normalizedPin: String,
        private val delegate: X509TrustManager
    ) : X509TrustManager {
        @Volatile var pinOk = false
        override fun checkClientTrusted(chain: Array<out X509Certificate>?, authType: String?) {
            delegate.checkClientTrusted(chain, authType)
        }
        override fun checkServerTrusted(chain: Array<out X509Certificate>?, authType: String?) {
            // The Hub uses a per-install self-signed leaf, never a public CA.
            val leaf = chain?.firstOrNull() ?: throw SSLPeerUnverifiedException("No server certificate")
            val digest = MessageDigest.getInstance("SHA-256").digest(leaf.encoded)
            val presented = digest.joinToString("") { "%02X".format(it) }
            if (presented != normalizedPin) throw java.security.cert.CertificateException("Pin mismatch")
            leaf.checkValidity()
            leaf.verify(leaf.publicKey)
            val anchors = KeyStore.getInstance(KeyStore.getDefaultType()).apply {
                load(null, null)
                setCertificateEntry("paired-hub", leaf)
            }
            val factory = javax.net.ssl.TrustManagerFactory.getInstance(
                javax.net.ssl.TrustManagerFactory.getDefaultAlgorithm())
            factory.init(anchors)
            factory.trustManagers.filterIsInstance<X509TrustManager>().first()
                .checkServerTrusted(chain, authType)
            pinOk = true
        }
        override fun getAcceptedIssuers(): Array<X509Certificate> = delegate.acceptedIssuers
    }

    private fun fetchPinned(
        hostHeader: String,
        url: String,
        method: String,
        bodyJson: String,
        bearer: String,
        pairingHeader: String,
        normalizedPin: String,
        timeoutMs: Int
    ): String {
        val defaultTm = run {
            val tmf = javax.net.ssl.TrustManagerFactory.getInstance(
                javax.net.ssl.TrustManagerFactory.getDefaultAlgorithm()
            )
            tmf.init(null as java.security.KeyStore?)
            tmf.trustManagers.filterIsInstance<X509TrustManager>().first()
        }
        val pinTm = PinCheckingTrustManager(normalizedPin, defaultTm)
        val ssl = SSLContext.getInstance("TLS")
        ssl.init(null, arrayOf<TrustManager>(pinTm), java.security.SecureRandom())

        val conn = (URL(url).openConnection() as HttpsURLConnection).apply {
            connectTimeout = timeoutMs
            readTimeout = timeoutMs
            instanceFollowRedirects = false
            useCaches = false
            requestMethod = method.uppercase()
            if (bodyJson.isNotEmpty()) {
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
            }
            setRequestProperty("Host", hostHeader)
            setRequestProperty("Accept", "application/json")
            if (bearer.isNotEmpty()) setRequestProperty("Authorization", "Bearer $bearer")
            if (pairingHeader.isNotEmpty()) setRequestProperty("X-Auris-Pairing", pairingHeader)
            sslSocketFactory = ssl.socketFactory
            // NOTE: hostname verification deliberately stays at the
            // platform default (SAN auris.local) — do NOT install a
            // permissive verifier here.
        }
        // Establish TLS first and check the pin before writing any body.
        try {
            conn.connect()
        } catch (e: Exception) {
            return JSONObject().put("status", 0).put("pinOk", pinTm.pinOk)
                .put("body", "Secure connection failed. If the Mac fingerprint changed, re-pair on the Mac.")
                .toString()
        }
        if (!pinTm.pinOk) {
            conn.disconnect()
            return JSONObject().put("status", 0).put("pinOk", false)
                .put("body", "Mac fingerprint mismatch — nothing was sent.").toString()
        }
        if (method.uppercase() in listOf("POST", "PUT", "DELETE") && bodyJson.isNotEmpty()) {
            conn.outputStream.use { it.write(bodyJson.toByteArray(Charsets.UTF_8)) }
        }
        val status = conn.responseCode
        val stream = if (status in 200..399) conn.inputStream else conn.errorStream
        val body = stream?.use { BufferedReader(InputStreamReader(it, Charsets.UTF_8)).readText() } ?: ""
        conn.disconnect()
        return JSONObject().put("status", status).put("pinOk", pinTm.pinOk).put("body", body).toString()
    }

}

object AurisSharedText {
    @Volatile var pending: String? = null

    fun capture(intent: Intent?) {
        pending = AurisBridge.sharedTextFromIntent(intent)
    }

    fun take(): String? {
        val v = pending
        pending = null
        return v
    }
}
