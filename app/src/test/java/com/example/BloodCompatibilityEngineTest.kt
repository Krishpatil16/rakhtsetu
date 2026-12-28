package com.example

import com.example.domain.BloodCompatibilityEngine
import com.example.model.BiologicalSex
import com.example.model.BloodComponent
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.concurrent.TimeUnit

class BloodCompatibilityEngineTest {

    private val dayMs = TimeUnit.DAYS.toMillis(1)

    @Test
    fun `whole blood requires exact ABO match`() {
        assertFalse(BloodCompatibilityEngine.isCompatible("O-", "A+", BloodComponent.WHOLE_BLOOD))
        assertFalse(BloodCompatibilityEngine.isCompatible("O-", "B+", BloodComponent.WHOLE_BLOOD))
        assertTrue(BloodCompatibilityEngine.isCompatible("A-", "A+", BloodComponent.WHOLE_BLOOD))
        assertTrue(BloodCompatibilityEngine.isCompatible("A+", "A+", BloodComponent.WHOLE_BLOOD))
        assertFalse(BloodCompatibilityEngine.isCompatible("A+", "A-", BloodComponent.WHOLE_BLOOD))
    }

    @Test
    fun `packed RBC allows O-negative universal donor`() {
        assertTrue(BloodCompatibilityEngine.isCompatible("O-", "A+", BloodComponent.PACKED_RBC))
        assertTrue(BloodCompatibilityEngine.isCompatible("O-", "AB+", BloodComponent.PACKED_RBC))
        assertFalse(BloodCompatibilityEngine.isCompatible("A+", "O+", BloodComponent.PACKED_RBC))
    }

    @Test
    fun `plasma follows reversed ABO compatibility`() {
        assertTrue(BloodCompatibilityEngine.isCompatible("AB+", "O+", BloodComponent.FRESH_FROZEN_PLASMA))
        assertTrue(BloodCompatibilityEngine.isCompatible("AB-", "A-", BloodComponent.FRESH_FROZEN_PLASMA))
        assertFalse(BloodCompatibilityEngine.isCompatible("O-", "AB+", BloodComponent.FRESH_FROZEN_PLASMA))
    }

    @Test
    fun `NBTC waiting periods match India clinical intervals`() {
        assertEquals(90, BloodCompatibilityEngine.minimumWaitingDays(BiologicalSex.MALE, BloodComponent.WHOLE_BLOOD, BloodComponent.WHOLE_BLOOD))
        assertEquals(120, BloodCompatibilityEngine.minimumWaitingDays(BiologicalSex.FEMALE, BloodComponent.WHOLE_BLOOD, BloodComponent.WHOLE_BLOOD))
        assertEquals(28, BloodCompatibilityEngine.minimumWaitingDays(BiologicalSex.MALE, BloodComponent.WHOLE_BLOOD, BloodComponent.PLATELETS))
        assertEquals(28, BloodCompatibilityEngine.minimumWaitingDays(BiologicalSex.FEMALE, BloodComponent.PLATELETS, BloodComponent.WHOLE_BLOOD))
        assertEquals(2, BloodCompatibilityEngine.minimumWaitingDays(BiologicalSex.FEMALE, BloodComponent.PLATELETS, BloodComponent.PLATELETS))
    }

    @Test
    fun `eligibility computed dynamically from donation date`() {
        val now = 1_750_000_000_000L
        assertFalse(
            BloodCompatibilityEngine.isEligibleByDate(
                lastDonationDateMillis = now - 100 * dayMs,
                sex = BiologicalSex.FEMALE,
                lastComponent = BloodComponent.WHOLE_BLOOD,
                nextComponent = BloodComponent.WHOLE_BLOOD,
                nowMillis = now
            )
        )
        assertEquals(
            20,
            BloodCompatibilityEngine.daysRemainingToDonate(
                lastDonationDateMillis = now - 100 * dayMs,
                sex = BiologicalSex.FEMALE,
                lastComponent = BloodComponent.WHOLE_BLOOD,
                nextComponent = BloodComponent.WHOLE_BLOOD,
                nowMillis = now
            )
        )
        assertTrue(
            BloodCompatibilityEngine.isEligibleByDate(
                lastDonationDateMillis = now - 95 * dayMs,
                sex = BiologicalSex.MALE,
                lastComponent = BloodComponent.WHOLE_BLOOD,
                nextComponent = BloodComponent.WHOLE_BLOOD,
                nowMillis = now
            )
        )
    }

    @Test
    fun `coarse coordinate rounds privacy location roughly to 1_6 km cell`() {
        val exact = 19.076090
        val coarse = BloodCompatibilityEngine.coarsenCoordinate(exact)
        val distance = BloodCompatibilityEngine.haversineKm(exact, 72.877426, coarse, 72.877426)
        assertTrue("Expected coarsened delta <= 1.2 km, was $distance", distance <= 1.2)
    }
}
