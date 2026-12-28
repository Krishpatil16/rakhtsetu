package com.example.data

import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt

data class IndiaCity(
    val name: String,
    val state: String,
    val latitude: Double,
    val longitude: Double
) {
    val label: String get() = "$name, $state"
}

/**
 * Comprehensive static directory of 115+ Indian cities and major district hubs
 * spanning all 28 states and 8 union territories.
 * Used for searchable city selection and labeling captured GPS coordinates.
 */
object IndiaCitiesDirectory {

    val cities: List<IndiaCity> = listOf(
        // Andhra Pradesh
        IndiaCity("Visakhapatnam", "Andhra Pradesh", 17.6868, 83.2185),
        IndiaCity("Vijayawada", "Andhra Pradesh", 16.5062, 80.6480),
        IndiaCity("Guntur", "Andhra Pradesh", 16.3067, 80.4365),
        IndiaCity("Tirupati", "Andhra Pradesh", 13.6288, 79.4192),
        IndiaCity("Nellore", "Andhra Pradesh", 14.4426, 79.9865),
        IndiaCity("Kurnool", "Andhra Pradesh", 15.8281, 78.0373),
        // Arunachal Pradesh
        IndiaCity("Itanagar", "Arunachal Pradesh", 27.0844, 93.6053),
        // Assam
        IndiaCity("Guwahati", "Assam", 26.1445, 91.7362),
        IndiaCity("Silchar", "Assam", 24.8333, 92.7789),
        IndiaCity("Dibrugarh", "Assam", 27.4728, 94.9120),
        IndiaCity("Jorhat", "Assam", 26.7509, 94.2037),
        // Bihar
        IndiaCity("Patna", "Bihar", 25.5941, 85.1376),
        IndiaCity("Gaya", "Bihar", 24.7914, 85.0002),
        IndiaCity("Bhagalpur", "Bihar", 25.2425, 86.9842),
        IndiaCity("Muzaffarpur", "Bihar", 26.1197, 85.3910),
        IndiaCity("Darbhanga", "Bihar", 26.1542, 85.8918),
        // Chhattisgarh
        IndiaCity("Raipur", "Chhattisgarh", 21.2514, 81.6296),
        IndiaCity("Bhilai", "Chhattisgarh", 21.1938, 81.3509),
        IndiaCity("Bilaspur", "Chhattisgarh", 22.0797, 82.1409),
        // Goa
        IndiaCity("Panaji", "Goa", 15.4909, 73.8278),
        IndiaCity("Margao", "Goa", 15.2832, 73.9862),
        // Gujarat
        IndiaCity("Ahmedabad", "Gujarat", 23.0225, 72.5714),
        IndiaCity("Surat", "Gujarat", 21.1702, 72.8311),
        IndiaCity("Vadodara", "Gujarat", 22.3072, 73.1812),
        IndiaCity("Rajkot", "Gujarat", 22.3039, 70.8022),
        IndiaCity("Bhavnagar", "Gujarat", 21.7645, 72.1519),
        IndiaCity("Jamnagar", "Gujarat", 22.4707, 70.0577),
        IndiaCity("Gandhinagar", "Gujarat", 23.2156, 72.6369),
        // Haryana
        IndiaCity("Gurugram", "Haryana", 28.4595, 77.0266),
        IndiaCity("Faridabad", "Haryana", 28.4089, 77.3178),
        IndiaCity("Panipat", "Haryana", 29.3909, 76.9635),
        IndiaCity("Ambala", "Haryana", 30.3752, 76.7821),
        IndiaCity("Hisar", "Haryana", 29.1492, 75.7217),
        IndiaCity("Rohtak", "Haryana", 28.8955, 76.6066),
        // Himachal Pradesh
        IndiaCity("Shimla", "Himachal Pradesh", 31.1048, 77.1734),
        IndiaCity("Dharamshala", "Himachal Pradesh", 32.2190, 76.3234),
        IndiaCity("Solan", "Himachal Pradesh", 30.9045, 77.0967),
        // Jharkhand
        IndiaCity("Ranchi", "Jharkhand", 23.3441, 85.3096),
        IndiaCity("Jamshedpur", "Jharkhand", 22.8046, 86.2029),
        IndiaCity("Dhanbad", "Jharkhand", 23.7957, 86.4304),
        IndiaCity("Bokaro", "Jharkhand", 23.6693, 86.1511),
        // Karnataka
        IndiaCity("Bengaluru", "Karnataka", 12.9716, 77.5946),
        IndiaCity("Mysuru", "Karnataka", 12.2958, 76.6394),
        IndiaCity("Mangaluru", "Karnataka", 12.9141, 74.8560),
        IndiaCity("Hubballi", "Karnataka", 15.3647, 75.1240),
        IndiaCity("Belagavi", "Karnataka", 15.8497, 74.4977),
        IndiaCity("Kalaburagi", "Karnataka", 17.3297, 76.8343),
        IndiaCity("Shivamogga", "Karnataka", 13.9299, 75.5681),
        // Kerala
        IndiaCity("Thiruvananthapuram", "Kerala", 8.5241, 76.9366),
        IndiaCity("Kochi", "Kerala", 9.9312, 76.2673),
        IndiaCity("Kozhikode", "Kerala", 11.2588, 75.7804),
        IndiaCity("Thrissur", "Kerala", 10.5276, 76.2144),
        IndiaCity("Kollam", "Kerala", 8.8932, 76.6141),
        IndiaCity("Kannur", "Kerala", 11.8745, 75.3704),
        // Madhya Pradesh
        IndiaCity("Indore", "Madhya Pradesh", 22.7196, 75.8577),
        IndiaCity("Bhopal", "Madhya Pradesh", 23.2599, 77.4126),
        IndiaCity("Jabalpur", "Madhya Pradesh", 23.1815, 79.9864),
        IndiaCity("Gwalior", "Madhya Pradesh", 26.2183, 78.1828),
        IndiaCity("Ujjain", "Madhya Pradesh", 23.1765, 75.7885),
        IndiaCity("Rewa", "Madhya Pradesh", 24.5362, 81.3037),
        // Maharashtra
        IndiaCity("Mumbai", "Maharashtra", 19.0760, 72.8777),
        IndiaCity("Pune", "Maharashtra", 18.5204, 73.8567),
        IndiaCity("Nagpur", "Maharashtra", 21.1458, 79.0882),
        IndiaCity("Thane", "Maharashtra", 19.2183, 72.9781),
        IndiaCity("Nashik", "Maharashtra", 19.9975, 73.7898),
        IndiaCity("Navi Mumbai", "Maharashtra", 19.0330, 73.0297),
        IndiaCity("Chhatrapati Sambhajinagar", "Maharashtra", 19.8762, 75.3433),
        IndiaCity("Solapur", "Maharashtra", 17.6599, 75.9064),
        IndiaCity("Kolhapur", "Maharashtra", 16.7050, 74.2433),
        IndiaCity("Amravati", "Maharashtra", 20.9320, 77.7523),
        IndiaCity("Sangli", "Maharashtra", 16.8524, 74.5815),
        IndiaCity("Jalgaon", "Maharashtra", 21.0077, 75.5626),
        // Manipur
        IndiaCity("Imphal", "Manipur", 24.8170, 93.9368),
        // Meghalaya
        IndiaCity("Shillong", "Meghalaya", 25.5788, 91.8933),
        // Mizoram
        IndiaCity("Aizawl", "Mizoram", 23.7271, 92.7176),
        // Nagaland
        IndiaCity("Kohima", "Nagaland", 25.6751, 94.1086),
        IndiaCity("Dimapur", "Nagaland", 25.9091, 93.7266),
        // Odisha
        IndiaCity("Bhubaneswar", "Odisha", 20.2961, 85.8245),
        IndiaCity("Cuttack", "Odisha", 20.4625, 85.8830),
        IndiaCity("Rourkela", "Odisha", 22.2604, 84.8536),
        IndiaCity("Sambalpur", "Odisha", 21.4669, 83.9812),
        // Punjab
        IndiaCity("Ludhiana", "Punjab", 30.9010, 75.8573),
        IndiaCity("Amritsar", "Punjab", 31.6340, 74.8723),
        IndiaCity("Jalandhar", "Punjab", 31.3260, 75.5762),
        IndiaCity("Patiala", "Punjab", 30.3398, 76.3869),
        IndiaCity("Bathinda", "Punjab", 30.2110, 74.9455),
        // Rajasthan
        IndiaCity("Jaipur", "Rajasthan", 26.9124, 75.7873),
        IndiaCity("Jodhpur", "Rajasthan", 26.2389, 73.0243),
        IndiaCity("Kota", "Rajasthan", 25.2138, 75.8648),
        IndiaCity("Udaipur", "Rajasthan", 24.5854, 73.7125),
        IndiaCity("Ajmer", "Rajasthan", 26.4499, 74.6399),
        IndiaCity("Bikaner", "Rajasthan", 28.0229, 73.3119),
        // Sikkim
        IndiaCity("Gangtok", "Sikkim", 27.3389, 88.6065),
        // Tamil Nadu
        IndiaCity("Chennai", "Tamil Nadu", 13.0827, 80.2707),
        IndiaCity("Coimbatore", "Tamil Nadu", 11.0168, 76.9558),
        IndiaCity("Madurai", "Tamil Nadu", 9.9252, 78.1198),
        IndiaCity("Tiruchirappalli", "Tamil Nadu", 10.7905, 78.7047),
        IndiaCity("Salem", "Tamil Nadu", 11.6643, 78.1460),
        IndiaCity("Tirunelveli", "Tamil Nadu", 8.7139, 77.7567),
        IndiaCity("Vellore", "Tamil Nadu", 12.9165, 79.1325),
        // Telangana
        IndiaCity("Hyderabad", "Telangana", 17.3850, 78.4867),
        IndiaCity("Warangal", "Telangana", 17.9689, 79.5941),
        IndiaCity("Nizamabad", "Telangana", 18.6725, 78.0941),
        IndiaCity("Karimnagar", "Telangana", 18.4386, 79.1288),
        // Tripura
        IndiaCity("Agartala", "Tripura", 23.8315, 91.2868),
        // Uttar Pradesh
        IndiaCity("Lucknow", "Uttar Pradesh", 26.8467, 80.9462),
        IndiaCity("Kanpur", "Uttar Pradesh", 26.4499, 80.3319),
        IndiaCity("Noida", "Uttar Pradesh", 28.5355, 77.3910),
        IndiaCity("Ghaziabad", "Uttar Pradesh", 28.6692, 77.4538),
        IndiaCity("Varanasi", "Uttar Pradesh", 25.3176, 82.9739),
        IndiaCity("Agra", "Uttar Pradesh", 27.1767, 78.0081),
        IndiaCity("Prayagraj", "Uttar Pradesh", 25.4358, 81.8463),
        IndiaCity("Meerut", "Uttar Pradesh", 28.9845, 77.7064),
        IndiaCity("Bareilly", "Uttar Pradesh", 28.3670, 79.4304),
        IndiaCity("Gorakhpur", "Uttar Pradesh", 26.7606, 83.3732),
        // Uttarakhand
        IndiaCity("Dehradun", "Uttarakhand", 30.3165, 78.0322),
        IndiaCity("Haridwar", "Uttarakhand", 29.9457, 78.1642),
        IndiaCity("Haldwani", "Uttarakhand", 29.2183, 79.5130),
        // West Bengal
        IndiaCity("Kolkata", "West Bengal", 22.5726, 88.3639),
        IndiaCity("Howrah", "West Bengal", 22.5958, 88.2636),
        IndiaCity("Siliguri", "West Bengal", 26.7271, 88.3953),
        IndiaCity("Durgapur", "West Bengal", 23.5204, 87.3119),
        IndiaCity("Asansol", "West Bengal", 23.6739, 86.9524),
        // Union Territories
        IndiaCity("New Delhi", "Delhi", 28.6139, 77.2090),
        IndiaCity("Chandigarh", "Chandigarh", 30.7333, 76.7794),
        IndiaCity("Srinagar", "Jammu & Kashmir", 34.0837, 74.7973),
        IndiaCity("Jammu", "Jammu & Kashmir", 32.7266, 74.8570),
        IndiaCity("Leh", "Ladakh", 34.1526, 77.5771),
        IndiaCity("Puducherry", "Puducherry", 11.9416, 79.8083),
        IndiaCity("Port Blair", "Andaman & Nicobar", 11.6234, 92.7265),
        IndiaCity("Daman", "Dadra & Nagar Haveli and Daman & Diu", 20.3974, 72.8328),
        IndiaCity("Kavaratti", "Lakshadweep", 10.5593, 72.6358)
    ).sortedBy { it.name }

