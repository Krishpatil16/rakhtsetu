package com.example.domain

import com.example.model.BiologicalSex
import com.example.model.BloodComponent
import com.example.model.BloodGroup
import com.example.model.DonorPublicProfile
import com.example.model.EmergencyPriority
import com.example.model.MatchedPublicDonor
import java.util.concurrent.TimeUnit
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Clinically accurate ABO/Rh, component-specific compatibility, and NBTC India deferral intervals.
 * Final cross-matching and donor eligibility must always be verified by a licensed blood bank.
 */
object BloodCompatibilityEngine {

    private const val EARTH_RADIUS_KM = 6371.0
    private val DAY_MS = TimeUnit.DAYS.toMillis(1)

    /**
     * NBTC India minimum waiting period (days) between [lastComponent] and [nextComponent].
     * - Male Whole Blood / PRBC -> Whole Blood / PRBC: 90 days
     * - Female Whole Blood / PRBC -> Whole Blood / PRBC: 120 days
     * - Whole Blood / PRBC -> Platelet Apheresis (SDP): 28 days
     * - Platelet Apheresis -> Whole Blood (complete RBC return): 28 days
     * - Platelet Apheresis -> Platelet Apheresis: 2 days (48 hours)
     */
    fun minimumWaitingDays(
        sex: BiologicalSex,
        lastComponent: BloodComponent?,
        nextComponent: BloodComponent,
    ): Int {
        val last = lastComponent ?: BloodComponent.WHOLE_BLOOD
        val wbGap = when (sex) {
            BiologicalSex.MALE -> 90
            BiologicalSex.FEMALE, BiologicalSex.OTHER, BiologicalSex.UNSET -> 120
        }
        return when (last) {
            BloodComponent.WHOLE_BLOOD, BloodComponent.PACKED_RBC -> when (nextComponent) {
                BloodComponent.WHOLE_BLOOD, BloodComponent.PACKED_RBC -> wbGap
                BloodComponent.PLATELETS, BloodComponent.FRESH_FROZEN_PLASMA -> 28
            }
            BloodComponent.PLATELETS -> when (nextComponent) {
                BloodComponent.PLATELETS, BloodComponent.FRESH_FROZEN_PLASMA -> 2
                BloodComponent.WHOLE_BLOOD, BloodComponent.PACKED_RBC -> 28
            }
            BloodComponent.FRESH_FROZEN_PLASMA -> when (nextComponent) {
                BloodComponent.WHOLE_BLOOD, BloodComponent.PACKED_RBC -> 28
                BloodComponent.PLATELETS, BloodComponent.FRESH_FROZEN_PLASMA -> 2
            }
        }
    }

    fun daysSinceDonation(lastDonationDateMillis: Long, nowMillis: Long = System.currentTimeMillis()): Long? {
        if (lastDonationDateMillis <= 0L) return null
        val diff = (nowMillis - lastDonationDateMillis).coerceAtLeast(0L)
        return TimeUnit.MILLISECONDS.toDays(diff)
    }

    fun nextEligibleDateMillis(
        lastDonationDateMillis: Long,
        sex: BiologicalSex,
        lastComponent: BloodComponent?,
        nextComponent: BloodComponent = BloodComponent.WHOLE_BLOOD,
    ): Long {
        if (lastDonationDateMillis <= 0L) return 0L
        val gapDays = minimumWaitingDays(sex, lastComponent, nextComponent)
        return lastDonationDateMillis + gapDays * DAY_MS
    }

    fun isEligibleByDate(
        lastDonationDateMillis: Long,
        sex: BiologicalSex,
        lastComponent: BloodComponent?,
        nextComponent: BloodComponent = BloodComponent.WHOLE_BLOOD,
        nowMillis: Long = System.currentTimeMillis(),
    ): Boolean {
        if (lastDonationDateMillis <= 0L) return true
        val nextMillis = nextEligibleDateMillis(lastDonationDateMillis, sex, lastComponent, nextComponent)
        return nowMillis >= nextMillis
    }

    fun daysRemainingToDonate(
        lastDonationDateMillis: Long,
        sex: BiologicalSex,
        lastComponent: BloodComponent?,
        nextComponent: BloodComponent = BloodComponent.WHOLE_BLOOD,
        nowMillis: Long = System.currentTimeMillis(),
    ): Int {
        if (lastDonationDateMillis <= 0L) return 0
        val nextMillis = nextEligibleDateMillis(lastDonationDateMillis, sex, lastComponent, nextComponent)
        if (nowMillis >= nextMillis) return 0
        return kotlin.math.ceil((nextMillis - nowMillis).toDouble() / DAY_MS.toDouble()).toInt()
    }

