package com.example.model

import androidx.annotation.Keep
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.ServerTimestamp

enum class UserRole(val label: String, val shortLabel: String, val description: String) {
    PATIENT("Patient / Requester", "Patient", "Create urgent blood requests and call donors who accept"),
    DONOR("Blood Donor", "Donor", "Receive nearby emergency alerts and coordinate directly"),
    HOSPITAL("Hospital / Blood Bank", "Hospital", "Manage real blood storage units and alert nearby donors on shortage"),
    ADMIN("Administrator", "Admin", "Platform oversight: verify accounts, monitor requests, and manage site settings");

    companion object {
        fun fromRaw(raw: String?): UserRole =
            entries.firstOrNull { it.name == raw } ?: PATIENT
    }
}

enum class BiologicalSex(val label: String, val wholeBloodGapDays: Int) {
    MALE("Male", 90),
    FEMALE("Female", 120),
    OTHER("Other / Prefer not to say", 120),
    UNSET("Not selected", 120);

    companion object {
        fun fromRaw(raw: String?): BiologicalSex =
            entries.firstOrNull { it.name == raw } ?: UNSET
    }
}

enum class BloodGroup(val code: String) {
    O_NEG("O-"),
    O_POS("O+"),
    A_NEG("A-"),
    A_POS("A+"),
    B_NEG("B-"),
    B_POS("B+"),
    AB_NEG("AB-"),
    AB_POS("AB+");

    companion object {
        val allCodes: List<String> = entries.map { it.code }
        fun fromCodeOrNull(code: String?): BloodGroup? =
            entries.firstOrNull { it.code.equals(code?.trim(), ignoreCase = true) }
        fun fromCode(code: String?): BloodGroup =
            fromCodeOrNull(code) ?: O_POS
    }
}

enum class BloodComponent(val label: String, val shortLabel: String) {
    WHOLE_BLOOD("Whole Blood", "Whole Blood"),
    PACKED_RBC("Packed Red Cells (PRBC)", "PRBC"),
    PLATELETS("Platelets (SDP/RDP)", "Platelets"),
    FRESH_FROZEN_PLASMA("Fresh Frozen Plasma (FFP)", "FFP");

    companion object {
        fun fromRawOrNull(raw: String?): BloodComponent? =
            entries.firstOrNull { it.name == raw }
        fun fromRaw(raw: String?): BloodComponent =
            fromRawOrNull(raw) ?: WHOLE_BLOOD
    }
}

enum class EmergencyPriority(
    val label: String,
    val badge: String,
    val radiusKm: Double,
    val subtitle: String,
) {
    RED_CRITICAL("Critical", "Critical", 15.0, "Needed immediately (within 2 hours)"),
    ORANGE_URGENT("Urgent", "Urgent", 25.0, "Needed today (within 12 hours)"),
    YELLOW_NORMAL("Normal", "Normal", 50.0, "Scheduled transfusion (24+ hours)");

    companion object {
        fun fromRawOrNull(raw: String?): EmergencyPriority? =
            entries.firstOrNull { it.name == raw }
        fun fromRaw(raw: String?): EmergencyPriority =
            fromRawOrNull(raw) ?: ORANGE_URGENT
    }
}

enum class RequestStatus(val label: String) {
    ACTIVE("Active"),
    FULFILLED("Fulfilled"),
    CANCELLED("Cancelled"),
    FLAGGED_CLOSED("Closed (Flagged)");

    companion object {
        fun fromRaw(raw: String?): RequestStatus =
            entries.firstOrNull { it.name == raw } ?: ACTIVE
    }
}

enum class EligibilityStatus(val label: String) {
    NOT_SET("Setup pending"),
    ELIGIBLE("Eligible to donate"),
    WAITING_PERIOD("Waiting period"),
    UNDER_REVIEW("Under review"),
    UNAVAILABLE("Paused");

    companion object {
        fun fromRaw(raw: String?): EligibilityStatus =
            entries.firstOrNull { it.name == raw } ?: NOT_SET
    }
}

@Keep
@IgnoreExtraProperties
data class UserProfile(
    @DocumentId val id: String = "",
    val userId: String = "",
    val displayName: String = "",
    val email: String = "",
    val phone: String = "",
    val role: String = UserRole.PATIENT.name,
    val bloodGroup: String = "", // Unset until onboarding completion
    val biologicalSex: String = BiologicalSex.UNSET.name,
    val city: String = "",
    val latitude: Double = 0.0,
    val longitude: Double = 0.0,
    val available: Boolean = false,
    val eligibilityStatus: String = EligibilityStatus.NOT_SET.name,
    val lastDonationDateMillis: Long = 0L, // 0 means never donated / unset
    val lastDonationComponent: String = "", // WHOLE_BLOOD, PACKED_RBC, PLATELETS, FRESH_FROZEN_PLASMA
    val onboardingCompleted: Boolean = false,
    val fcmToken: String = "",
    val verified: Boolean = false,
    val suspended: Boolean = false,
    val notifyEmergency: Boolean = true,
    val notifyEmail: Boolean = false,
    val notifySms: Boolean = false,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null,
)

/**
 * Privacy-safe public donor discovery record (NO name, NO phone, NO email, coarse rounded coords).
 */
