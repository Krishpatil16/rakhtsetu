package com.example.ui.screens

import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.HealthAndSafety
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SuggestionChip
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.EducationContent
import com.example.model.AiChatMessage
import com.example.ui.components.ClinicalSafetyNotice
import com.example.ui.theme.semantic

@Composable
fun AiAssistantScreen(
    messages: List<AiChatMessage>,
    isStreaming: Boolean,
    onSendMessage: (String) -> Unit,
) {
    val sem = MaterialTheme.semantic
    var input by rememberSaveable { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .imePadding()
    ) {
        Column(modifier = Modifier.padding(horizontal = 16.dp, vertical = 14.dp)) {
            Text(
                text = "Help",
                style = MaterialTheme.typography.headlineMedium,
                color = sem.brand,
            )
            Text(
                text = "Blood compatibility, NBTC rules, and donation safety",
                style = MaterialTheme.typography.bodySmall,
                color = sem.mutedText,
            )
        }

        LazyColumn(
            modifier = Modifier.weight(1f),
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            item {
                ClinicalSafetyNotice("Always verify final cross-matching and donor eligibility at a licensed hospital blood bank.")
            }

            // Quick safety guide cards
            item {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    EducationContent.safetyTips.take(4).forEach { tip ->
                        Surface(
                            modifier = Modifier.padding(vertical = 2.dp),
                            shape = RoundedCornerShape(14.dp),
                            color = MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
                        ) {
                            Column(
                                modifier = Modifier.padding(12.dp).size(width = 210.dp, height = 96.dp),
                                verticalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Icon(Icons.Default.HealthAndSafety, contentDescription = null, tint = sem.safe, modifier = Modifier.size(16.dp))
                                    Text(tip.category, style = MaterialTheme.typography.labelSmall, color = sem.safe, fontWeight = FontWeight.Bold)
                                }
                                Text(tip.title, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface, maxLines = 1)
                                Text(tip.summary, style = MaterialTheme.typography.bodySmall, color = sem.mutedText, maxLines = 3)
                            }
                        }
                    }
                }
            }

            // Suggested question chips
            item {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    EducationContent.quickQuestions.forEach { q ->
                        SuggestionChip(
                            onClick = { onSendMessage(q) },
                            label = { Text(q, style = MaterialTheme.typography.bodySmall, maxLines = 1) }
                        )
                    }
                }
            }

            items(messages, key = { it.id }) { msg ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .animateItem(
                            fadeInSpec = tween(220),
                            fadeOutSpec = tween(150),
                        ),
                    horizontalArrangement = if (msg.isUser) Arrangement.End else Arrangement.Start
                ) {
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = when {
                            msg.isUser -> sem.brand
                            msg.isError -> sem.actionSoft
                            else -> MaterialTheme.colorScheme.surface
                        },
                        border = if (msg.isUser) null else BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                        modifier = Modifier
                            .fillMaxWidth(0.86f)
                            .animateContentSize(animationSpec = tween(180))
                    ) {
                        if (!msg.isUser && msg.text.isBlank() && isStreaming) {
                            Row(modifier = Modifier.padding(14.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                CircularProgressIndicator(modifier = Modifier.size(16.dp), strokeWidth = 2.dp, color = sem.brand)
                                Text("Thinking...", style = MaterialTheme.typography.bodySmall, color = sem.mutedText)
                            }
                        } else {
                            Text(
                                text = msg.text,
                                style = MaterialTheme.typography.bodyMedium,
                                color = when {
                                    msg.isUser -> sem.onBrand
                                    msg.isError -> sem.action
                                    else -> MaterialTheme.colorScheme.onSurface
                                },
                                modifier = Modifier.padding(12.dp)
                            )
                        }
                    }
                }
            }
        }

        // Composer
        Surface(
            color = MaterialTheme.colorScheme.surface,
            tonalElevation = 2.dp,
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedTextField(
                    value = input,
                    onValueChange = { input = it },
                    modifier = Modifier.weight(1f).testTag("help_chat_input"),
                    placeholder = { Text("Ask about blood donation...") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                )
                IconButton(
                    onClick = {
                        val text = input.trim()
                        if (text.isNotEmpty() && !isStreaming) {
                            input = ""
                            onSendMessage(text)
                        }
                    },
                    enabled = input.isNotBlank() && !isStreaming,
                    modifier = Modifier.testTag("help_chat_send")
                ) {
                    Icon(
                        Icons.AutoMirrored.Filled.Send,
                        contentDescription = "Send",
                        tint = if (input.isNotBlank() && !isStreaming) sem.brand else sem.mutedText
                    )
                }
            }
        }
    }
}
