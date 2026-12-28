package com.example.ui.components

import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bloodtype
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.LocationCity
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.example.data.IndiaCitiesDirectory
import com.example.data.IndiaCity
import com.example.model.EmergencyPriority
import com.example.model.RequestStatus
import com.example.ui.theme.semantic
import com.google.firebase.Timestamp
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.TimeUnit

fun relativeTimeLabel(timestamp: Timestamp?): String {
    val millis = timestamp?.toDate()?.time ?: return "Just now"
    val diff = (System.currentTimeMillis() - millis).coerceAtLeast(0L)
    val minutes = TimeUnit.MILLISECONDS.toMinutes(diff)
    val hours = TimeUnit.MILLISECONDS.toHours(diff)
    val days = TimeUnit.MILLISECONDS.toDays(diff)
    return when {
        minutes < 1 -> "abhi"
        minutes < 60 -> "$minutes min pehle"
        hours < 24 -> "$hours hr pehle"
        days == 1L -> "1 day ago"
        else -> "$days days ago"
    }
}

fun formatShortDate(millis: Long): String {
    if (millis <= 0L) return "Never donated"
    val formatter = SimpleDateFormat("dd MMM yyyy", Locale.getDefault())
    return formatter.format(Date(millis))
}

@Composable
fun PriorityBadge(
    priority: EmergencyPriority,
    modifier: Modifier = Modifier,
) {
    val sem = MaterialTheme.semantic
    val (bg, fg) = when (priority) {
        EmergencyPriority.RED_CRITICAL -> sem.actionSoft to sem.action
        EmergencyPriority.ORANGE_URGENT -> sem.urgentSoft to sem.urgent
        EmergencyPriority.YELLOW_NORMAL -> MaterialTheme.colorScheme.surfaceVariant to sem.mutedText
    }
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(999.dp),
        color = bg,
    ) {
        Text(
            text = priority.badge,
            style = MaterialTheme.typography.labelSmall,
            color = fg,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
            maxLines = 1,
            softWrap = false,
        )
    }
}

@Composable
fun StatusPill(
    status: RequestStatus,
    modifier: Modifier = Modifier,
) {
    val sem = MaterialTheme.semantic
    val (bg, fg) = when (status) {
        RequestStatus.ACTIVE -> sem.brandSoft to sem.brand
        RequestStatus.FULFILLED -> sem.safeSoft to sem.safe
        RequestStatus.CANCELLED -> MaterialTheme.colorScheme.surfaceVariant to sem.mutedText
        RequestStatus.FLAGGED_CLOSED -> sem.urgentSoft to sem.urgent
    }
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(999.dp),
        color = bg,
    ) {
        Text(
            text = status.label,
            style = MaterialTheme.typography.labelSmall,
            color = fg,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
            maxLines = 1,
        )
    }
}

/**
 * Reusable GPU-cheap pressed-state scale modifier (0.97f on press) for tactile buttons.
 */
@Composable
fun Modifier.pressScale(pressed: Boolean): Modifier {
    val scale by animateFloatAsState(
        targetValue = if (pressed) 0.97f else 1f,
        animationSpec = tween(durationMillis = 120),
        label = "press_scale",
    )
    return this.graphicsLayer {
        scaleX = scale
        scaleY = scale
    }
}

/**
 * Teardrop blood drop badge matching the approved Khoon Setu sketch.
 */
@Composable
fun BloodGroupDrop(
    bloodGroup: String,
    sizeDp: Int = 56,
    highlight: Boolean = true,
) {
    val sem = MaterialTheme.semantic
    val dropColor = if (highlight) sem.brand else sem.brandSoft
    val textColor = if (highlight) sem.onBrand else sem.brand
    Box(
        modifier = Modifier.size(sizeDp.dp),
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.size(sizeDp.dp)) {
            val w = size.width
            val h = size.height
            val path = Path().apply {
                moveTo(w * 0.5f, h * 0.04f)
                cubicTo(w * 0.5f, h * 0.04f, w * 0.94f, h * 0.48f, w * 0.92f, h * 0.64f)
                cubicTo(w * 0.90f, h * 0.86f, w * 0.72f, h * 0.97f, w * 0.5f, h * 0.97f)
                cubicTo(w * 0.28f, h * 0.97f, w * 0.10f, h * 0.86f, w * 0.08f, h * 0.64f)
                cubicTo(w * 0.06f, h * 0.48f, w * 0.5f, h * 0.04f, w * 0.5f, h * 0.04f)
                close()
            }
            drawPath(path = path, color = dropColor)
        }
        Text(
            text = bloodGroup.ifBlank { "?" },
            color = textColor,
            fontWeight = FontWeight.Bold,
            fontSize = (sizeDp * 0.28f).sp,
            maxLines = 1,
            softWrap = false,
            modifier = Modifier.padding(top = (sizeDp * 0.18f).dp),
        )
    }
}

@Composable
fun VerifiedBadge(modifier: Modifier = Modifier) {
    val sem = MaterialTheme.semantic
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(999.dp),
        color = sem.safeSoft
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(3.dp)
        ) {
            Icon(Icons.Default.Verified, contentDescription = "Verified", tint = sem.safe, modifier = Modifier.size(12.dp))
            Text(
                text = "Verified",
                style = MaterialTheme.typography.labelSmall,
                color = sem.safe,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
            )
        }
    }
}