@Keep
@IgnoreExtraProperties
data class DonorPublicProfile(
    @DocumentId val id: String = "",
    val donorUid: String = "",
    val bloodGroup: String = "",
    val city: String = "",
    val latitude: Double = 0.0,
    val longitude: Double = 0.0,
    val available: Boolean = false,
    val eligibleNow: Boolean = false,
    val nextEligibleMillis: Long = 0L,
    val verified: Boolean = false,
    @ServerTimestamp val updatedAt: Timestamp? = null,
)

@Keep
@IgnoreExtraProperties
data class BloodRequest(
    @DocumentId val id: String = "",
    val userId: String = "",
    val requesterName: String = "",
    val requesterPhone: String = "",
    val bloodGroup: String = "",
    val component: String = "",
    val units: Long = 1L,
    val hospitalName: String = "",
    val city: String = "",
    val latitude: Double = 0.0,
    val longitude: Double = 0.0,
    val priority: String = "",
    val status: String = RequestStatus.ACTIVE.name,
    val notes: String = "",
    val aiUrgencySuggestion: String = "",
    val aiFraudScore: Long = 0L,
    val aiFraudFlags: List<String> = emptyList(),
    val matchedDonorCount: Long = 0L,
    val acceptedDonorCount: Long = 0L,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null,
)

/**
 * 1 unique acceptance document per donor UID — powers mutual phone reveal securely.
 */
@Keep
@IgnoreExtraProperties
data class RequestAcceptance(
    @DocumentId val id: String = "",
    val donorUid: String = "",
    val donorName: String = "",
    val donorPhone: String = "",
    val bloodGroup: String = "",
    val city: String = "",
    val status: String = "ACCEPTED",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null,
)

@Keep
@IgnoreExtraProperties
data class DonationRecord(
    @DocumentId val id: String = "",
    val hospitalName: String = "",
    val city: String = "",
    val bloodGroup: String = "",
    val component: String = BloodComponent.WHOLE_BLOOD.name,
    val units: Long = 1L,
    val donatedAtMillis: Long = 0L,
    val status: String = "PENDING_VERIFICATION",
    val notes: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null,
)

@Keep
@IgnoreExtraProperties
data class AppNotification(
    @DocumentId val id: String = "",
    val title: String = "",
    val body: String = "",
    val priority: String = "INFO",
    val channel: String = "IN_APP",
    val read: Boolean = false,
    val requestId: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null,
)

@Keep
@IgnoreExtraProperties
data class DonorResponse(
    @DocumentId val id: String = "",
    val requestId: String = "",
    val hospitalName: String = "",
    val bloodGroup: String = "",
    val component: String = BloodComponent.WHOLE_BLOOD.name,
    val priority: String = EmergencyPriority.ORANGE_URGENT.name,
    val response: String = "ACCEPTED",
    val city: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null,
)

@Keep
@IgnoreExtraProperties
data class HospitalInventoryItem(
    @DocumentId val id: String = "",
    val userId: String = "",
    val hospitalName: String = "",
    val city: String = "",
    val latitude: Double = 0.0,
    val longitude: Double = 0.0,
    val bloodGroup: String = "",
    val component: String = BloodComponent.WHOLE_BLOOD.name,
    val unitsAvailable: Long = 0L,
    val verified: Boolean = false,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null,
)

@Keep
@IgnoreExtraProperties
data class FraudReport(
    @DocumentId val id: String = "",
    val targetRequestId: String = "",
    val reason: String = "",
    val details: String = "",
    val status: String = "OPEN",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null,
)

@Keep
@IgnoreExtraProperties
data class AuditLog(
    @DocumentId val id: String = "",
    val action: String = "",
    val entityType: String = "",
    val entityId: String = "",
    val summary: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
)

@Keep
@IgnoreExtraProperties
data class AppSiteConfig(
    @DocumentId val id: String = "global",
    val announcementEnabled: Boolean = false,
    val announcementText: String = "",
    val autoExpandRadius: Boolean = true,
    val emergencyPopupAlertsEnabled: Boolean = true,
    val maintenanceNoticeEnabled: Boolean = false,
    val allowHospitalRegistration: Boolean = true,
    @ServerTimestamp val updatedAt: Timestamp? = null,
)

data class CityCoord(
    val name: String,
    val state: String,
    val latitude: Double,
    val longitude: Double,
)

data class MatchedPublicDonor(
    val donor: DonorPublicProfile,
    val distanceKm: Double,
    val matchScore: Int,
    val isExactMatch: Boolean,
    val compatibilityLabel: String,
    val rankTier: String,
)

data class AiChatMessage(
    val id: String,
    val isUser: Boolean,
    val text: String,
    val isError: Boolean = false,
)

data class AiRequestAssessment(
    val suggestedPriority: EmergencyPriority,
    val urgencyRationale: String,
    val fraudRiskScore: Int,
    val fraudFlags: List<String>,
    val recommendedNextStep: String,
)

sealed interface UiState<out T> {
    data object Loading : UiState<Nothing>
    data class Success<T>(val data: T) : UiState<T>
    data class Error(val message: String) : UiState<Nothing>
}
