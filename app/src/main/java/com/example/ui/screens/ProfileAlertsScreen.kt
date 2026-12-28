package com.example.ui.screens

import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.LocationCity
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Save
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.example.core.LocalNotificationHelper
import com.example.data.IndiaCitiesDirectory
import com.example.domain.BloodCompatibilityEngine
import com.example.model.AppNotification
import com.example.model.BiologicalSex
import com.example.model.BloodComponent
import com.example.model.BloodGroup
import com.example.model.BloodRequest
import com.example.model.DonationRecord
import com.example.model.RequestStatus
import com.example.model.UiState
import com.example.model.UserProfile
import com.example.model.UserRole
import com.example.ui.components.BloodGroupDrop
import com.example.ui.components.EmptyStateCard
import com.example.ui.components.SearchableCityPickerDialog
import com.example.ui.components.SelectablePill
import com.example.ui.components.StatusPill
import com.example.ui.components.formatShortDate
import com.example.ui.components.relativeTimeLabel
import com.example.ui.theme.semantic
import com.google.android.gms.location.LocationServices

@OptIn(ExperimentalMaterial3Api::class)
@SuppressLint("MissingPermission")
@Composable
fun ProfileAlertsScreen(
    profile: UserProfile?,
    notificationsState: UiState<List<AppNotification>>,
    myRequestsState: UiState<List<BloodRequest>>,
    donationsState: UiState<List<DonationRecord>>,
    isBusy: Boolean,
    onSaveProfile: (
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
    ) -> Unit,
    onMarkNotificationRead: (String) -> Unit,
    onAddDonation: (String, String, String, BloodComponent, Int, Long, String) -> Unit,
    onSignOut: () -> Unit,
    onToast: (String) -> Unit,
) {
    val sem = MaterialTheme.semantic
    var subTab by rememberSaveable { mutableIntStateOf(0) }

    Column(modifier = Modifier.fillMaxSize()) {
        Column(modifier = Modifier.padding(horizontal = 16.dp, vertical = 14.dp)) {
            Text(
                text = "Profile",
                style = MaterialTheme.typography.headlineMedium,
                color = sem.brand,
            )
            Text(
                text = profile?.email.orEmpty().ifBlank { "Manage eligibility, phone & alerts" },
                style = MaterialTheme.typography.bodySmall,
                color = sem.mutedText,
            )
        }

        PrimaryTabRow(
            selectedTabIndex = subTab,
            containerColor = MaterialTheme.colorScheme.background,
            contentColor = sem.brand,
        ) {
            listOf("Settings", "Alerts", "History").forEachIndexed { i, title ->
                Tab(
                    selected = subTab == i,
                    onClick = { subTab = i },
                    text = { Text(title, maxLines = 1) }
                )
            }
        }

        when (subTab) {
            0 -> ProfileSettingsTab(
                profile = profile,
                isBusy = isBusy,
                onSaveProfile = onSaveProfile,
                onSignOut = onSignOut,
                onToast = onToast,
            )
            1 -> AlertsInboxTab(
                notificationsState = notificationsState,
                onMarkRead = onMarkNotificationRead,
            )
            else -> HistoryTab(
                myRequestsState = myRequestsState,
                donationsState = donationsState,
                defaultBloodGroup = profile?.bloodGroup.orEmpty(),
                defaultCity = profile?.city.orEmpty(),
                onAddDonation = onAddDonation,
                onToast = onToast,
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@SuppressLint("MissingPermission")
@Composable
private fun ProfileSettingsTab(
    profile: UserProfile?,
    isBusy: Boolean,
    onSaveProfile: (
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
    ) -> Unit,
    onSignOut: () -> Unit,
    onToast: (String) -> Unit,
) {
    val context = LocalContext.current
    val sem = MaterialTheme.semantic

    var displayName by rememberSaveable(profile?.userId) { mutableStateOf(profile?.displayName.orEmpty()) }
    var phone by rememberSaveable(profile?.userId) { mutableStateOf(profile?.phone.orEmpty()) }
    var roleName by rememberSaveable(profile?.userId) { mutableStateOf(profile?.role ?: UserRole.PATIENT.name) }
    var bloodGroup by rememberSaveable(profile?.userId) { mutableStateOf(profile?.bloodGroup.orEmpty()) }
    var sexName by rememberSaveable(profile?.userId) { mutableStateOf(profile?.biologicalSex ?: BiologicalSex.UNSET.name) }
    var cityName by rememberSaveable(profile?.userId) { mutableStateOf(profile?.city.orEmpty()) }
    var lat by rememberSaveable(profile?.userId) { mutableDoubleStateOf(profile?.latitude ?: 0.0) }
    var lon by rememberSaveable(profile?.userId) { mutableDoubleStateOf(profile?.longitude ?: 0.0) }
    var available by rememberSaveable(profile?.userId) { mutableStateOf(profile?.available ?: false) }
    var lastDonationMillis by rememberSaveable(profile?.userId) { mutableLongStateOf(profile?.lastDonationDateMillis ?: 0L) }
    var lastDonationComp by rememberSaveable(profile?.userId) { mutableStateOf(profile?.lastDonationComponent.orEmpty().ifBlank { BloodComponent.WHOLE_BLOOD.name }) }
    var notifyEmergency by rememberSaveable(profile?.userId) { mutableStateOf(profile?.notifyEmergency ?: true) }
    var notifySms by rememberSaveable(profile?.userId) { mutableStateOf(profile?.notifySms ?: false) }
    var showCityPicker by rememberSaveable { mutableStateOf(false) }
    var showDatePicker by rememberSaveable { mutableStateOf(false) }
    var hasNotifPerm by rememberSaveable { mutableStateOf(LocalNotificationHelper.hasNotificationPermission(context)) }

    val notifLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        hasNotifPerm = granted
        onToast(if (granted) "Urgent notifications enabled." else "Notifications blocked in device settings.")
    }

    val locLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { grants ->
        val ok = grants[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            grants[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        if (ok) {
            LocationServices.getFusedLocationProviderClient(context).lastLocation.addOnSuccessListener { loc ->
                if (loc != null) {
                    lat = loc.latitude
                    lon = loc.longitude
                    cityName = IndiaCitiesDirectory.nearestCity(loc.latitude, loc.longitude).name
                    onToast("Exact GPS saved near $cityName.")
                }
            }
        }
    }

    val sexEnum = BiologicalSex.fromRaw(sexName)
    val lastCompEnum = BloodComponent.fromRawOrNull(lastDonationComp)
    val daysRemaining = BloodCompatibilityEngine.daysRemainingToDonate(
        lastDonationMillis, sexEnum, lastCompEnum
    )
    val inWaitingPeriod = daysRemaining > 0
    val roleEnum = UserRole.fromRaw(roleName)
    val isHospital = roleEnum == UserRole.HOSPITAL

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            OutlinedTextField(
                value = displayName,
                onValueChange = { displayName = it },
                label = { Text(if (isHospital) "Hospital name" else "Full name") },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            )
        }
        item {
            OutlinedTextField(
                value = phone,
                onValueChange = { if (it.length <= 15) phone = it },
                label = { Text("Phone number (10 digits)") },
                supportingText = { Text("Shared mutually only after accepting a request.") },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            )
        }

        if (!isHospital) {
            item {
                Text("Role", style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
                Spacer(Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    SelectablePill(
                        label = "Donor",
                        selected = roleEnum == UserRole.DONOR,
                        onClick = { roleName = UserRole.DONOR.name },
                        selectedContainerColor = sem.safe,
                        selectedContentColor = sem.onSafe,
                        modifier = Modifier.weight(1f)
                    )
                    SelectablePill(
                        label = "Patient",
                        selected = roleEnum == UserRole.PATIENT,
                        onClick = { roleName = UserRole.PATIENT.name },
                        selectedContainerColor = sem.brand,
                        selectedContentColor = sem.onBrand,
                        modifier = Modifier.weight(1f)
                    )
                }
            }

            item {
                Text("Blood group", style = MaterialTheme.typography.titleSmall)
                Spacer(Modifier.height(6.dp))
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    BloodGroup.entries.chunked(4).forEach { row ->
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            row.forEach { bg ->
                                SelectablePill(
                                    label = bg.code,
                                    selected = bloodGroup == bg.code,
                                    onClick = { bloodGroup = bg.code },
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }
                    }
                }
            }

            item {
                Text("Biological sex (NBTC deferral gap)", style = MaterialTheme.typography.titleSmall)
                Spacer(Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    SelectablePill("Male (90d)", sexEnum == BiologicalSex.MALE, { sexName = BiologicalSex.MALE.name }, Modifier.weight(1f))
                    SelectablePill("Female (120d)", sexEnum == BiologicalSex.FEMALE, { sexName = BiologicalSex.FEMALE.name }, Modifier.weight(1f))
                    SelectablePill("Other", sexEnum == BiologicalSex.OTHER, { sexName = BiologicalSex.OTHER.name }, Modifier.weight(1f))
                }
            }

            item {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = if (inWaitingPeriod) sem.urgentSoft else sem.safeSoft,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(
                            text = if (inWaitingPeriod) "Waiting period: $daysRemaining days left"
                            else if (lastDonationMillis > 0L) "Eligible to donate again"
                            else "No past donation recorded — eligible",
                            style = MaterialTheme.typography.titleSmall,
                            color = if (inWaitingPeriod) sem.urgent else sem.safe
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedButton(
                                onClick = { showDatePicker = true },
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.weight(1f).height(48.dp)
                            ) {
                                Icon(Icons.Default.CalendarMonth, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(6.dp))
                                Text(formatShortDate(lastDonationMillis), maxLines = 1)
                            }
                            if (lastDonationMillis > 0L) {
                                TextButton(onClick = { lastDonationMillis = 0L }, modifier = Modifier.height(48.dp)) {
                                    Text("Clear")
                                }
                            }
                        }
                        if (lastDonationMillis > 0L) {
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                SelectablePill(
                                    label = "Whole Blood",
                                    selected = lastDonationComp == BloodComponent.WHOLE_BLOOD.name,
                                    onClick = { lastDonationComp = BloodComponent.WHOLE_BLOOD.name },
                                    modifier = Modifier.weight(1f)
                                )
                                SelectablePill(
                                    label = "Platelets (SDP)",
                                    selected = lastDonationComp == BloodComponent.PLATELETS.name,
                                    onClick = { lastDonationComp = BloodComponent.PLATELETS.name },
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text("Available to donate", style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
                                Text(
                                    if (inWaitingPeriod) "Locked during NBTC waiting period."
                                    else "Show me to nearby compatible patients.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = sem.mutedText
                                )
                            }
                            Switch(
                                checked = available && !inWaitingPeriod,
                                enabled = !inWaitingPeriod && bloodGroup.isNotBlank(),
                                onCheckedChange = { available = it },
                                modifier = Modifier.testTag("profile_available_switch")
                            )
                        }
                    }
                }
            }
        }

        item {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(
                    onClick = { showCityPicker = true },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.weight(1f).height(52.dp)
                ) {
                    Icon(Icons.Default.LocationCity, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(cityName.ifBlank { "Choose city" }, maxLines = 1)
                }
                OutlinedButton(
                    onClick = {
                        val hasPerm = ContextCompat.checkSelfPermission(
                            context, Manifest.permission.ACCESS_FINE_LOCATION
                        ) == PackageManager.PERMISSION_GRANTED
                        if (hasPerm) {
                            LocationServices.getFusedLocationProviderClient(context).lastLocation.addOnSuccessListener { loc ->
                                if (loc != null) {
                                    lat = loc.latitude
                                    lon = loc.longitude
                                    cityName = IndiaCitiesDirectory.nearestCity(loc.latitude, loc.longitude).name
                                    onToast("Exact GPS updated near $cityName.")
                                }
                            }
                        } else {
                            locLauncher.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION))
                        }
                    },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.height(52.dp)
                ) {
                    Icon(Icons.Default.MyLocation, contentDescription = "GPS", modifier = Modifier.size(18.dp))
                }
            }
        }

        // Notification controls
        item {
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("Urgent blood alerts", style = MaterialTheme.typography.titleSmall)
                            Text(
                                if (hasNotifPerm) "Push token & live popup ready" else "Tap button below to enable popups",
                                style = MaterialTheme.typography.bodySmall,
                                color = sem.mutedText
                            )
                        }
                        Switch(checked = notifyEmergency, onCheckedChange = { notifyEmergency = it })
                    }
                    if (!hasNotifPerm && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                        OutlinedButton(
                            onClick = { notifLauncher.launch(Manifest.permission.POST_NOTIFICATIONS) },
                            modifier = Modifier.fillMaxWidth().height(48.dp)
                        ) {
                            Icon(Icons.Default.Notifications, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Allow notifications")
                        }
                    }
                    Text(
                        text = if (profile?.fcmToken.isNullOrBlank()) "Device alert token: registering..." else "Device alert token: ready",
                        style = MaterialTheme.typography.labelSmall,
                        color = sem.mutedText,
                    )
                }
            }
        }

        item {
            Button(
                onClick = {
                    onSaveProfile(
                        displayName.trim(),
                        phone.trim(),
                        roleEnum,
                        bloodGroup,
                        sexEnum,
                        cityName,
                        lat,
                        lon,
                        available && !inWaitingPeriod,
                        lastDonationMillis,
                        if (lastDonationMillis > 0L) lastDonationComp else "",
                        notifyEmergency,
                        notifySms,
                    )
                },
                enabled = !isBusy,
                colors = ButtonDefaults.buttonColors(containerColor = sem.brand, contentColor = sem.onBrand),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth().height(52.dp).testTag("profile_save_button")
            ) {
                Icon(Icons.Default.Save, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(8.dp))
                Text("Save profile", fontWeight = FontWeight.Bold)
            }
        }

        item {
            OutlinedButton(
                onClick = onSignOut,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth().height(48.dp).testTag("profile_sign_out")
            ) {
                Icon(Icons.AutoMirrored.Filled.Logout, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(8.dp))
                Text("Sign out")
            }
        }
    }

    if (showCityPicker) {
        SearchableCityPickerDialog(
            currentCity = cityName,
            onDismiss = { showCityPicker = false },
            onCitySelected = { city ->
                cityName = city.name
                lat = city.latitude
                lon = city.longitude
                showCityPicker = false
            }
        )
    }

    if (showDatePicker) {
        val state = rememberDatePickerState(
            initialSelectedDateMillis = if (lastDonationMillis > 0L) lastDonationMillis else System.currentTimeMillis()
        )
        DatePickerDialog(
            onDismissRequest = { showDatePicker = false },
            confirmButton = {
                TextButton(
                    onClick = {
                        val picked = state.selectedDateMillis
                        if (picked != null && picked <= System.currentTimeMillis()) {
                            lastDonationMillis = picked
                        } else {
                            onToast("Choose today or an earlier date.")
                        }
                        showDatePicker = false
                    }
                ) { Text("OK") }
            },
            dismissButton = { TextButton(onClick = { showDatePicker = false }) { Text("Cancel") } }
        ) { DatePicker(state = state) }
    }
}

