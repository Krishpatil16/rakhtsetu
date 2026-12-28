package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Help
import androidx.compose.material.icons.automirrored.outlined.HelpOutline
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.Directions
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.LocationOn
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.credentials.CredentialManager
import androidx.lifecycle.ViewModelProvider.AndroidViewModelFactory.Companion.APPLICATION_KEY
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.example.auth.signOutUser
import com.example.core.LocalNotificationHelper
import com.example.core.configureAppCheck
import com.example.core.openGoogleMapsDirections
import com.example.core.openPhoneDialer
import com.example.data.AiEmergencyService
import com.example.data.KhoonSetuRepository
import com.example.model.BloodRequest
import com.example.model.EmergencyPriority
import com.example.model.UiState
import com.example.model.UserRole
import com.example.ui.KhoonSetuViewModel
import com.example.ui.components.BloodGroupDrop
import com.example.ui.components.PriorityBadge
import com.example.ui.screens.AiAssistantScreen
import com.example.ui.screens.AuthLandingScreen
import com.example.ui.screens.CreateRequestSheet
import com.example.ui.screens.DiscoverMapScreen
import com.example.ui.screens.HomeWorkspaceScreen
import com.example.ui.screens.OnboardingScreen
import com.example.ui.screens.ProfileAlertsScreen
import com.example.ui.theme.KhoonSetuTheme
import com.example.ui.theme.semantic
import com.google.firebase.Firebase
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.auth
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.messaging.FirebaseMessaging

private enum class AppDestination(
    val route: String,
    val label: String,
    val selectedIcon: ImageVector,
    val unselectedIcon: ImageVector,
) {
    HOME("home", "Home", Icons.Filled.Home, Icons.Outlined.Home),
    MAP("map", "Map", Icons.Filled.LocationOn, Icons.Outlined.LocationOn),
    HELP("help", "Help", Icons.AutoMirrored.Filled.Help, Icons.AutoMirrored.Outlined.HelpOutline),
    PROFILE("profile", "Profile", Icons.Filled.Person, Icons.Outlined.Person),
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        configureAppCheck(this, intent)
        enableEdgeToEdge()
        setContent {
            KhoonSetuTheme {
                // Wrap root in Surface so dark mode background is always consistent
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background
                ) {
                    KhoonSetuRoot()
                }
            }
        }
    }
}

@Composable
private fun KhoonSetuRoot() {
    val auth = remember { Firebase.auth }
    var currentUser by remember { mutableStateOf(auth.currentUser) }
    var selectedEntryMode by rememberSaveable { mutableStateOf("PATIENT_DONOR") }

    DisposableEffect(auth) {
        val listener = FirebaseAuth.AuthStateListener { firebaseAuth ->
            currentUser = firebaseAuth.currentUser
        }
        auth.addAuthStateListener(listener)
        onDispose { auth.removeAuthStateListener(listener) }
    }

    val user = currentUser
    if (user != null) {
        key("${user.uid}_$selectedEntryMode") {
            AuthenticatedKhoonSetuShell(
                currentUserId = user.uid,
                displayName = user.displayName ?: "Rakhtsetu Member",
                email = user.email ?: "",
                isEmailVerified = user.isEmailVerified,
                entryMode = selectedEntryMode,
            )
        }
    } else {
        AuthLandingScreen(
            onAuthSuccess = { mode ->
                selectedEntryMode = mode
                currentUser = auth.currentUser
            }
        )
    }
}