    /**
     * Compatible DONOR blood groups that can safely donate to [recipient] for [component].
     *
     * CRITICAL CLINICAL RULE:
     * - WHOLE_BLOOD contains BOTH red blood cells AND donor plasma antibodies,
     *   so ABO group MUST match identically (Rh-negative can donate to Rh-positive of the SAME ABO group).
     *   For example, O- CANNOT be matched to A+ whole blood.
     * - PACKED_RBC removes most plasma, so standard RBC compatibility applies (O- is universal RBC).
     * - FRESH_FROZEN_PLASMA follows reversed ABO compatibility (AB is universal plasma).
     * - PLATELETS prioritize ABO/Rh compatibility with exact matching first
     *   (approximate guide only; clinical cross-matching must consider ABO-identical
     *   preference and AB plasma at a licensed blood bank).
     */
    fun compatibleDonorGroups(
        recipient: BloodGroup,
        component: BloodComponent,
    ): Set<BloodGroup> = when (component) {
        BloodComponent.WHOLE_BLOOD -> when (recipient) {
            BloodGroup.O_NEG -> setOf(BloodGroup.O_NEG)
            BloodGroup.O_POS -> setOf(BloodGroup.O_NEG, BloodGroup.O_POS)
            BloodGroup.A_NEG -> setOf(BloodGroup.A_NEG)
            BloodGroup.A_POS -> setOf(BloodGroup.A_NEG, BloodGroup.A_POS)
            BloodGroup.B_NEG -> setOf(BloodGroup.B_NEG)
            BloodGroup.B_POS -> setOf(BloodGroup.B_NEG, BloodGroup.B_POS)
            BloodGroup.AB_NEG -> setOf(BloodGroup.AB_NEG)
            BloodGroup.AB_POS -> setOf(BloodGroup.AB_NEG, BloodGroup.AB_POS)
        }
        BloodComponent.PACKED_RBC -> when (recipient) {
            BloodGroup.O_NEG -> setOf(BloodGroup.O_NEG)
            BloodGroup.O_POS -> setOf(BloodGroup.O_NEG, BloodGroup.O_POS)
            BloodGroup.A_NEG -> setOf(BloodGroup.O_NEG, BloodGroup.A_NEG)
            BloodGroup.A_POS -> setOf(BloodGroup.O_NEG, BloodGroup.O_POS, BloodGroup.A_NEG, BloodGroup.A_POS)
            BloodGroup.B_NEG -> setOf(BloodGroup.O_NEG, BloodGroup.B_NEG)
            BloodGroup.B_POS -> setOf(BloodGroup.O_NEG, BloodGroup.O_POS, BloodGroup.B_NEG, BloodGroup.B_POS)
            BloodGroup.AB_NEG -> setOf(BloodGroup.O_NEG, BloodGroup.A_NEG, BloodGroup.B_NEG, BloodGroup.AB_NEG)
            BloodGroup.AB_POS -> BloodGroup.entries.toSet()
        }
        BloodComponent.FRESH_FROZEN_PLASMA -> when (recipient) {
            BloodGroup.AB_POS, BloodGroup.AB_NEG -> setOf(BloodGroup.AB_POS, BloodGroup.AB_NEG)
            BloodGroup.A_POS, BloodGroup.A_NEG -> setOf(BloodGroup.A_POS, BloodGroup.A_NEG, BloodGroup.AB_POS, BloodGroup.AB_NEG)
            BloodGroup.B_POS, BloodGroup.B_NEG -> setOf(BloodGroup.B_POS, BloodGroup.B_NEG, BloodGroup.AB_POS, BloodGroup.AB_NEG)
            BloodGroup.O_POS, BloodGroup.O_NEG -> BloodGroup.entries.toSet()
        }
        BloodComponent.PLATELETS -> when (recipient) {
            BloodGroup.O_NEG -> setOf(BloodGroup.O_NEG)
            BloodGroup.O_POS -> setOf(BloodGroup.O_POS, BloodGroup.O_NEG)
            BloodGroup.A_NEG -> setOf(BloodGroup.A_NEG, BloodGroup.AB_NEG)
            BloodGroup.A_POS -> setOf(BloodGroup.A_POS, BloodGroup.A_NEG, BloodGroup.AB_POS, BloodGroup.AB_NEG)
            BloodGroup.B_NEG -> setOf(BloodGroup.B_NEG, BloodGroup.AB_NEG)
            BloodGroup.B_POS -> setOf(BloodGroup.B_POS, BloodGroup.B_NEG, BloodGroup.AB_POS, BloodGroup.AB_NEG)
            BloodGroup.AB_NEG -> setOf(BloodGroup.AB_NEG)
            BloodGroup.AB_POS -> setOf(BloodGroup.AB_POS, BloodGroup.AB_NEG)
        }
    }

