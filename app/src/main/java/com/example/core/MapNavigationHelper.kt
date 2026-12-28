package com.example.core

import android.content.Context
import android.content.Intent
import android.net.Uri

fun openGoogleMapsDirections(
    context: Context,
    latitude: Double,
    longitude: Double,
    label: String,
    onError: (String) -> Unit,
) {
    val uri = Uri.parse(
        "geo:$latitude,$longitude?q=${Uri.encode(label)}"
    )
    val googleMapsIntent = Intent(Intent.ACTION_VIEW, uri).apply {
        setPackage("com.google.android.apps.maps")
    }
    try {
        context.startActivity(googleMapsIntent)
    } catch (_: Exception) {
        val fallback = Intent(Intent.ACTION_VIEW, uri)
        try {
            context.startActivity(fallback)
        } catch (_: Exception) {
            onError("No map app installed to open directions.")
        }
    }
}

fun openPhoneDialer(
    context: Context,
    phoneNumber: String,
    onError: (String) -> Unit,
) {
    val sanitized = phoneNumber.filter { it.isDigit() || it == '+' }
    if (sanitized.length < 7) {
        onError("Phone number is not available yet.")
        return
    }
    val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:$sanitized"))
    try {
        context.startActivity(intent)
    } catch (_: Exception) {
        onError("No dialer app available on this device.")
    }
}

fun openSmsComposer(
    context: Context,
    phoneNumber: String,
    message: String,
    onError: (String) -> Unit,
) {
    val sanitized = phoneNumber.filter { it.isDigit() || it == '+' }
    if (sanitized.length < 7) {
        onError("Phone number is not available yet.")
        return
    }
    val intent = Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:$sanitized")).apply {
        putExtra("sms_body", message)
    }
    try {
        context.startActivity(intent)
    } catch (_: Exception) {
        onError("No SMS app available on this device.")
    }
}
