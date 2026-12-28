import { HospitalEntry } from "../lib/types";
import { haversineKm } from "../lib/bloodEngine";

/**
 * Built-in directory of major Indian hospitals, government medical colleges,
 * and licensed blood banks across India.
 * Always works offline with zero API keys, and seamlessly merges with
 * live registered/verified Rakhtsetu hospitals + optional OSM Overpass lookup.
 */
export const INDIA_HOSPITALS: HospitalEntry[] = [
  // Chhattisgarh (Bhilai, Durg, Raipur, Bilaspur)
  { id: "in-bhilai-1", name: "JLN Hospital & Research Centre (Sector 9)", city: "Bhilai", state: "Chhattisgarh", address: "Sector 9, Bhilai", latitude: 21.1865, longitude: 81.3347, type: "TRUST", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-bhilai-2", name: "B.M. Shah Hospital & Medical Research Centre", city: "Bhilai", state: "Chhattisgarh", address: "Supela, Bhilai", latitude: 21.2094, longitude: 81.3519, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-bhilai-3", name: "Mittal Hospital & Blood Bank", city: "Bhilai", state: "Chhattisgarh", address: "Junwani, Bhilai", latitude: 21.2288, longitude: 81.3499, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-bhilai-4", name: "Chandulal Chandrakar Memorial Hospital", city: "Bhilai", state: "Chhattisgarh", address: "Nehru Nagar, Bhilai", latitude: 21.2089, longitude: 81.3186, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-bhilai-5", name: "District Hospital Durg Blood Bank", city: "Bhilai", state: "Chhattisgarh", address: "Durg, near Bhilai", latitude: 21.1904, longitude: 81.2849, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-bhilai-6", name: "Shri Shankaracharya Institute of Medical Sciences", city: "Bhilai", state: "Chhattisgarh", address: "Junwani, Bhilai", latitude: 21.2367, longitude: 81.3422, type: "TRUST", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-bhilai-7", name: "Indian Red Cross Society Blood Bank Durg", city: "Bhilai", state: "Chhattisgarh", address: "Civil Lines, Durg", latitude: 21.1922, longitude: 81.2891, type: "BLOOD_BANK", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-raipur-1", name: "AIIMS Raipur Hospital & Blood Bank", city: "Raipur", state: "Chhattisgarh", address: "Tatibandh, GE Road, Raipur", latitude: 21.2571, longitude: 81.5794, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-raipur-2", name: "Dr. B.R. Ambedkar Memorial Hospital (Mekahara)", city: "Raipur", state: "Chhattisgarh", address: "Jail Road, Raipur", latitude: 21.2557, longitude: 81.6443, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-raipur-3", name: "Ramkrishna CARE Hospital", city: "Raipur", state: "Chhattisgarh", address: "Pachpedi Naka, Raipur", latitude: 21.2199, longitude: 81.6487, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-raipur-4", name: "NH MMI Narayana Multispeciality Hospital", city: "Raipur", state: "Chhattisgarh", address: "Dhamtari Road, Raipur", latitude: 21.2135, longitude: 81.6626, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-raipur-5", name: "Balco Medical Centre", city: "Raipur", state: "Chhattisgarh", address: "Sector 36, Naya Raipur", latitude: 21.1586, longitude: 81.7715, type: "TRUST", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-bilaspur-1", name: "CIMS Medical College Hospital", city: "Bilaspur", state: "Chhattisgarh", address: "Sardar Vallabhbhai Patel Road", latitude: 22.0846, longitude: 82.1444, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-bilaspur-2", name: "Apollo Hospitals Bilaspur", city: "Bilaspur", state: "Chhattisgarh", address: "Seepat Road, Bilaspur", latitude: 22.1032, longitude: 82.1642, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },

  // Maharashtra (Mumbai, Navi Mumbai, Thane, Pune, Nagpur, Nashik, Kolhapur)
  { id: "in-mum-1", name: "KEM Hospital Blood Bank", city: "Mumbai", state: "Maharashtra", address: "Parel, Mumbai", latitude: 19.0022, longitude: 72.8419, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-mum-2", name: "Tata Memorial Hospital Blood Bank", city: "Mumbai", state: "Maharashtra", address: "Parel, Mumbai", latitude: 19.0049, longitude: 72.8433, type: "TRUST", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-mum-3", name: "Lilavati Hospital & Research Centre", city: "Mumbai", state: "Maharashtra", address: "Bandra West, Mumbai", latitude: 19.0511, longitude: 72.8288, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-mum-4", name: "Kokilaben Dhirubhai Ambani Hospital", city: "Mumbai", state: "Maharashtra", address: "Andheri West, Mumbai", latitude: 19.1313, longitude: 72.8249, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-mum-5", name: "Sion Hospital (LTMGH) Blood Bank", city: "Mumbai", state: "Maharashtra", address: "Sion, Mumbai", latitude: 19.0376, longitude: 72.8594, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-mum-6", name: "Indian Red Cross Society Blood Centre", city: "Mumbai", state: "Maharashtra", address: "Town Hall, Fort, Mumbai", latitude: 18.9324, longitude: 72.8369, type: "BLOOD_BANK", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-nmum-1", name: "Apollo Hospitals Navi Mumbai", city: "Navi Mumbai", state: "Maharashtra", address: "CBD Belapur, Navi Mumbai", latitude: 19.0219, longitude: 73.0289, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-nmum-2", name: "MGM Hospital & Blood Bank Vashi", city: "Navi Mumbai", state: "Maharashtra", address: "Sector 3, Vashi", latitude: 19.0757, longitude: 72.9963, type: "TRUST", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-thane-1", name: "Jupiter Hospital Thane", city: "Thane", state: "Maharashtra", address: "Eastern Express Highway, Thane", latitude: 19.2089, longitude: 72.9718, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-thane-2", name: "Civil Hospital Thane Blood Bank", city: "Thane", state: "Maharashtra", address: "Tembhi Naka, Thane West", latitude: 19.1982, longitude: 72.9756, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-pune-1", name: "Sassoon General Hospital Blood Bank", city: "Pune", state: "Maharashtra", address: "Near Pune Railway Station", latitude: 18.5269, longitude: 73.8712, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-pune-2", name: "Ruby Hall Clinic Blood Bank", city: "Pune", state: "Maharashtra", address: "Sassoon Road, Pune", latitude: 18.5335, longitude: 73.8772, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-pune-3", name: "Sahyadri Super Speciality Hospital", city: "Pune", state: "Maharashtra", address: "Deccan Gymkhana, Pune", latitude: 18.5159, longitude: 73.8415, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-pune-4", name: "Deenanath Mangeshkar Hospital", city: "Pune", state: "Maharashtra", address: "Erandwane, Pune", latitude: 18.5034, longitude: 73.8331, type: "TRUST", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-pune-5", name: "Jankalyan Raktapedhi Blood Bank", city: "Pune", state: "Maharashtra", address: "Sadashiv Peth, Pune", latitude: 18.5089, longitude: 73.8492, type: "BLOOD_BANK", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-nag-1", name: "Government Medical College & Hospital (GMCH)", city: "Nagpur", state: "Maharashtra", address: "Ajni, Nagpur", latitude: 21.1249, longitude: 79.0915, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-nag-2", name: "AIIMS Nagpur Hospital", city: "Nagpur", state: "Maharashtra", address: "MIHAN, Nagpur", latitude: 21.0369, longitude: 79.0268, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-nag-3", name: "Alexis Multispeciality Hospital", city: "Nagpur", state: "Maharashtra", address: "Mankapur, Nagpur", latitude: 21.1835, longitude: 79.0762, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-nas-1", name: "Civil Hospital Nashik Blood Bank", city: "Nashik", state: "Maharashtra", address: "Trimbak Road, Nashik", latitude: 20.0029, longitude: 73.7797, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-nas-2", name: "Sahyadri Hospital Nashik", city: "Nashik", state: "Maharashtra", address: "Wadala Naka, Nashik", latitude: 19.9921, longitude: 73.7995, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-kol-1", name: "CPR Government Hospital Kolhapur", city: "Kolhapur", state: "Maharashtra", address: "Dasara Chowk, Kolhapur", latitude: 16.7019, longitude: 74.2294, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },

  // Delhi NCR (New Delhi, Noida, Gurugram, Faridabad, Ghaziabad)
  { id: "in-del-1", name: "AIIMS New Delhi Main Blood Bank", city: "New Delhi", state: "Delhi", address: "Ansari Nagar, New Delhi", latitude: 28.5672, longitude: 77.21, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-del-2", name: "Safdarjung Hospital Blood Bank", city: "New Delhi", state: "Delhi", address: "Ring Road, New Delhi", latitude: 28.5681, longitude: 77.2061, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-del-3", name: "Indian Red Cross National HQ Blood Bank", city: "New Delhi", state: "Delhi", address: "Red Cross Road, New Delhi", latitude: 28.6223, longitude: 77.2121, type: "BLOOD_BANK", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-del-4", name: "Indraprastha Apollo Hospitals", city: "New Delhi", state: "Delhi", address: "Sarita Vihar, Mathura Road", latitude: 28.5419, longitude: 77.2835, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-del-5", name: "Sir Ganga Ram Hospital", city: "New Delhi", state: "Delhi", address: "Old Rajinder Nagar, Delhi", latitude: 28.6387, longitude: 77.1897, type: "TRUST", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-del-6", name: "Max Super Speciality Hospital Saket", city: "New Delhi", state: "Delhi", address: "Saket, New Delhi", latitude: 28.5276, longitude: 77.2123, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-noi-1", name: "Jaypee Hospital Noida", city: "Noida", state: "Uttar Pradesh", address: "Sector 128, Noida", latitude: 28.5159, longitude: 77.3712, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-noi-2", name: "Kailash Hospital & Heart Institute", city: "Noida", state: "Uttar Pradesh", address: "Sector 27, Noida", latitude: 28.5762, longitude: 77.3347, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-ggn-1", name: "Medanta - The Medicity", city: "Gurugram", state: "Haryana", address: "Sector 38, Gurugram", latitude: 28.4395, longitude: 77.0427, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-ggn-2", name: "Fortis Memorial Research Institute", city: "Gurugram", state: "Haryana", address: "Sector 44, Gurugram", latitude: 28.4581, longitude: 77.0725, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-fbd-1", name: "Amrita Hospital Faridabad", city: "Faridabad", state: "Haryana", address: "Sector 88, Faridabad", latitude: 28.4148, longitude: 77.3563, type: "TRUST", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-gzb-1", name: "Yashoda Super Speciality Hospital", city: "Ghaziabad", state: "Uttar Pradesh", address: "Kaushambi, Ghaziabad", latitude: 28.6458, longitude: 77.3266, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },

  // Karnataka (Bengaluru, Mysuru, Mangaluru, Hubballi)
  { id: "in-blr-1", name: "Victoria Hospital Blood Bank (BMCRI)", city: "Bengaluru", state: "Karnataka", address: "Fort Road, Bengaluru", latitude: 12.9634, longitude: 77.5746, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-blr-2", name: "Manipal Hospital Old Airport Road", city: "Bengaluru", state: "Karnataka", address: "HAL Old Airport Road", latitude: 12.9589, longitude: 77.6486, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-blr-3", name: "Narayana Health City Blood Bank", city: "Bengaluru", state: "Karnataka", address: "Bommasandra, Bengaluru", latitude: 12.8091, longitude: 77.6946, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-blr-4", name: "St. John's Medical College Hospital", city: "Bengaluru", state: "Karnataka", address: "Koramangala, Bengaluru", latitude: 12.9299, longitude: 77.6203, type: "TRUST", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-blr-5", name: "Rashtrotthana Blood Centre", city: "Bengaluru", state: "Karnataka", address: "Kempegowda Nagar, Bengaluru", latitude: 12.9519, longitude: 77.5624, type: "BLOOD_BANK", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-mys-1", name: "KR Hospital Blood Bank", city: "Mysuru", state: "Karnataka", address: "Irwin Road, Mysuru", latitude: 12.3152, longitude: 76.6499, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-mng-1", name: "Wenlock District Hospital Blood Bank", city: "Mangaluru", state: "Karnataka", address: "Hampankatta, Mangaluru", latitude: 12.8669, longitude: 74.8435, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-hub-1", name: "KIMS Hubballi Blood Bank", city: "Hubballi", state: "Karnataka", address: "Vidyanagar, Hubballi", latitude: 15.3679, longitude: 75.1268, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },

  // Telangana & Andhra Pradesh
  { id: "in-hyd-1", name: "NIMS (Nizam's Institute of Medical Sciences)", city: "Hyderabad", state: "Telangana", address: "Punjagutta, Hyderabad", latitude: 17.4222, longitude: 78.4519, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-hyd-2", name: "Osmania General Hospital Blood Bank", city: "Hyderabad", state: "Telangana", address: "Afzal Gunj, Hyderabad", latitude: 17.3728, longitude: 78.4744, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-hyd-3", name: "Apollo Hospitals Jubilee Hills", city: "Hyderabad", state: "Telangana", address: "Film Nagar, Jubilee Hills", latitude: 17.4156, longitude: 78.4126, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-hyd-4", name: "Yashoda Hospitals Somajiguda", city: "Hyderabad", state: "Telangana", address: "Raj Bhavan Road, Hyderabad", latitude: 17.4256, longitude: 78.4567, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-hyd-5", name: "Chiranjeevi Charitable Trust Blood Bank", city: "Hyderabad", state: "Telangana", address: "Jubilee Hills, Hyderabad", latitude: 17.4271, longitude: 78.4098, type: "BLOOD_BANK", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-vzg-1", name: "King George Hospital Blood Bank", city: "Visakhapatnam", state: "Andhra Pradesh", address: "Maharanipeta, Vizag", latitude: 17.7109, longitude: 83.3077, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-vzg-2", name: "Apollo Hospitals Visakhapatnam", city: "Visakhapatnam", state: "Andhra Pradesh", address: "Arilova Health City, Vizag", latitude: 17.7521, longitude: 83.3212, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-vja-1", name: "Government General Hospital Vijayawada", city: "Vijayawada", state: "Andhra Pradesh", address: "Gunadala, Vijayawada", latitude: 16.5186, longitude: 80.6694, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },

  // Tamil Nadu & Kerala
  { id: "in-che-1", name: "Rajiv Gandhi Government General Hospital", city: "Chennai", state: "Tamil Nadu", address: "Park Town, Chennai", latitude: 13.0819, longitude: 80.2775, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-che-2", name: "Apollo Hospitals Greams Road", city: "Chennai", state: "Tamil Nadu", address: "Thousand Lights, Chennai", latitude: 13.0631, longitude: 80.2518, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-che-3", name: "Stanley Medical College Blood Bank", city: "Chennai", state: "Tamil Nadu", address: "Old Jail Road, Chennai", latitude: 13.1066, longitude: 80.2869, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-cbe-1", name: "Coimbatore Medical College Hospital", city: "Coimbatore", state: "Tamil Nadu", address: "Trichy Road, Coimbatore", latitude: 10.9963, longitude: 76.9687, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-mdu-1", name: "Government Rajaji Hospital Blood Bank", city: "Madurai", state: "Tamil Nadu", address: "Panagal Road, Madurai", latitude: 9.9275, longitude: 78.1338, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-vel-1", name: "CMC Vellore Blood Bank", city: "Vellore", state: "Tamil Nadu", address: "Ida Scudder Road, Vellore", latitude: 12.9248, longitude: 79.1346, type: "TRUST", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-koc-1", name: "Amrita Institute of Medical Sciences", city: "Kochi", state: "Kerala", address: "Edappally, Kochi", latitude: 10.0329, longitude: 76.2923, type: "TRUST", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-koc-2", name: "Aster Medcity Kochi", city: "Kochi", state: "Kerala", address: "Cheranalloor, Kochi", latitude: 10.0442, longitude: 76.2768, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-tvm-1", name: "Government Medical College Thiruvananthapuram", city: "Thiruvananthapuram", state: "Kerala", address: "Ulloor, Trivandrum", latitude: 8.5236, longitude: 76.9281, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },

  // West Bengal & East India
  { id: "in-kolk-1", name: "SSKM Hospital (PG Hospital) Blood Bank", city: "Kolkata", state: "West Bengal", address: "Bhowanipore, Kolkata", latitude: 22.5396, longitude: 88.3426, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-kolk-2", name: "Medical College & Hospital Kolkata", city: "Kolkata", state: "West Bengal", address: "College Street, Kolkata", latitude: 22.5743, longitude: 88.3619, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-kolk-3", name: "Apollo Multispeciality Hospital Kolkata", city: "Kolkata", state: "West Bengal", address: "EM Bypass, Salt Lake", latitude: 22.5746, longitude: 88.4017, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-kolk-4", name: "Central Blood Bank Manicktala", city: "Kolkata", state: "West Bengal", address: "Manicktala, Kolkata", latitude: 22.5872, longitude: 88.3742, type: "BLOOD_BANK", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-bbsr-1", name: "AIIMS Bhubaneswar Blood Bank", city: "Bhubaneswar", state: "Odisha", address: "Sijua, Patrapada", latitude: 20.2312, longitude: 85.7745, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-bbsr-2", name: "Apollo Hospitals Bhubaneswar", city: "Bhubaneswar", state: "Odisha", address: "Sainik School Road", latitude: 20.3055, longitude: 85.8315, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-ctk-1", name: "SCB Medical College & Hospital", city: "Cuttack", state: "Odisha", address: "Mangalabag, Cuttack", latitude: 20.4716, longitude: 85.8879, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-pat-1", name: "PMCH Patna Blood Bank", city: "Patna", state: "Bihar", address: "Ashok Rajpath, Patna", latitude: 25.6213, longitude: 85.1586, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-pat-2", name: "AIIMS Patna Blood Bank", city: "Patna", state: "Bihar", address: "Phulwari Sharif, Patna", latitude: 25.5639, longitude: 85.0419, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-rnc-1", name: "RIMS Ranchi Blood Bank", city: "Ranchi", state: "Jharkhand", address: "Bariatu, Ranchi", latitude: 23.3892, longitude: 85.3497, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-jsr-1", name: "Tata Main Hospital (TMH) Blood Bank", city: "Jamshedpur", state: "Jharkhand", address: "Bistupur, Jamshedpur", latitude: 22.7972, longitude: 86.1835, type: "TRUST", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-guw-1", name: "GMCH Guwahati Blood Bank", city: "Guwahati", state: "Assam", address: "Bhangagarh, Guwahati", latitude: 26.1538, longitude: 91.7712, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },

  // Gujarat & Rajasthan
  { id: "in-ahm-1", name: "Civil Hospital Ahmedabad Blood Bank", city: "Ahmedabad", state: "Gujarat", address: "Asarwa, Ahmedabad", latitude: 23.0525, longitude: 72.6029, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-ahm-2", name: "Apollo Hospitals Gandhinagar/Ahmedabad", city: "Ahmedabad", state: "Gujarat", address: "Bhat GIDC, Ahmedabad", latitude: 23.1098, longitude: 72.6261, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-ahm-3", name: "Prathama Blood Centre", city: "Ahmedabad", state: "Gujarat", address: "Vasna, Ahmedabad", latitude: 23.0038, longitude: 72.5515, type: "BLOOD_BANK", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-srt-1", name: "New Civil Hospital Surat Blood Bank", city: "Surat", state: "Gujarat", address: "Majura Gate, Surat", latitude: 21.1818, longitude: 72.8211, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-srt-2", name: "Surat Raktadan Kendra & Research Centre", city: "Surat", state: "Gujarat", address: "Udhna, Surat", latitude: 21.1744, longitude: 72.8384, type: "BLOOD_BANK", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-vad-1", name: "SSG Hospital Blood Bank Vadodara", city: "Vadodara", state: "Gujarat", address: "Jail Road, Vadodara", latitude: 22.3016, longitude: 73.1924, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-raj-1", name: "PDUs Government Civil Hospital Rajkot", city: "Rajkot", state: "Gujarat", address: "Hospital Chowk, Rajkot", latitude: 22.3022, longitude: 70.7955, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-jai-1", name: "SMS Hospital Blood Bank Jaipur", city: "Jaipur", state: "Rajasthan", address: "JLN Marg, Jaipur", latitude: 26.9049, longitude: 75.8153, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-jai-2", name: "Santokba Durlabhji Memorial Hospital", city: "Jaipur", state: "Rajasthan", address: "Bhawani Singh Marg, Jaipur", latitude: 26.8939, longitude: 75.8058, type: "TRUST", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-jdh-1", name: "AIIMS Jodhpur Blood Bank", city: "Jodhpur", state: "Rajasthan", address: "Basni Industrial Area, Jodhpur", latitude: 26.2409, longitude: 73.0054, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-udr-1", name: "MB Government Hospital Blood Bank", city: "Udaipur", state: "Rajasthan", address: "Court Chouraha, Udaipur", latitude: 24.5889, longitude: 73.6945, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },

  // Madhya Pradesh & Uttar Pradesh
  { id: "in-bpl-1", name: "AIIMS Bhopal Blood Bank", city: "Bhopal", state: "Madhya Pradesh", address: "Saket Nagar, Bhopal", latitude: 23.2067, longitude: 77.4577, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-bpl-2", name: "Hamidia Hospital Blood Bank", city: "Bhopal", state: "Madhya Pradesh", address: "Royal Market, Bhopal", latitude: 23.2611, longitude: 77.3924, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-bpl-3", name: "Bansal Hospital Bhopal", city: "Bhopal", state: "Madhya Pradesh", address: "Shahpura, Bhopal", latitude: 23.2016, longitude: 77.4201, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-ind-1", name: "MY Hospital (Maharaja Yeshwantrao)", city: "Indore", state: "Madhya Pradesh", address: "CRP Line, Indore", latitude: 22.7142, longitude: 75.8825, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-ind-2", name: "Bombay Hospital Indore", city: "Indore", state: "Madhya Pradesh", address: "Ring Road, Indore", latitude: 22.7536, longitude: 75.9029, type: "TRUST", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-ind-3", name: "Choithram Hospital & Research Centre", city: "Indore", state: "Madhya Pradesh", address: "Manik Bagh Road, Indore", latitude: 22.6901, longitude: 75.8473, type: "TRUST", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-jbp-1", name: "NSCB Medical College Hospital", city: "Jabalpur", state: "Madhya Pradesh", address: "Nagpur Road, Jabalpur", latitude: 23.1539, longitude: 79.8827, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-gwl-1", name: "Jaya Arogya Hospital Blood Bank", city: "Gwalior", state: "Madhya Pradesh", address: "Lashkar, Gwalior", latitude: 26.1994, longitude: 78.1656, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-lko-1", name: "KGMU Blood Bank (Queen Mary's / Trauma)", city: "Lucknow", state: "Uttar Pradesh", address: "Chowk, Lucknow", latitude: 26.8691, longitude: 80.9163, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-lko-2", name: "SGPGI Hospital Blood Bank", city: "Lucknow", state: "Uttar Pradesh", address: "Raebareli Road, Lucknow", latitude: 26.7438, longitude: 80.9412, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-lko-3", name: "Medanta Hospital Lucknow", city: "Lucknow", state: "Uttar Pradesh", address: "Sushant Golf City, Lucknow", latitude: 26.7745, longitude: 80.9859, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-knp-1", name: "LLR (Hallet) Hospital Blood Bank", city: "Kanpur", state: "Uttar Pradesh", address: "Swaroop Nagar, Kanpur", latitude: 26.4796, longitude: 80.3125, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-vns-1", name: "Sir Sunderlal Hospital (BHU) Blood Bank", city: "Varanasi", state: "Uttar Pradesh", address: "Lanka, BHU Campus", latitude: 25.2768, longitude: 82.9994, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-prg-1", name: "SRN Hospital Blood Bank Prayagraj", city: "Prayagraj", state: "Uttar Pradesh", address: "George Town, Prayagraj", latitude: 25.4519, longitude: 81.8551, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-agr-1", name: "SN Medical College Hospital Agra", city: "Agra", state: "Uttar Pradesh", address: "Moti Katra, Agra", latitude: 27.1852, longitude: 78.0085, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },

  // Punjab, Chandigarh, Haryana, Uttarakhand, Himachal, J&K, Goa
  { id: "in-chd-1", name: "PGIMER Chandigarh Blood Bank", city: "Chandigarh", state: "Chandigarh", address: "Sector 12, Chandigarh", latitude: 30.7654, longitude: 76.775, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-chd-2", name: "GMCH Sector 32 Blood Bank", city: "Chandigarh", state: "Chandigarh", address: "Sector 32, Chandigarh", latitude: 30.7082, longitude: 76.7782, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-ldh-1", name: "Dayanand Medical College & Hospital (DMC)", city: "Ludhiana", state: "Punjab", address: "Tagore Nagar, Ludhiana", latitude: 30.9096, longitude: 75.8266, type: "TRUST", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-ldh-2", name: "CMC Ludhiana Blood Bank", city: "Ludhiana", state: "Punjab", address: "Brown Road, Ludhiana", latitude: 30.9085, longitude: 75.8629, type: "TRUST", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-asr-1", name: "Guru Nanak Dev Hospital Blood Bank", city: "Amritsar", state: "Punjab", address: "Majitha Road, Amritsar", latitude: 31.6534, longitude: 74.8878, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-ddn-1", name: "Doon Medical College Hospital Blood Bank", city: "Dehradun", state: "Uttarakhand", address: "Patel Nagar, Dehradun", latitude: 30.3156, longitude: 78.0273, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-ddn-2", name: "Max Super Speciality Hospital Dehradun", city: "Dehradun", state: "Uttarakhand", address: "Mussoorie Diversion Road", latitude: 30.3712, longitude: 78.0752, type: "PRIVATE", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-sml-1", name: "IGMC Shimla Blood Bank", city: "Shimla", state: "Himachal Pradesh", address: "Lakkar Bazar, Shimla", latitude: 31.1066, longitude: 77.1819, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-sri-1", name: "SKIMS Soura Blood Bank", city: "Srinagar", state: "Jammu & Kashmir", address: "Soura, Srinagar", latitude: 34.1361, longitude: 74.7983, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-jmu-1", name: "GMC Jammu Blood Bank", city: "Jammu", state: "Jammu & Kashmir", address: "Bakshi Nagar, Jammu", latitude: 32.7364, longitude: 74.8551, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-goa-1", name: "Goa Medical College & Hospital (GMC)", city: "Panaji", state: "Goa", address: "Bambolim, Goa", latitude: 15.4622, longitude: 73.8588, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
  { id: "in-pon-1", name: "JIPMER Puducherry Blood Bank", city: "Puducherry", state: "Puducherry", address: "Dhanvantri Nagar, Puducherry", latitude: 11.9532, longitude: 79.7982, type: "GOVERNMENT", hasBloodBank: true, source: "DIRECTORY" },
];

export interface MergedHospital extends HospitalEntry {
  distanceKm: number;
}

/**
 * Merges verified registered Rakhtsetu hospitals + built-in directory hospitals
 * (+ optional live OSM results), deduplicates, filters strictly by distance/city
 * (unless user explicitly searches or selects All India), and sorts nearest-first
 * with verified registered hospitals prioritized strictly within the same ~60 km area.
 */
export function getNearbyHospitals(params: {
  city: string;
  lat: number;
  lon: number;
  registered: HospitalEntry[];
  liveOsm?: HospitalEntry[];
  search?: string;
  maxDistanceKm?: number;
  includeAllIndia?: boolean;
  excludeHospitalUid?: string;
}): MergedHospital[] {
  const {
    city,
    lat,
    lon,
    registered,
    liveOsm = [],
    search = "",
    maxDistanceKm = 80,
    includeAllIndia = false,
    excludeHospitalUid = "",
  } = params;
  const q = (search || "").trim().toLowerCase();
  const cityLower = (city || "").trim().toLowerCase();

  const seen = new Set<string>();
  const all: MergedHospital[] = [];

  const pushEntry = (entry: HospitalEntry) => {
    if (excludeHospitalUid && entry.source === "REGISTERED" && entry.hospitalUid === excludeHospitalUid) {
      return;
    }
    const key = `${(entry.name || "").trim().toLowerCase()}|${(entry.city || "").trim().toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);

    const hasCoords = lat !== 0 && lon !== 0 && entry.latitude !== 0 && entry.longitude !== 0;
    const dist = hasCoords ? haversineKm(lat, lon, entry.latitude, entry.longitude) : Infinity;

    const entryCity = (entry.city || "").toLowerCase();
    const cityMatches =
      Boolean(cityLower) &&
      (entryCity.includes(cityLower) ||
        cityLower.includes(entryCity) ||
        (entry.address || "").toLowerCase().includes(cityLower));

    if (q) {
      const hay = `${entry.name} ${entry.city} ${entry.state} ${entry.address}`.toLowerCase();
      if (!hay.includes(q)) return;
    } else if (!includeAllIndia && (hasCoords || cityLower)) {
      const closeEnough = Number.isFinite(dist) && dist <= maxDistanceKm;
      if (!cityMatches && !closeEnough) return;
    }

    all.push({ ...entry, distanceKm: dist });
  };

  registered.forEach(pushEntry);
  INDIA_HOSPITALS.forEach(pushEntry);
  liveOsm.forEach(pushEntry);

  // Fallback only if local city had zero entries and user isn't searching
  if (all.length === 0 && !q && !includeAllIndia) {
    INDIA_HOSPITALS.slice(0, 12).forEach((entry) => {
      const hasCoords = lat !== 0 && lon !== 0 && entry.latitude !== 0 && entry.longitude !== 0;
      const dist = hasCoords ? haversineKm(lat, lon, entry.latitude, entry.longitude) : Infinity;
      all.push({ ...entry, distanceKm: dist });
    });
  }

  return all.sort((a, b) => {
    const aNear = Number.isFinite(a.distanceKm) && a.distanceKm <= 60;
    const bNear = Number.isFinite(b.distanceKm) && b.distanceKm <= 60;
    const aReg = a.source === "REGISTERED" && a.verified ? 0 : 1;
    const bReg = b.source === "REGISTERED" && b.verified ? 0 : 1;
    // Verified registered hospitals bubble up ONLY when BOTH are within the local ~60 km radius.
    // A verified hospital 1,000+ km away must NEVER jump above a local 0–20 km hospital.
    if (aNear && bNear && aReg !== bReg) return aReg - bReg;
    if (Number.isFinite(a.distanceKm) && Number.isFinite(b.distanceKm)) {
      if (Math.abs(a.distanceKm - b.distanceKm) > 0.05) return a.distanceKm - b.distanceKm;
    } else if (Number.isFinite(a.distanceKm)) {
      return -1;
    } else if (Number.isFinite(b.distanceKm)) {
      return 1;
    }
    if (aReg !== bReg) return aReg - bReg;
    return (a.name || "").localeCompare(b.name || "");
  });
}

/**
 * Fetches live nearby hospitals around (lat, lon) using the free keyless
 * OpenStreetMap Overpass API. Gracefully returns [] if network/rate-limited.
 */
export async function fetchLiveOsmHospitals(lat: number, lon: number, cityLabel: string): Promise<HospitalEntry[]> {
  if (!lat || !lon) return [];
  const radiusMeters = 15000;
  const overpassQuery = `[out:json][timeout:12];(node["amenity"="hospital"](around:${radiusMeters},${lat},${lon});way["amenity"="hospital"](around:${radiusMeters},${lat},${lon});node["healthcare"="blood_donation"](around:${radiusMeters},${lat},${lon}););out center 35;`;
  const url = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(overpassQuery)}`;

  try {
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      elements?: {
        id: number;
        lat?: number;
        lon?: number;
        center?: { lat: number; lon: number };
        tags?: Record<string, string>;
      }[];
    };
    const out: HospitalEntry[] = [];
    for (const el of data.elements || []) {
      const tags = el.tags || {};
      const name = (tags.name || tags["name:en"] || "").trim();
      if (!name) continue;
      const eLat = el.lat ?? el.center?.lat ?? 0;
      const eLon = el.lon ?? el.center?.lon ?? 0;
      if (!eLat || !eLon) continue;
      const isBloodBank = tags.healthcare === "blood_donation" || name.toLowerCase().includes("blood");
      out.push({
        id: `osm-${el.id}`,
        name,
        city: tags["addr:city"] || cityLabel || "Nearby",
        state: tags["addr:state"] || "India",
        address: [tags["addr:suburb"], tags["addr:street"], tags["addr:city"]].filter(Boolean).join(", ") || "OpenStreetMap location",
        latitude: eLat,
        longitude: eLon,
        type: isBloodBank ? "BLOOD_BANK" : "PRIVATE",
        hasBloodBank: isBloodBank || tags.emergency === "yes",
        source: "OSM",
      });
    }
    return out;
  } catch {
    return [];
  }
}
