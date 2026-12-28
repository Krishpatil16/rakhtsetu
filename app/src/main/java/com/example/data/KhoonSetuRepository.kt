package com.example.data

import android.content.Context
import com.example.R
import com.example.core.OperationType
import com.example.core.handleFirestoreError
import com.example.domain.BloodCompatibilityEngine
import com.example.model.AppNotification
import com.example.model.AppSiteConfig
import com.example.model.AuditLog
import com.example.model.BiologicalSex
import com.example.model.BloodComponent
import com.example.model.BloodRequest
import com.example.model.DonationRecord
import com.example.model.DonorPublicProfile
import com.example.model.DonorResponse
import com.example.model.EligibilityStatus
import com.example.model.EmergencyPriority
import com.example.model.FraudReport
import com.example.model.HospitalInventoryItem
import com.example.model.RequestAcceptance
import com.example.model.RequestStatus
import com.example.model.UserProfile
import com.example.model.UserRole
import com.example.ui.isAuthorizedAdminEmail
import com.google.firebase.Firebase
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.auth
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.emitAll
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.tasks.await

class KhoonSetuRepository(
    private val db: FirebaseFirestore,
    private val auth: FirebaseAuth = Firebase.auth,
) {
    constructor(context: Context) : this(
        FirebaseFirestore.getInstance(
            context.applicationContext.getString(R.string.firestore_database_id)
        )
    )

    private fun requireUserId(): String {
        val uid = auth.currentUser?.uid
        check(!uid.isNullOrBlank()) { "Please sign in with Google to continue." }
        return uid
    }

    private fun requireAdminUserId(): String {
        val user = auth.currentUser
        val uid = user?.uid
        check(!uid.isNullOrBlank()) { "Please sign in with Google to continue." }
        val allowed = isAuthorizedAdminEmail(user.email, user.isEmailVerified)
        check(allowed) { "Admin access is restricted to the authorized administrator account." }
        return uid
    }

    // --- Real-time Flows ---

    fun observeProfile(userId: String): Flow<UserProfile?> = flow {
        val path = "users/$userId"
        emitAll(
            db.collection("users").document(userId)
                .snapshots()
                .map { snap ->
                    if (snap.exists()) {
                        snap.toObject(UserProfile::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                    } else null
                }
                .catch { error ->
                    logIfActive(error, OperationType.GET, path, userId)
                    throw error
                }
        )
    }

    fun observePublicDonors(): Flow<List<DonorPublicProfile>> = flow {
        val uid = requireUserId()
        val path = "donor_public"
        emitAll(
            db.collection("donor_public")
                .snapshots()
                .map { snap ->
                    snap.toObjects(DonorPublicProfile::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logIfActive(error, OperationType.LIST, path, uid)
                    throw error
                }
        )
    }

    fun observeActiveBloodRequests(): Flow<List<BloodRequest>> = flow {
        val uid = requireUserId()
        val path = "blood_requests"
        emitAll(
            db.collection("blood_requests")
                .whereEqualTo("status", RequestStatus.ACTIVE.name)
                .snapshots()
                .map { snap ->
                    snap.toObjects(BloodRequest::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logIfActive(error, OperationType.LIST, path, uid)
                    throw error
                }
        )
    }

    fun observeMyBloodRequests(userId: String): Flow<List<BloodRequest>> = flow {
        val path = "blood_requests"
        emitAll(
            db.collection("blood_requests")
                .whereEqualTo("userId", userId)
                .snapshots()
                .map { snap ->
                    snap.toObjects(BloodRequest::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logIfActive(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    fun observeRequestAcceptances(requestId: String): Flow<List<RequestAcceptance>> = flow {
        val uid = requireUserId()
        val path = "blood_requests/$requestId/acceptances"
        emitAll(
            db.collection("blood_requests").document(requestId).collection("acceptances")
                .snapshots()
                .map { snap ->
                    snap.toObjects(RequestAcceptance::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logIfActive(error, OperationType.LIST, path, uid)
                    throw error
                }
        )
    }

    fun observeDonations(userId: String): Flow<List<DonationRecord>> = flow {
        val path = "users/$userId/donations"
        emitAll(
            db.collection("users").document(userId).collection("donations")
                .snapshots()
                .map { snap ->
                    snap.toObjects(DonationRecord::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logIfActive(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    fun observeNotifications(userId: String): Flow<List<AppNotification>> = flow {
        val path = "users/$userId/notifications"
        emitAll(
            db.collection("users").document(userId).collection("notifications")
                .snapshots()
                .map { snap ->
                    snap.toObjects(AppNotification::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logIfActive(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    fun observeDonorResponses(userId: String): Flow<List<DonorResponse>> = flow {
        val path = "users/$userId/donor_responses"
        emitAll(
            db.collection("users").document(userId).collection("donor_responses")
                .snapshots()
                .map { snap ->
                    snap.toObjects(DonorResponse::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logIfActive(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    fun observeMyHospitalInventory(userId: String): Flow<List<HospitalInventoryItem>> = flow {
        val path = "hospital_inventory"
        emitAll(
            db.collection("hospital_inventory")
                .whereEqualTo("userId", userId)
                .snapshots()
                .map { snap ->
                    snap.toObjects(HospitalInventoryItem::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logIfActive(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    fun observeAllHospitalInventory(): Flow<List<HospitalInventoryItem>> = flow {
        val uid = requireUserId()
        val path = "hospital_inventory"
        emitAll(
            db.collection("hospital_inventory")
                .snapshots()
                .map { snap ->
                    snap.toObjects(HospitalInventoryItem::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logIfActive(error, OperationType.LIST, path, uid)
                    throw error
                }
        )
    }

    fun observeFraudReports(userId: String): Flow<List<FraudReport>> = flow {
        val path = "users/$userId/reports"
        emitAll(
            db.collection("users").document(userId).collection("reports")
                .snapshots()
                .map { snap ->
                    snap.toObjects(FraudReport::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logIfActive(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    fun observeAuditLogs(userId: String): Flow<List<AuditLog>> = flow {
        val path = "users/$userId/audit_logs"
        emitAll(
            db.collection("users").document(userId).collection("audit_logs")
                .snapshots()
                .map { snap ->
                    snap.toObjects(AuditLog::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logIfActive(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    private fun logIfActive(error: Throwable, op: OperationType, path: String, expectedUid: String) {
        val firestoreError = generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()
        if (firestoreError == null && error is CancellationException) return
        val exc = firestoreError ?: (error as? Exception) ?: return
        if (auth.currentUser?.uid == expectedUid) {
            handleFirestoreError(exc, op, path)
        }
    }

    // --- Profile & Privacy-Safe Public Donor Sync ---

    suspend fun ensureUserProfile(
        displayName: String,
        email: String,
        preferredRole: UserRole = UserRole.PATIENT,
    ): Result<Unit> {
        var docPath = "users/unknown"
        return try {
            val uid = requireUserId()
            docPath = "users/$uid"
            val docRef = db.collection("users").document(uid)
            val existing = docRef.get().await()
            if (!existing.exists()) {
                val safeName = displayName.trim().ifBlank { "Rakhtsetu Member" }.take(100)
                val safeEmail = email.trim().take(160)
                val initialRole = if (preferredRole == UserRole.ADMIN) UserRole.PATIENT else preferredRole
                val payload = mapOf(
                    "userId" to uid,
                    "displayName" to safeName,
                    "email" to safeEmail,
                    "phone" to "",
                    "role" to initialRole.name,
                    "bloodGroup" to "",
                    "biologicalSex" to BiologicalSex.UNSET.name,
                    "city" to "",
                    "latitude" to 0.0,
                    "longitude" to 0.0,
                    "available" to false,
                    "eligibilityStatus" to EligibilityStatus.NOT_SET.name,
                    "lastDonationDateMillis" to 0L,
                    "lastDonationComponent" to "",
                    "onboardingCompleted" to false,
                    "fcmToken" to "",
                    "verified" to false,
                    "suspended" to false,
                    "notifyEmergency" to true,
                    "notifyEmail" to false,
                    "notifySms" to false,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
                docRef.set(payload).await()
                appendAuditLog(uid, "PROFILE_CREATED", "USER", uid, "Account created")
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, docPath)
            Result.failure(e)
        }
    }

    suspend fun saveFcmToken(token: String): Result<Unit> {
        var docPath = "users/unknown"
        return try {
            val uid = requireUserId()
            val cleaned = token.trim().take(512)
            if (cleaned.isEmpty()) return Result.success(Unit)
            docPath = "users/$uid"
            db.collection("users").document(uid).update(
                mapOf(
                    "fcmToken" to cleaned,
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun updateProfile(
        displayName: String,
        phone: String,
        role: UserRole,
        bloodGroup: String,
        biologicalSex: BiologicalSex,
        city: String,
        latitude: Double,
        longitude: Double,
        available: Boolean,
        eligibilityStatus: EligibilityStatus,
        lastDonationDateMillis: Long,
        lastDonationComponent: String,
        onboardingCompleted: Boolean,
        notifyEmergency: Boolean,
        notifyEmail: Boolean,
        notifySms: Boolean,
        existingVerified: Boolean = false,
        isAdminAccount: Boolean = false,
    ): Result<Unit> {
        var docPath = "users/unknown"
        return try {
            val uid = requireUserId()
            docPath = "users/$uid"
            // Never let non-admins self-assign ADMIN
            val allowedRole = if (role == UserRole.ADMIN && !isAdminAccount) UserRole.PATIENT else role
            val lastCompEnum = BloodComponent.fromRawOrNull(lastDonationComponent)
            val eligibleByDate = if (bloodGroup.isBlank()) {
                false
            } else {
                BloodCompatibilityEngine.isEligibleByDate(
                    lastDonationDateMillis = lastDonationDateMillis,
                    sex = biologicalSex,
                    lastComponent = lastCompEnum,
                    nextComponent = BloodComponent.WHOLE_BLOOD,
                )
            }
            val effectiveAvailable = available && eligibleByDate && bloodGroup.isNotBlank()
            val effectiveStatus = when {
                bloodGroup.isBlank() -> EligibilityStatus.NOT_SET
                !eligibleByDate -> EligibilityStatus.WAITING_PERIOD
                !available -> EligibilityStatus.UNAVAILABLE
                eligibilityStatus == EligibilityStatus.UNDER_REVIEW -> EligibilityStatus.UNDER_REVIEW
                else -> EligibilityStatus.ELIGIBLE
            }
            val nextEligibleMillis = if (lastDonationDateMillis > 0L) {
                BloodCompatibilityEngine.nextEligibleDateMillis(
                    lastDonationDateMillis = lastDonationDateMillis,
                    sex = biologicalSex,
                    lastComponent = lastCompEnum,
                    nextComponent = BloodComponent.WHOLE_BLOOD,
                )
            } else 0L

            val batch = db.batch()
            val userRef = db.collection("users").document(uid)
            batch.update(
                userRef,
                mapOf(
                    "displayName" to displayName.trim().ifBlank { "Member" }.take(100),
                    "phone" to phone.trim().take(24),
                    "role" to allowedRole.name,
                    "bloodGroup" to bloodGroup.trim(),
                    "biologicalSex" to biologicalSex.name,
                    "city" to city.trim().take(80),
                    "latitude" to latitude.coerceIn(-90.0, 90.0),
                    "longitude" to longitude.coerceIn(-180.0, 180.0),
                    "available" to effectiveAvailable,
                    "eligibilityStatus" to effectiveStatus.name,
                    "lastDonationDateMillis" to lastDonationDateMillis.coerceAtLeast(0L),
                    "lastDonationComponent" to lastDonationComponent.trim(),
                    "onboardingCompleted" to onboardingCompleted,
                    "notifyEmergency" to notifyEmergency,
                    "notifyEmail" to notifyEmail,
                    "notifySms" to notifySms,
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            )

            // Sync privacy-safe public discovery profile if blood group & city are set
            val publicRef = db.collection("donor_public").document(uid)
            if (bloodGroup.isNotBlank() && city.isNotBlank() && allowedRole != UserRole.HOSPITAL) {
                val existingPublicSnap = publicRef.get().await()
                val publicVerified = if (existingPublicSnap.exists()) {
                    existingPublicSnap.getBoolean("verified") ?: false
                } else {
                    false
                }
                val coarseLat = BloodCompatibilityEngine.coarsenCoordinate(latitude.coerceIn(-90.0, 90.0))
                val coarseLon = BloodCompatibilityEngine.coarsenCoordinate(longitude.coerceIn(-180.0, 180.0))
                val publicPayload = mapOf(
                    "donorUid" to uid,
                    "bloodGroup" to bloodGroup.trim(),
                    "city" to city.trim().take(80),
                    "latitude" to coarseLat,
                    "longitude" to coarseLon,
                    "available" to effectiveAvailable,
                    "eligibleNow" to (effectiveStatus == EligibilityStatus.ELIGIBLE),
                    "nextEligibleMillis" to nextEligibleMillis,
                    "verified" to publicVerified,
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
                batch.set(publicRef, publicPayload)
            }

            batch.commit().await()
            appendAuditLog(uid, "PROFILE_UPDATED", "USER", uid, "Updated profile ($bloodGroup, $city)")
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }

    // --- Blood Requests & Mutual Acceptance ---

    suspend fun createBloodRequest(
        requesterName: String,
        requesterPhone: String,
        bloodGroup: String,
        component: String,
        units: Long,
        hospitalName: String,
        city: String,
        latitude: Double,
        longitude: Double,
        priority: EmergencyPriority,
        notes: String,
        aiUrgencySuggestion: String,
        aiFraudScore: Long,
        aiFraudFlags: List<String>,
        matchedDonorCount: Long,
    ): Result<String> {
        var docPath = "blood_requests"
        return try {
            val uid = requireUserId()
            require(hospitalName.trim().length >= 2) { "Please enter the hospital name." }
            require(bloodGroup.isNotBlank()) { "Please select a blood group." }
            require(component.isNotBlank()) { "Please select a blood component." }
            require(units in 1L..20L) { "Units must be between 1 and 20." }
            require(requesterPhone.filter { it.isDigit() }.length >= 10) { "Please enter a valid 10-digit phone number." }
            val docRef = db.collection("blood_requests").document()
            val contactRef = docRef.collection("contact").document("details")
            docPath = docRef.path
            val payload = mapOf(
                "userId" to uid,
                "requesterName" to requesterName.trim().ifBlank { "Requester" }.take(100),
                "requesterPhone" to "", // Stored privately in contact/details subcollection
                "bloodGroup" to bloodGroup.trim(),
                "component" to component.trim(),
                "units" to units.coerceIn(1L, 20L),
                "hospitalName" to hospitalName.trim().take(140),
                "city" to city.trim().take(80),
                "latitude" to latitude.coerceIn(-90.0, 90.0),
                "longitude" to longitude.coerceIn(-180.0, 180.0),
                "priority" to priority.name,
                "status" to RequestStatus.ACTIVE.name,
                "notes" to notes.trim().take(600),
                "aiUrgencySuggestion" to aiUrgencySuggestion.take(120),
                "aiFraudScore" to aiFraudScore.coerceIn(0L, 100L),
                "aiFraudFlags" to aiFraudFlags.take(10),
                "matchedDonorCount" to matchedDonorCount.coerceIn(0L, 5000L),
                "acceptedDonorCount" to 0L,
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp(),
            )
            val batch = db.batch()
            batch.set(docRef, payload)
            batch.set(
                contactRef,
                mapOf(
                    "requesterPhone" to requesterPhone.trim().take(24),
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            )
            batch.commit().await()
            addNotification(
                title = "Request live: $bloodGroup ($units unit${if (units > 1) "s" else ""})",
                body = "Your alert at $hospitalName, $city is now live. $matchedDonorCount compatible donor(s) currently listed nearby.",
                priority = priority.name,
                channel = "IN_APP",
                requestId = docRef.id,
            )
            appendAuditLog(uid, "REQUEST_CREATED", "BLOOD_REQUEST", docRef.id, "$bloodGroup ${units}u at $hospitalName")
            Result.success(docRef.id)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun getRequestContactPhone(requestId: String): Result<String> {
        val docPath = "blood_requests/$requestId/contact/details"
        return try {
            requireUserId()
            val snap = db.collection("blood_requests").document(requestId)
                .collection("contact").document("details").get().await()
            val phone = if (snap.exists()) snap.getString("requesterPhone").orEmpty().trim() else ""
            Result.success(phone)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.GET, docPath)
            Result.failure(e)
        }
    }

    suspend fun updateRequestStatus(
        requestId: String,
        newStatus: RequestStatus,
    ): Result<Unit> {
        var docPath = "blood_requests/$requestId"
        return try {
            val uid = requireUserId()
            require(requestId.isNotBlank()) { "Request ID cannot be blank" }
            val docRef = db.collection("blood_requests").document(requestId)
            docPath = docRef.path
            docRef.update(
                mapOf(
                    "status" to newStatus.name,
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            ).await()
            appendAuditLog(uid, "REQUEST_STATUS", "BLOOD_REQUEST", requestId, "Status updated to ${newStatus.name}")
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }

    /**
     * Atomically creates `blood_requests/{id}/acceptances/{donorUid}` and increments `acceptedDonorCount`
     * by exactly +1 (protected server-side by firestore.rules `!exists && existsAfter`).
     */
    suspend fun acceptBloodRequest(
        request: BloodRequest,
        donorProfile: UserProfile,
    ): Result<Unit> {
        var docPath = "blood_requests/${request.id}/acceptances"
        return try {
            val uid = requireUserId()
            require(request.id.isNotBlank()) { "Invalid request ID" }
            require(request.userId != uid) { "You cannot accept your own request." }
            require(donorProfile.phone.filter { it.isDigit() }.length >= 10) {
                "Please add your phone number in Profile before accepting so the requester can call you."
            }

            val reqRef = db.collection("blood_requests").document(request.id)
            val acceptRef = reqRef.collection("acceptances").document(uid)
            val existingAccept = acceptRef.get().await()
            val responseRef = db.collection("users").document(uid)
                .collection("donor_responses").document(request.id)
            docPath = acceptRef.path

            val batch = db.batch()
            if (!existingAccept.exists()) {
                batch.set(
                    acceptRef,
                    mapOf(
                        "donorUid" to uid,
                        "donorName" to donorProfile.displayName.trim().ifBlank { "Volunteer Donor" }.take(100),
                        "donorPhone" to donorProfile.phone.trim().take(24),
                        "bloodGroup" to donorProfile.bloodGroup.trim(),
                        "city" to donorProfile.city.trim().take(80),
                        "status" to "ACCEPTED",
                        "createdAt" to FieldValue.serverTimestamp(),
                        "updatedAt" to FieldValue.serverTimestamp(),
                    )
                )
                batch.update(
                    reqRef,
                    mapOf(
                        "acceptedDonorCount" to FieldValue.increment(1L),
                        "updatedAt" to FieldValue.serverTimestamp(),
                    )
                )
            } else {
                batch.update(
                    acceptRef,
                    mapOf(
                        "donorPhone" to donorProfile.phone.trim().take(24),
                        "status" to "ACCEPTED",
                        "updatedAt" to FieldValue.serverTimestamp(),
                    )
                )
            }

            batch.set(
                responseRef,
                mapOf(
                    "requestId" to request.id,
                    "hospitalName" to request.hospitalName.take(140),
                    "bloodGroup" to request.bloodGroup,
                    "component" to request.component,
                    "priority" to request.priority,
                    "response" to "ACCEPTED",
                    "city" to request.city.take(80),
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            )
            batch.commit().await()

            addNotification(
                title = "You accepted ${request.bloodGroup} at ${request.hospitalName}",
                body = "Your phone number has been shared with the requester. You can now call them directly or open Directions.",
                priority = "INFO",
                channel = "IN_APP",
                requestId = request.id,
            )
            appendAuditLog(uid, "DONOR_ACCEPTED", "BLOOD_REQUEST", request.id, "Accepted at ${request.hospitalName}")
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, docPath)
            Result.failure(e)
        }
    }

    suspend fun declineBloodRequest(request: BloodRequest): Result<Unit> {
        var docPath = "users/unknown/donor_responses"
        return try {
            val uid = requireUserId()
            val responseRef = db.collection("users").document(uid)
                .collection("donor_responses").document(request.id.ifBlank { "resp_${System.currentTimeMillis()}" })
            docPath = responseRef.path
            responseRef.set(
                mapOf(
                    "requestId" to request.id,
                    "hospitalName" to request.hospitalName.take(140),
                    "bloodGroup" to request.bloodGroup,
                    "component" to request.component,
                    "priority" to request.priority,
                    "response" to "REJECTED",
                    "city" to request.city.take(80),
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, docPath)
            Result.failure(e)
        }
    }

    suspend fun addDonationRecord(
        hospitalName: String,
        city: String,
        bloodGroup: String,
        component: String,
        units: Long,
        donatedAtMillis: Long,
        notes: String,
    ): Result<Unit> {
        var docPath = "users/unknown/donations"
        return try {
            val uid = requireUserId()
            require(hospitalName.trim().length >= 2) { "Hospital name is required." }
            val docRef = db.collection("users").document(uid).collection("donations").document()
            docPath = docRef.path
            docRef.set(
                mapOf(
                    "hospitalName" to hospitalName.trim().take(140),
                    "city" to city.take(80),
                    "bloodGroup" to bloodGroup,
                    "component" to component,
                    "units" to units.coerceIn(1L, 5L),
                    "donatedAtMillis" to donatedAtMillis.coerceAtLeast(0L),
                    "status" to "RECORDED",
                    "notes" to notes.trim().take(400),
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            ).await()
            appendAuditLog(uid, "DONATION_LOGGED", "DONATION", docRef.id, "Logged $units unit(s) at $hospitalName")
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun addHospitalInventory(
        hospitalName: String,
        city: String,
        latitude: Double,
        longitude: Double,
        bloodGroup: String,
        component: String,
        unitsAvailable: Long,
    ): Result<Unit> {
        var docPath = "hospital_inventory"
        return try {
            val uid = requireUserId()
            require(hospitalName.trim().length >= 2) { "Hospital name is required." }
            val docRef = db.collection("hospital_inventory").document()
            docPath = docRef.path
            docRef.set(
                mapOf(
                    "userId" to uid,
                    "hospitalName" to hospitalName.trim().take(140),
                    "city" to city.take(80),
                    "latitude" to latitude.coerceIn(-90.0, 90.0),
                    "longitude" to longitude.coerceIn(-180.0, 180.0),
                    "bloodGroup" to bloodGroup,
                    "component" to component,
                    "unitsAvailable" to unitsAvailable.coerceIn(0L, 500L),
                    "verified" to false, // Strictly enforced by firestore.rules
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            ).await()
            appendAuditLog(uid, "INVENTORY_ADDED", "INVENTORY", docRef.id, "$bloodGroup (${unitsAvailable}u) at $hospitalName")
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun updateInventoryUnits(itemId: String, newUnits: Long): Result<Unit> {
        val docPath = "hospital_inventory/$itemId"
        return try {
            requireUserId()
            db.collection("hospital_inventory").document(itemId).update(
                mapOf(
                    "unitsAvailable" to newUnits.coerceIn(0L, 500L),
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun submitFraudReport(
        targetRequestId: String,
        reason: String,
        details: String,
    ): Result<Unit> {
        var docPath = "users/unknown/reports"
        return try {
            val uid = requireUserId()
            val docRef = db.collection("users").document(uid).collection("reports").document()
            docPath = docRef.path
            docRef.set(
                mapOf(
                    "targetRequestId" to targetRequestId.take(128),
                    "reason" to reason.trim().take(120),
                    "details" to details.trim().take(500),
                    "status" to "OPEN",
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            ).await()
            appendAuditLog(uid, "REPORT_SUBMITTED", "FRAUD_REPORT", docRef.id, "Reported $targetRequestId: $reason")
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun markNotificationRead(notificationId: String): Result<Unit> {
        var docPath = "users/unknown/notifications/$notificationId"
        return try {
            val uid = requireUserId()
            docPath = "users/$uid/notifications/$notificationId"
            db.collection("users").document(uid)
                .collection("notifications").document(notificationId)
                .update(
                    mapOf(
                        "read" to true,
                        "updatedAt" to FieldValue.serverTimestamp(),
                    )
                ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun addNotification(
        title: String,
        body: String,
        priority: String,
        channel: String,
        requestId: String,
    ): Result<Unit> {
        var docPath = "users/unknown/notifications"
        return try {
            val uid = requireUserId()
            val docRef = db.collection("users").document(uid).collection("notifications").document()
            docPath = docRef.path
            docRef.set(
                mapOf(
                    "title" to title.trim().take(120),
                    "body" to body.trim().take(500),
                    "priority" to priority,
                    "channel" to channel,
                    "read" to false,
                    "requestId" to requestId.take(128),
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, docPath)
            Result.failure(e)
        }
    }

    // --- Global Site Config & Admin Controls ---

    fun observeSiteConfig(): Flow<AppSiteConfig> = flow {
        val uid = requireUserId()
        val path = "app_config/global"
        emitAll(
            db.collection("app_config").document("global")
                .snapshots()
                .map { snap ->
                    if (snap.exists()) {
                        snap.toObject(AppSiteConfig::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                            ?: AppSiteConfig()
                    } else AppSiteConfig()
                }
                .catch { error ->
                    logIfActive(error, OperationType.GET, path, uid)
                    emit(AppSiteConfig())
                }
        )
    }

    suspend fun adminUpdateSiteConfig(config: AppSiteConfig): Result<Unit> {
        val docPath = "app_config/global"
        return try {
            val uid = requireAdminUserId()
            db.collection("app_config").document("global").set(
                mapOf(
                    "announcementEnabled" to config.announcementEnabled,
                    "announcementText" to config.announcementText.trim().take(300),
                    "autoExpandRadius" to config.autoExpandRadius,
                    "emergencyPopupAlertsEnabled" to config.emergencyPopupAlertsEnabled,
                    "maintenanceNoticeEnabled" to config.maintenanceNoticeEnabled,
                    "allowHospitalRegistration" to config.allowHospitalRegistration,
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            ).await()
            appendAuditLog(uid, "SITE_CONFIG_UPDATED", "APP_CONFIG", "global", "Updated global controls")
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, docPath)
            Result.failure(e)
        }
    }

    fun observeAllUsersForAdmin(): Flow<List<UserProfile>> = flow {
        val uid = requireAdminUserId()
        val path = "users"
        emitAll(
            db.collection("users")
                .snapshots()
                .map { snap ->
                    snap.toObjects(UserProfile::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logIfActive(error, OperationType.LIST, path, uid)
                    throw error
                }
        )
    }

    fun observeAllInventoryForAdmin(): Flow<List<HospitalInventoryItem>> = flow {
        val uid = requireAdminUserId()
        val path = "hospital_inventory"
        emitAll(
            db.collection("hospital_inventory")
                .snapshots()
                .map { snap ->
                    snap.toObjects(HospitalInventoryItem::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logIfActive(error, OperationType.LIST, path, uid)
                    throw error
                }
        )
    }

    suspend fun adminCreateUser(
        displayName: String,
        email: String,
        phone: String,
        role: UserRole,
        bloodGroup: String,
        biologicalSex: BiologicalSex,
        city: String,
        latitude: Double,
        longitude: Double,
        available: Boolean,
        verified: Boolean,
    ): Result<String> {
        var docPath = "users"
        return try {
            val adminUid = requireAdminUserId()
            val safeName = displayName.trim().take(100)
            require(safeName.length >= 2) { "Name must be at least 2 characters." }
            val safeRole = if (role == UserRole.ADMIN) UserRole.PATIENT else role
            val safeEmail = email.trim().take(160)
            val safePhone = phone.trim().take(24)
            val safeCity = city.trim().take(100)
            val safeBloodGroup = if (safeRole == UserRole.HOSPITAL) "" else bloodGroup.trim()
            val safeSex = if (safeRole == UserRole.HOSPITAL) BiologicalSex.UNSET else biologicalSex
            val safeLat = latitude.coerceIn(-90.0, 90.0)
            val safeLon = longitude.coerceIn(-180.0, 180.0)
            val safeAvailable = safeRole != UserRole.HOSPITAL && available && safeBloodGroup.isNotBlank()
            val status = when {
                safeRole == UserRole.HOSPITAL -> EligibilityStatus.UNAVAILABLE
                safeBloodGroup.isBlank() -> EligibilityStatus.NOT_SET
                safeAvailable -> EligibilityStatus.ELIGIBLE
                else -> EligibilityStatus.UNAVAILABLE
            }

            val userRef = db.collection("users").document()
            val newUid = userRef.id
            docPath = userRef.path

            val batch = db.batch()
            batch.set(
                userRef,
                mapOf(
                    "userId" to newUid,
                    "displayName" to safeName,
                    "email" to safeEmail,
                    "phone" to safePhone,
                    "role" to safeRole.name,
                    "bloodGroup" to safeBloodGroup,
                    "biologicalSex" to safeSex.name,
                    "city" to safeCity,
                    "latitude" to safeLat,
                    "longitude" to safeLon,
                    "available" to safeAvailable,
                    "eligibilityStatus" to status.name,
                    "lastDonationDateMillis" to 0L,
                    "lastDonationComponent" to "",
                    "onboardingCompleted" to true,
                    "fcmToken" to "",
                    "verified" to verified,
                    "suspended" to false,
                    "notifyEmergency" to true,
                    "notifyEmail" to false,
                    "notifySms" to false,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            )

            if (safeRole != UserRole.HOSPITAL && safeBloodGroup.isNotBlank() && safeCity.isNotBlank()) {
                val publicRef = db.collection("donor_public").document(newUid)
                batch.set(
                    publicRef,
                    mapOf(
                        "donorUid" to newUid,
                        "bloodGroup" to safeBloodGroup,
                        "city" to safeCity,
                        "latitude" to BloodCompatibilityEngine.coarsenCoordinate(safeLat),
                        "longitude" to BloodCompatibilityEngine.coarsenCoordinate(safeLon),
                        "available" to safeAvailable,
                        "eligibleNow" to (status == EligibilityStatus.ELIGIBLE),
                        "nextEligibleMillis" to 0L,
                        "verified" to verified,
                        "updatedAt" to FieldValue.serverTimestamp(),
                    )
                )
            }

            batch.commit().await()
            appendAuditLog(
                adminUid,
                "ADMIN_USER_CREATED",
                "USER",
                newUid,
                "Added ${safeRole.name}: $safeName (${safeBloodGroup.ifBlank { "—" }}, $safeCity)"
            )
            Result.success(newUid)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun adminUpdateUserAccess(
        targetUid: String,
        role: UserRole,
        verified: Boolean,
        suspended: Boolean,
    ): Result<Unit> {
        val docPath = "users/$targetUid"
        return try {
            val uid = requireAdminUserId()
            val safeRole = if (role == UserRole.ADMIN) UserRole.PATIENT else role
            db.collection("users").document(targetUid).update(
                mapOf(
                    "role" to safeRole.name,
                    "verified" to verified,
                    "suspended" to suspended,
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            ).await()
            val pubRef = db.collection("donor_public").document(targetUid)
            if (pubRef.get().await().exists()) {
                pubRef.update(
                    mapOf(
                        "verified" to verified,
                        "updatedAt" to FieldValue.serverTimestamp(),
                    )
                ).await()
            }
            appendAuditLog(uid, "ADMIN_USER_UPDATED", "USER", targetUid, "role=${safeRole.name}, verified=$verified, suspended=$suspended")
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun adminDeleteUser(targetUid: String): Result<Unit> {
        val docPath = "users/$targetUid"
        return try {
            val uid = requireAdminUserId()
            val batch = db.batch()
            batch.delete(db.collection("users").document(targetUid))
            batch.delete(db.collection("donor_public").document(targetUid))
            batch.commit().await()
            appendAuditLog(uid, "ADMIN_USER_DELETED", "USER", targetUid, "Removed account record")
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.DELETE, docPath)
            Result.failure(e)
        }
    }

    suspend fun adminUpdateRequestPriority(requestId: String, priority: EmergencyPriority): Result<Unit> {
        val docPath = "blood_requests/$requestId"
        return try {
            val uid = requireAdminUserId()
            db.collection("blood_requests").document(requestId).update(
                mapOf(
                    "priority" to priority.name,
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            ).await()
            appendAuditLog(uid, "ADMIN_PRIORITY_CHANGED", "BLOOD_REQUEST", requestId, "Set priority=${priority.name}")
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun adminUpdateRequestStatus(requestId: String, status: RequestStatus): Result<Unit> {
        val docPath = "blood_requests/$requestId"
        return try {
            val uid = requireAdminUserId()
            db.collection("blood_requests").document(requestId).update(
                mapOf(
                    "status" to status.name,
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            ).await()
            appendAuditLog(uid, "ADMIN_REQUEST_STATUS", "BLOOD_REQUEST", requestId, "Set status=${status.name}")
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun adminDeleteRequest(requestId: String): Result<Unit> {
        val docPath = "blood_requests/$requestId"
        return try {
            val uid = requireAdminUserId()
            db.collection("blood_requests").document(requestId).delete().await()
            appendAuditLog(uid, "ADMIN_REQUEST_DELETED", "BLOOD_REQUEST", requestId, "Deleted emergency request")
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.DELETE, docPath)
            Result.failure(e)
        }
    }

    suspend fun adminVerifyInventory(itemId: String, verified: Boolean): Result<Unit> {
        val docPath = "hospital_inventory/$itemId"
        return try {
            val uid = requireAdminUserId()
            db.collection("hospital_inventory").document(itemId).update(
                mapOf(
                    "verified" to verified,
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            ).await()
            appendAuditLog(uid, "ADMIN_INVENTORY_VERIFIED", "INVENTORY", itemId, "verified=$verified")
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun adminDeleteInventory(itemId: String): Result<Unit> {
        val docPath = "hospital_inventory/$itemId"
        return try {
            val uid = requireAdminUserId()
            db.collection("hospital_inventory").document(itemId).delete().await()
            appendAuditLog(uid, "ADMIN_INVENTORY_DELETED", "INVENTORY", itemId, "Removed inventory item")
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.DELETE, docPath)
            Result.failure(e)
        }
    }

    private suspend fun appendAuditLog(
        uid: String,
        action: String,
        entityType: String,
        entityId: String,
        summary: String,
    ) {
        try {
            db.collection("users").document(uid).collection("audit_logs").document()
                .set(
                    mapOf(
                        "action" to action.take(80),
                        "entityType" to entityType.take(60),
                        "entityId" to entityId.take(128),
                        "summary" to summary.take(300),
                        "createdAt" to FieldValue.serverTimestamp(),
                    )
                ).await()
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, "users/$uid/audit_logs")
        }
    }
}
