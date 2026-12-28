package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Message
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AdminPanelSettings
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Flag
import androidx.compose.material.icons.filled.LocalHospital
import androidx.compose.material.icons.filled.LocationCity
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.People
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.WaterDrop
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.core.openGoogleMapsDirections
import com.example.core.openPhoneDialer
import com.example.core.openSmsComposer
import com.example.data.IndiaCitiesDirectory
import com.example.domain.BloodCompatibilityEngine
import com.example.model.AppSiteConfig
import com.example.model.BiologicalSex
import com.example.model.BloodComponent
import com.example.model.BloodGroup
import com.example.model.BloodRequest
import com.example.model.EmergencyPriority
import com.example.model.HospitalInventoryItem
import com.example.model.RequestAcceptance
import com.example.model.RequestStatus
import com.example.model.UiState
import com.example.model.UserProfile
import com.example.model.UserRole
import com.example.ui.components.BloodGroupDrop
import com.example.ui.components.EmptyStateCard
import com.example.ui.components.SearchableCityPickerDialog
import com.example.ui.components.SelectablePill
import com.example.ui.components.StatusPill
import com.example.ui.components.VerifiedBadge
import com.example.ui.components.relativeTimeLabel
import com.example.ui.theme.semantic

@Composable
fun HomeWorkspaceScreen(
    selectedRole: UserRole,
    profile: UserProfile?,
    currentUserId: String,
    isAdminAuthorized: Boolean,
    siteConfig: AppSiteConfig,
    activeRequestsState: UiState<List<BloodRequest>>,
    myRequestsState: UiState<List<BloodRequest>>,
    myInventoryState: UiState<List<HospitalInventoryItem>>,
    acceptedRequestIds: Set<String>,
    selectedRequestIdForDonors: String?,
    selectedRequestAcceptances: UiState<List<RequestAcceptance>>,
    adminUsers: List<UserProfile>,
    adminInventory: List<HospitalInventoryItem>,
    distanceFromMe: (Double, Double) -> Double?,
    onOpenCreateRequest: () -> Unit,
    onAcceptRequest: (BloodRequest) -> Unit,
    onDeclineRequest: (BloodRequest) -> Unit,
    onFetchRequestPhone: (String, (String) -> Unit) -> Unit = { _, cb -> cb("") },
    onViewAcceptedDonors: (String) -> Unit,
    onCloseAcceptedDonors: () -> Unit,
    onUpdateRequestStatus: (String, RequestStatus) -> Unit,
    onReportRequest: (String, String, String) -> Unit,
    onAddInventory: (String, String, Double, Double, String, BloodComponent, Long) -> Unit,
    onAdjustInventory: (String, Long, Long) -> Unit,
    onSendShortageAlert: (HospitalInventoryItem) -> Unit,
    onOpenMapForRequest: (BloodRequest) -> Unit,
    onOpenAdminConsole: () -> Unit,
    onExitAdminConsole: () -> Unit,
    onUpdateSiteConfig: (AppSiteConfig) -> Unit,
    onAdminCreateUser: (String, String, String, UserRole, String, BiologicalSex, String, Double, Double, Boolean, Boolean, () -> Unit) -> Unit,
    onAdminUpdateUser: (String, UserRole, Boolean, Boolean) -> Unit,
    onAdminDeleteUser: (String) -> Unit,
    onAdminChangePriority: (String, EmergencyPriority) -> Unit,
    onAdminChangeRequestStatus: (String, RequestStatus) -> Unit,
    onAdminDeleteRequest: (String) -> Unit,
    onAdminVerifyInventory: (String, Boolean) -> Unit,
    onAdminDeleteInventory: (String) -> Unit,
    isBusy: Boolean = false,
    onToast: (String) -> Unit,
) {
    val context = LocalContext.current
    val sem = MaterialTheme.semantic
    var showAddInventoryDialog by rememberSaveable { mutableStateOf(false) }
    var reportTargetId by rememberSaveable { mutableStateOf<String?>(null) }
    var reportReason by rememberSaveable { mutableStateOf("") }
    var adminUserSearch by rememberSaveable { mutableStateOf("") }
    var showAdminAddUserDialog by rememberSaveable { mutableStateOf(false) }
    var pendingDeleteUser by remember { mutableStateOf<UserProfile?>(null) }
    var pendingDeleteRequest by remember { mutableStateOf<BloodRequest?>(null) }
    var pendingDeleteInventory by remember { mutableStateOf<HospitalInventoryItem?>(null) }

    val allActiveRequests = (activeRequestsState as? UiState.Success)?.data.orEmpty()
    val myRequests = (myRequestsState as? UiState.Success)?.data.orEmpty()
    val myInventory = (myInventoryState as? UiState.Success)?.data.orEmpty()

    val donorStatusSubtitle = remember(profile, selectedRole) {
        when (selectedRole) {
            UserRole.ADMIN -> "Platform admin view"
            UserRole.HOSPITAL -> profile?.displayName?.ifBlank { "Hospital blood bank" } ?: "Hospital blood bank"
            else -> {
                if (profile == null || profile.bloodGroup.isBlank()) {
                    "Complete profile to receive alerts"
                } else {
                    val lastComp = BloodComponent.fromRawOrNull(profile.lastDonationComponent)
                    val sex = BiologicalSex.fromRaw(profile.biologicalSex)
                    val daysLeft = BloodCompatibilityEngine.daysRemainingToDonate(
                        profile.lastDonationDateMillis, sex, lastComp
                    )
                    when {
                        daysLeft > 0 -> "${profile.bloodGroup} donor, wait $daysLeft days"
                        profile.available -> "${profile.bloodGroup} donor, available"
                        else -> "${profile.bloodGroup} donor, paused"
                    }
                }
            }
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Minimal clean header matching sketch
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Rakhtsetu",
                        style = MaterialTheme.typography.headlineMedium,
                        color = sem.brand,
                    )
                    Text(
                        text = donorStatusSubtitle,
                        style = MaterialTheme.typography.bodyMedium,
                        color = sem.mutedText,
                    )
                }
                if (isAdminAuthorized) {
                    IconButton(
                        onClick = {
                            if (selectedRole == UserRole.ADMIN) onExitAdminConsole() else onOpenAdminConsole()
                        },
                        modifier = Modifier.testTag("header_admin_toggle")
                    ) {
                        Icon(
                            Icons.Default.AdminPanelSettings,
                            contentDescription = "Admin console",
                            tint = if (selectedRole == UserRole.ADMIN) sem.action else sem.mutedText
                        )
                    }
                }
            }
        }

        // Optional maintenance notice banner
        if (siteConfig.maintenanceNoticeEnabled && selectedRole != UserRole.ADMIN) {
            item {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    color = sem.actionSoft,
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Default.NotificationsActive, contentDescription = null, tint = sem.action, modifier = Modifier.size(18.dp))
                        Text(
                            "Maintenance notice: Some updates may be temporarily delayed.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                    }
                }
            }
        }

        // Optional admin broadcast banner
        if (siteConfig.announcementEnabled && siteConfig.announcementText.isNotBlank()) {
            item {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    color = sem.urgentSoft,
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Default.NotificationsActive, contentDescription = null, tint = sem.urgent, modifier = Modifier.size(18.dp))
                        Text(
                            siteConfig.announcementText,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                    }
                }
            }
        }

        // Exhaustive role branch (fixes missing ADMIN branch build error)
        when (selectedRole) {
            UserRole.PATIENT, UserRole.DONOR -> {
                // Single primary Action red button matching sketch
                item {
                    Button(
                        onClick = onOpenCreateRequest,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = sem.action,
                            contentColor = sem.onAction,
                        ),
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(58.dp)
                            .testTag("primary_blood_chahiye_button")
                    ) {
                        Icon(Icons.Default.WaterDrop, contentDescription = null, modifier = Modifier.size(22.dp))
                        Spacer(Modifier.width(10.dp))
                        Text(
                            text = "Blood chahiye",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                        )
                    }
                }

                // Active requests owned by this user (shows accepted donors & phone numbers)
                val myActive = myRequests.filter { it.status == RequestStatus.ACTIVE.name }
                if (myActive.isNotEmpty()) {
                    item {
                        Text(
                            "Your active requests",
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.onBackground,
                        )
                    }
                    items(myActive, key = { "mine_${it.id}" }) { req ->
                        MyRequestCard(
                            request = req,
                            onViewDonors = { onViewAcceptedDonors(req.id) },
                            onFulfill = { onUpdateRequestStatus(req.id, RequestStatus.FULFILLED) },
                            onCancel = { onUpdateRequestStatus(req.id, RequestStatus.CANCELLED) },
                        )
                    }
                }

                // Live emergency feed from other real users
                item {
                    Text(
                        "Nearby requests",
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onBackground,
                    )
                }

                when (activeRequestsState) {
                    is UiState.Loading -> item {
                        Box(modifier = Modifier.fillMaxWidth().padding(28.dp), contentAlignment = Alignment.Center) {
                            CircularProgressIndicator(color = sem.brand)
                        }
                    }
                    is UiState.Error -> item {
                        EmptyStateCard(
                            icon = Icons.Default.WaterDrop,
                            title = "Could not load requests",
                            subtitle = activeRequestsState.message,
                        )
                    }
                    is UiState.Success -> {
                        val feed = allActiveRequests
                            .filter { it.userId != currentUserId }
                            .sortedWith(
                                compareBy<BloodRequest> {
                                    when (it.priority) {
                                        EmergencyPriority.RED_CRITICAL.name -> 0
                                        EmergencyPriority.ORANGE_URGENT.name -> 1
                                        else -> 2
                                    }
                                }.thenBy { distanceFromMe(it.latitude, it.longitude) ?: 9999.0 }
                            )
                        if (feed.isEmpty()) {
                            item {
                                EmptyStateCard(
                                    icon = Icons.Default.CheckCircle,
                                    title = "No urgent requests right now",
                                    subtitle = "When a real patient or hospital near you posts a request, it will appear here instantly.",
                                )
                            }
                        } else {
                            items(feed, key = { "feed_${it.id}" }) { req ->
                                val dist = distanceFromMe(req.latitude, req.longitude)
                                val accepted = req.id in acceptedRequestIds
                                LiveRequestFeedCard(
                                    request = req,
                                    distanceKm = dist,
                                    isAcceptedByMe = accepted,
                                    onCallClick = {
                                        if (accepted) {
                                            if (req.requesterPhone.isNotBlank()) {
                                                openPhoneDialer(context, req.requesterPhone, onToast)
                                            } else {
                                                onFetchRequestPhone(req.id) { phone ->
                                                    if (phone.isNotBlank()) openPhoneDialer(context, phone, onToast)
                                                    else onToast("Phone number is not available yet.")
                                                }
                                            }
                                        } else {
                                            onToast("Tap \"Main de sakta hoon\" first to share numbers and call directly.")
                                        }
                                    },
                                    onAcceptClick = { onAcceptRequest(req) },
                                    onDirectionsClick = {
                                        openGoogleMapsDirections(context, req.latitude, req.longitude, req.hospitalName, onToast)
                                    },
                                    onViewMapClick = { onOpenMapForRequest(req) },
                                    onReportClick = { reportTargetId = req.id },
                                )
                            }
                        }
                    }
                }
            }

            UserRole.HOSPITAL -> {
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Button(
                            onClick = onOpenCreateRequest,
                            colors = ButtonDefaults.buttonColors(containerColor = sem.action, contentColor = sem.onAction),
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.weight(1f).height(52.dp).testTag("hospital_urgent_request_btn")
                        ) {
                            Icon(Icons.Default.WaterDrop, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Blood chahiye", maxLines = 1)
                        }
                        OutlinedButton(
                            onClick = { showAddInventoryDialog = true },
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.weight(1f).height(52.dp).testTag("hospital_add_stock_btn")
                        ) {
                            Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Add stock", maxLines = 1)
                        }
                    }
                }

                item {
                    Text(
                        "Your blood storage",
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onBackground,
                    )
                }

                when (myInventoryState) {
                    is UiState.Loading -> item {
                        Box(modifier = Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) {
                            CircularProgressIndicator(color = sem.brand)
                        }
                    }
                    is UiState.Error -> item {
                        EmptyStateCard(Icons.Default.LocalHospital, "Storage unavailable", myInventoryState.message)
                    }
                    is UiState.Success -> {
                        if (myInventory.isEmpty()) {
                            item {
                                EmptyStateCard(
                                    icon = Icons.Default.LocalHospital,
                                    title = "No stock added yet",
                                    subtitle = "Add your real available blood units. Low-stock items show a quick alert button to notify nearby donors.",
                                )
                            }
                        } else {
                            items(myInventory, key = { it.id }) { item ->
                                HospitalStockRow(
                                    item = item,
                                    onAdjust = { delta -> onAdjustInventory(item.id, item.unitsAvailable, delta) },
                                    onShortageAlert = { onSendShortageAlert(item) },
                                )
                            }
                        }
                    }
                }

                val myActive = myRequests.filter { it.status == RequestStatus.ACTIVE.name }
                if (myActive.isNotEmpty()) {
                    item {
                        Text(
                            "Your active shortage alerts",
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.onBackground,
                        )
                    }
                    items(myActive, key = { "hosp_req_${it.id}" }) { req ->
                        MyRequestCard(
                            request = req,
                            onViewDonors = { onViewAcceptedDonors(req.id) },
                            onFulfill = { onUpdateRequestStatus(req.id, RequestStatus.FULFILLED) },
                            onCancel = { onUpdateRequestStatus(req.id, RequestStatus.CANCELLED) },
                        )
                    }
                }
            }

            UserRole.ADMIN -> {
                if (isAdminAuthorized) {
                    adminConsoleItems(
                        siteConfig = siteConfig,
                        allUsers = adminUsers,
                        allInventory = adminInventory,
                        allActiveRequests = allActiveRequests,
                        userSearchQuery = adminUserSearch,
                        onUserSearchQueryChange = { adminUserSearch = it },
                        onOpenAddUserDialog = { showAdminAddUserDialog = true },
                        onUpdateSiteConfig = onUpdateSiteConfig,
                        onAdminUpdateUser = onAdminUpdateUser,
                        onRequestDeleteUser = { pendingDeleteUser = it },
                        onAdminChangePriority = onAdminChangePriority,
                        onAdminChangeRequestStatus = onAdminChangeRequestStatus,
                        onRequestDeleteRequest = { pendingDeleteRequest = it },
                        onAdminVerifyInventory = onAdminVerifyInventory,
                        onRequestDeleteInventory = { pendingDeleteInventory = it },
                        onOpenCreateRequest = onOpenCreateRequest,
                    )
                }
            }
        }
    }

    // Accepted donors dialog (mutual phone reveal for requester)
    if (selectedRequestIdForDonors != null) {
        AlertDialog(
            onDismissRequest = onCloseAcceptedDonors,
            title = { Text("Donors who accepted", fontWeight = FontWeight.Bold) },
            text = {
                when (selectedRequestAcceptances) {
                    is UiState.Loading -> Box(Modifier.fillMaxWidth().padding(16.dp), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator()
                    }
                    is UiState.Error -> Text(selectedRequestAcceptances.message)
                    is UiState.Success -> {
                        val list = selectedRequestAcceptances.data
                        if (list.isEmpty()) {
                            Text(
                                "No donor has accepted yet. Keep the request open while nearby donors are alerted.",
                                style = MaterialTheme.typography.bodySmall,
                                color = sem.mutedText,
                            )
                        } else {
                            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                list.forEach { acc ->
                                    Surface(
                                        shape = RoundedCornerShape(12.dp),
                                        color = sem.safeSoft,
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Row(
                                            modifier = Modifier.padding(10.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.SpaceBetween
                                        ) {
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(acc.donorName, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
                                                Text("${acc.bloodGroup} · ${acc.city} · ${acc.donorPhone}", style = MaterialTheme.typography.bodySmall, color = sem.mutedText)
                                            }
                                            IconButton(onClick = { openPhoneDialer(context, acc.donorPhone, onToast) }) {
                                                Icon(Icons.Default.Call, contentDescription = "Call donor", tint = sem.safe)
                                            }
                                            IconButton(onClick = {
                                                openSmsComposer(context, acc.donorPhone, "Namaste ${acc.donorName}, thank you for accepting our Rakhtsetu blood request.", onToast)
                                            }) {
                                                Icon(Icons.AutoMirrored.Filled.Message, contentDescription = "Message donor", tint = sem.brand)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = onCloseAcceptedDonors) { Text("Close") }
            }
        )
    }

    // Add Hospital Stock Dialog
    if (showAddInventoryDialog) {
        AddHospitalStockDialog(
            defaultName = profile?.displayName.orEmpty(),
            defaultCity = profile?.city.orEmpty(),
            defaultLat = profile?.latitude ?: 0.0,
            defaultLon = profile?.longitude ?: 0.0,
            onDismiss = { showAddInventoryDialog = false },
            onSave = { name, city, lat, lon, bg, comp, units ->
                onAddInventory(name, city, lat, lon, bg, comp, units)
                showAddInventoryDialog = false
            }
        )
    }

    // Report suspicious request dialog
    if (reportTargetId != null) {
        AlertDialog(
            onDismissRequest = { reportTargetId = null },
            title = { Text("Report request") },
            text = {
                OutlinedTextField(
                    value = reportReason,
                    onValueChange = { reportReason = it },
                    label = { Text("Reason (e.g., asking for money, fake hospital)") },
                    singleLine = false,
                    minLines = 2,
                    modifier = Modifier.fillMaxWidth()
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        val id = reportTargetId ?: return@Button
                        if (reportReason.trim().length >= 3) {
                            onReportRequest(id, reportReason.trim(), "")
                            reportReason = ""
                            reportTargetId = null
                        }
                    }
                ) { Text("Submit") }
            },
            dismissButton = {
                TextButton(onClick = { reportTargetId = null }) { Text("Cancel") }
            }
        )
    }

    // Admin: Add User Dialog
    if (showAdminAddUserDialog && isAdminAuthorized) {
        AdminAddUserDialog(
            isBusy = isBusy,
            onDismiss = { showAdminAddUserDialog = false },
            onCreate = { name, email, phone, role, bg, sex, city, lat, lon, avail, ver ->
                onAdminCreateUser(
                    name, email, phone, role, bg, sex, city, lat, lon, avail, ver
                ) { showAdminAddUserDialog = false }
            }
        )
    }

    // Admin: Confirm Delete User
    pendingDeleteUser?.let { target ->
        AlertDialog(
            onDismissRequest = { pendingDeleteUser = null },
            title = { Text("Delete account?") },
            text = { Text("Remove ${target.displayName} (${target.city.ifBlank { "no city" }}) from Rakhtsetu?") },
            confirmButton = {
                Button(
                    colors = ButtonDefaults.buttonColors(containerColor = sem.action, contentColor = sem.onAction),
                    onClick = {
                        val uid = target.userId.ifBlank { target.id }
                        onAdminDeleteUser(uid)
                        pendingDeleteUser = null
                    }
                ) { Text("Delete") }
            },
            dismissButton = {
                TextButton(onClick = { pendingDeleteUser = null }) { Text("Cancel") }
            }
        )
    }

    // Admin: Confirm Delete Request
    pendingDeleteRequest?.let { req ->
        AlertDialog(
            onDismissRequest = { pendingDeleteRequest = null },
            title = { Text("Delete request?") },
            text = { Text("Remove ${req.bloodGroup} request for ${req.hospitalName} (${req.city})?") },
            confirmButton = {
                Button(
                    colors = ButtonDefaults.buttonColors(containerColor = sem.action, contentColor = sem.onAction),
                    onClick = {
                        onAdminDeleteRequest(req.id)
                        pendingDeleteRequest = null
                    }
                ) { Text("Delete") }
            },
            dismissButton = {
                TextButton(onClick = { pendingDeleteRequest = null }) { Text("Cancel") }
            }
        )
    }

    // Admin: Confirm Delete Inventory
    pendingDeleteInventory?.let { inv ->
        AlertDialog(
            onDismissRequest = { pendingDeleteInventory = null },
            title = { Text("Delete stock entry?") },
            text = { Text("Remove ${inv.hospitalName} (${inv.bloodGroup}, ${inv.unitsAvailable}u)?") },
            confirmButton = {
                Button(
                    colors = ButtonDefaults.buttonColors(containerColor = sem.action, contentColor = sem.onAction),
                    onClick = {
                        onAdminDeleteInventory(inv.id)
                        pendingDeleteInventory = null
                    }
                ) { Text("Delete") }
            },
            dismissButton = {
                TextButton(onClick = { pendingDeleteInventory = null }) { Text("Cancel") }
            }
        )
    }
}

@Composable
private fun LiveRequestFeedCard(
    request: BloodRequest,
    distanceKm: Double?,
    isAcceptedByMe: Boolean,
    onCallClick: () -> Unit,
    onAcceptClick: () -> Unit,
    onDirectionsClick: () -> Unit,
    onViewMapClick: () -> Unit,
    onReportClick: () -> Unit,
) {
    val sem = MaterialTheme.semantic
    val priority = EmergencyPriority.fromRaw(request.priority)
    val component = BloodComponent.fromRaw(request.component)
    val priorityColor = when (priority) {
        EmergencyPriority.RED_CRITICAL -> sem.action
        EmergencyPriority.ORANGE_URGENT -> sem.urgent
        EmergencyPriority.YELLOW_NORMAL -> sem.mutedText
    }
    val distanceText = distanceKm?.let { String.format("%.1f km", it) } ?: request.city

    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                BloodGroupDrop(bloodGroup = request.bloodGroup, sizeDp = 56, highlight = true)
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = "${priority.badge}, ${relativeTimeLabel(request.createdAt)}",
                        style = MaterialTheme.typography.titleSmall,
                        color = priorityColor,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        text = request.hospitalName,
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurface,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        text = "${request.units} unit${if (request.units > 1) "s" else ""} ${component.shortLabel}, $distanceText",
                        style = MaterialTheme.typography.bodySmall,
                        color = sem.mutedText,
                    )
                }
                IconButton(onClick = onReportClick) {
                    Icon(Icons.Default.Flag, contentDescription = "Report request", tint = sem.mutedText, modifier = Modifier.size(18.dp))
                }
            }

            if (request.notes.isNotBlank()) {
                Text(
                    text = request.notes,
                    style = MaterialTheme.typography.bodySmall,
                    color = sem.mutedText,
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                OutlinedButton(
                    onClick = onCallClick,
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    modifier = Modifier.weight(0.9f).height(48.dp)
                ) {
                    Text("Call", color = MaterialTheme.colorScheme.onSurface, fontWeight = FontWeight.SemiBold)
                }
                Button(
                    onClick = if (isAcceptedByMe) onDirectionsClick else onAcceptClick,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = sem.safe,
                        contentColor = sem.onSafe,
                    ),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.weight(1.5f).height(48.dp).testTag("accept_request_${request.id}")
                ) {
                    Text(
                        if (isAcceptedByMe) "Open Directions" else "Main de sakta hoon",
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                    )
                }
            }

            if (isAcceptedByMe) {
                TextButton(onClick = onViewMapClick, modifier = Modifier.align(Alignment.End)) {
                    Text("See on map", color = sem.brand)
                }
            }
        }
    }
}

