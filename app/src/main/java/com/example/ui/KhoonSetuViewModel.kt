package com.example.ui

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.core.extractFirestoreErrorMessage
import com.example.data.AiEmergencyService
import com.example.data.IndiaCitiesDirectory
import com.example.data.KhoonSetuRepository
import com.example.domain.BloodCompatibilityEngine
import com.example.model.AiChatMessage
import com.example.model.AiRequestAssessment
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
import com.example.model.MatchedPublicDonor
import com.example.model.RequestAcceptance
import com.example.model.RequestStatus
import com.example.model.UiState
import com.example.model.UserProfile
import com.example.model.UserRole
import com.google.firebase.Timestamp
import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.util.UUID

private const val TAG = "KhoonSetuVM"
private const val STOP_TIMEOUT_MS = 5000L
const val VERIFIED_ADMIN_EMAIL = "krishpatil1625@gmail.com"

fun isAuthorizedAdminEmail(email: String?, isEmailVerified: Boolean): Boolean =
    isEmailVerified && email?.trim().equals(VERIFIED_ADMIN_EMAIL, ignoreCase = true)

sealed interface AiAssessmentState {
    data object Idle : AiAssessmentState
    data object Loading : AiAssessmentState
    data class Success(val assessment: AiRequestAssessment) : AiAssessmentState
    data class Error(val message: String) : AiAssessmentState
}