    fun isCompatible(
        donorCode: String,
        recipientCode: String,
        component: BloodComponent,
    ): Boolean {
        val donor = BloodGroup.fromCodeOrNull(donorCode) ?: return false
        val recipient = BloodGroup.fromCodeOrNull(recipientCode) ?: return false
        return donor in compatibleDonorGroups(recipient, component)
    }

    /** Rounds GPS coordinates to ~1.6 km grid cell for privacy-safe donor_public discovery. */
    fun coarsenCoordinate(coord: Double): Double =
        (coord * 66.6).roundToInt() / 66.6

    fun haversineKm(
        lat1: Double,
        lon1: Double,
        lat2: Double,
        lon2: Double,
    ): Double {
        if (!lat1.isFinite() || !lon1.isFinite() || !lat2.isFinite() || !lon2.isFinite() ||
            kotlin.math.abs(lat1) > 90.0 || kotlin.math.abs(lat2) > 90.0 ||
            kotlin.math.abs(lon1) > 180.0 || kotlin.math.abs(lon2) > 180.0
        ) {
            return Double.POSITIVE_INFINITY
        }
        val dLat = Math.toRadians(lat2 - lat1)
        val dLon = Math.toRadians(lon2 - lon1)
        val rLat1 = Math.toRadians(lat1)
        val rLat2 = Math.toRadians(lat2)
        val a = sin(dLat / 2) * sin(dLat / 2) +
            cos(rLat1) * cos(rLat2) * sin(dLon / 2) * sin(dLon / 2)
        val c = 2 * atan2(sqrt(a), sqrt(1 - a))
        return (EARTH_RADIUS_KM * c * 10.0).roundToInt() / 10.0
    }

    fun rankPublicDonors(
        donors: List<DonorPublicProfile>,
        excludeUid: String,
        recipientCode: String,
        component: BloodComponent,
        targetLat: Double,
        targetLon: Double,
        priority: EmergencyPriority,
        maxRadiusKm: Double,
    ): List<MatchedPublicDonor> {
        val recipient = BloodGroup.fromCodeOrNull(recipientCode) ?: return emptyList()
        val compatible = compatibleDonorGroups(recipient, component)

        return donors.mapNotNull { donor ->
            if (donor.donorUid == excludeUid) return@mapNotNull null
            val donorGroup = BloodGroup.fromCodeOrNull(donor.bloodGroup) ?: return@mapNotNull null
            if (donorGroup !in compatible) return@mapNotNull null
            if (!donor.available || !donor.eligibleNow) return@mapNotNull null

            val distance = haversineKm(targetLat, targetLon, donor.latitude, donor.longitude)
            if (distance > maxRadiusKm) return@mapNotNull null

            val exact = donorGroup == recipient
            var score = if (exact) 45 else 30
            val proximityRatio = (1.0 - (distance / maxRadiusKm.coerceAtLeast(1.0))).coerceIn(0.0, 1.0)
            score += (proximityRatio * 40.0).roundToInt()
            if (donor.verified) score += 10
            if (priority == EmergencyPriority.RED_CRITICAL && exact) score = (score + 5).coerceAtMost(100)

            val label = when {
                exact -> "Exact Match"
                donorGroup == BloodGroup.O_NEG && component == BloodComponent.PACKED_RBC -> "Universal Red Cell"
                (donorGroup == BloodGroup.AB_POS || donorGroup == BloodGroup.AB_NEG) &&
                    component == BloodComponent.FRESH_FROZEN_PLASMA -> "Universal Plasma"
                else -> "Compatible"
            }

            val tier = if (distance <= 15.0 && exact) "Priority" else if (distance <= 30.0) "Nearby" else "Extended"
            MatchedPublicDonor(
                donor = donor,
                distanceKm = distance,
                matchScore = score.coerceIn(0, 100),
                isExactMatch = exact,
                compatibilityLabel = label,
                rankTier = tier,
            )
        }.sortedWith(
            compareByDescending<MatchedPublicDonor> { it.isExactMatch }
                .thenBy { it.distanceKm }
                .thenByDescending { it.matchScore }
        )
    }

    fun computeHeuristicFraudSignals(
        units: Int,
        notes: String,
        recentRequestsSameGroup: Int,
    ): Pair<Int, List<String>> {
        var score = 5
        val flags = mutableListOf<String>()
        if (units >= 8) {
            score += 25
            flags.add("High unit count ($units units) — confirm with hospital blood bank")
        }
        if (recentRequestsSameGroup >= 3) {
            score += 30
            flags.add("Multiple active requests for same blood group ($recentRequestsSameGroup)")
        }
        val lower = notes.lowercase()
        if (listOf("cash", "money", "urgent pay", "transfer", "upi", "fee").any { it in lower }) {
            score += 40
            flags.add("Contains payment-related terms — blood donation is voluntary only")
        }
        return score.coerceIn(0, 100) to flags
    }
}