@Composable
private fun MyRequestCard(
    request: BloodRequest,
    onViewDonors: () -> Unit,
    onFulfill: () -> Unit,
    onCancel: () -> Unit,
) {
    val sem = MaterialTheme.semantic
    val comp = BloodComponent.fromRaw(request.component)
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
    ) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                BloodGroupDrop(bloodGroup = request.bloodGroup, sizeDp = 46, highlight = false)
                Column(modifier = Modifier.weight(1f)) {
                    Text(request.hospitalName, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
                    Text("${request.units}u ${comp.shortLabel} · ${request.city} · ${relativeTimeLabel(request.createdAt)}", style = MaterialTheme.typography.bodySmall, color = sem.mutedText)
                }
                StatusPill(RequestStatus.fromRaw(request.status))
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = onViewDonors,
                    colors = ButtonDefaults.buttonColors(containerColor = sem.safe, contentColor = sem.onSafe),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.weight(1f).height(48.dp)
                ) {
                    Icon(Icons.Default.People, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Donors (${request.acceptedDonorCount})", maxLines = 1)
                }
                OutlinedButton(
                    onClick = onFulfill,
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.height(48.dp)
                ) {
                    Text("Fulfilled")
                }
                TextButton(onClick = onCancel, modifier = Modifier.height(48.dp)) {
                    Text("Cancel", color = sem.mutedText)
                }
            }
        }
    }
}