@Composable
fun MetricTile(
    label: String,
    value: String,
    icon: ImageVector,
    accent: Color = MaterialTheme.semantic.brand,
    subtitle: String? = null,
    modifier: Modifier = Modifier,
) {
    Card(
        modifier = modifier,
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(28.dp)
                        .clip(CircleShape)
                        .background(accent.copy(alpha = 0.14f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(icon, contentDescription = label, tint = accent, modifier = Modifier.size(15.dp))
                }
                Text(
                    text = label,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            Spacer(Modifier.height(8.dp))
            Text(
                text = value,
                style = MaterialTheme.typography.headlineMedium,
                color = MaterialTheme.colorScheme.onSurface,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
            )
            if (!subtitle.isNullOrBlank()) {
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

@Composable
fun SectionHeader(
    title: String,
    subtitle: String? = null,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleLarge,
                color = MaterialTheme.colorScheme.onBackground,
            )
            if (!subtitle.isNullOrBlank()) {
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
        if (actionLabel != null && onAction != null) {
            TextButton(onClick = onAction, modifier = Modifier.minimumInteractiveComponentSize()) {
                Text(
                    text = actionLabel,
                    style = MaterialTheme.typography.labelLarge,
                    color = MaterialTheme.semantic.brand,
                )
            }
        }
    }
}

@Composable
fun ClinicalSafetyNotice(text: String) {
    val sem = MaterialTheme.semantic
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        color = sem.brandSoft,
    ) {
        Row(
            modifier = Modifier.padding(12.dp),
            verticalAlignment = Alignment.Top,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Icon(
                Icons.Default.Bloodtype,
                contentDescription = "Safety note",
                tint = sem.brand,
                modifier = Modifier.size(18.dp).padding(top = 1.dp)
            )
            Text(
                text = text,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurface,
            )
        }
    }
}

@Composable
fun EmptyStateCard(
    icon: ImageVector,
    title: String,
    subtitle: String,
) {
    val sem = MaterialTheme.semantic
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
    ) {
        Column(
            modifier = Modifier.padding(28.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(52.dp)
                    .clip(CircleShape)
                    .background(sem.brandSoft),
                contentAlignment = Alignment.Center
            ) {
                Icon(icon, contentDescription = title, tint = sem.brand, modifier = Modifier.size(26.dp))
            }
            Text(
                title,
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onSurface,
                textAlign = TextAlign.Center,
            )
            Text(
                subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
            )
        }
    }
}

@Composable
fun SelectablePill(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    selectedContainerColor: Color = MaterialTheme.semantic.brand,
    selectedContentColor: Color = MaterialTheme.semantic.onBrand,
) {
    val bg = if (selected) selectedContainerColor else MaterialTheme.colorScheme.surface
    val fg = if (selected) selectedContentColor else MaterialTheme.colorScheme.onSurface
    val borderColor = if (selected) selectedContainerColor else MaterialTheme.colorScheme.outlineVariant
    Box(
        modifier = modifier
            .minimumInteractiveComponentSize()
            .heightIn(min = 48.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(bg)
            .border(1.dp, borderColor, RoundedCornerShape(12.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 10.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelLarge,
            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
            color = fg,
            maxLines = 1,
            softWrap = false,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

/**
 * Searchable dialog picker covering 115+ Indian cities across every state and UT.
 */
@Composable
fun SearchableCityPickerDialog(
    currentCity: String,
    onDismiss: () -> Unit,
    onCitySelected: (IndiaCity) -> Unit,
) {
    var query by remember { mutableStateOf("") }
    val filtered = remember(query) { IndiaCitiesDirectory.search(query, limit = 60) }
    val sem = MaterialTheme.semantic

    Dialog(onDismissRequest = onDismiss) {
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(22.dp),
            color = MaterialTheme.colorScheme.surface,
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        "Choose city",
                        style = MaterialTheme.typography.titleLarge,
                        color = MaterialTheme.colorScheme.onSurface,
                    )
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Default.Close, contentDescription = "Close")
                    }
                }
                OutlinedTextField(
                    value = query,
                    onValueChange = { query = it },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                    placeholder = { Text("Search city or state") },
                    leadingIcon = { Icon(Icons.Default.Search, contentDescription = "Search") },
                    shape = RoundedCornerShape(14.dp),
                )
                LazyColumn(
                    modifier = Modifier.fillMaxWidth().heightIn(max = 320.dp),
                ) {
                    items(filtered, key = { it.label }) { city ->
                        val isSelected = city.name.equals(currentCity, ignoreCase = true)
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { onCitySelected(city) }
                                .padding(horizontal = 8.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Icon(
                                Icons.Default.LocationCity,
                                contentDescription = null,
                                tint = if (isSelected) sem.brand else sem.mutedText,
                                modifier = Modifier.size(18.dp)
                            )
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    city.name,
                                    style = MaterialTheme.typography.titleMedium,
                                    color = if (isSelected) sem.brand else MaterialTheme.colorScheme.onSurface,
                                )
                                Text(
                                    city.state,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = sem.mutedText,
                                )
                            }
                        }
                        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    }
                }
            }
        }
    }
}