@Composable
private fun AuthenticatedKhoonSetuShell(
    currentUserId: String,
    displayName: String,
    email: String,
    isEmailVerified: Boolean,
    entryMode: String,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val credentialManager = remember(context) { CredentialManager.create(context) }
    val sem = MaterialTheme.semantic

    val viewModel: KhoonSetuViewModel = viewModel(
        key = currentUserId,
        factory = viewModelFactory {
            initializer {
                val app = checkNotNull(this[APPLICATION_KEY]) {
                    "APPLICATION_KEY missing from CreationExtras"
                }
                val databaseId = app.getString(R.string.firestore_database_id)
                KhoonSetuViewModel(
                    repository = KhoonSetuRepository(FirebaseFirestore.getInstance(databaseId)),
                    aiService = AiEmergencyService(),
                    currentUserId = currentUserId,
                    initialDisplayName = displayName,
                    initialEmail = email,
                    initialEntryMode = entryMode,
                    isEmailVerified = isEmailVerified,
                )
            }
        }
    )

    var activeDestName by rememberSaveable { mutableStateOf(AppDestination.HOME.name) }
    var showCreateRequest by rememberSaveable { mutableStateOf(false) }
    val activeDest = AppDestination.entries.firstOrNull { it.name == activeDestName } ?: AppDestination.HOME

    val snackbarHostState = remember { SnackbarHostState() }
    val profileState by viewModel.profileState.collectAsState()
    val selectedRole by viewModel.selectedRole.collectAsState()
    val activeRequestsState by viewModel.activeRequestsState.collectAsState()
    val myRequestsState by viewModel.myRequestsState.collectAsState()
    val publicDonorsState by viewModel.publicDonorsState.collectAsState()
    val myInventoryState by viewModel.myInventoryState.collectAsState()
    val allInventoryState by viewModel.allInventoryState.collectAsState()
    val notificationsState by viewModel.notificationsState.collectAsState()
    val donationsState by viewModel.donationsState.collectAsState()
    val acceptedIds by viewModel.acceptedRequestIds.collectAsState()
    val selectedRequestIdForDonors by viewModel.selectedRequestIdForDonors.collectAsState()
    val selectedRequestAcceptances by viewModel.selectedRequestAcceptances.collectAsState()
    val siteConfig by viewModel.siteConfigState.collectAsState()
    val adminUsers by viewModel.adminUsersState.collectAsState()
    val adminInventory by viewModel.adminInventoryState.collectAsState()
    val urgentPopupRequest by viewModel.urgentPopupRequest.collectAsState()
    val focusedMapRequest by viewModel.focusedMapRequest.collectAsState()
    val currentCity by viewModel.discoveryCity.collectAsState()
    val userLat by viewModel.userLat.collectAsState()
    val userLon by viewModel.userLon.collectAsState()
    val mapBloodGroup by viewModel.discoveryBloodGroup.collectAsState()
    val isBusy by viewModel.isBusy.collectAsState()
    val aiAssessmentState by viewModel.aiAssessmentState.collectAsState()
    val chatMessages by viewModel.chatMessages.collectAsState()
    val isAiStreaming by viewModel.isAiStreaming.collectAsState()

    val currentProfile = (profileState as? UiState.Success)?.data
    val unreadCount = (notificationsState as? UiState.Success)?.data?.count { !it.read } ?: 0

    // Toast feedback
    LaunchedEffect(viewModel) {
        viewModel.toastMessage.collect { msg ->
            snackbarHostState.showSnackbar(msg)
        }
    }

    // Real-time local urgent notifications
    LaunchedEffect(viewModel, context) {
        LocalNotificationHelper.ensureChannel(context)
        viewModel.localNotificationTrigger.collect { req ->
            LocalNotificationHelper.showUrgentBloodAlert(context, req)
        }
    }

    // Register FCM token once the Firestore user profile document exists
    LaunchedEffect(currentProfile?.userId) {
        if (currentProfile != null) {
            try {
                FirebaseMessaging.getInstance().token.addOnSuccessListener { token ->
                    if (!token.isNullOrBlank()) viewModel.saveFcmToken(token)
                }
            } catch (_: Exception) {
                // Retry on next launch / onNewToken
            }
        }
    }

    // Gate on initial profile load + one-time onboarding (role, blood group, sex, phone, city, donation date)
    if (profileState is UiState.Loading) {
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            CircularProgressIndicator(color = sem.brand)
        }
        return
    }

    val needsOnboarding = currentProfile != null &&
        !currentProfile.onboardingCompleted &&
        !viewModel.isAdminAuthorized

    if (needsOnboarding) {
        val hintRole = when (entryMode) {
            "HOSPITAL" -> UserRole.HOSPITAL
            else -> UserRole.PATIENT
        }
        OnboardingScreen(
            profile = currentProfile,
            initialRoleHint = hintRole,
            isBusy = isBusy,
            allowHospitalRegistration = siteConfig.allowHospitalRegistration,
            onComplete = { role, name, phone, bg, sex, city, lat, lon, lastDate, lastComp ->
                viewModel.completeOnboarding(
                    role = role,
                    displayName = name,
                    phone = phone,
                    bloodGroup = bg,
                    biologicalSex = sex,
                    cityName = city,
                    latitude = lat,
                    longitude = lon,
                    lastDonationDateMillis = lastDate,
                    lastDonationComponent = lastComp,
                )
            },
            onToast = { viewModel.emitToast(it) }
        )
        return
    }

    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val useRail = maxWidth >= 700.dp

        Scaffold(
            contentWindowInsets = WindowInsets.safeDrawing,
            containerColor = MaterialTheme.colorScheme.background,
            snackbarHost = { SnackbarHost(snackbarHostState) },
            bottomBar = {
                if (!useRail) {
                    NavigationBar(
                        containerColor = MaterialTheme.colorScheme.surface,
                        tonalElevation = 1.dp
                    ) {
                        AppDestination.entries.forEach { dest ->
                            val selected = activeDest == dest
                            NavigationBarItem(
                                selected = selected,
                                onClick = { activeDestName = dest.name },
                                modifier = Modifier.testTag("nav_${dest.route}"),
                                icon = {
                                    if (dest == AppDestination.PROFILE && unreadCount > 0) {
                                        BadgedBox(badge = { Badge { Text("$unreadCount") } }) {
                                            Icon(if (selected) dest.selectedIcon else dest.unselectedIcon, contentDescription = dest.label)
                                        }
                                    } else {
                                        Icon(if (selected) dest.selectedIcon else dest.unselectedIcon, contentDescription = dest.label)
                                    }
                                },
                                label = { Text(dest.label, style = MaterialTheme.typography.labelSmall) },
                                colors = NavigationBarItemDefaults.colors(
                                    selectedIconColor = sem.brand,
                                    selectedTextColor = sem.brand,
                                    indicatorColor = sem.brandSoft,
                                    unselectedIconColor = sem.mutedText,
                                    unselectedTextColor = sem.mutedText,
                                )
                            )
                        }
                    }
                }
            }
        ) { innerPadding ->
            Row(
                modifier = Modifier.fillMaxSize().padding(innerPadding)
            ) {
                if (useRail) {
                    NavigationRail(containerColor = MaterialTheme.colorScheme.surface) {
                        AppDestination.entries.forEach { dest ->
                            val selected = activeDest == dest
                            NavigationRailItem(
                                selected = selected,
                                onClick = { activeDestName = dest.name },
                                icon = {
                                    if (dest == AppDestination.PROFILE && unreadCount > 0) {
                                        BadgedBox(badge = { Badge { Text("$unreadCount") } }) {
                                            Icon(if (selected) dest.selectedIcon else dest.unselectedIcon, contentDescription = dest.label)
                                        }
                                    } else {
                                        Icon(if (selected) dest.selectedIcon else dest.unselectedIcon, contentDescription = dest.label)
                                    }
                                },
                                label = { Text(dest.label) }
                            )
                        }
                    }
                }

                Box(
                    modifier = Modifier.weight(1f).fillMaxSize(),
                    contentAlignment = Alignment.TopCenter
                ) {
                    Box(modifier = Modifier.fillMaxSize().widthIn(max = 720.dp)) {
                        AnimatedContent(
                            targetState = activeDest,
                            transitionSpec = {
                                (fadeIn(tween(200)) + slideInVertically(tween(220)) { it / 28 }) togetherWith
                                    (fadeOut(tween(140)) + slideOutVertically(tween(140)) { -it / 40 })
                            },
                            label = "screen_transition",
                        ) { dest ->
                        when (dest) {
                            AppDestination.HOME -> HomeWorkspaceScreen(
                                selectedRole = selectedRole,
                                profile = currentProfile,
                                currentUserId = currentUserId,
                                isAdminAuthorized = viewModel.isAdminAuthorized,
                                siteConfig = siteConfig,
                                activeRequestsState = activeRequestsState,
                                myRequestsState = myRequestsState,
                                myInventoryState = myInventoryState,
                                acceptedRequestIds = acceptedIds,
                                selectedRequestIdForDonors = selectedRequestIdForDonors,
                                selectedRequestAcceptances = selectedRequestAcceptances,
                                adminUsers = adminUsers,
                                adminInventory = adminInventory,
                                distanceFromMe = viewModel::distanceFromMe,
                                onOpenCreateRequest = { showCreateRequest = true },
                                onAcceptRequest = viewModel::acceptRequest,
                                onDeclineRequest = viewModel::declineRequest,
                                onFetchRequestPhone = viewModel::fetchRequestContactPhone,
                                onViewAcceptedDonors = viewModel::openAcceptedDonorsForRequest,
                                onCloseAcceptedDonors = viewModel::closeAcceptedDonorsSheet,
                                onUpdateRequestStatus = viewModel::updateRequestStatus,
                                onReportRequest = viewModel::submitFraudReport,
                                onAddInventory = viewModel::addHospitalInventoryItem,
                                onAdjustInventory = viewModel::adjustInventoryUnits,
                                onSendShortageAlert = viewModel::sendUrgentShortageRequest,
                                onOpenMapForRequest = { req ->
                                    viewModel.focusMapOnRequest(req)
                                    activeDestName = AppDestination.MAP.name
                                },
                                onOpenAdminConsole = viewModel::switchToAdminConsole,
                                onExitAdminConsole = viewModel::exitAdminConsole,
                                onUpdateSiteConfig = viewModel::updateSiteConfig,
                                onAdminCreateUser = viewModel::adminCreateUser,
                                onAdminUpdateUser = viewModel::adminSetUserAccess,
                                onAdminDeleteUser = viewModel::adminDeleteUser,
                                onAdminChangePriority = viewModel::adminSetRequestPriority,
                                onAdminChangeRequestStatus = viewModel::adminSetRequestStatus,
                                onAdminDeleteRequest = viewModel::adminDeleteRequest,
                                onAdminVerifyInventory = viewModel::adminVerifyInventory,
                                onAdminDeleteInventory = viewModel::adminDeleteInventory,
                                isBusy = isBusy,
                                onToast = viewModel::emitToast,
                            )

                            AppDestination.MAP -> DiscoverMapScreen(
                                currentCity = currentCity,
                                userLat = userLat,
                                userLon = userLon,
                                selectedBloodGroup = mapBloodGroup,
                                focusedRequest = focusedMapRequest,
                                publicDonorsState = publicDonorsState,
                                activeRequestsState = activeRequestsState,
                                allInventoryState = allInventoryState,
                                distanceFromMe = viewModel::distanceFromMe,
                                onCitySelected = viewModel::updateMapCity,
                                onGpsLocation = viewModel::setDeviceLocation,
                                onBloodGroupFilter = viewModel::updateMapBloodGroupFilter,
                                onClearFocusedRequest = viewModel::clearFocusedMapRequest,
                                onToast = viewModel::emitToast,
                            )

                            AppDestination.HELP -> AiAssistantScreen(
                                messages = chatMessages,
                                isStreaming = isAiStreaming,
                                onSendMessage = viewModel::sendChatMessage,
                            )

                            AppDestination.PROFILE -> ProfileAlertsScreen(
                                profile = currentProfile,
                                notificationsState = notificationsState,
                                myRequestsState = myRequestsState,
                                donationsState = donationsState,
                                isBusy = isBusy,
                                onSaveProfile = viewModel::saveUserProfile,
                                onMarkNotificationRead = viewModel::markNotificationRead,
                                onAddDonation = viewModel::addDonationLog,
                                onSignOut = { signOutUser(credentialManager, scope) },
                                onToast = viewModel::emitToast,
                            )
                        }
                        }
                    }
                }
            }
        }
    }

    if (showCreateRequest) {
        CreateRequestSheet(
            defaultCity = currentProfile?.city.orEmpty().ifBlank { currentCity },
            defaultLat = currentProfile?.latitude?.takeIf { it != 0.0 } ?: userLat,
            defaultLon = currentProfile?.longitude?.takeIf { it != 0.0 } ?: userLon,
            defaultPhone = currentProfile?.phone.orEmpty(),
            aiAssessmentState = aiAssessmentState,
            isBusy = isBusy,
            onDismiss = {
                viewModel.clearAiAssessment()
                showCreateRequest = false
            },
            onRunAiCheck = viewModel::runAiRequestClassification,
            onSubmit = { bg, comp, units, hosp, city, lat, lon, phone, prio, notes ->
                viewModel.submitBloodRequest(
                    bloodGroup = bg,
                    component = comp,
                    units = units,
                    hospitalName = hosp,
                    cityName = city,
                    latitude = lat,
                    longitude = lon,
                    requesterPhone = phone,
                    priority = prio,
                    notes = notes,
                    onCreated = { showCreateRequest = false }
                )
            },
            onToast = viewModel::emitToast,
        )
    }

    urgentPopupRequest?.let { req ->
        UrgentBloodPopupDialog(
            request = req,
            onAccept = {
                viewModel.acceptRequest(req)
                viewModel.focusMapOnRequest(req)
                viewModel.dismissUrgentPopup()
                activeDestName = AppDestination.MAP.name
            },
            onCallIfAccepted = {
                if (req.id in acceptedIds) {
                    if (req.requesterPhone.isNotBlank()) {
                        openPhoneDialer(context, req.requesterPhone, viewModel::emitToast)
                    } else {
                        viewModel.fetchRequestContactPhone(req.id) { phone ->
                            if (phone.isNotBlank()) openPhoneDialer(context, phone, viewModel::emitToast)
                            else viewModel.emitToast("Phone number is not available yet.")
                        }
                    }
                } else {
                    viewModel.emitToast("Accept first to unlock the direct phone number.")
                }
            },
            onDirections = {
                openGoogleMapsDirections(
                    context = context,
                    latitude = req.latitude,
                    longitude = req.longitude,
                    label = "${req.hospitalName}, ${req.city}",
                    onError = viewModel::emitToast
                )
            },
            onDismiss = { viewModel.dismissUrgentPopup() }
        )
    }
}