@Composable
private fun HospitalStockRow(
    item: HospitalInventoryItem,
    onAdjust: (Long) -> Unit,
    onShortageAlert: () -> Unit,
) {
    val sem = MaterialTheme.semantic
    val isLow = item.unitsAvailable <= 2L
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, if (isLow) sem.action.copy(alpha = 0.5f) else MaterialTheme.colorScheme.outlineVariant)
    ) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                BloodGroupDrop(bloodGroup = item.bloodGroup, sizeDp = 46, highlight = !isLow)
                Column(modifier = Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(item.hospitalName, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
                        if (item.verified) VerifiedBadge()
                    }
                    Text("${BloodComponent.fromRaw(item.component).shortLabel} · ${item.city}", style = MaterialTheme.typography.bodySmall, color = sem.mutedText)
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = { onAdjust(-1) }) { Icon(Icons.Default.Remove, contentDescription = "Decrease stock") }
                    Text("${item.unitsAvailable}", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    IconButton(onClick = { onAdjust(1) }) { Icon(Icons.Default.Add, contentDescription = "Increase stock") }
                }
            }
            if (isLow) {
                Button(
                    onClick = onShortageAlert,
                    colors = ButtonDefaults.buttonColors(containerColor = sem.action, contentColor = sem.onAction),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    Text("Low stock — Alert nearby donors", fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@Composable
private fun AddHospitalStockDialog(
    defaultName: String,
    defaultCity: String,
    defaultLat: Double,
    defaultLon: Double,
    onDismiss: () -> Unit,
    onSave: (String, String, Double, Double, String, BloodComponent, Long) -> Unit,
) {
    var name by rememberSaveable { mutableStateOf(defaultName) }
    var city by rememberSaveable { mutableStateOf(defaultCity) }
    var lat by rememberSaveable { mutableStateOf(defaultLat) }
    var lon by rememberSaveable { mutableStateOf(defaultLon) }
    var bg by rememberSaveable { mutableStateOf("") }
    var compRaw by rememberSaveable { mutableStateOf(BloodComponent.WHOLE_BLOOD.name) }
    var units by rememberSaveable { mutableLongStateOf(0L) }
    var showCityPicker by remember { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Add blood storage") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    label = { Text("Hospital name") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedButton(onClick = { showCityPicker = true }, modifier = Modifier.fillMaxWidth().height(48.dp)) {
                    Icon(Icons.Default.LocationCity, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(city.ifBlank { "Choose city" })
                }
                BloodGroup.entries.chunked(4).forEach { row ->
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        row.forEach { group ->
                            SelectablePill(
                                label = group.code,
                                selected = bg == group.code,
                                onClick = { bg = group.code },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
                BloodComponent.entries.chunked(2).forEach { row ->
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        row.forEach { comp ->
                            SelectablePill(
                                label = comp.shortLabel,
                                selected = compRaw == comp.name,
                                onClick = { compRaw = comp.name },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text("Units available")
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        IconButton(onClick = { if (units > 0) units -= 1 }) { Icon(Icons.Default.Remove, contentDescription = "Less") }
                        Text("$units", fontWeight = FontWeight.Bold)
                        IconButton(onClick = { units += 1 }) { Icon(Icons.Default.Add, contentDescription = "More") }
                    }
                }
            }
        },
        confirmButton = {
            Button(
                enabled = name.trim().length >= 2 && city.isNotBlank() && bg.isNotBlank() && lat != 0.0,
                onClick = { onSave(name.trim(), city, lat, lon, bg, BloodComponent.fromRaw(compRaw), units) }
            ) { Text("Save") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )

    if (showCityPicker) {
        SearchableCityPickerDialog(
            currentCity = city,
            onDismiss = { showCityPicker = false },
            onCitySelected = { picked ->
                city = picked.name
                lat = picked.latitude
                lon = picked.longitude
                showCityPicker = false
            }
        )
    }
}
