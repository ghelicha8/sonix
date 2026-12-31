package com.sonix.noteshield

import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.ConnectivityManager
import android.net.LinkProperties
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.VpnService
import android.os.Build
import android.os.ParcelFileDescriptor
import android.util.Log
import androidx.core.app.NotificationCompat
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager
import io.nekohasekai.libbox.BridgeOptions
import io.nekohasekai.libbox.BridgeSession
import io.nekohasekai.libbox.CommandServer
import io.nekohasekai.libbox.CommandServerHandler
import io.nekohasekai.libbox.ConnectionOwner
import io.nekohasekai.libbox.InterfaceUpdateListener
import io.nekohasekai.libbox.Libbox
import io.nekohasekai.libbox.LocalDNSTransport
import io.nekohasekai.libbox.NeighborUpdateListener
import io.nekohasekai.libbox.NetworkInterface
import io.nekohasekai.libbox.NetworkInterfaceIterator
import io.nekohasekai.libbox.OverrideOptions
import io.nekohasekai.libbox.PlatformInterface
import io.nekohasekai.libbox.PlatformUser
import io.nekohasekai.libbox.SetupOptions
import io.nekohasekai.libbox.ShellSession
import io.nekohasekai.libbox.StringIterator
import io.nekohasekai.libbox.SystemProxyStatus
import io.nekohasekai.libbox.TunOptions
import io.nekohasekai.libbox.WIFIState
import java.io.File
import java.net.InetSocketAddress
import java.net.Socket
import java.util.concurrent.Executors

/**
 * Production Android VpnService for Sonix Note Shield powered by `sing-box` (`libbox.aar`).
 * Uses strict Per-App Split Tunneling (`builder.addAllowedApplication(packageName)`) so ONLY Sonix
 * traffic routes through the selected VLESS / VMess / Trojan / Shadowsocks / Hysteria2 / SOCKS5 proxy!
 */
class NoteShieldVpnService : VpnService(), PlatformInterface, CommandServerHandler {
    private var tunInterface: ParcelFileDescriptor? = null
    private var commandServer: CommandServer? = null
    private var networkCallback: ConnectivityManager.NetworkCallback? = null
    private val serviceExecutor = Executors.newSingleThreadExecutor()

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val action = intent?.action ?: ACTION_START
        if (action == ACTION_STOP) {
            stopTunnel()
            stopSelf()
            return START_NOT_STICKY
        }

        val configJson = intent?.getStringExtra(EXTRA_CONFIG_JSON) ?: return START_NOT_STICKY
        val nodeName = intent.getStringExtra(EXTRA_NODE_NAME) ?: "Note Shield"
        val protocol = intent.getStringExtra(EXTRA_PROTOCOL) ?: "VLESS"

