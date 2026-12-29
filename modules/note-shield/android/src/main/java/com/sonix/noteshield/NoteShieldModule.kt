package com.sonix.noteshield

import android.content.Intent
import android.net.VpnService
import android.os.ParcelFileDescriptor
import java.security.MessageDigest

/**
 * Native Android Kotlin bridge for Sonix Note Shield.
 * Ready to bind sing-box / Xray-core tun2socks engine over VpnService with SHA-256 node deduplication.
 */
class NoteShieldVpnService : VpnService() {
    private var tunInterface: ParcelFileDescriptor? = null
    @Volatile
    private var activeEndpoint: String? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val rawUri = intent?.getStringExtra(EXTRA_NODE_URI) ?: return START_NOT_STICKY
        val protocol = intent.getStringExtra(EXTRA_PROTOCOL) ?: "VLESS"
        startTunnel(rawUri, protocol)
        return START_STICKY
    }

    private fun startTunnel(rawUri: String, protocol: String) {
        stopTunnel()
        val builder = Builder()
            .setSession("Sonix Note Shield ($protocol)")
            .setMtu(1500)
            .addAddress("172.19.0.1", 30)
            .addDnsServer("1.1.1.1")
            .addRoute("0.0.0.0", 0)

        tunInterface = builder.establish()
        activeEndpoint = rawUri
    }

    private fun stopTunnel() {
        runCatching { tunInterface?.close() }
        tunInterface = null
        activeEndpoint = null
    }

    override fun onDestroy() {
        stopTunnel()
        super.onDestroy()
    }

    companion object {
        const val EXTRA_NODE_URI = "sonix.noteshield.NODE_URI"
        const val EXTRA_PROTOCOL = "sonix.noteshield.PROTOCOL"

        fun sha256(input: String): String {
            val bytes = MessageDigest.getInstance("SHA-256").digest(input.toByteArray())
            return bytes.joinToString("") { "%02x".format(it) }
        }
    }
}
