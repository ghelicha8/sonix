package com.sonix.noteshield

import android.content.Intent
import android.net.VpnService
import android.os.ParcelFileDescriptor
import java.net.InetSocketAddress
import java.net.Socket
import java.security.MessageDigest

/**
 * Native Android Kotlin bridge for Sonix Note Shield.
 * Supports real TCP socket latency measurement (ms), SHA-256 node deduplication,
 * and VpnService TUN establishment ready for sing-box / Xray-core.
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

        fun measureTcpPingMs(host: String, port: Int, timeoutMs: Int = 2500): Int {
            val start = System.currentTimeMillis()
            return runCatching {
                Socket().use { sock ->
                    sock.connect(InetSocketAddress(host, port), timeoutMs)
                }
                (System.currentTimeMillis() - start).toInt().coerceAtLeast(1)
            }.getOrDefault(-1)
        }
    }
}
