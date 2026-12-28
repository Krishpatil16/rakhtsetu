package com.example.data

import android.util.Log
import com.example.model.AiChatMessage
import com.example.model.AiRequestAssessment
import com.example.model.EmergencyPriority
import com.google.firebase.Firebase
import com.google.firebase.ai.GenerativeModel
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.Content
import com.google.firebase.ai.type.QuotaExceededException
import com.google.firebase.ai.type.RequestTimeoutException
import com.google.firebase.ai.type.Schema
import com.google.firebase.ai.type.ServerException
import com.google.firebase.ai.type.ThinkingLevel
import com.google.firebase.ai.type.content
import com.google.firebase.ai.type.generationConfig
import com.google.firebase.ai.type.thinkingConfig
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withTimeout
import org.json.JSONObject

private const val TAG = "KhoonSetuAI"
private const val PRIMARY_TIMEOUT_MS = 25_000L
private const val FALLBACK_TIMEOUT_MS = 35_000L

private val TRANSIENT_HTTP_STATUS_REGEX = Regex("\\b(?:429|503|504)\\b")
private val NON_TRANSIENT_HTTP_STATUS_REGEX = Regex("\\b(?:400|401|403)\\b")
private val TRANSIENT_SERVER_ERROR_PHRASES = listOf(
    "unavailable",
    "overloaded",
    "high demand",
    "resource exhausted",
    "resource_exhausted",
    "quota",
    "rate limit",
    "too many requests",
    "deadline exceeded",
)

private const val ASSISTANT_SYSTEM_INSTRUCTION = """
You are Rakhtsetu AI Emergency Assistant ("Ek Connection, Kisi Ki Nayi Zindagi.").
You help patients, voluntary donors, and hospital blood banks across India:
1. Explain clearly how to create an emergency blood request and choose the right blood component.
2. Explain clinically sound ABO/Rh compatibility basics (always remind users that final cross-matching and donor eligibility MUST be confirmed by qualified blood bank professionals).
3. Guide users to Rakhtsetu features: Smart Matching, Nearby Donor Map, Emergency Priority (RED Critical / ORANGE Urgent / YELLOW Normal), Donor Availability, and Hospital Blood Storage (with urgent out-of-stock alerts).
4. Keep answers concise, calm, actionable, and empathetic — formatted with short bullets when helpful.
5. Never promise or claim an SMS/email/push alert has been physically delivered unless confirmed by a real service.
"""

private val ASSESSMENT_SCHEMA = Schema.obj(
    properties = mapOf(
        "suggestedPriority" to Schema.enumeration(
            values = listOf("RED_CRITICAL", "ORANGE_URGENT", "YELLOW_NORMAL"),
            description = "Suggested emergency triage priority based on clinical cues."
        ),
        "urgencyRationale" to Schema.string(
            description = "Concise one-sentence clinical reasoning for the urgency suggestion."
        ),
        "fraudRiskScore" to Schema.integer(
            description = "Integer risk score 0 to 100 estimating whether request warrants admin verification. Never auto-reject genuine emergencies."
        ),
        "fraudFlags" to Schema.array(
            items = Schema.string(),
            description = "Zero to three brief anomaly cues requiring human verification, empty if normal."
        ),
        "recommendedNextStep" to Schema.string(
            description = "Actionable next step for the requester or hospital blood bank coordinator."
        ),
    )
)

class AiEmergencyService {

    private val systemPrompt = content { text(ASSISTANT_SYSTEM_INSTRUCTION) }

    private fun buildChatModel(modelName: String, level: ThinkingLevel): GenerativeModel =
        Firebase.ai.generativeModel(
            modelName = modelName,
            systemInstruction = systemPrompt,
            generationConfig = generationConfig {
                thinkingConfig = thinkingConfig {
                    thinkingLevel = level
                }
            }
        )

    private fun buildClassifierModel(modelName: String, level: ThinkingLevel): GenerativeModel =
        Firebase.ai.generativeModel(
            modelName = modelName,
            systemInstruction = content {
                text(
                    "You triage blood donation requests for Rakhtsetu in India. " +
                        "Output valid JSON strictly matching the schema. Remind users medical staff make the final decision. " +
                        "Flag suspicious payment requests or abnormal quantities, but never dismiss genuine emergencies."
                )
            },
            generationConfig = generationConfig {
                responseMimeType = "application/json"
                responseSchema = ASSESSMENT_SCHEMA
                maxOutputTokens = 4096
                thinkingConfig = thinkingConfig {
                    thinkingLevel = level
                }
            }
        )

    // Lazily initialized so Firebase.ai is only evaluated on first inference.
    private val primaryChatModel by lazy {
        buildChatModel("gemini-4-hydrogen", ThinkingLevel.LOW)
    }
    private val fallbackChatModel by lazy {
        buildChatModel("gemini-3.5-flash-lite", ThinkingLevel.MINIMAL)
    }

