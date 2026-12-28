package com.example.ui.screens

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Directions
import androidx.compose.material.icons.filled.LocalHospital
import androidx.compose.material.icons.filled.LocationCity
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.material.icons.filled.WaterDrop
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.example.R
import com.example.core.openGoogleMapsDirections
import com.example.data.IndiaCitiesDirectory
import com.example.model.BloodComponent
import com.example.model.BloodGroup
import com.example.model.BloodRequest
import com.example.model.DonorPublicProfile
import com.example.model.HospitalInventoryItem
import com.example.model.UiState
import com.example.ui.components.BloodGroupDrop
import com.example.ui.components.EmptyStateCard
import com.example.ui.components.SearchableCityPickerDialog
import com.example.ui.components.VerifiedBadge
import com.example.ui.theme.semantic
import com.google.android.gms.location.LocationServices
import com.google.android.gms.maps.CameraUpdateFactory
import com.google.android.gms.maps.model.BitmapDescriptorFactory
import com.google.android.gms.maps.model.CameraPosition
import com.google.android.gms.maps.model.LatLng
import com.google.maps.android.compose.Circle
import com.google.maps.android.compose.GoogleMap
import com.google.maps.android.compose.MapProperties
import com.google.maps.android.compose.MapUiSettings
import com.google.maps.android.compose.Marker
import com.google.maps.android.compose.MarkerState
import com.google.maps.android.compose.rememberCameraPositionState

private fun hasConfiguredMapsApiKey(context: Context): Boolean {
    return try {
        val ai = context.packageManager.getApplicationInfo(
            context.packageName,
            PackageManager.GET_META_DATA
        )
        val value = ai.metaData?.getString("com.google.android.geo.API_KEY").orEmpty().trim()
        value.isNotEmpty() &&
            !value.contains("MAPS_API_KEY", ignoreCase = true) &&
            !value.contains("PLACEHOLDER", ignoreCase = true) &&
            !value.startsWith("MY_", ignoreCase = true) &&
            value.length > 20
    } catch (_: Exception) {
        false
    }
}