    fun findByName(name: String): IndiaCity? {
        val trimmed = name.trim()
        if (trimmed.isEmpty()) return null
        return cities.firstOrNull {
            it.name.equals(trimmed, ignoreCase = true) ||
                it.label.equals(trimmed, ignoreCase = true)
        }
    }

    fun search(query: String, limit: Int = 40): List<IndiaCity> {
        val q = query.trim().lowercase()
        if (q.isEmpty()) return cities.take(limit)
        return cities.filter {
            it.name.lowercase().contains(q) || it.state.lowercase().contains(q)
        }.take(limit)
    }

    /**
     * Labels a real GPS coordinate with the nearest city hub name while keeping
     * the caller's exact latitude/longitude untouched.
     */
    fun nearestCity(latitude: Double, longitude: Double): IndiaCity {
        return cities.minByOrNull { city ->
            haversineKm(latitude, longitude, city.latitude, city.longitude)
        } ?: cities.first()
    }

    private fun haversineKm(lat1: Double, lon1: Double, lat2: Double, lon2: Double): Double {
        val r = 6371.0
        val dLat = Math.toRadians(lat2 - lat1)
        val dLon = Math.toRadians(lon2 - lon1)
        val a = sin(dLat / 2) * sin(dLat / 2) +
            cos(Math.toRadians(lat1)) * cos(Math.toRadians(lat2)) *
            sin(dLon / 2) * sin(dLon / 2)
        return 2 * r * atan2(sqrt(a), sqrt(1 - a))
    }
}
