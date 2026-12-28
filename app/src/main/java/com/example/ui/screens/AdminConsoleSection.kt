package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Emergency
import androidx.compose.material.icons.filled.Flag
import androidx.compose.material.icons.filled.LocalHospital
import androidx.compose.material.icons.filled.LocationCity
import androidx.compose.material.icons.filled.People
import androidx.compose.material.icons.filled.PersonAdd
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.example.model.AppSiteConfig
import com.example.model.BiologicalSex
import com.example.model.BloodComponent
import com.example.model.BloodGroup
import com.example.model.BloodRequest
import com.example.model.EmergencyPriority
import com.example.model.HospitalInventoryItem
import com.example.model.RequestStatus
import com.example.model.UserProfile
import com.example.model.UserRole
import com.example.ui.components.HorizontalBarChartCard
import com.example.ui.components.MetricTile
import com.example.ui.components.PriorityBadge
import com.example.ui.components.SearchableCityPickerDialog
import com.example.ui.components.SelectablePill
import com.example.ui.components.VerifiedBadge
import com.example.ui.theme.semantic

fun LazyListScope.adminConsoleItems(
    siteConfig: AppSiteConfig,
    allUsers: List<UserProfile>,
    allInventory: List<HospitalInventoryItem>,
    allActiveRequests: List<BloodRequest>,
    userSearchQuery: String,
    onUserSearchQueryChange: (String) -> Unit,
    onOpenAddUserDialog: () -> Unit,
    onUpdateSiteConfig: (AppSiteConfig) -> Unit,
    onAdminUpdateUser: (String, UserRole, Boolean, Boolean) -> Unit,
    onRequestDeleteUser: (UserProfile) -> Unit,
    onAdminChangePriority: (String, EmergencyPriority) -> Unit,
    onAdminChangeRequestStatus: (String, RequestStatus) -> Unit,
    onRequestDeleteRequest: (BloodRequest) -> Unit,
    onAdminVerifyInventory: (String, Boolean) -> Unit,
    onRequestDeleteInventory: (HospitalInventoryItem) -> Unit,
    onOpenCreateRequest: () -> Unit,
) {
    item {
        val sem = MaterialTheme.semantic
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            MetricTile(
                label = "Registered",
                value = "${allUsers.size}",
                icon = Icons.Default.People,
                accent = sem.brand,
                modifier = Modifier.weight(1f)
            )
            MetricTile(
                label = "Active alerts",
                value = "${allActiveRequests.size}",
                icon = Icons.Default.Emergency,
                accent = sem.action,
                modifier = Modifier.weight(1f)
            )
            MetricTile(
                label = "Stock rows",
                value = "${allInventory.size}",
                icon = Icons.Default.LocalHospital,
                accent = sem.safe,
                modifier = Modifier.weight(1f)
            )
        }
    }

    item {
        val bloodCounts = BloodGroup.entries.map { bg ->
            bg.code to allUsers.count { it.bloodGroup == bg.code }
        }.filter { it.second > 0 }
        HorizontalBarChartCard(
            title = "Live donor blood groups",
            subtitle = "Counted directly from registered accounts",
            entries = bloodCounts,
            barColor = MaterialTheme.semantic.brand,
        )
    }

    // Site Controls
    item {
        var announcementDraft by remember(siteConfig.announcementText) { mutableStateOf(siteConfig.announcementText) }
        val sem = MaterialTheme.semantic
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(18.dp),
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("Site controls", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onSurface)
                AdminToggleRow(
                    title = "Show broadcast banner",
                    checked = siteConfig.announcementEnabled,
                    onCheckedChange = { onUpdateSiteConfig(siteConfig.copy(announcementEnabled = it)) }
                )
                OutlinedTextField(
                    value = announcementDraft,
                    onValueChange = { announcementDraft = it },
                    label = { Text("Banner text") },
                    singleLine = false,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedButton(
                    onClick = { onUpdateSiteConfig(siteConfig.copy(announcementText = announcementDraft)) },
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    Text("Save banner text")
                }
                AdminToggleRow(
                    title = "Emergency popup alerts",
                    checked = siteConfig.emergencyPopupAlertsEnabled,
                    onCheckedChange = { onUpdateSiteConfig(siteConfig.copy(emergencyPopupAlertsEnabled = it)) }
                )
                AdminToggleRow(
                    title = "Auto-expand alert radius (75 km)",
                    checked = siteConfig.autoExpandRadius,
                    onCheckedChange = { onUpdateSiteConfig(siteConfig.copy(autoExpandRadius = it)) }
                )
                AdminToggleRow(
                    title = "Maintenance notice banner",
                    checked = siteConfig.maintenanceNoticeEnabled,
                    onCheckedChange = { onUpdateSiteConfig(siteConfig.copy(maintenanceNoticeEnabled = it)) }
                )
                AdminToggleRow(
                    title = "Allow hospital registration",
                    checked = siteConfig.allowHospitalRegistration,
                    onCheckedChange = { onUpdateSiteConfig(siteConfig.copy(allowHospitalRegistration = it)) }
                )
                Button(
                    onClick = onOpenCreateRequest,
                    colors = ButtonDefaults.buttonColors(containerColor = sem.action, contentColor = sem.onAction),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Create emergency alert")
                }
            }
        }
    }

    // Active Requests Moderation
    item {
        Text("Active requests (${allActiveRequests.size})", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onBackground)
    }
    if (allActiveRequests.isEmpty()) {
        item {
            Text(
                "No active emergency requests right now.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.semantic.mutedText,
            )
        }
    }
    items(allActiveRequests, key = { "adm_req_${it.id}" }) { req ->
        val sem = MaterialTheme.semantic
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(14.dp),
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
        ) {
            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("${req.bloodGroup} · ${req.hospitalName}", style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
                        Text(
                            "${req.units}u · ${req.city} · Accepted: ${req.acceptedDonorCount}" +
                                if (req.aiFraudScore >= 35L) " · Risk ${req.aiFraudScore}%" else "",
                            style = MaterialTheme.typography.bodySmall,
                            color = if (req.aiFraudScore >= 35L) sem.action else sem.mutedText
                        )
                    }
                    PriorityBadge(EmergencyPriority.fromRaw(req.priority))
                    IconButton(onClick = { onRequestDeleteRequest(req) }) {
                        Icon(Icons.Default.Delete, contentDescription = "Delete request", tint = sem.action)
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    EmergencyPriority.entries.forEach { p ->
                        TextButton(onClick = { onAdminChangePriority(req.id, p) }) {
                            Text(p.badge, color = if (req.priority == p.name) sem.brand else sem.mutedText)
                        }
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(
                        onClick = { onAdminChangeRequestStatus(req.id, RequestStatus.FULFILLED) },
                        modifier = Modifier.weight(1f).height(44.dp),
                        shape = RoundedCornerShape(10.dp),
                    ) {
                        Icon(Icons.Default.CheckCircle, contentDescription = null, modifier = Modifier.size(16.dp), tint = sem.safe)
                        Spacer(Modifier.width(4.dp))
                        Text("Fulfill", maxLines = 1)
                    }
                    OutlinedButton(
                        onClick = { onAdminChangeRequestStatus(req.id, RequestStatus.FLAGGED_CLOSED) },
                        modifier = Modifier.weight(1f).height(44.dp),
                        shape = RoundedCornerShape(10.dp),
                    ) {
                        Icon(Icons.Default.Flag, contentDescription = null, modifier = Modifier.size(16.dp), tint = sem.urgent)
                        Spacer(Modifier.width(4.dp))
                        Text("Flag & close", maxLines = 1)
                    }
                }
            }
        }
    }

    // Users Management & Add User
    val q = userSearchQuery.trim()
    val filteredUsers = if (q.isEmpty()) {
        allUsers
    } else {
        allUsers.filter { u ->
            u.displayName.contains(q, ignoreCase = true) ||
                u.email.contains(q, ignoreCase = true) ||
                u.phone.contains(q, ignoreCase = true) ||
                u.bloodGroup.contains(q, ignoreCase = true) ||
                u.city.contains(q, ignoreCase = true) ||
                u.role.contains(q, ignoreCase = true)
        }
    }

    item {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    "Accounts (${filteredUsers.size}${if (q.isNotEmpty()) "/${allUsers.size}" else ""})",
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onBackground
                )
                Button(
                    onClick = onOpenAddUserDialog,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = MaterialTheme.semantic.brand,
                        contentColor = MaterialTheme.semantic.onBrand
                    ),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.height(44.dp).testTag("admin_add_user_button")
                ) {
                    Icon(Icons.Default.PersonAdd, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Add user", fontWeight = FontWeight.Bold)
                }
            }
            OutlinedTextField(
                value = userSearchQuery,
                onValueChange = onUserSearchQueryChange,
                placeholder = { Text("Search name, email, phone, group, city...") },
                leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth().testTag("admin_user_search")
            )
        }
    }

    if (filteredUsers.isEmpty()) {
        item {
            Text(
                if (q.isEmpty()) "No accounts yet. Tap \"Add user\" to add one." else "No accounts match \"$q\".",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.semantic.mutedText,
            )
        }
    }

    items(filteredUsers, key = { "adm_u_${it.userId.ifBlank { it.id }}" }) { u ->
        val sem = MaterialTheme.semantic
        val uid = u.userId.ifBlank { u.id }
        val role = UserRole.fromRaw(u.role)
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(14.dp),
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
        ) {
            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text(u.displayName, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
                            if (u.verified) VerifiedBadge()
                        }
                        Text(
                            "${role.shortLabel} · ${u.bloodGroup.ifBlank { "—" }} · ${u.city.ifBlank { "—" }}${if (u.suspended) " · SUSPENDED" else if (u.available) " · Available" else ""}",
                            style = MaterialTheme.typography.bodySmall,
                            color = if (u.suspended) sem.action else sem.mutedText
                        )
                        if (u.email.isNotBlank() || u.phone.isNotBlank()) {
                            Text(
                                listOf(u.email, u.phone).filter { it.isNotBlank() }.joinToString(" · "),
                                style = MaterialTheme.typography.labelSmall,
                                color = sem.mutedText
                            )
                        }
                    }
                    IconButton(onClick = { onRequestDeleteUser(u) }) {
                        Icon(Icons.Default.Delete, contentDescription = "Remove account", tint = sem.action)
                    }
                }
                if (role != UserRole.ADMIN) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
                        listOf(UserRole.DONOR, UserRole.PATIENT, UserRole.HOSPITAL).forEach { targetRole ->
                            SelectablePill(
                                label = targetRole.shortLabel,
                                selected = role == targetRole,
                                onClick = {
                                    if (role != targetRole) {
                                        onAdminUpdateUser(uid, targetRole, u.verified, u.suspended)
                                    }
                                },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(
                        onClick = { onAdminUpdateUser(uid, role, !u.verified, u.suspended) },
                        modifier = Modifier.weight(1f).height(46.dp),
                        shape = RoundedCornerShape(10.dp),
                    ) {
                        Icon(Icons.Default.Verified, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(4.dp))
                        Text(if (u.verified) "Unverify" else "Verify")
                    }
                    OutlinedButton(
                        onClick = { onAdminUpdateUser(uid, role, u.verified, !u.suspended) },
                        modifier = Modifier.weight(1f).height(46.dp),
                        shape = RoundedCornerShape(10.dp),
                    ) {
                        Text(if (u.suspended) "Restore" else "Suspend")
                    }
                }
            }
        }
    }

    // Hospital Stock Verification
    item {
        Text("Blood banks (${allInventory.size})", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onBackground)
    }
    if (allInventory.isEmpty()) {
        item {
            Text(
                "No hospital stock entries added yet.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.semantic.mutedText,
            )
        }
    }
    items(allInventory, key = { "adm_inv_${it.id}" }) { inv ->
        val sem = MaterialTheme.semantic
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(14.dp),
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
        ) {
            Row(
                modifier = Modifier.padding(12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("${inv.hospitalName} (${inv.bloodGroup})", style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
                        if (inv.verified) VerifiedBadge()
                    }
                    Text(
                        "${inv.unitsAvailable}u ${BloodComponent.fromRaw(inv.component).shortLabel} · ${inv.city}",
                        style = MaterialTheme.typography.bodySmall,
                        color = sem.mutedText
                    )
                }
                TextButton(onClick = { onAdminVerifyInventory(inv.id, !inv.verified) }) {
                    Text(if (inv.verified) "Unverify" else "Verify", color = sem.safe, fontWeight = FontWeight.Bold)
                }
                IconButton(onClick = { onRequestDeleteInventory(inv) }) {
                    Icon(Icons.Default.Delete, contentDescription = "Delete stock", tint = sem.action)
                }
            }
        }
    }
}