@Composable
private fun AlertsInboxTab(
    notificationsState: UiState<List<AppNotification>>,
    onMarkRead: (String) -> Unit,
) {
    val sem = MaterialTheme.semantic
    val itemsList = (notificationsState as? UiState.Success)?.data.orEmpty()
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        if (itemsList.isEmpty()) {
            item {
                EmptyStateCard(
                    icon = Icons.Default.Notifications,
                    title = "No alerts yet",
                    subtitle = "Updates about your requests and accepted donations appear here.",
                )
            }
        } else {
            items(itemsList, key = { it.id }) { n ->
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    color = if (n.read) MaterialTheme.colorScheme.surface else sem.brandSoft,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                    onClick = { if (!n.read) onMarkRead(n.id) }
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(n.title, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface, modifier = Modifier.weight(1f))
                            Text(relativeTimeLabel(n.createdAt), style = MaterialTheme.typography.labelSmall, color = sem.mutedText)
                        }
                        Text(n.body, style = MaterialTheme.typography.bodySmall, color = sem.mutedText)
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun HistoryTab(
    myRequestsState: UiState<List<BloodRequest>>,
    donationsState: UiState<List<DonationRecord>>,
    defaultBloodGroup: String,
    defaultCity: String,
    onAddDonation: (String, String, String, BloodComponent, Int, Long, String) -> Unit,
    onToast: (String) -> Unit,
) {
    val sem = MaterialTheme.semantic
    val myReqs = (myRequestsState as? UiState.Success)?.data.orEmpty()
    val donations = (donationsState as? UiState.Success)?.data.orEmpty()
    var showLogDialog by rememberSaveable { mutableStateOf(false) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            OutlinedButton(
                onClick = { showLogDialog = true },
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth().height(48.dp)
            ) {
                Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(6.dp))
                Text("Log past donation")
            }
        }

        item { Text("Your requests (${myReqs.size})", style = MaterialTheme.typography.titleMedium) }
        if (myReqs.isEmpty()) {
            item { EmptyStateCard(Icons.Default.History, "No requests posted", "Requests you post will be tracked here.") }
        } else {
            items(myReqs, key = { "h_req_${it.id}" }) { r ->
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(modifier = Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        BloodGroupDrop(r.bloodGroup, sizeDp = 42, highlight = false)
                        Column(modifier = Modifier.weight(1f)) {
                            Text(r.hospitalName, style = MaterialTheme.typography.titleSmall)
                            Text("${r.units}u · ${r.city} · ${relativeTimeLabel(r.createdAt)}", style = MaterialTheme.typography.bodySmall, color = sem.mutedText)
                        }
                        StatusPill(RequestStatus.fromRaw(r.status))
                    }
                }
            }
        }

        item { Text("Donations logged (${donations.size})", style = MaterialTheme.typography.titleMedium) }
        if (donations.isEmpty()) {
            item { EmptyStateCard(Icons.Default.History, "No donations logged", "Add donations you've completed to track waiting periods.") }
        } else {
            items(donations, key = { "h_don_${it.id}" }) { d ->
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(modifier = Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        BloodGroupDrop(d.bloodGroup, sizeDp = 42, highlight = true)
                        Column(modifier = Modifier.weight(1f)) {
                            Text(d.hospitalName, style = MaterialTheme.typography.titleSmall)
                            Text("${d.units}u · ${d.city} · ${formatShortDate(d.donatedAtMillis)}", style = MaterialTheme.typography.bodySmall, color = sem.mutedText)
                        }
                    }
                }
            }
        }
    }

    if (showLogDialog) {
        var hosp by rememberSaveable { mutableStateOf("") }
        var notes by rememberSaveable { mutableStateOf("") }
        var pickedMillis by rememberSaveable { mutableLongStateOf(System.currentTimeMillis()) }
        var showPicker by rememberSaveable { mutableStateOf(false) }

        AlertDialog(
            onDismissRequest = { showLogDialog = false },
            title = { Text("Log past donation") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = hosp, onValueChange = { hosp = it }, label = { Text("Hospital / blood bank") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedButton(onClick = { showPicker = true }, modifier = Modifier.fillMaxWidth().height(48.dp)) {
                        Text("Date: ${formatShortDate(pickedMillis)}")
                    }
                    OutlinedTextField(value = notes, onValueChange = { notes = it }, label = { Text("Notes (optional)") }, modifier = Modifier.fillMaxWidth())
                }
            },
            confirmButton = {
                Button(
                    enabled = hosp.trim().length >= 2,
                    onClick = {
                        onAddDonation(hosp.trim(), defaultCity.ifBlank { "India" }, defaultBloodGroup.ifBlank { "O+" }, BloodComponent.WHOLE_BLOOD, 1, pickedMillis, notes.trim())
                        showLogDialog = false
                    }
                ) { Text("Save") }
            },
            dismissButton = { TextButton(onClick = { showLogDialog = false }) { Text("Cancel") } }
        )

        if (showPicker) {
            val state = rememberDatePickerState(initialSelectedDateMillis = pickedMillis)
            DatePickerDialog(
                onDismissRequest = { showPicker = false },
                confirmButton = {
                    TextButton(onClick = {
                        val v = state.selectedDateMillis
                        if (v != null && v <= System.currentTimeMillis()) pickedMillis = v
                        else onToast("Choose a past or today's date.")
                        showPicker = false
                    }) { Text("OK") }
                },
                dismissButton = { TextButton(onClick = { showPicker = false }) { Text("Cancel") } }
            ) { DatePicker(state = state) }
        }
    }
}
