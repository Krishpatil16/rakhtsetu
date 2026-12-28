package com.example.core

import android.util.Log
import com.example.data.KhoonSetuRepository
import com.google.firebase.Firebase
import com.google.firebase.auth.auth
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

/**
 * Handles Firebase Cloud Messaging token updates and incoming emergency blood alerts
 * when the app is in background or triggered by the deployed Cloud Function.
 */
class KhoonSetuMessagingService : FirebaseMessagingService() {

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    @Suppress("OVERRIDE_DEPRECATION")
    override fun onNewToken(token: String) {
        super.onNewToken(token)
        if (token.isBlank()) return
        val uid = Firebase.auth.currentUser?.uid ?: return
        serviceScope.launch {
            try {
                KhoonSetuRepository(applicationContext).saveFcmToken(token)
            } catch (e: Exception) {
                Log.w("KhoonSetuFCM", "Failed to save refreshed FCM token for $uid", e)
            }
        }
    }

    override fun onMessageReceived(message: RemoteMessage) {
        super.onMessageReceived(message)
        val data = message.data
        val requestId = data["requestId"].orEmpty()
        val bloodGroup = data["bloodGroup"].orEmpty()
        val priority = data["priority"].orEmpty()
        val hospitalName = data["hospitalName"].orEmpty()
        val city = data["city"].orEmpty()
        val units = data["units"]?.toIntOrNull() ?: 1

        val title = message.notification?.title
            ?: if (bloodGroup.isNotBlank()) "Urgent: $bloodGroup needed (${units}u)" else "Urgent blood request"
        val body = message.notification?.body
            ?: if (hospitalName.isNotBlank()) "$hospitalName, $city — Tap to respond" else "Open Rakhtsetu to help a nearby patient."

        LocalNotificationHelper.showFcmEmergencyAlert(
            context = applicationContext,
            notificationKey = requestId.ifBlank { message.messageId ?: System.currentTimeMillis().toString() },
            title = title,
            body = body,
            priorityRaw = priority,
            requestId = requestId
        )
    }
}