@Composable
fun AdminAddUserDialog(
    isBusy: Boolean,
    onDismiss: () -> Unit,
    onCreate: (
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
    ) -> Unit,
) {
    var roleRaw by rememberSaveable { mutableStateOf(UserRole.DONOR.name) }
    var displayName by rememberSaveable { mutableStateOf("") }
    var email by rememberSaveable { mutableStateOf("") }
    var phone by rememberSaveable { mutableStateOf("") }
    var bloodGroup by rememberSaveable { mutableStateOf("O+") }
    var sexRaw by rememberSaveable { mutableStateOf(BiologicalSex.MALE.name) }
    var city by rememberSaveable { mutableStateOf("") }
    var lat by rememberSaveable { mutableDoubleStateOf(0.0) }
    var lon by rememberSaveable { mutableDoubleStateOf(0.0) }
    var available by rememberSaveable { mutableStateOf(true) }
    var verified by rememberSaveable { mutableStateOf(true) }
    var showCityPicker by rememberSaveable { mutableStateOf(false) }

    val role = UserRole.fromRaw(roleRaw)
    val isHospital = role == UserRole.HOSPITAL
    val emailValid = email.isBlank() || (email.contains("@") && email.contains("."))
    val phoneDigits = phone.filter { it.isDigit() }
    val phoneValid = phone.isBlank() || phoneDigits.length >= 10
    val canSubmit = !isBusy &&
        displayName.trim().length >= 2 &&
        emailValid &&
        phoneValid &&
        city.isNotBlank() &&
        lat != 0.0 &&
        (isHospital || bloodGroup.isNotBlank())

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Icon(Icons.Default.PersonAdd, contentDescription = null, tint = MaterialTheme.semantic.brand)
                Text("Add new user", fontWeight = FontWeight.Bold)
            }
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text("Account role", style = MaterialTheme.typography.titleSmall)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
                    listOf(UserRole.DONOR, UserRole.PATIENT, UserRole.HOSPITAL).forEach { r ->
                        SelectablePill(
                            label = r.shortLabel,
                            selected = role == r,
                            onClick = { roleRaw = r.name },
                            modifier = Modifier.weight(1f).testTag("add_user_role_${r.name}")
                        )
                    }
                }

                OutlinedTextField(
                    value = displayName,
                    onValueChange = { displayName = it },
                    label = { Text(if (isHospital) "Hospital / Blood bank name *" else "Full name *") },
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth().testTag("add_user_name")
                )

                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    label = { Text("Email (optional)") },
                    isError = !emailValid,
                    supportingText = if (!emailValid) { { Text("Enter a valid email address") } } else null,
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth().testTag("add_user_email")
                )

                OutlinedTextField(
                    value = phone,
                    onValueChange = { if (it.length <= 15) phone = it },
                    label = { Text("Phone number (optional)") },
                    isError = !phoneValid,
                    supportingText = if (!phoneValid) { { Text("Enter at least 10 digits") } } else null,
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth().testTag("add_user_phone")
                )

                OutlinedButton(
                    onClick = { showCityPicker = true },
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth().height(48.dp).testTag("add_user_city")
                ) {
                    Icon(Icons.Default.LocationCity, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(city.ifBlank { "Choose city *" }, maxLines = 1)
                }

                if (!isHospital) {
                    Text("Blood group *", style = MaterialTheme.typography.titleSmall)
                    BloodGroup.entries.chunked(4).forEach { row ->
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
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

                    Text("Biological sex", style = MaterialTheme.typography.titleSmall)
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
                        SelectablePill("Male", sexRaw == BiologicalSex.MALE.name, { sexRaw = BiologicalSex.MALE.name }, Modifier.weight(1f))
                        SelectablePill("Female", sexRaw == BiologicalSex.FEMALE.name, { sexRaw = BiologicalSex.FEMALE.name }, Modifier.weight(1f))
                        SelectablePill("Other", sexRaw == BiologicalSex.OTHER.name, { sexRaw = BiologicalSex.OTHER.name }, Modifier.weight(1f))
                    }

                    AdminToggleRow(
                        title = "Available to donate",
                        checked = available,
                        onCheckedChange = { available = it }
                    )
                }

                AdminToggleRow(
                    title = "Mark account as verified",
                    checked = verified,
                    onCheckedChange = { verified = it }
                )
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    onCreate(
                        displayName.trim(),
                        email.trim(),
                        phone.trim(),
                        role,
                        if (isHospital) "" else bloodGroup,
                        if (isHospital) BiologicalSex.UNSET else BiologicalSex.fromRaw(sexRaw),
                        city,
                        lat,
                        lon,
                        if (isHospital) false else available,
                        verified,
                    )
                },
                enabled = canSubmit,
                colors = ButtonDefaults.buttonColors(
                    containerColor = MaterialTheme.semantic.brand,
                    contentColor = MaterialTheme.semantic.onBrand
                ),
                modifier = Modifier.testTag("add_user_submit")
            ) {
                if (isBusy) {
                    CircularProgressIndicator(modifier = Modifier.size(16.dp), strokeWidth = 2.dp, color = MaterialTheme.semantic.onBrand)
                    Spacer(Modifier.width(6.dp))
                }
                Text("Add user", fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss, enabled = !isBusy) {
                Text("Cancel")
            }
        }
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

@Composable
private fun AdminToggleRow(
    title: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(
            title,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurface,
            modifier = Modifier.weight(1f)
        )
        Switch(checked = checked, onCheckedChange = onCheckedChange)
    }
}