@Composable
private fun UrgentBloodPopupDialog(
    request: BloodRequest,
    onAccept: () -> Unit,
    onCallIfAccepted: () -> Unit,
    onDirections: () -> Unit,
    onDismiss: () -> Unit,
) {
    val sem = MaterialTheme.semantic
    val priority = EmergencyPriority.fromRaw(request.priority)
    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                BloodGroupDrop(request.bloodGroup, sizeDp = 46)
                Column {
                    PriorityBadge(priority)
                    Spacer(Modifier.height(2.dp))
                    Text("Urgent blood needed", style = MaterialTheme.typography.titleMedium)
                }
            }
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("${request.hospitalName}, ${request.city}", style = MaterialTheme.typography.titleSmall)
                Text(
                    "${request.units} unit(s) of ${request.bloodGroup} urgently required nearby.",
                    style = MaterialTheme.typography.bodySmall,
                    color = sem.mutedText,
                )
                OutlinedButton(
                    onClick = onDirections,
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    Icon(Icons.Default.Directions, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Open Google Maps")
                }
                OutlinedButton(
                    onClick = onCallIfAccepted,
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    Icon(Icons.Default.Call, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Call requester")
                }
            }
        },
        confirmButton = {
            Button(
                onClick = onAccept,
                colors = ButtonDefaults.buttonColors(containerColor = sem.safe, contentColor = sem.onSafe),
                modifier = Modifier.testTag("popup_accept_donate")
            ) {
                Text("Main de sakta hoon", fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Close") }
        }
    )
}