@SuppressLint("MissingPermission")
@Composable
fun DiscoverMapScreen(
    currentCity: String,
    userLat: Double,
    userLon: Double,
    selectedBloodGroup: String,
    focusedRequest: BloodRequest?,
    publicDonorsState: UiState<List<DonorPublicProfile>>,
    activeRequestsState: UiState<List<BloodRequest>>,
    allInventoryState: UiState<List<HospitalInventoryItem>>,
    distanceFromMe: (Double, Double) -> Double?,
    onCitySelected: (String, Double, Double) -> Unit,
    onGpsLocation: (Double, Double) -> Unit,
    onBloodGroupFilter: (String) -> Unit,
    onClearFocusedRequest: () -> Unit,
    onToast: (String) -> Unit,
) {
    val context = LocalContext.current
    val sem = MaterialTheme.semantic
    val mapsReady = remember(context) { hasConfiguredMapsApiKey(context) }
    var showCityPicker by rememberSaveable { mutableStateOf(false) }

    var hasLocationPermission by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
                ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
        )
    }

    val locLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { grants ->
        val ok = grants[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            grants[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        hasLocationPermission = ok
        if (ok) {
            LocationServices.getFusedLocationProviderClient(context).lastLocation.addOnSuccessListener { loc ->
                if (loc != null) onGpsLocation(loc.latitude, loc.longitude)
                else onToast("GPS unavailable right now.")
            }
        } else {
            onToast("Location permission denied.")
        }
    }

    val centerLat = if (userLat != 0.0) userLat else 20.5937
    val centerLon = if (userLon != 0.0) userLon else 78.9629
    val initialZoom = if (userLat != 0.0) 11.5f else 4.5f

    val donors = (publicDonorsState as? UiState.Success)?.data.orEmpty()
        .filter { selectedBloodGroup.isBlank() || it.bloodGroup == selectedBloodGroup }
        .filter { it.latitude != 0.0 && it.longitude != 0.0 }

    val requests = (activeRequestsState as? UiState.Success)?.data.orEmpty()
        .filter { selectedBloodGroup.isBlank() || it.bloodGroup == selectedBloodGroup }
        .filter { it.latitude != 0.0 && it.longitude != 0.0 }

    val inventory = (allInventoryState as? UiState.Success)?.data.orEmpty()
        .filter { selectedBloodGroup.isBlank() || it.bloodGroup == selectedBloodGroup }
        .filter { it.latitude != 0.0 && it.longitude != 0.0 }

    val cameraPositionState = rememberCameraPositionState {
        position = CameraPosition.fromLatLngZoom(LatLng(centerLat, centerLon), initialZoom)
    }

    LaunchedEffect(focusedRequest?.id, userLat, userLon) {
        if (mapsReady && userLat != 0.0 && userLon != 0.0) {
            cameraPositionState.animate(
                CameraUpdateFactory.newLatLngZoom(LatLng(userLat, userLon), 12f)
            )
            if (focusedRequest != null) onClearFocusedRequest()
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("Map", style = MaterialTheme.typography.headlineMedium, color = sem.brand)
                    Text(
                        "${requests.size} active requests · ${donors.size} donors · ${inventory.size} stock entries",
                        style = MaterialTheme.typography.bodySmall,
                        color = sem.mutedText,
                    )
                }
                OutlinedButton(
                    onClick = { showCityPicker = true },
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.height(48.dp).testTag("map_city_button")
                ) {
                    Icon(Icons.Default.LocationCity, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(currentCity.ifBlank { "City" }, maxLines = 1)
                }
            }
        }

        // Blood group filter chips
        item {
            Row(
                modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                FilterChip(
                    selected = selectedBloodGroup.isBlank(),
                    onClick = { onBloodGroupFilter("") },
                    label = { Text("All") }
                )
                BloodGroup.entries.forEach { bg ->
                    FilterChip(
                        selected = selectedBloodGroup == bg.code,
                        onClick = { onBloodGroupFilter(if (selectedBloodGroup == bg.code) "" else bg.code) },
                        label = { Text(bg.code) }
                    )
                }
            }
        }

        // Live Google Map Compose (or clean setup card if MAPS_API_KEY is missing)
        item {
            if (mapsReady) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(310.dp)
                        .clip(RoundedCornerShape(20.dp))
                ) {
                    GoogleMap(
                        modifier = Modifier.fillMaxSize(),
                        cameraPositionState = cameraPositionState,
                        properties = MapProperties(isMyLocationEnabled = hasLocationPermission),
                        uiSettings = MapUiSettings(zoomControlsEnabled = true, myLocationButtonEnabled = false),
                    ) {
                        // Coarse donor privacy zones (~1.6 km radius, zero PII)
                        donors.filter { it.available && it.eligibleNow }.forEach { donor ->
                            Circle(
                                center = LatLng(donor.latitude, donor.longitude),
                                radius = 1500.0,
                                fillColor = Color(0x330F766E),
                                strokeColor = Color(0xFF0F766E),
                                strokeWidth = 2f,
                            )
                        }
                        // Active emergency blood requests
                        requests.forEach { req ->
                            Marker(
                                state = MarkerState(position = LatLng(req.latitude, req.longitude)),
                                title = "${req.bloodGroup} needed (${req.units}u)",
                                snippet = "${req.hospitalName}, ${req.city}",
                                icon = BitmapDescriptorFactory.defaultMarker(BitmapDescriptorFactory.HUE_RED)
                            )
                        }
                        // Hospital blood banks with live inventory
                        inventory.forEach { inv ->
                            Marker(
                                state = MarkerState(position = LatLng(inv.latitude, inv.longitude)),
                                title = "${inv.hospitalName} (${inv.bloodGroup})",
                                snippet = "${inv.unitsAvailable} units · ${inv.city}",
                                icon = BitmapDescriptorFactory.defaultMarker(BitmapDescriptorFactory.HUE_AZURE)
                            )
                        }
                    }
                    OutlinedButton(
                        onClick = {
                            if (hasLocationPermission) {
                                LocationServices.getFusedLocationProviderClient(context).lastLocation.addOnSuccessListener { loc ->
                                    if (loc != null) onGpsLocation(loc.latitude, loc.longitude)
                                }
                            } else {
                                locLauncher.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION))
                            }
                        },
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.align(Alignment.BottomStart).padding(10.dp).height(48.dp)
                    ) {
                        Icon(Icons.Default.MyLocation, contentDescription = "My GPS", modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(4.dp))
                        Text("GPS")
                    }
                }
            } else {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(18.dp),
                    color = sem.brandSoft,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Icon(Icons.Default.Map, contentDescription = null, tint = sem.brand)
                            Text("Google Maps key needed", style = MaterialTheme.typography.titleSmall, color = sem.brand)
                        }
                        Text(
                            stringResource(R.string.maps_key_setup_hint),
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                    }
                }
            }
        }

        // Live Requests List with Directions
        item { Text("Active requests (${requests.size})", style = MaterialTheme.typography.titleMedium) }
        if (requests.isEmpty()) {
            item {
                EmptyStateCard(
                    icon = Icons.Default.WaterDrop,
                    title = "No matching requests",
                    subtitle = "Switch blood group filter or check back when a patient posts a request.",
                )
            }
        } else {
            items(requests, key = { "map_req_${it.id}" }) { req ->
                val dist = distanceFromMe(req.latitude, req.longitude)
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        BloodGroupDrop(req.bloodGroup, sizeDp = 44, highlight = true)
                        Column(modifier = Modifier.weight(1f)) {
                            Text(req.hospitalName, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
                            Text(
                                "${req.units}u · ${req.city}${dist?.let { " · ${String.format("%.1f km", it)}" } ?: ""}",
                                style = MaterialTheme.typography.bodySmall,
                                color = sem.mutedText,
                            )
                        }
                        Button(
                            onClick = { openGoogleMapsDirections(context, req.latitude, req.longitude, req.hospitalName, onToast) },
                            colors = ButtonDefaults.buttonColors(containerColor = sem.safe, contentColor = sem.onSafe),
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.height(48.dp)
                        ) {
                            Icon(Icons.Default.Directions, contentDescription = "Directions", modifier = Modifier.size(16.dp))
                        }
                    }
                }
            }
        }

        // Live Hospital Stock List
        item { Text("Hospital blood banks (${inventory.size})", style = MaterialTheme.typography.titleMedium) }
        if (inventory.isEmpty()) {
            item {
                EmptyStateCard(
                    icon = Icons.Default.LocalHospital,
                    title = "No hospital stock listed yet",
                    subtitle = "When real hospitals add blood storage units, they appear here with directions.",
                )
            }
        } else {
            items(inventory, key = { "map_inv_${it.id}" }) { inv ->
                val dist = distanceFromMe(inv.latitude, inv.longitude)
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        BloodGroupDrop(inv.bloodGroup, sizeDp = 42, highlight = false)
                        Column(modifier = Modifier.weight(1f)) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text(inv.hospitalName, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
                                if (inv.verified) VerifiedBadge()
                            }
                            Text(
                                "${inv.unitsAvailable}u ${BloodComponent.fromRaw(inv.component).shortLabel} · ${inv.city}${dist?.let { " · ${String.format("%.1f km", it)}" } ?: ""}",
                                style = MaterialTheme.typography.bodySmall,
                                color = sem.mutedText,
                            )
                        }
                        OutlinedButton(
                            onClick = { openGoogleMapsDirections(context, inv.latitude, inv.longitude, inv.hospitalName, onToast) },
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.height(48.dp)
                        ) {
                            Icon(Icons.Default.Directions, contentDescription = "Directions", modifier = Modifier.size(16.dp))
                        }
                    }
                }
            }
        }
    }

    if (showCityPicker) {
        SearchableCityPickerDialog(
            currentCity = currentCity,
            onDismiss = { showCityPicker = false },
            onCitySelected = { city ->
                onCitySelected(city.name, city.latitude, city.longitude)
                showCityPicker = false
            }
        )
    }
}
