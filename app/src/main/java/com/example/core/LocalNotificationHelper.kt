package com.example.core

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.example.MainActivity
import com.example.R
import com.example.model.BloodRequest
import com.example.model.EmergencyPriority

object LocalNotificationHelper {
    const val CHANNEL_ID = "khoon_setu_emergency"
    private const val CHANNEL_NAME = "Emergency Blood Alerts"
    private const val CHANNEL_DESC = "Urgent nearby blood donation requests from hospitals and patients."

    fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = context.getSystemService(NotificationManager::class.java) ?: return
            if (manager.getNotificationChannel(CHANNEL_ID) == null) {
                val channel = NotificationChannel(
                    CHANNEL_ID,
                    CHANNEL_NAME,
                    NotificationManager.IMPORTANCE_HIGH
                ).apply {
                    description = CHANNEL_DESC
                    enableVibration(true)
                }
                manager.createNotificationChannel(channel)
            }
        }
    }

    fun hasNotificationPermission(context: Context): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }

    fun showUrgentBloodAlert(context: Context, request: BloodRequest) {
        val priority = EmergencyPriority.fromRaw(request.priority)
        showFcmEmergencyAlert(
            context = context,
            notificationKey = request.id.ifBlank { "${request.hospitalName}_${request.bloodGroup}" },
            title = "${priority.badge}: ${request.bloodGroup} needed (${request.units}u)",
            body = "${request.hospitalName}, ${request.city} — Tap to view map and respond",
            priorityRaw = request.priority,
            requestId = request.id,
        )
    }

    fun showFcmEmergencyAlert(
        context: Context,
        notificationKey: String,
        title: String,
        body: String,
        priorityRaw: String,
        requestId: String,
    ) {
        ensureChannel(context)
        if (!hasNotificationPermission(context)) return

        val openIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            if (requestId.isNotBlank()) putExtra("alert_request_id", requestId)
        }
        val pendingIntent = PendingIntent.getActivity(
            context,
            notificationKey.hashCode(),
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val isCritical = priorityRaw == EmergencyPriority.RED_CRITICAL.name
        val notification = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(if (isCritical) NotificationCompat.PRIORITY_MAX else NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)
            .build()

        try {
            NotificationManagerCompat.from(context).notify(notificationKey.hashCode(), notification)
        } catch (_: SecurityException) {
            // Permission may have been revoked between check and post
        }
    }
}