    private val primaryClassifierModel by lazy {
        buildClassifierModel("gemini-4-hydrogen", ThinkingLevel.LOW)
    }
    private val fallbackClassifierModel by lazy {
        buildClassifierModel("gemini-3.5-flash-lite", ThinkingLevel.MINIMAL)
    }

    private fun isTransientAiFailure(e: Exception): Boolean {
        if (e is RequestTimeoutException || e is QuotaExceededException) return true
        if (e is ServerException) {
            val message = e.message.orEmpty().lowercase()
            if ("app check" in message || NON_TRANSIENT_HTTP_STATUS_REGEX.containsMatchIn(message)) {
                return false
            }
            return TRANSIENT_HTTP_STATUS_REGEX.containsMatchIn(message) ||
                TRANSIENT_SERVER_ERROR_PHRASES.any { it in message }
        }
        return false
    }

    private suspend fun <T> runWithFallback(
        primary: GenerativeModel,
        fallback: GenerativeModel,
        block: suspend (GenerativeModel) -> T
    ): T {
        try {
            return withTimeout(PRIMARY_TIMEOUT_MS) { block(primary) }
        } catch (e: TimeoutCancellationException) {
            currentCoroutineContext().ensureActive()
            Log.w(TAG, "Primary model timed out after ${PRIMARY_TIMEOUT_MS}ms; failing over", e)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            if (!isTransientAiFailure(e)) throw e
            Log.w(TAG, "Primary model hit transient error; failing over", e)
        }
        return withTimeout(FALLBACK_TIMEOUT_MS) { block(fallback) }
    }

    suspend fun streamAssistantReply(
        historyMessages: List<AiChatMessage>,
        userMessage: String,
        contextSummary: String,
        onChunk: (String) -> Unit,
    ): String {
        val history: List<Content> = historyMessages
            .filter { !it.isError && it.text.isNotBlank() }
            .takeLast(10)
            .map { msg ->
                content(if (msg.isUser) "user" else "model") { text(msg.text) }
            }

        val enrichedPrompt = if (contextSummary.isNotBlank()) {
            "Current app context: $contextSummary\n\nUser question: $userMessage"
        } else {
            userMessage
        }

        return runWithFallback(primaryChatModel, fallbackChatModel) { model ->
            val chat = model.startChat(history = history)
            val buffer = StringBuilder()
            chat.sendMessageStream(enrichedPrompt).collect { chunk ->
                val delta = chunk.text
                if (!delta.isNullOrEmpty()) {
                    buffer.append(delta)
                    onChunk(buffer.toString())
                }
            }
            buffer.toString().trim()
        }
    }

    suspend fun classifyBloodRequest(
        bloodGroup: String,
        component: String,
        units: Int,
        hospitalName: String,
        city: String,
        selectedPriority: EmergencyPriority,
        notes: String,
    ): AiRequestAssessment {
        val prompt = """
            Assess this blood donation request:
            - Blood group: $bloodGroup
            - Component: $component
            - Units: $units
            - Hospital: $hospitalName, $city
            - Requester selected priority: ${selectedPriority.name}
            - Notes: ${notes.ifBlank { "No additional clinical notes provided" }}
        """.trimIndent()

        val rawJson = runWithFallback(primaryClassifierModel, fallbackClassifierModel) { model ->
            val buffer = StringBuilder()
            model.generateContentStream(prompt).collect { chunk ->
                buffer.append(chunk.text.orEmpty())
            }
            buffer.toString()
        }

        if (rawJson.isBlank()) {
            throw IllegalStateException("AI classifier returned an empty response.")
        }

        val json = JSONObject(rawJson)
        val priority = EmergencyPriority.fromRaw(json.optString("suggestedPriority", selectedPriority.name))
        val rationale = json.optString("urgencyRationale", "Confirm urgency with attending clinician.")
        val fraudScore = json.optInt("fraudRiskScore", 5).coerceIn(0, 100)
        val flagsArray = json.optJSONArray("fraudFlags")
        val flags = if (flagsArray != null) {
            (0 until flagsArray.length()).mapNotNull { i ->
                flagsArray.optString(i).takeIf { it.isNotBlank() }
            }
        } else emptyList()
        val nextStep = json.optString(
            "recommendedNextStep",
            "Coordinate directly with the hospital blood bank for cross-matching."
        )

        return AiRequestAssessment(
            suggestedPriority = priority,
            urgencyRationale = rationale,
            fraudRiskScore = fraudScore,
            fraudFlags = flags,
            recommendedNextStep = nextStep,
        )
    }
}
