package com.example.ui.screens

import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.LocationCity
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.material.icons.filled.Psychology
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableIntStateOf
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
import com.example.model.BloodComponent
import com.example.model.BloodGroup
import com.example.model.EmergencyPriority
import com.example.ui.AiAssessmentState
import com.example.ui.components.SearchableCityPickerDialog
import com.example.ui.components.SelectablePill
import com.example.ui.theme.semantic
import com.google.android.gms.location.LocationServices

@OptIn(ExperimentalMaterial3Api::class)
@SuppressLint("MissingPermission")
@Composable
fun CreateRequestSheet(
    defaultCity: String,
    defaultLat: Double,
    defaultLon: Double,
    defaultPhone: String,
    aiAssessmentState: AiAssessmentState,
    isBusy: Boolean,
    onDismiss: () -> Unit,
    onRunAiCheck: (
        bloodGroup: String,
        component: BloodComponent,
        units: Int,
        hospitalName: String,
        city: String,
        priority: EmergencyPriority,
        notes: String,
    ) -> Unit,
    onSubmit: (
        bloodGroup: String,
        component: BloodComponent,
        units: Int,
        hospitalName: String,
        cityName: String,
        latitude: Double,
        longitude: Double,
        phone: String,
        priority: EmergencyPriority,
        notes: String,
    ) -> Unit,
    onToast: (String) -> Unit,
) {
    val context = LocalContext.current
    val sem = MaterialTheme.semantic
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    // 3-step state preserved across screen rotations
    var step by rememberSaveable { mutableIntStateOf(1) }

    // Unselected initial values to prevent accidental wrong requests
    var bloodGroup by rememberSaveable { mutableStateOf("") }
    var componentRaw by rememberSaveable { mutableStateOf("") }
    var units by rememberSaveable { mutableIntStateOf(1) }

    var hospitalName by rememberSaveable { mutableStateOf("") }
    var cityName by rememberSaveable { mutableStateOf(defaultCity) }
    var lat by rememberSaveable { mutableDoubleStateOf(defaultLat) }
    var lon by rememberSaveable { mutableDoubleStateOf(defaultLon) }
    var gpsCaptured by rememberSaveable { mutableStateOf(false) }
    var phone by rememberSaveable { mutableStateOf(defaultPhone) }

    var priorityRaw by rememberSaveable { mutableStateOf("") }
    var notes by rememberSaveable { mutableStateOf("") }
    var showCityPicker by rememberSaveable { mutableStateOf(false) }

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
                        gpsCaptured = true
                        cityName = IndiaCitiesDirectory.nearestCity(loc.latitude, loc.longitude).name
                        onToast("Exact hospital GPS saved near $cityName.")
                    } else {
                        onToast("GPS unavailable right now. Pick your city from the list.")
                    }
                }
        } else {
            onToast("Location denied. Pick your city manually.")
        }
    }

    val selectedComponent = BloodComponent.fromRawOrNull(componentRaw)
    val selectedPriority = EmergencyPriority.fromRawOrNull(priorityRaw)
    val phoneDigits = phone.filter { it.isDigit() }

    val step1Valid = bloodGroup.isNotBlank() && selectedComponent != null && units in 1..20
    val step2Valid = hospitalName.trim().length >= 2 && cityName.isNotBlank() && lat != 0.0 && lon != 0.0 && phoneDigits.length >= 10
    val step3Valid = selectedPriority != null

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = MaterialTheme.colorScheme.surface,
        contentColor = MaterialTheme.colorScheme.onSurface,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .animateContentSize(animationSpec = tween(220, easing = FastOutSlowInEasing))
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column {
                    Text(
                        text = "Blood chahiye",
                        style = MaterialTheme.typography.headlineMedium,
                        color = MaterialTheme.colorScheme.onSurface,
                    )
                    Text(
                        text = "Step $step of 3 · ${when (step) { 1 -> "Blood details"; 2 -> "Hospital & phone"; else -> "Urgency & confirm" }}",
                        style = MaterialTheme.typography.bodySmall,
                        color = sem.mutedText,
                    )
                }
                IconButton(onClick = onDismiss) {
                    Icon(Icons.Default.Close, contentDescription = "Close")
                }
            }

            val animatedProgress by animateFloatAsState(
                targetValue = step / 3f,
                animationSpec = tween(durationMillis = 280, easing = FastOutSlowInEasing),
                label = "create_req_progress",
            )
            LinearProgressIndicator(
                progress = { animatedProgress },
                modifier = Modifier.fillMaxWidth().height(5.dp),
                color = sem.action,
                trackColor = MaterialTheme.colorScheme.surfaceVariant,
            )

            when (step) {
                1 -> {
                    Text("Select required blood group", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onSurface)
                    BloodGroup.entries.chunked(4).forEach { row ->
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
                                    modifier = Modifier.weight(1f).testTag("req_bg_${bg.name}")
                                )
                            }
                        }
                    }

                    Text("Select component", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onSurface)
                    BloodComponent.entries.chunked(2).forEach { row ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            row.forEach { comp ->
                                SelectablePill(
                                    label = comp.shortLabel,
                                    selected = componentRaw == comp.name,
                                    onClick = { componentRaw = comp.name },
                                    selectedContainerColor = sem.brand,
                                    selectedContentColor = sem.onBrand,
                                    modifier = Modifier.weight(1f).testTag("req_comp_${comp.name}")
                                )
                            }
                        }
                    }

                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(14.dp),
                        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column {
                                Text("Units required", style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
                                Text("1 unit ≈ 350–450 mL", style = MaterialTheme.typography.bodySmall, color = sem.mutedText)
                            }
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                IconButton(
                                    onClick = { if (units > 1) units -= 1 },
                                    modifier = Modifier.testTag("req_units_minus")
                                ) {
                                    Icon(Icons.Default.Remove, contentDescription = "Decrease units")
                                }
                                Text(
                                    "$units",
                                    style = MaterialTheme.typography.titleLarge,
                                    color = MaterialTheme.colorScheme.onSurface,
                                    modifier = Modifier.padding(horizontal = 8.dp)
                                )
                                IconButton(
                                    onClick = { if (units < 20) units += 1 },
                                    modifier = Modifier.testTag("req_units_plus")
                                ) {
                                    Icon(Icons.Default.Add, contentDescription = "Increase units")
                                }
                            }
                        }
                    }
                }

                2 -> {
                    OutlinedTextField(
                        value = hospitalName,
                        onValueChange = { hospitalName = it },
                        modifier = Modifier.fillMaxWidth().testTag("req_hospital_input"),
                        label = { Text("Hospital or blood bank name") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                    )

                    Text("Hospital location", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onSurface)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        OutlinedButton(
                            onClick = { showCityPicker = true },
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.weight(1f).height(52.dp).testTag("req_city_picker")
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
                                                gpsCaptured = true
                                                cityName = IndiaCitiesDirectory.nearestCity(loc.latitude, loc.longitude).name
                                                onToast("Exact GPS location saved near $cityName.")
                                            } else {
                                                onToast("GPS unavailable right now. Pick your city from the list.")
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
                            modifier = Modifier.height(52.dp).testTag("req_gps_button")
                        ) {
                            Icon(Icons.Default.MyLocation, contentDescription = "Use GPS", modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("GPS")
                        }
                    }
                    if (gpsCaptured) {
                        Text(
                            "Exact GPS pinned near $cityName.",
                            style = MaterialTheme.typography.bodySmall,
                            color = sem.safe
                        )
                    }

                    OutlinedTextField(
                        value = phone,
                        onValueChange = { if (it.length <= 15) phone = it },
                        modifier = Modifier.fillMaxWidth().testTag("req_phone_input"),
                        label = { Text("Contact phone number (10 digits)") },
                        supportingText = { Text("Shown only to donors who accept this request.") },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                        shape = RoundedCornerShape(14.dp),
                    )
                }

                else -> {
                    Text("How urgent is this?", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onSurface)
                    EmergencyPriority.entries.forEach { p ->
                        val selected = priorityRaw == p.name
                        val accent = when (p) {
                            EmergencyPriority.RED_CRITICAL -> sem.action
                            EmergencyPriority.ORANGE_URGENT -> sem.urgent
                            EmergencyPriority.YELLOW_NORMAL -> sem.brand
                        }
                        val onAccent = when (p) {
                            EmergencyPriority.RED_CRITICAL -> sem.onAction
                            EmergencyPriority.ORANGE_URGENT -> sem.onUrgent
                            EmergencyPriority.YELLOW_NORMAL -> sem.onBrand
                        }
                        Surface(
                            modifier = Modifier.fillMaxWidth().testTag("req_priority_${p.name}"),
                            shape = RoundedCornerShape(14.dp),
                            color = if (selected) accent else MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.dp, if (selected) accent else MaterialTheme.colorScheme.outlineVariant),
                            onClick = { priorityRaw = p.name }
                        ) {
                            Column(modifier = Modifier.padding(14.dp)) {
                                Text(
                                    p.label,
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = if (selected) onAccent else MaterialTheme.colorScheme.onSurface
                                )
                                Text(
                                    p.subtitle,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = if (selected) onAccent.copy(alpha = 0.88f) else sem.mutedText
                                )
                            }
                        }
                    }

                    OutlinedTextField(
                        value = notes,
                        onValueChange = { if (it.length <= 400) notes = it },
                        modifier = Modifier.fillMaxWidth().testTag("req_notes_input"),
                        label = { Text("Ward / notes (optional)") },
                        placeholder = { Text("e.g., ICU Bed 4, ask for blood bank counter") },
                        minLines = 2,
                        maxLines = 4,
                        shape = RoundedCornerShape(14.dp),
                    )

                    if (selectedComponent != null && selectedPriority != null) {
                        OutlinedButton(
                            onClick = {
                                onRunAiCheck(
                                    bloodGroup,
                                    selectedComponent,
                                    units,
                                    hospitalName,
                                    cityName,
                                    selectedPriority,
                                    notes
                                )
                            },
                            enabled = aiAssessmentState !is AiAssessmentState.Loading,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth().height(48.dp)
                        ) {
                            if (aiAssessmentState is AiAssessmentState.Loading) {
                                CircularProgressIndicator(modifier = Modifier.size(16.dp), strokeWidth = 2.dp)
                                Spacer(Modifier.width(8.dp))
                                Text("Checking details...")
                            } else {
                                Icon(Icons.Default.Psychology, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(8.dp))
                                Text("Check urgency suggestion")
                            }
                        }
                    }

                    when (aiAssessmentState) {
                        is AiAssessmentState.Success -> {
                            Surface(
                                shape = RoundedCornerShape(12.dp),
                                color = sem.safeSoft,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                    Text(
                                        "Suggested: ${aiAssessmentState.assessment.suggestedPriority.badge}",
                                        style = MaterialTheme.typography.titleSmall,
                                        color = sem.safe
                                    )
                                    Text(
                                        aiAssessmentState.assessment.urgencyRationale,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurface
                                    )
                                }
                            }
                        }
                        is AiAssessmentState.Error -> {
                            Text(
                                aiAssessmentState.message,
                                style = MaterialTheme.typography.bodySmall,
                                color = sem.mutedText
                            )
                        }
                        else -> Unit
                    }

                    // Summary review pill
                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.6f),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = "$bloodGroup · ${selectedComponent?.shortLabel.orEmpty()} · $units unit${if (units > 1) "s" else ""}\n$hospitalName, $cityName · $phone",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.padding(12.dp)
                        )
                    }
                }
            }

            Spacer(Modifier.height(4.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                if (step > 1) {
                    OutlinedButton(
                        onClick = { step -= 1 },
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.weight(1f).height(52.dp)
                    ) {
                        Text("Back")
                    }
                } else {
                    TextButton(
                        onClick = onDismiss,
                        modifier = Modifier.height(52.dp)
                    ) {
                        Text("Cancel")
                    }
                }
                Button(
                    onClick = {
                        if (step < 3) {
                            step += 1
                        } else if (selectedComponent != null && selectedPriority != null) {
                            onSubmit(
                                bloodGroup,
                                selectedComponent,
                                units,
                                hospitalName,
                                cityName,
                                lat,
                                lon,
                                phone,
                                selectedPriority,
                                notes,
                            )
                        }
                    },
                    enabled = !isBusy && when (step) {
                        1 -> step1Valid
                        2 -> step2Valid
                        else -> step3Valid
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (step == 3) sem.action else sem.brand,
                        contentColor = if (step == 3) sem.onAction else sem.onBrand,
                    ),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.weight(1.5f).height(52.dp).testTag("req_next_or_submit")
                ) {
                    if (isBusy) {
                        CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp, color = sem.onAction)
                    } else {
                        Text(
                            if (step < 3) "Next" else "Send live alert",
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.Bold
                        )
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
                gpsCaptured = false
                showCityPicker = false
            }
        )
    }
}