        promoteToForeground(nodeName, protocol)
        serviceExecutor.execute {
            startSingBoxTunnel(configJson, nodeName, protocol)
        }
        return START_STICKY
    }

    private fun promoteToForeground(nodeName: String, protocol: String) {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Sonix Note Shield VPN",
                NotificationManager.IMPORTANCE_LOW
            )
            nm.createNotificationChannel(channel)
        }
        val notif: Notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Sonix Note Shield Connected")
            .setContentText("$protocol • $nodeName (Per-App Split Tunnel)")
            .setSmallIcon(android.R.drawable.ic_lock_lock)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(NOTIFICATION_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        } else {
            startForeground(NOTIFICATION_ID, notif)
        }
    }

    private fun ensureLibboxInitialized() {
        if (libboxInitialized) return
        synchronized(LOCK) {
            if (libboxInitialized) return
            val baseDir = File(filesDir, "noteshield").apply { mkdirs() }
            val workDir = File(baseDir, "work").apply { mkdirs() }
            val tempDir = File(cacheDir, "noteshield-tmp").apply { mkdirs() }
            val options = SetupOptions().apply {
                basePath = baseDir.absolutePath
                workingPath = workDir.absolutePath
                tempPath = tempDir.absolutePath
                fixAndroidStack = true
            }
            Libbox.setup(options)
            libboxInitialized = true
        }
    }

    private fun startSingBoxTunnel(configJson: String, nodeName: String, protocol: String) {
        try {
            stopTunnelInternal()
            lastError = null
            ensureLibboxInitialized()

            val server = Libbox.newCommandServer(this, this)
            server.start()
            val overrides = OverrideOptions().apply {
                autoRedirect = false
            }
            server.startOrReloadService(configJson, overrides)
            commandServer = server

            activeNodeName = nodeName
            activeProtocol = protocol
            connectedSinceMs = System.currentTimeMillis()
            isRunning = true
            Log.i(TAG, "Note Shield sing-box tunnel active ($protocol -> $nodeName)")
        } catch (err: Throwable) {
            Log.e(TAG, "Note Shield tunnel failed: ${err.message}", err)
            lastError = err.message ?: "Failed to start sing-box VPN tunnel"
            stopTunnelInternal()
            stopSelf()
        }
    }

    private fun stopTunnelInternal() {
        isRunning = false
        connectedSinceMs = 0L
        runCatching {
            networkCallback?.let { cb ->
                val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
                cm.unregisterNetworkCallback(cb)
            }
        }
        networkCallback = null
        runCatching { commandServer?.closeService() }
        runCatching { commandServer?.close() }
        commandServer = null
        runCatching { tunInterface?.close() }
        tunInterface = null
    }

    private fun stopTunnel() {
        serviceExecutor.execute {
            stopTunnelInternal()
        }
        @Suppress("DEPRECATION")
        runCatching { stopForeground(true) }
    }

    override fun onRevoke() {
        stopTunnel()
        super.onRevoke()
    }

    override fun onDestroy() {
        stopTunnel()
        serviceExecutor.shutdown()
        super.onDestroy()
    }

    // ===== libbox PlatformInterface implementation =====

    override fun usePlatformAutoDetectInterfaceControl(): Boolean = true

    override fun autoDetectInterfaceControl(fd: Int) {
        protect(fd)
    }

    override fun openTun(options: TunOptions): Int {
        val builder = Builder()
            .setSession("Sonix Note Shield")
            .setMtu(if (options.mtu > 0) options.mtu else 1500)

        // Per-App Split Tunneling: route ONLY Sonix app traffic through Note Shield!
        runCatching {
            builder.addAllowedApplication(packageName)
        }

        var addedV4Addr = false
        val inet4 = options.inet4Address
        while (inet4 != null && inet4.hasNext()) {
            val prefix = inet4.next()
            builder.addAddress(prefix.address(), prefix.prefix())
            addedV4Addr = true
        }
        if (!addedV4Addr) {
            builder.addAddress("172.19.0.1", 30)
        }

        val inet6 = options.inet6Address
        while (inet6 != null && inet6.hasNext()) {
            val prefix = inet6.next()
            runCatching { builder.addAddress(prefix.address(), prefix.prefix()) }
        }

        var addedRoute = false
        val routes4 = options.inet4RouteAddress
        while (routes4 != null && routes4.hasNext()) {
            val r = routes4.next()
            builder.addRoute(r.address(), r.prefix())
            addedRoute = true
        }
        if (!addedRoute) {
            builder.addRoute("0.0.0.0", 0)
        }

        var addedDns = false
        runCatching {
            val dnsIter = options.dnsServerAddress
            while (dnsIter != null && dnsIter.hasNext()) {
                val dns = dnsIter.next()
                if (dns.isNotBlank()) {
                    builder.addDnsServer(dns)
                    addedDns = true
                }
            }
        }
        if (!addedDns) {
            builder.addDnsServer("1.1.1.1")
            builder.addDnsServer("8.8.8.8")
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            builder.setMetered(false)
        }

        val pfd = builder.establish()
            ?: throw IllegalStateException("Android VPN permission not granted or revoked.")
        tunInterface = pfd
        return pfd.detachFd()
    }

    override fun startDefaultInterfaceMonitor(listener: InterfaceUpdateListener) {
        val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val updateFromNetwork = { network: Network? ->
            runCatching {
                val lp: LinkProperties? = if (network != null) cm.getLinkProperties(network) else null
                val ifaceName = lp?.interfaceName
                val caps = if (network != null) cm.getNetworkCapabilities(network) else null
                val isExpensive = caps?.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED) == false
                if (!ifaceName.isNullOrBlank()) {
                    val idx = runCatching {
                        java.net.NetworkInterface.getByName(ifaceName)?.index ?: 0
                    }.getOrDefault(0)
                    listener.updateDefaultInterface(ifaceName, idx, isExpensive, false)
                }
            }
        }

        updateFromNetwork(cm.activeNetwork)

        val cb = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                updateFromNetwork(network)
            }

            override fun onLinkPropertiesChanged(network: Network, linkProperties: LinkProperties) {
                updateFromNetwork(network)
            }
        }
        networkCallback = cb
        val req = NetworkRequest.Builder()
            .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
            .addCapability(NetworkCapabilities.NET_CAPABILITY_NOT_VPN)
            .build()
        runCatching { cm.registerNetworkCallback(req, cb) }
    }

    override fun closeDefaultInterfaceMonitor(listener: InterfaceUpdateListener) {
        runCatching {
            networkCallback?.let { cb ->
                val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
                cm.unregisterNetworkCallback(cb)
            }
        }
        networkCallback = null
    }

    override fun getInterfaces(): NetworkInterfaceIterator {
        val list = mutableListOf<NetworkInterface>()
        runCatching {
            val sysIfaces = java.net.NetworkInterface.getNetworkInterfaces()
            while (sysIfaces != null && sysIfaces.hasMoreElements()) {
                val ni = sysIfaces.nextElement()
                if (!ni.isUp || ni.isLoopback) continue
                val boxNi = NetworkInterface().apply {
                    index = ni.index
                    mtu = runCatching { ni.mtu }.getOrDefault(1500)
                    name = ni.name
                }
                list.add(boxNi)
            }
        }
        return object : NetworkInterfaceIterator {
            private var pos = 0
            override fun hasNext(): Boolean = pos < list.size
            override fun next(): NetworkInterface = list[pos++]
        }
    }

    override fun includeAllNetworks(): Boolean = false
    override fun underNetworkExtension(): Boolean = false
    override fun underAppStore(): Boolean = false
    override fun usePlatformBridge(): Boolean = false
    override fun usePlatformShell(): Boolean = false
    override fun clearDNSCache() {}
    override fun registerMyInterface(name: String?) {}
    override fun readWIFIState(): WIFIState? = null
    override fun localDNSTransport(): LocalDNSTransport? = null
    override fun tailscaleHostname(): String = ""
    override fun sendNotification(notification: io.nekohasekai.libbox.Notification?) {}
    override fun cancelNotification(identifier: String?, id: Int) {}
    override fun startNeighborMonitor(listener: NeighborUpdateListener?) {}
    override fun closeNeighborMonitor(listener: NeighborUpdateListener?) {}
    override fun findConnectionOwner(
        ipProtocol: Int,
        sourceAddress: String?,
        sourcePort: Int,
        destinationAddress: String?,
        destinationPort: Int
    ): ConnectionOwner = ConnectionOwner()

    override fun checkPlatformShell() {
        throw UnsupportedOperationException("Shell not used")
    }

    override fun createBridge(options: BridgeOptions?): BridgeSession {
        throw UnsupportedOperationException("Bridge not used")
    }

    override fun lookupSFTPServer(): String = ""

    override fun lookupUser(username: String?): PlatformUser {
        throw UnsupportedOperationException("User lookup not used")
    }

    override fun openShellSession(
        user: PlatformUser?,
        command: String?,
        args: StringIterator?,
        workDir: String?,
        rows: Int,
        cols: Int
    ): ShellSession {
        throw UnsupportedOperationException("Shell not used")
    }

    override fun readSystemSSHHostKey(): String = ""

    // ===== libbox CommandServerHandler implementation =====

    override fun serviceReload() {}
    override fun serviceStop() {
        stopTunnel()
        stopSelf()
    }

    override fun getSystemProxyStatus(): SystemProxyStatus = SystemProxyStatus().apply {
        available = false
        enabled = false
    }

    override fun setSystemProxyEnabled(isEnabled: Boolean) {}
    override fun writeDebugMessage(message: String?) {
        if (!message.isNullOrBlank()) Log.d(TAG, message)
    }

    override fun connectSSHAgent(): Int = -1
    override fun triggerNativeCrash() {}

    companion object {
        private const val TAG = "SonixNoteShield"
        private const val CHANNEL_ID = "sonix_note_shield_vpn"
        private const val NOTIFICATION_ID = 7331
        private val LOCK = Any()

        const val ACTION_START = "com.sonix.noteshield.ACTION_START"
        const val ACTION_STOP = "com.sonix.noteshield.ACTION_STOP"
        const val EXTRA_CONFIG_JSON = "sonix.noteshield.CONFIG_JSON"
        const val EXTRA_NODE_NAME = "sonix.noteshield.NODE_NAME"
        const val EXTRA_PROTOCOL = "sonix.noteshield.PROTOCOL"

        @Volatile
        private var libboxInitialized = false

        @Volatile
        var isRunning: Boolean = false

        @Volatile
        var activeNodeName: String = ""

        @Volatile
        var activeProtocol: String = ""

        @Volatile
        var connectedSinceMs: Long = 0L

        @Volatile
        var lastError: String? = null

        fun getLibboxVersionSafe(): String = runCatching { Libbox.version() }.getOrDefault("1.14.10")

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

/**
 * React Native NativeModule exposing Note Shield VPN control & real TCP socket ping to TypeScript (`NativeModules.SonixNoteShield`).
 */
class NoteShieldNativeModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private val bgPool = Executors.newCachedThreadPool()
    private var pendingConfigJson: String? = null
    private var pendingNodeName: String? = null
    private var pendingProtocol: String? = null
    private var pendingConnectPromise: Promise? = null

    private val activityListener: ActivityEventListener = object : BaseActivityEventListener() {
        override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
            if (requestCode != REQ_VPN_PERMISSION) return
            val promise = pendingConnectPromise ?: return
            val cfg = pendingConfigJson
            val name = pendingNodeName ?: "Note Shield"
            val proto = pendingProtocol ?: "VLESS"
            pendingConnectPromise = null
            pendingConfigJson = null
            pendingNodeName = null
            pendingProtocol = null

            if (resultCode == Activity.RESULT_OK && !cfg.isNullOrBlank()) {
                launchVpnServiceAndAwait(cfg, name, proto, promise)
            } else {
                promise.reject("VPN_DENIED", "Android VPN permission was declined by user.")
            }
        }
    }

    init {
        reactContext.addActivityEventListener(activityListener)
    }

    override fun getName(): String = "SonixNoteShield"

    @ReactMethod
    fun connect(configJson: String, nodeName: String, protocol: String, promise: Promise) {
        val activity = reactContext.currentActivity
        val prepareIntent = VpnService.prepare(reactContext)
        if (prepareIntent != null) {
            if (activity == null) {
                promise.reject("NO_ACTIVITY", "Cannot open Android VPN consent dialog without an active screen.")
                return
            }
            pendingConfigJson = configJson
            pendingNodeName = nodeName
            pendingProtocol = protocol
            pendingConnectPromise = promise
            activity.startActivityForResult(prepareIntent, REQ_VPN_PERMISSION)
            return
        }
        launchVpnServiceAndAwait(configJson, nodeName, protocol, promise)
    }

    private fun launchVpnServiceAndAwait(
        configJson: String,
        nodeName: String,
        protocol: String,
        promise: Promise
    ) {
        NoteShieldVpnService.lastError = null
        val intent = Intent(reactContext, NoteShieldVpnService::class.java).apply {
            action = NoteShieldVpnService.ACTION_START
            putExtra(NoteShieldVpnService.EXTRA_CONFIG_JSON, configJson)
            putExtra(NoteShieldVpnService.EXTRA_NODE_NAME, nodeName)
            putExtra(NoteShieldVpnService.EXTRA_PROTOCOL, protocol)
        }
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                reactContext.startForegroundService(intent)
            } else {
                reactContext.startService(intent)
            }
        } catch (e: Throwable) {
            promise.reject("VPN_START_FAILED", e.message ?: "Failed to start NoteShieldVpnService")
            return
        }

        bgPool.execute {
            val deadline = System.currentTimeMillis() + 3000L
            while (System.currentTimeMillis() < deadline) {
                if (NoteShieldVpnService.isRunning || NoteShieldVpnService.lastError != null) break
                Thread.sleep(100)
            }
            val map = Arguments.createMap().apply {
                putBoolean("connected", NoteShieldVpnService.isRunning)
                putString("nodeName", NoteShieldVpnService.activeNodeName)
                putString("protocol", NoteShieldVpnService.activeProtocol)
                putString("engine", "sing-box")
                putString("libboxVersion", NoteShieldVpnService.getLibboxVersionSafe())
                putString("lastError", NoteShieldVpnService.lastError)
            }
            if (NoteShieldVpnService.isRunning) {
                promise.resolve(map)
            } else {
                promise.reject(
                    "VPN_TUNNEL_ERROR",
                    NoteShieldVpnService.lastError ?: "Tunnel did not establish within 3 seconds."
                )
            }
        }
    }

    @ReactMethod
    fun disconnect(promise: Promise) {
        val intent = Intent(reactContext, NoteShieldVpnService::class.java).apply {
            action = NoteShieldVpnService.ACTION_STOP
        }
        runCatching { reactContext.startService(intent) }
        val map = Arguments.createMap().apply {
            putBoolean("connected", false)
            putString("engine", "sing-box")
        }
        promise.resolve(map)
    }

    @ReactMethod
    fun getStatus(promise: Promise) {
        val uptimeSec = if (NoteShieldVpnService.isRunning && NoteShieldVpnService.connectedSinceMs > 0L) {
            ((System.currentTimeMillis() - NoteShieldVpnService.connectedSinceMs) / 1000L).toInt()
        } else 0
        val map = Arguments.createMap().apply {
            putBoolean("connected", NoteShieldVpnService.isRunning)
            putString("nodeName", NoteShieldVpnService.activeNodeName)
            putString("protocol", NoteShieldVpnService.activeProtocol)
            putString("engine", "sing-box")
            putString("libboxVersion", NoteShieldVpnService.getLibboxVersionSafe())
            putString("lastError", NoteShieldVpnService.lastError)
            putInt("uptimeSec", uptimeSec)
        }
        promise.resolve(map)
    }

    @ReactMethod
    fun measureTcpPing(host: String, port: Int, timeoutMs: Int, promise: Promise) {
        bgPool.execute {
            val ms = NoteShieldVpnService.measureTcpPingMs(host, port, timeoutMs.coerceIn(500, 6000))
            promise.resolve(ms)
        }
    }

    companion object {
        private const val REQ_VPN_PERMISSION = 9481
    }
}

class NoteShieldPackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
        listOf(NoteShieldNativeModule(reactContext))

    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
        emptyList()
}