@OptIn(ExperimentalCoroutinesApi::class)
class KhoonSetuViewModel(
    private val repository: KhoonSetuRepository,
    private val aiService: AiEmergencyService,
    val currentUserId: String,
    private val initialDisplayName: String,
    private val initialEmail: String,
    private val initialEntryMode: String = "PATIENT_DONOR",
    private val isEmailVerified: Boolean = false,
) : ViewModel() {

    val isAdminAuthorized: Boolean =
        isAuthorizedAdminEmail(initialEmail, isEmailVerified)

    private fun <T> Flow<T>.asUiState(fallbackError: String): StateFlow<UiState<T>> =
        map<T, UiState<T>> { UiState.Success(it) }
            .catch { error ->
                val firestoreError = generateSequence(error) { it.cause }
                    .filterIsInstance<FirebaseFirestoreException>()
                    .firstOrNull()
                if (firestoreError == null && error is CancellationException) throw error
                val msg = extractFirestoreErrorMessage(firestoreError ?: error, fallbackError)
                Log.w(TAG, fallbackError, firestoreError ?: error)
                emit(UiState.Error(msg))
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MS),
                initialValue = UiState.Loading,
            )

    val profileState: StateFlow<UiState<UserProfile?>> =
        repository.observeProfile(currentUserId).asUiState("Could not load profile.")

    val publicDonorsState: StateFlow<UiState<List<DonorPublicProfile>>> =
        repository.observePublicDonors().asUiState("Could not load nearby donors.")

    val activeRequestsState: StateFlow<UiState<List<BloodRequest>>> =
        repository.observeActiveBloodRequests()
            .map { list -> list.sortedByDescending { it.createdAt ?: Timestamp(0, 0) } }
            .asUiState("Could not load active requests.")

    val myRequestsState: StateFlow<UiState<List<BloodRequest>>> =
        repository.observeMyBloodRequests(currentUserId)
            .map { list -> list.sortedByDescending { it.createdAt ?: Timestamp(0, 0) } }
            .asUiState("Could not load your requests.")

    val donationsState: StateFlow<UiState<List<DonationRecord>>> =
        repository.observeDonations(currentUserId)
            .map { list -> list.sortedByDescending { it.createdAt ?: Timestamp(0, 0) } }
            .asUiState("Could not load donation history.")

    val notificationsState: StateFlow<UiState<List<AppNotification>>> =
        repository.observeNotifications(currentUserId)
            .map { list -> list.sortedByDescending { it.createdAt ?: Timestamp(0, 0) } }
            .asUiState("Could not load notifications.")

    val donorResponsesState: StateFlow<UiState<List<DonorResponse>>> =
        repository.observeDonorResponses(currentUserId)
            .map { list -> list.sortedByDescending { it.createdAt ?: Timestamp(0, 0) } }
            .asUiState("Could not load your responses.")

    val acceptedRequestIds: StateFlow<Set<String>> =
        donorResponsesState
            .map { state ->
                if (state is UiState.Success) {
                    state.data.filter { it.response == "ACCEPTED" }.map { it.requestId }.toSet()
                } else emptySet()
            }
            .stateIn(viewModelScope, SharingStarted.WhileSubscribed(STOP_TIMEOUT_MS), emptySet())

    val myInventoryState: StateFlow<UiState<List<HospitalInventoryItem>>> =
        repository.observeMyHospitalInventory(currentUserId)
            .map { list -> list.sortedByDescending { it.updatedAt ?: it.createdAt ?: Timestamp(0, 0) } }
            .asUiState("Could not load hospital blood storage.")

    val allInventoryState: StateFlow<UiState<List<HospitalInventoryItem>>> =
        repository.observeAllHospitalInventory()
            .map { list -> list.sortedByDescending { it.updatedAt ?: it.createdAt ?: Timestamp(0, 0) } }
            .asUiState("Could not load blood banks.")

    val fraudReportsState: StateFlow<UiState<List<FraudReport>>> =
        repository.observeFraudReports(currentUserId)
            .map { list -> list.sortedByDescending { it.createdAt ?: Timestamp(0, 0) } }
            .asUiState("Could not load reports.")

    val auditLogsState: StateFlow<UiState<List<AuditLog>>> =
        repository.observeAuditLogs(currentUserId)
            .map { list -> list.sortedByDescending { it.createdAt ?: Timestamp(0, 0) } }
            .asUiState("Could not load activity log.")

    val siteConfigState: StateFlow<AppSiteConfig> =
        repository.observeSiteConfig()
            .stateIn(viewModelScope, SharingStarted.WhileSubscribed(STOP_TIMEOUT_MS), AppSiteConfig())

    val adminUsersState: StateFlow<List<UserProfile>> =
        if (isAdminAuthorized) {
            repository.observeAllUsersForAdmin()
                .catch { emit(emptyList()) }
                .stateIn(viewModelScope, SharingStarted.WhileSubscribed(STOP_TIMEOUT_MS), emptyList())
        } else {
            MutableStateFlow<List<UserProfile>>(emptyList()).asStateFlow()
        }

    val adminInventoryState: StateFlow<List<HospitalInventoryItem>> =
        if (isAdminAuthorized) {
            repository.observeAllInventoryForAdmin()
                .catch { emit(emptyList()) }
                .stateIn(viewModelScope, SharingStarted.WhileSubscribed(STOP_TIMEOUT_MS), emptyList())
        } else {
            MutableStateFlow<List<HospitalInventoryItem>>(emptyList()).asStateFlow()
        }

    // Live acceptances for whichever request the requester taps to see who accepted + call them
    private val _selectedRequestIdForDonors = MutableStateFlow<String?>(null)
    val selectedRequestIdForDonors: StateFlow<String?> = _selectedRequestIdForDonors.asStateFlow()

    val selectedRequestAcceptances: StateFlow<UiState<List<RequestAcceptance>>> =
        _selectedRequestIdForDonors
            .flatMapLatest { reqId ->
                if (reqId.isNullOrBlank()) flowOf(UiState.Success(emptyList()))
                else repository.observeRequestAcceptances(reqId).map<List<RequestAcceptance>, UiState<List<RequestAcceptance>>> {
                    UiState.Success(it.sortedByDescending { a -> a.createdAt ?: Timestamp(0, 0) })
                }.catch { e ->
                    emit(UiState.Error(extractFirestoreErrorMessage(e, "Could not load responding donors.")))
                }
            }
            .stateIn(viewModelScope, SharingStarted.WhileSubscribed(STOP_TIMEOUT_MS), UiState.Success(emptyList()))

    private val _selectedRole = MutableStateFlow(
        when (initialEntryMode) {
            "HOSPITAL" -> UserRole.HOSPITAL
            "ADMIN" -> if (isAdminAuthorized) UserRole.ADMIN else UserRole.PATIENT
            else -> UserRole.PATIENT
        }
    )
    val selectedRole: StateFlow<UserRole> = _selectedRole.asStateFlow()

    private val _urgentPopupRequest = MutableStateFlow<BloodRequest?>(null)
    val urgentPopupRequest: StateFlow<BloodRequest?> = _urgentPopupRequest.asStateFlow()

    private val _localNotificationTrigger = MutableSharedFlow<BloodRequest>(extraBufferCapacity = 4)
    val localNotificationTrigger: SharedFlow<BloodRequest> = _localNotificationTrigger.asSharedFlow()

    private val _focusedMapRequest = MutableStateFlow<BloodRequest?>(null)
    val focusedMapRequest: StateFlow<BloodRequest?> = _focusedMapRequest.asStateFlow()

    private val seenActiveRequestIds = mutableSetOf<String>()
    private var initialRequestsLoaded = false

    private val _discoveryCity = MutableStateFlow("")
    val discoveryCity: StateFlow<String> = _discoveryCity.asStateFlow()

    private val _discoveryBloodGroup = MutableStateFlow("")
    val discoveryBloodGroup: StateFlow<String> = _discoveryBloodGroup.asStateFlow()

    private val _searchRadiusKm = MutableStateFlow(50.0)
    val searchRadiusKm: StateFlow<Double> = _searchRadiusKm.asStateFlow()

    private val _userLat = MutableStateFlow(0.0)
    val userLat: StateFlow<Double> = _userLat.asStateFlow()

    private val _userLon = MutableStateFlow(0.0)
    val userLon: StateFlow<Double> = _userLon.asStateFlow()

    private val _gpsActive = MutableStateFlow(false)
    val gpsActive: StateFlow<Boolean> = _gpsActive.asStateFlow()

    private val _isBusy = MutableStateFlow(false)
    val isBusy: StateFlow<Boolean> = _isBusy.asStateFlow()

    private val _toastMessage = MutableSharedFlow<String>(extraBufferCapacity = 4)
    val toastMessage: SharedFlow<String> = _toastMessage.asSharedFlow()

    private val _aiAssessmentState = MutableStateFlow<AiAssessmentState>(AiAssessmentState.Idle)
    val aiAssessmentState: StateFlow<AiAssessmentState> = _aiAssessmentState.asStateFlow()

    private val _chatMessages = MutableStateFlow(
        listOf(
            AiChatMessage(
                id = "welcome_help",
                isUser = false,
                text = "Namaste! Main Rakhtsetu Help assistant hoon.\n\nBlood group matching, NBTC waiting periods, donation prep, ya emergency request ke baare mein kuch bhi poochhein."
            )
        )
    )
    val chatMessages: StateFlow<List<AiChatMessage>> = _chatMessages.asStateFlow()

    private val _isAiStreaming = MutableStateFlow(false)
    val isAiStreaming: StateFlow<Boolean> = _isAiStreaming.asStateFlow()

    init {
        val preferred = when (initialEntryMode) {
            "HOSPITAL" -> UserRole.HOSPITAL
            else -> UserRole.PATIENT
        }
        viewModelScope.launch {
            repository.ensureUserProfile(initialDisplayName, initialEmail, preferred)
                .onFailure { e ->
                    emitToast(extractFirestoreErrorMessage(e, "Could not initialize your account."))
                }
        }

        viewModelScope.launch {
            profileState.collect { state ->
                if (state is UiState.Success && state.data != null) {
                    val p = state.data
                    val resolved = UserRole.fromRaw(p.role)
                    _selectedRole.value = when {
                        initialEntryMode == "ADMIN" && isAdminAuthorized -> UserRole.ADMIN
                        _selectedRole.value == UserRole.ADMIN && isAdminAuthorized -> UserRole.ADMIN
                        resolved == UserRole.ADMIN && !isAdminAuthorized -> UserRole.PATIENT
                        else -> resolved
                    }
                    if (!_gpsActive.value && p.latitude != 0.0 && p.longitude != 0.0) {
                        _userLat.value = p.latitude
                        _userLon.value = p.longitude
                        _discoveryCity.value = p.city
                    }
                }
            }
        }

        // Real-time emergency popup + local heads-up notification for brand-new nearby urgent requests
        viewModelScope.launch {
            activeRequestsState.collect { state ->
                if (state is UiState.Success) {
                    val list = state.data
                    if (!initialRequestsLoaded) {
                        seenActiveRequestIds.addAll(list.map { it.id })
                        initialRequestsLoaded = true
                    } else {
                        val brandNew = list.firstOrNull { req ->
                            req.id !in seenActiveRequestIds &&
                                req.userId != currentUserId &&
                                (req.priority == EmergencyPriority.RED_CRITICAL.name ||
                                    req.priority == EmergencyPriority.ORANGE_URGENT.name) &&
                                matchesCurrentUserForAlert(req)
                        }
                        seenActiveRequestIds.addAll(list.map { it.id })
                        if (brandNew != null && siteConfigState.value.emergencyPopupAlertsEnabled) {
                            _urgentPopupRequest.value = brandNew
                            _localNotificationTrigger.tryEmit(brandNew)
                        }
                    }
                }
            }
        }
    }

    private fun matchesCurrentUserForAlert(req: BloodRequest): Boolean {
        val profile = (profileState.value as? UiState.Success)?.data ?: return false
        if (!profile.notifyEmergency || !profile.available) return false
        if (profile.bloodGroup.isBlank()) return false
        val comp = BloodComponent.fromRawOrNull(req.component) ?: return false
        val compatible = BloodCompatibilityEngine.isCompatible(profile.bloodGroup, req.bloodGroup, comp)
        if (!compatible) return false
        if (profile.latitude != 0.0 && profile.longitude != 0.0 && req.latitude != 0.0 && req.longitude != 0.0) {
            val km = BloodCompatibilityEngine.haversineKm(profile.latitude, profile.longitude, req.latitude, req.longitude)
            val maxRadius = if (siteConfigState.value.autoExpandRadius) 75.0 else 50.0
            return km <= maxRadius
        }
        return profile.city.equals(req.city, ignoreCase = true)
    }

    fun emitToast(message: String) {
        _toastMessage.tryEmit(message)
    }

    fun saveFcmToken(token: String) {
        if (token.isBlank()) return
        viewModelScope.launch {
            repository.saveFcmToken(token)
        }
    }

    fun openAcceptedDonorsForRequest(requestId: String) {
        _selectedRequestIdForDonors.value = requestId
    }

    fun closeAcceptedDonorsSheet() {
        _selectedRequestIdForDonors.value = null
    }

    fun dismissUrgentPopup() {
        _urgentPopupRequest.value = null
    }

    fun showUrgentPopupFor(request: BloodRequest) {
        _urgentPopupRequest.value = request
    }

    fun focusMapOnRequest(request: BloodRequest) {
        _focusedMapRequest.value = request
        _discoveryCity.value = request.city
        _discoveryBloodGroup.value = request.bloodGroup
        if (request.latitude != 0.0 && request.longitude != 0.0) {
            _userLat.value = request.latitude
            _userLon.value = request.longitude
        }
    }

    fun clearFocusedMapRequest() {
        _focusedMapRequest.value = null
    }

    fun setDeviceLocation(latitude: Double, longitude: Double) {
        _userLat.value = latitude
        _userLon.value = longitude
        _gpsActive.value = true
        val nearest = IndiaCitiesDirectory.nearestCity(latitude, longitude)
        _discoveryCity.value = nearest.name
        emitToast("Location set near ${nearest.name}.")
    }

    fun updateMapCity(cityName: String, latitude: Double, longitude: Double) {
        _discoveryCity.value = cityName
        _userLat.value = latitude
        _userLon.value = longitude
        _gpsActive.value = false
    }

    fun updateMapBloodGroupFilter(bloodGroup: String) {
        _discoveryBloodGroup.value = bloodGroup
    }

    fun updateSearchRadius(radiusKm: Double) {
        _searchRadiusKm.value = radiusKm
    }

    fun distanceFromMe(lat: Double, lon: Double): Double? {
        val myLat = _userLat.value
        val myLon = _userLon.value
        if (myLat == 0.0 && myLon == 0.0) return null
        if (lat == 0.0 && lon == 0.0) return null
        return BloodCompatibilityEngine.haversineKm(myLat, myLon, lat, lon)
    }

    fun rankMatchingPublicDonors(
        bloodGroup: String,
        component: BloodComponent,
        lat: Double,
        lon: Double,
        priority: EmergencyPriority,
        radiusKm: Double = 50.0,
    ): List<MatchedPublicDonor> {
        val donors = (publicDonorsState.value as? UiState.Success)?.data.orEmpty()
        return BloodCompatibilityEngine.rankPublicDonors(
            donors = donors,
            excludeUid = currentUserId,
            recipientCode = bloodGroup,
            component = component,
            targetLat = lat,
            targetLon = lon,
            priority = priority,
            maxRadiusKm = radiusKm,
        )
    }

    fun completeOnboarding(
        role: UserRole,
        displayName: String,
        phone: String,
        bloodGroup: String,
        biologicalSex: BiologicalSex,
        cityName: String,
        latitude: Double,
        longitude: Double,
        lastDonationDateMillis: Long,
        lastDonationComponent: String,
        onDone: () -> Unit = {},
    ) {
        val existing = (profileState.value as? UiState.Success)?.data
        val lastComp = BloodComponent.fromRawOrNull(lastDonationComponent)
        val eligibleByDate = if (role == UserRole.HOSPITAL) {
            false
        } else {
            BloodCompatibilityEngine.isEligibleByDate(
                lastDonationDateMillis = lastDonationDateMillis,
                sex = biologicalSex,
                lastComponent = lastComp,
                nextComponent = BloodComponent.WHOLE_BLOOD,
            )
        }
        val wantAvailable = role == UserRole.DONOR && eligibleByDate
        val status = when {
            role == UserRole.HOSPITAL -> EligibilityStatus.UNAVAILABLE
            !eligibleByDate -> EligibilityStatus.WAITING_PERIOD
            wantAvailable -> EligibilityStatus.ELIGIBLE
            else -> EligibilityStatus.UNAVAILABLE
        }
        _selectedRole.value = role
        _isBusy.value = true
        viewModelScope.launch {
            repository.updateProfile(
                displayName = displayName.ifBlank { initialDisplayName },
                phone = phone,
                role = role,
                bloodGroup = if (role == UserRole.HOSPITAL) "" else bloodGroup,
                biologicalSex = if (role == UserRole.HOSPITAL) BiologicalSex.UNSET else biologicalSex,
                city = cityName,
                latitude = latitude,
                longitude = longitude,
                available = wantAvailable,
                eligibilityStatus = status,
                lastDonationDateMillis = if (role == UserRole.HOSPITAL) 0L else lastDonationDateMillis,
                lastDonationComponent = if (role == UserRole.HOSPITAL) "" else lastDonationComponent,
                onboardingCompleted = true,
                notifyEmergency = true,
                notifyEmail = existing?.notifyEmail ?: false,
                notifySms = existing?.notifySms ?: false,
                existingVerified = existing?.verified ?: false,
                isAdminAccount = isAdminAuthorized,
            ).onSuccess {
                _userLat.value = latitude
                _userLon.value = longitude
                _discoveryCity.value = cityName
                emitToast("Welcome to Rakhtsetu!")
                onDone()
            }.onFailure { e ->
                emitToast(extractFirestoreErrorMessage(e, "Could not save setup. Please try again."))
            }
            _isBusy.value = false
        }
    }

    fun saveUserProfile(
        displayName: String,
        phone: String,
        role: UserRole,
        bloodGroup: String,
        biologicalSex: BiologicalSex,
        cityName: String,
        latitude: Double,
        longitude: Double,
        available: Boolean,
        lastDonationDateMillis: Long,
        lastDonationComponent: String,
        notifyEmergency: Boolean,
        notifySms: Boolean,
    ) {
        val existing = (profileState.value as? UiState.Success)?.data
        val lastComp = BloodComponent.fromRawOrNull(lastDonationComponent)
        val eligibleByDate = BloodCompatibilityEngine.isEligibleByDate(
            lastDonationDateMillis = lastDonationDateMillis,
            sex = biologicalSex,
            lastComponent = lastComp,
            nextComponent = BloodComponent.WHOLE_BLOOD,
        )
        // Strict medical guard: availability switch CANNOT override active waiting period
        val safeAvailable = available && eligibleByDate && bloodGroup.isNotBlank()
        val computedStatus = when {
            bloodGroup.isBlank() -> EligibilityStatus.NOT_SET
            !eligibleByDate -> EligibilityStatus.WAITING_PERIOD
            !safeAvailable -> EligibilityStatus.UNAVAILABLE
            else -> EligibilityStatus.ELIGIBLE
        }
        _isBusy.value = true
        viewModelScope.launch {
            repository.updateProfile(
                displayName = displayName,
                phone = phone,
                role = role,
                bloodGroup = bloodGroup,
                biologicalSex = biologicalSex,
                city = cityName,
                latitude = latitude,
                longitude = longitude,
                available = safeAvailable,
                eligibilityStatus = computedStatus,
                lastDonationDateMillis = lastDonationDateMillis,
                lastDonationComponent = lastDonationComponent,
                onboardingCompleted = true,
                notifyEmergency = notifyEmergency,
                notifyEmail = existing?.notifyEmail ?: false,
                notifySms = notifySms,
                existingVerified = existing?.verified ?: false,
                isAdminAccount = isAdminAuthorized,
            ).onSuccess {
                if (available && !eligibleByDate) {
                    val rem = BloodCompatibilityEngine.daysRemainingToDonate(
                        lastDonationDateMillis, biologicalSex, lastComp
                    )
                    emitToast("Profile saved. You are in waiting period ($rem days left) so availability stays off.")
                } else {
                    emitToast("Profile saved.")
                }
            }.onFailure { e ->
                emitToast(extractFirestoreErrorMessage(e, "Failed to update profile."))
            }
            _isBusy.value = false
        }
    }

    fun switchToAdminConsole() {
        if (isAdminAuthorized) {
            _selectedRole.value = UserRole.ADMIN
            emitToast("Admin console opened.")
        }
    }

    fun exitAdminConsole() {
        val profileRole = (profileState.value as? UiState.Success)?.data?.role
        val fallback = UserRole.fromRaw(profileRole)
        _selectedRole.value = if (fallback == UserRole.ADMIN) UserRole.PATIENT else fallback
    }

    fun submitBloodRequest(
        bloodGroup: String,
        component: BloodComponent,
        units: Int,
        hospitalName: String,
        cityName: String,
        latitude: Double,
        longitude: Double,
        requesterPhone: String,
        priority: EmergencyPriority,
        notes: String,
        onCreated: () -> Unit,
    ) {
        val trimmedHospital = hospitalName.trim()
        if (trimmedHospital.length < 2) {
            emitToast("Please enter the hospital or blood bank name.")
            return
        }
        val digits = requesterPhone.filter { it.isDigit() }
        if (digits.length < 10) {
            emitToast("Please enter a valid 10-digit contact number.")
            return
        }
        val matched = rankMatchingPublicDonors(
            bloodGroup = bloodGroup,
            component = component,
            lat = latitude,
            lon = longitude,
            priority = priority,
            radiusKm = 60.0,
        )
        val myExisting = (myRequestsState.value as? UiState.Success)?.data.orEmpty()
        val sameGroupCount = myExisting.count {
            it.status == RequestStatus.ACTIVE.name && it.bloodGroup == bloodGroup
        }
        val (heuristicScore, heuristicFlags) = BloodCompatibilityEngine.computeHeuristicFraudSignals(
            units = units,
            notes = notes,
            recentRequestsSameGroup = sameGroupCount,
        )
        val ai = (_aiAssessmentState.value as? AiAssessmentState.Success)?.assessment
        val finalFraudScore = maxOf(heuristicScore, ai?.fraudRiskScore ?: 0)
        val finalFlags = (heuristicFlags + (ai?.fraudFlags ?: emptyList())).distinct().take(10)
        val aiSuggestion = ai?.let { "${it.suggestedPriority.badge}: ${it.urgencyRationale}" } ?: ""
        val profile = (profileState.value as? UiState.Success)?.data
        val requesterName = profile?.displayName?.ifBlank { initialDisplayName } ?: initialDisplayName.ifBlank { "Requester" }

        _isBusy.value = true
        viewModelScope.launch {
            repository.createBloodRequest(
                requesterName = requesterName,
                requesterPhone = requesterPhone.trim(),
                bloodGroup = bloodGroup,
                component = component.name,
                units = units.toLong(),
                hospitalName = trimmedHospital,
                city = cityName,
                latitude = latitude,
                longitude = longitude,
                priority = priority,
                notes = notes,
                aiUrgencySuggestion = aiSuggestion,
                aiFraudScore = finalFraudScore.toLong(),
                aiFraudFlags = finalFlags,
                matchedDonorCount = matched.size.toLong(),
            ).onSuccess {
                _aiAssessmentState.value = AiAssessmentState.Idle
                emitToast("Request live! ${matched.size} compatible donor(s) currently listed nearby.")
                onCreated()
            }.onFailure { e ->
                emitToast(extractFirestoreErrorMessage(e, "Failed to post blood request."))
            }
            _isBusy.value = false
        }
    }

    fun sendUrgentShortageRequest(item: HospitalInventoryItem) {
        val profile = (profileState.value as? UiState.Success)?.data
        val phone = profile?.phone.orEmpty()
        if (phone.filter { it.isDigit() }.length < 10) {
            emitToast("Add a 10-digit hospital phone number in Profile first.")
            return
        }
        val notes = "Urgent shortage: ${item.hospitalName} has ${item.unitsAvailable} unit(s) of ${item.bloodGroup} (${BloodComponent.fromRaw(item.component).shortLabel}). Please call or navigate to the blood bank."
        submitBloodRequest(
            bloodGroup = item.bloodGroup,
            component = BloodComponent.fromRaw(item.component),
            units = 2,
            hospitalName = item.hospitalName,
            cityName = item.city,
            latitude = item.latitude,
            longitude = item.longitude,
            requesterPhone = phone,
            priority = EmergencyPriority.RED_CRITICAL,
            notes = notes,
            onCreated = {}
        )
    }

    fun fetchRequestContactPhone(requestId: String, onResult: (String) -> Unit) {
        viewModelScope.launch {
            repository.getRequestContactPhone(requestId)
                .onSuccess { onResult(it) }
                .onFailure { onResult("") }
        }
    }

    fun updateRequestStatus(requestId: String, newStatus: RequestStatus) {
        _isBusy.value = true
        viewModelScope.launch {
            repository.updateRequestStatus(requestId, newStatus)
                .onSuccess { emitToast("Marked as ${newStatus.label}.") }
                .onFailure { e -> emitToast(extractFirestoreErrorMessage(e, "Could not update request.")) }
            _isBusy.value = false
        }
    }

    fun acceptRequest(request: BloodRequest) {
        val profile = (profileState.value as? UiState.Success)?.data
        if (profile == null) {
            emitToast("Profile still loading. Please try again.")
            return
        }
        if (profile.phone.filter { it.isDigit() }.length < 10) {
            emitToast("Add your phone number in Profile first so the requester can call you.")
            return
        }
        _isBusy.value = true
        viewModelScope.launch {
            repository.acceptBloodRequest(request, profile)
                .onSuccess {
                    emitToast("Accepted! You can now call ${request.hospitalName} contact or open Directions.")
                }
                .onFailure { e ->
                    emitToast(extractFirestoreErrorMessage(e, "Could not record your acceptance."))
                }
            _isBusy.value = false
        }
    }

    fun declineRequest(request: BloodRequest) {
        _isBusy.value = true
        viewModelScope.launch {
            repository.declineBloodRequest(request)
                .onSuccess { emitToast("Declined.") }
                .onFailure { e -> emitToast(extractFirestoreErrorMessage(e, "Could not record response.")) }
            _isBusy.value = false
        }
    }

    fun addDonationLog(
        hospitalName: String,
        cityName: String,
        bloodGroup: String,
        component: BloodComponent,
        units: Int,
        donatedAtMillis: Long,
        notes: String,
    ) {
        if (hospitalName.trim().length < 2) {
            emitToast("Enter the hospital or blood bank name.")
            return
        }
        _isBusy.value = true
        viewModelScope.launch {
            repository.addDonationRecord(
                hospitalName = hospitalName,
                city = cityName,
                bloodGroup = bloodGroup,
                component = component.name,
                units = units.toLong(),
                donatedAtMillis = donatedAtMillis,
                notes = notes,
            ).onSuccess {
                emitToast("Donation added to your history.")
            }.onFailure { e ->
                emitToast(extractFirestoreErrorMessage(e, "Could not save donation."))
            }
            _isBusy.value = false
        }
    }

    fun addHospitalInventoryItem(
        hospitalName: String,
        cityName: String,
        latitude: Double,
        longitude: Double,
        bloodGroup: String,
        component: BloodComponent,
        unitsAvailable: Long,
    ) {
        _isBusy.value = true
        viewModelScope.launch {
            repository.addHospitalInventory(
                hospitalName = hospitalName,
                city = cityName,
                latitude = latitude,
                longitude = longitude,
                bloodGroup = bloodGroup,
                component = component.name,
                unitsAvailable = unitsAvailable,
            ).onSuccess {
                emitToast("Stock saved (unverified until Admin reviews).")
            }.onFailure { e ->
                emitToast(extractFirestoreErrorMessage(e, "Could not save stock."))
            }
            _isBusy.value = false
        }
    }

    fun adjustInventoryUnits(itemId: String, currentUnits: Long, delta: Long) {
        val updated = (currentUnits + delta).coerceIn(0L, 500L)
        viewModelScope.launch {
            repository.updateInventoryUnits(itemId, updated)
                .onFailure { e -> emitToast(extractFirestoreErrorMessage(e, "Could not update stock units.")) }
        }
    }

    fun markNotificationRead(id: String) {
        viewModelScope.launch {
            repository.markNotificationRead(id)
                .onFailure { e -> emitToast(extractFirestoreErrorMessage(e, "Could not update notification.")) }
        }
    }

    fun submitFraudReport(targetRequestId: String, reason: String, details: String) {
        _isBusy.value = true
        viewModelScope.launch {
            repository.submitFraudReport(targetRequestId, reason, details)
                .onSuccess { emitToast("Report sent for Admin review.") }
                .onFailure { e -> emitToast(extractFirestoreErrorMessage(e, "Could not submit report.")) }
            _isBusy.value = false
        }
    }

    fun runAiRequestClassification(
        bloodGroup: String,
        component: BloodComponent,
        units: Int,
        hospitalName: String,
        city: String,
        priority: EmergencyPriority,
        notes: String,
    ) {
        _aiAssessmentState.value = AiAssessmentState.Loading
        viewModelScope.launch {
            try {
                val result = aiService.classifyBloodRequest(
                    bloodGroup = bloodGroup,
                    component = component.name,
                    units = units,
                    hospitalName = hospitalName,
                    city = city,
                    selectedPriority = priority,
                    notes = notes,
                )
                _aiAssessmentState.value = AiAssessmentState.Success(result)
            } catch (e: TimeoutCancellationException) {
                Log.e(TAG, "AI helper timed out", e)
                _aiAssessmentState.value = AiAssessmentState.Error("Helper timed out. Continue posting directly.")
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.e(TAG, "AI helper failed", e)
                _aiAssessmentState.value = AiAssessmentState.Error(
                    e.localizedMessage ?: "Helper unavailable right now. You can continue posting."
                )
            }
        }
    }

    fun clearAiAssessment() {
        _aiAssessmentState.value = AiAssessmentState.Idle
    }

    fun sendChatMessage(question: String) {
        val trimmed = question.trim()
        if (trimmed.isEmpty() || _isAiStreaming.value) return
        val userMsg = AiChatMessage(id = "u_${UUID.randomUUID()}", isUser = true, text = trimmed)
        val assistantId = "a_${UUID.randomUUID()}"
        val placeholder = AiChatMessage(id = assistantId, isUser = false, text = "")
        val historySnapshot = _chatMessages.value
        _chatMessages.value = historySnapshot + userMsg + placeholder
        _isAiStreaming.value = true

        val profile = (profileState.value as? UiState.Success)?.data
        val activeCount = (activeRequestsState.value as? UiState.Success)?.data?.size ?: 0
        val donorCount = (publicDonorsState.value as? UiState.Success)?.data?.size ?: 0
        val contextSummary = "User role=${_selectedRole.value.label}, BloodGroup=${profile?.bloodGroup ?: "unset"}, City=${profile?.city ?: "unset"}, LiveActiveRequests=$activeCount, RegisteredPublicDonors=$donorCount"

        viewModelScope.launch {
            try {
                aiService.streamAssistantReply(
                    historyMessages = historySnapshot,
                    userMessage = trimmed,
                    contextSummary = contextSummary,
                    onChunk = { accumulated ->
                        _chatMessages.value = _chatMessages.value.map {
                            if (it.id == assistantId) it.copy(text = accumulated) else it
                        }
                    }
                )
            } catch (e: TimeoutCancellationException) {
                _chatMessages.value = _chatMessages.value.map {
                    if (it.id == assistantId) it.copy(text = "Response timed out. Please try again.", isError = true) else it
                }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                _chatMessages.value = _chatMessages.value.map {
                    if (it.id == assistantId) it.copy(text = e.localizedMessage ?: "Help assistant is temporarily unavailable.", isError = true) else it
                }
            } finally {
                _isAiStreaming.value = false
            }
        }
    }

    // --- Admin Actions ---

    fun updateSiteConfig(config: AppSiteConfig) {
        if (!isAdminAuthorized) return
        viewModelScope.launch {
            repository.adminUpdateSiteConfig(config)
                .onSuccess { emitToast("Settings saved.") }
                .onFailure { e -> emitToast(extractFirestoreErrorMessage(e, "Could not update settings.")) }
        }
    }

    fun adminCreateUser(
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
        onCreated: () -> Unit = {},
    ) {
        if (!isAdminAuthorized) return
        if (displayName.trim().length < 2) {
            emitToast("Enter a valid full name or hospital name.")
            return
        }
        if (role != UserRole.HOSPITAL && bloodGroup.isBlank()) {
            emitToast("Select a blood group for donor/patient account.")
            return
        }
        if (city.isBlank()) {
            emitToast("Select a city.")
            return
        }
        _isBusy.value = true
        viewModelScope.launch {
            repository.adminCreateUser(
                displayName = displayName,
                email = email,
                phone = phone,
                role = role,
                bloodGroup = bloodGroup,
                biologicalSex = biologicalSex,
                city = city,
                latitude = latitude,
                longitude = longitude,
                available = available,
                verified = verified,
            ).onSuccess {
                emitToast("User added successfully.")
                onCreated()
            }.onFailure { e ->
                emitToast(extractFirestoreErrorMessage(e, "Could not add user."))
            }
            _isBusy.value = false
        }
    }

    fun adminSetUserAccess(targetUid: String, role: UserRole, verified: Boolean, suspended: Boolean) {
        if (!isAdminAuthorized) return
        viewModelScope.launch {
            repository.adminUpdateUserAccess(targetUid, role, verified, suspended)
                .onSuccess { emitToast("Account updated.") }
                .onFailure { e -> emitToast(extractFirestoreErrorMessage(e, "Could not update account.")) }
        }
    }

    fun adminDeleteUser(targetUid: String) {
        if (!isAdminAuthorized) return
        viewModelScope.launch {
            repository.adminDeleteUser(targetUid)
                .onSuccess { emitToast("Account removed.") }
                .onFailure { e -> emitToast(extractFirestoreErrorMessage(e, "Could not remove account.")) }
        }
    }

    fun adminSetRequestPriority(requestId: String, priority: EmergencyPriority) {
        if (!isAdminAuthorized) return
        viewModelScope.launch {
            repository.adminUpdateRequestPriority(requestId, priority)
                .onSuccess { emitToast("Priority updated.") }
                .onFailure { e -> emitToast(extractFirestoreErrorMessage(e, "Could not update priority.")) }
        }
    }

    fun adminSetRequestStatus(requestId: String, status: RequestStatus) {
        if (!isAdminAuthorized) return
        viewModelScope.launch {
            repository.adminUpdateRequestStatus(requestId, status)
                .onSuccess { emitToast("Request marked as ${status.label}.") }
                .onFailure { e -> emitToast(extractFirestoreErrorMessage(e, "Could not update request status.")) }
        }
    }

    fun adminDeleteRequest(requestId: String) {
        if (!isAdminAuthorized) return
        viewModelScope.launch {
            repository.adminDeleteRequest(requestId)
                .onSuccess { emitToast("Request deleted.") }
                .onFailure { e -> emitToast(extractFirestoreErrorMessage(e, "Could not delete request.")) }
        }
    }

    fun adminVerifyInventory(itemId: String, verified: Boolean) {
        if (!isAdminAuthorized) return
        viewModelScope.launch {
            repository.adminVerifyInventory(itemId, verified)
                .onSuccess { emitToast(if (verified) "Blood bank verified." else "Verification removed.") }
                .onFailure { e -> emitToast(extractFirestoreErrorMessage(e, "Could not update verification.")) }
        }
    }

    fun adminDeleteInventory(itemId: String) {
        if (!isAdminAuthorized) return
        viewModelScope.launch {
            repository.adminDeleteInventory(itemId)
                .onSuccess { emitToast("Stock entry deleted.") }
                .onFailure { e -> emitToast(extractFirestoreErrorMessage(e, "Could not delete stock entry.")) }
        }
    }
}
