package com.example.ui.screens

import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.LocationCity
import androidx.compose.material.icons.filled.LocalHospital
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.material.icons.filled.VolunteerActivism
import androidx.compose.material.icons.filled.Bloodtype
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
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
import com.example.data.IndiaCitiesDirectory
import com.example.model.BiologicalSex
import com.example.model.BloodComponent
import com.example.model.BloodGroup
import com.example.model.UserProfile
import com.example.model.UserRole
import com.example.ui.components.SearchableCityPickerDialog
import com.example.ui.components.SelectablePill
import com.example.ui.components.formatShortDate
import com.example.ui.theme.semantic
import com.google.android.gms.location.LocationServices

@OptIn(ExperimentalMaterial3Api::class)
@SuppressLint("MissingPermission")
@Composable
fun OnboardingScreen(
    profile: UserProfile?,
    initialRoleHint: UserRole,
    isBusy: Boolean,
    allowHospitalRegistration: Boolean = true,
    onComplete: (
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
    ) -> Unit,
    onToast: (String) -> Unit,
) {
    val context = LocalContext.current
    val sem = MaterialTheme.semantic

    // Unselected initial values so users explicitly verify their details
    var selectedRoleName by rememberSaveable {
        mutableStateOf(
            if (initialRoleHint == UserRole.HOSPITAL && allowHospitalRegistration) UserRole.HOSPITAL.name else ""
        )
    }
    var displayName by rememberSaveable { mutableStateOf(profile?.displayName.orEmpty()) }
    var phone by rememberSaveable { mutableStateOf(profile?.phone.orEmpty()) }
    var bloodGroup by rememberSaveable { mutableStateOf("") }
    var sexName by rememberSaveable { mutableStateOf("") }
    var cityName by rememberSaveable { mutableStateOf("") }
    var lat by rememberSaveable { mutableDoubleStateOf(0.0) }
    var lon by rememberSaveable { mutableDoubleStateOf(0.0) }
    var neverDonated by rememberSaveable { mutableStateOf(false) }
    var lastDonationMillis by rememberSaveable { mutableLongStateOf(0L) }
    var lastDonationComponent by rememberSaveable { mutableStateOf(BloodComponent.WHOLE_BLOOD.name) }
    var showCityPicker by rememberSaveable { mutableStateOf(false) }
    var showDatePicker by rememberSaveable { mutableStateOf(false) }

    val locationLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        val granted = grants[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            grants[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        if (granted) {
            LocationServices.getFusedLocationProviderClient(context)
                .lastLocation
                .addOnSuccessListener { loc ->
                    if (loc != null) {
                        lat = loc.latitude
                        lon = loc.longitude
                        cityName = IndiaCitiesDirectory.nearestCity(loc.latitude, loc.longitude).name
                        onToast("GPS location saved near $cityName.")
                    } else {
                        onToast("GPS unavailable right now. Please select your city.")
                    }
                }
        } else {
            onToast("Location permission denied. Pick your city from the list.")
        }
    }

    val selectedRole = UserRole.entries.firstOrNull { it.name == selectedRoleName }
    val isHospital = selectedRole == UserRole.HOSPITAL
    val phoneDigits = phone.filter { it.isDigit() }
    val canSubmit = selectedRole != null &&
        displayName.trim().length >= 2 &&
        phoneDigits.length >= 10 &&
        cityName.isNotBlank() &&
        lat != 0.0 && lon != 0.0 &&
        (isHospital || (bloodGroup.isNotBlank() && sexName.isNotBlank() && (neverDonated || lastDonationMillis > 0L)))

    Surface(
        modifier = Modifier.fillMaxSize(),
        color = MaterialTheme.colorScheme.background
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .windowInsetsPadding(WindowInsets.safeDrawing),
            contentAlignment = Alignment.TopCenter
        ) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .widthIn(max = 600.dp)
                    .animateContentSize(animationSpec = tween(240, easing = FastOutSlowInEasing))
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp, vertical = 18.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(
                        "Finish your setup",
                        style = MaterialTheme.typography.headlineLarge,
                        color = sem.brand,
                    )
                    Text(
                        "One quick step so real donors, patients, and hospitals can coordinate safely.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = sem.mutedText,
                    )
                }

                // Role choice
                Text("How will you use Rakhtsetu?", style = MaterialTheme.typography.titleMedium)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    SelectablePill(
                        label = "Donate",
                        selected = selectedRole == UserRole.DONOR,
                        onClick = { selectedRoleName = UserRole.DONOR.name },
                        selectedContainerColor = sem.safe,
                        selectedContentColor = sem.onSafe,
                        modifier = Modifier.weight(1f).testTag("onboard_role_donor")
                    )
                    SelectablePill(
                        label = "Need Blood",
                        selected = selectedRole == UserRole.PATIENT,
                        onClick = { selectedRoleName = UserRole.PATIENT.name },
                        selectedContainerColor = sem.action,
                        selectedContentColor = sem.onAction,
                        modifier = Modifier.weight(1f).testTag("onboard_role_patient")
                    )
                    if (allowHospitalRegistration) {
                        SelectablePill(
                            label = "Hospital",
                            selected = selectedRole == UserRole.HOSPITAL,
                            onClick = { selectedRoleName = UserRole.HOSPITAL.name },
                            selectedContainerColor = sem.brand,
                            selectedContentColor = sem.onBrand,
                            modifier = Modifier.weight(1f).testTag("onboard_role_hospital")
                        )
                    }
                }

                // Name & Phone
                OutlinedTextField(
                    value = displayName,
                    onValueChange = { displayName = it },
                    modifier = Modifier.fillMaxWidth().testTag("onboard_name_input"),
                    label = { Text(if (isHospital) "Hospital / Blood Bank name" else "Full name") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                )

                OutlinedTextField(
                    value = phone,
                    onValueChange = { if (it.length <= 15) phone = it },
                    modifier = Modifier.fillMaxWidth().testTag("onboard_phone_input"),
                    label = { Text("Phone number (10 digits)") },
                    supportingText = { Text("Only shared after you accept or create a request.") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                    shape = RoundedCornerShape(14.dp),
                )

                // City + GPS
                Text("Location", style = MaterialTheme.typography.titleMedium)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedButton(
                        onClick = { showCityPicker = true },
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.weight(1f).height(52.dp).testTag("onboard_city_picker")
                    ) {
                        Icon(Icons.Default.LocationCity, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(cityName.ifBlank { "Choose city" }, maxLines = 1)
                    }
                    OutlinedButton(
                        onClick = {
                            val hasPerm = ContextCompat.checkSelfPermission(
                                context, Manifest.permission.ACCESS_FINE_LOCATION
                            ) == PackageManager.PERMISSION_GRANTED
                            if (hasPerm) {
                                LocationServices.getFusedLocationProviderClient(context)
                                    .lastLocation
                                    .addOnSuccessListener { loc ->
                                        if (loc != null) {
                                            lat = loc.latitude
                                            lon = loc.longitude
                                            cityName = IndiaCitiesDirectory.nearestCity(loc.latitude, loc.longitude).name
                                            onToast("Exact GPS saved near $cityName.")
                                        } else {
                                            onToast("GPS unavailable right now. Please select your city.")
                                        }
                                    }
                            } else {
                                locationLauncher.launch(
                                    arrayOf(
                                        Manifest.permission.ACCESS_FINE_LOCATION,
                                        Manifest.permission.ACCESS_COARSE_LOCATION
                                    )
                                )
                            }
                        },
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.height(52.dp).testTag("onboard_gps_button")
                    ) {
                        Icon(Icons.Default.MyLocation, contentDescription = "Use GPS", modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("GPS")
                    }
                }

                // Donor/Patient clinical fields
                if (!isHospital) {
                    Text("Your blood group", style = MaterialTheme.typography.titleMedium)
                    val rows = BloodGroup.entries.chunked(4)
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        rows.forEach { row ->
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                row.forEach { bg ->
                                    SelectablePill(
                                        label = bg.code,
                                        selected = bloodGroup == bg.code,
                                        onClick = { bloodGroup = bg.code },
                                        selectedContainerColor = sem.brand,
                                        selectedContentColor = sem.onBrand,
                                        modifier = Modifier.weight(1f).testTag("onboard_bg_${bg.name}")
                                    )
                                }
                            }
                        }
                    }

                    Text("Biological sex (for NBTC waiting gap)", style = MaterialTheme.typography.titleMedium)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        SelectablePill(
                            label = "Male (90d)",
                            selected = sexName == BiologicalSex.MALE.name,
                            onClick = { sexName = BiologicalSex.MALE.name },
                            modifier = Modifier.weight(1f)
                        )
                        SelectablePill(
                            label = "Female (120d)",
                            selected = sexName == BiologicalSex.FEMALE.name,
                            onClick = { sexName = BiologicalSex.FEMALE.name },
                            modifier = Modifier.weight(1f)
                        )
                        SelectablePill(
                            label = "Other",
                            selected = sexName == BiologicalSex.OTHER.name,
                            onClick = { sexName = BiologicalSex.OTHER.name },
                            modifier = Modifier.weight(1f)
                        )
                    }

                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        color = MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
                    ) {
                        Column(
                            modifier = Modifier.padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text("I have never donated blood", style = MaterialTheme.typography.titleSmall)
                                Switch(
                                    checked = neverDonated,
                                    onCheckedChange = {
                                        neverDonated = it
                                        if (it) lastDonationMillis = 0L
                                    }
                                )
                            }
                            if (!neverDonated) {
                                OutlinedButton(
                                    onClick = { showDatePicker = true },
                                    shape = RoundedCornerShape(12.dp),
                                    modifier = Modifier.fillMaxWidth().height(48.dp)
                                ) {
                                    Icon(Icons.Default.CalendarMonth, contentDescription = null, modifier = Modifier.size(18.dp))
                                    Spacer(Modifier.width(8.dp))
                                    Text(
                                        if (lastDonationMillis > 0L) "Last donated: ${formatShortDate(lastDonationMillis)}"
                                        else "Select last donation date"
                                    )
                                }
                                if (lastDonationMillis > 0L) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        SelectablePill(
                                            label = "Whole Blood",
                                            selected = lastDonationComponent == BloodComponent.WHOLE_BLOOD.name,
                                            onClick = { lastDonationComponent = BloodComponent.WHOLE_BLOOD.name },
                                            modifier = Modifier.weight(1f)
                                        )
                                        SelectablePill(
                                            label = "Platelets",
                                            selected = lastDonationComponent == BloodComponent.PLATELETS.name,
                                            onClick = { lastDonationComponent = BloodComponent.PLATELETS.name },
                                            modifier = Modifier.weight(1f)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                Spacer(Modifier.height(4.dp))
                Button(
                    onClick = {
                        val role = selectedRole ?: return@Button
                        val sex = BiologicalSex.fromRaw(sexName)
                        onComplete(
                            role,
                            displayName.trim(),
                            phone.trim(),
                            bloodGroup,
                            sex,
                            cityName,
                            lat,
                            lon,
                            if (neverDonated) 0L else lastDonationMillis,
                            if (neverDonated || lastDonationMillis <= 0L) "" else lastDonationComponent,
                        )
                    },
                    enabled = canSubmit && !isBusy,
                    colors = ButtonDefaults.buttonColors(containerColor = sem.brand, contentColor = sem.onBrand),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(54.dp)
                        .testTag("onboard_complete_button")
                ) {
                    if (isBusy) {
                        CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp, color = sem.onBrand)
                    } else {
                        Icon(
                            when (selectedRole) {
                                UserRole.HOSPITAL -> Icons.Default.LocalHospital
                                UserRole.DONOR -> Icons.Default.VolunteerActivism
                                else -> Icons.Default.Bloodtype
                            },
                            contentDescription = null,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(Modifier.width(8.dp))
                        Text("Save & continue", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold)
                    }
                }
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
                            neverDonated = false
                        } else {
                            onToast("Choose a past or today's date.")
                        }
                        showDatePicker = false
                    }
                ) { Text("OK") }
            },
            dismissButton = {
                TextButton(onClick = { showDatePicker = false }) { Text("Cancel") }
            }
        ) {
            DatePicker(state = state)
        }
    }
}
