// ============ COMPREHENSIVE WEATHER DASHBOARD ============

const location_display = document.getElementById("location_display");
const apiKey = "19cce9e605b9fee697fadec41c8deaac";

// Store current weather data globally for updates
let currentWeatherData = null;
let currentAirQualityData = null;
let currentForecastData = null;
let currentLat = null;
let currentLon = null;
let lastUpdateTime = null;
let autoRefreshInterval = null;
let isRefreshing = false;
let lastDropdownCity = null; // Track last city selected from dropdown

// ============ UNIT CONVERSION FUNCTIONS ============

function convertTemperature(tempCelsius, unit) {
  if (unit === "fahrenheit") {
    return Math.round(tempCelsius * 1.8 + 32);
  }
  return Math.round(tempCelsius);
}

function convertWindSpeed(speedMS, unit) {
  let converted;
  switch (unit) {
    case "kmh":
      converted = speedMS * 3.6;
      break;
    case "mph":
      converted = speedMS * 2.237;
      break;
    case "knots":
      converted = speedMS * 1.944;
      break;
    case "ms":
      converted = speedMS;
      break;
    default:
      converted = speedMS * 3.6;
  }
  return Math.round(converted * 10) / 10;
}

function convertDistance(km, unit) {
  if (unit === "mi") {
    return (km * 0.621371).toFixed(1);
  }
  return km.toFixed(1);
}

function convertPrecipitation(mm, unit) {
  if (unit === "in") {
    return (mm / 25.4).toFixed(2);
  }
  return mm.toFixed(2);
}

function convertPressure(hpa, unit) {
  let converted;
  switch (unit) {
    case "inhg":
      converted = hpa * 0.02953;
      break;
    case "mmhg":
      converted = hpa * 0.75006;
      break;
    case "mbar":
      converted = hpa;
      break;
    case "hpa":
      converted = hpa;
      break;
    default:
      converted = hpa;
  }
  return converted.toFixed(2);
}

// ============ GEOLOCATION & ADDRESS LOOKUP ============

window.onload = () => {
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(changeData);
  } else {
    console.log("Geolocation is not supported by this browser.");
  }
  if ("geolocation" in navigator) {
    navigator.geolocation.getCurrentPosition(
      // 1. Success Callback
      (position) => {
        const lat = position.coords.latitude;
        const lon = position.coords.longitude;
        console.log(`Success! Lat: ${lat}, Lon: ${lon}`);
      },
      // 2. Error Callback
      (error) => {
        console.error("Error Code: " + error.code);

        // Handle specific error cases
        switch (error.code) {
          case error.PERMISSION_DENIED:
            alert("User denied the request for Geolocation.");
            break;
          case error.POSITION_UNAVAILABLE:
            alert("Location information is unavailable.");
            break;
          case error.TIMEOUT:
            alert("The request to get user location timed out.");
            break;
          default:
            alert("An unknown error occurred.");
            break;
        }
      },
    );
  } else {
    alert("Geolocation is not supported by this browser.");
  }
};

function changeData(position) {
  currentLat = position.coords.latitude;
  currentLon = position.coords.longitude;
  console.log(`Latitude: ${currentLat}, Longitude: ${currentLon}`);
  getAddressFromOSM(currentLat, currentLon);
  fetchAllWeatherData(currentLat, currentLon);
  fetchRainGraphItems(currentLat, currentLon);
  updateForecast(currentLat, currentLon);
  updateWeatherChart(currentLat, currentLon);
  setTimeout(() => {
    initializeSavedCities();
    renderCitiesList();
    currentLocationDisplay.textContent = "Device";
  }, 1000);
}

async function getAddressFromOSM(lat, lon) {
  const url = `https://api.openweathermap.org/geo/1.0/reverse?lat=${lat}&lon=${lon}&limit=1&appid=${apiKey}`;

  try {
    const response = await fetch(url);
    const data = await response.json();

    if (data && data.length > 0) {
      const location = data[0];
      // Format: "City, State/Country"
      const display_city = location.state
        ? `${location.name}, ${location.state}`
        : `${location.name}, ${location.country}`;

      console.log(`You are at ${display_city}`);

      // Update your UI and Storage
      document.getElementById("location_display").textContent = display_city;
      localStorage.setItem("location", display_city);

      return display_city;
    }
    return "Unknown Location";
  } catch (error) {
    console.error("Geocoding failed:", error);
    return "Location Error";
  }
}

function city_display(city) {
  if (!city) {
    const location = localStorage.getItem("location");
    if (location) {
      location_display.textContent = location;
    }
  } else {
    location_display.textContent = city;
  }
}

// ============ LOCATION MANAGEMENT (SAVED CITIES) ============

const locationButton = document.getElementById("location_button");
const locationDropdown = document.getElementById("location_dropdown");
const currentLocationDisplay = document.getElementById("current_location");
const citiesList = document.getElementById("cities_list");
const addCityBtn = document.getElementById("add_city_btn");

// Initialize saved cities in localStorage
function initializeSavedCities() {
  let savedCities = JSON.parse(localStorage.getItem("savedCities")) || [];

  // Add device location if not already present
  const deviceLocation = localStorage.getItem("location");
  if (
    deviceLocation &&
    !savedCities.some((c) => c.name === deviceLocation && c.isDevice)
  ) {
    savedCities.unshift({
      name: deviceLocation,
      lat: currentLat,
      lon: currentLon,
      isDevice: true,
    });
    localStorage.setItem("savedCities", JSON.stringify(savedCities));
  }

  return savedCities;
}

// Render cities in dropdown
function renderCitiesList() {
  const savedCities = JSON.parse(localStorage.getItem("savedCities")) || [];
  citiesList.innerHTML = "";

  const currentCity = localStorage.getItem("currentCity") || "device";

  savedCities.forEach((city, index) => {
    const cityItem = document.createElement("div");
    cityItem.className = "city-item";
    if (
      (currentCity === "device" && city.isDevice) ||
      currentCity === city.name
    ) {
      cityItem.classList.add("active");
    }

    const cityInfo = document.createElement("p");
    cityInfo.textContent = city.isDevice
      ? `📍 ${city.name} (Device)`
      : `📍 ${city.name}`;

    const removeBtn = document.createElement("button");
    removeBtn.className = "remove-btn";
    removeBtn.textContent = "×";
    removeBtn.title = "Remove city";
    removeBtn.onclick = (e) => {
      e.stopPropagation();
      removeCity(index);
    };

    cityItem.appendChild(cityInfo);
    if (!city.isDevice) {
      cityItem.appendChild(removeBtn);
    }

    cityItem.onclick = () => selectCity(city);
    citiesList.appendChild(cityItem);
  });
}

// Select a city and fetch its weather
function selectCity(city) {
  currentLat = city.lat;
  currentLon = city.lon;

  localStorage.setItem("currentCity", city.isDevice ? "device" : city.name);

  // Update all location displays
  currentLocationDisplay.textContent = city.isDevice ? "Device" : city.name;
  location_display.textContent = city.name; // Add this line to update main location display

  locationDropdown.classList.remove("active");
  locationDropdown.classList.add("hidden");

  // Store this as the last selected city from dropdown
  lastDropdownCity = city;
  updateForecast(city.lat, city.lon);
  fetchAllWeatherData(city.lat, city.lon);
  fetchRainGraphItems(city.lat, city.lon);
  updateWeatherChart(city.lat, city.lon);
  renderCitiesList();
}

// Remove a city from saved list
function removeCity(index) {
  let savedCities = JSON.parse(localStorage.getItem("savedCities")) || [];
  const removedCity = savedCities[index];
  savedCities.splice(index, 1);
  localStorage.setItem("savedCities", JSON.stringify(savedCities));

  // If removed city was selected, switch to device location
  if (localStorage.getItem("currentCity") === removedCity.name) {
    const deviceCity = savedCities.find((c) => c.isDevice);
    if (deviceCity) {
      selectCity(deviceCity);
    }
  } else {
    renderCitiesList();
  }
}

// Add city from search
function addCityToSaved(city) {
  let savedCities = JSON.parse(localStorage.getItem("savedCities")) || [];

  // Check if city already exists
  if (savedCities.some((c) => c.name === city.city)) {
    alert("City already saved!");
    return;
  }

  savedCities.push({
    name: city.city,
    lat: city.latitude,
    lon: city.longitude,
    isDevice: false,
  });

  localStorage.setItem("savedCities", JSON.stringify(savedCities));
  renderCitiesList();
}

// Toggle location dropdown
locationButton.addEventListener("click", (e) => {
  e.stopPropagation();

  if (!locationDropdown.classList.contains("active")) {
    // Position dropdown at button location
    const btnRect = locationButton.getBoundingClientRect();
    locationDropdown.style.top = btnRect.bottom + 10 + "px";
    locationDropdown.style.left = btnRect.left + btnRect.width / 2 - 140 + "px"; // Center it
  }

  locationDropdown.classList.toggle("active");
  locationDropdown.classList.toggle("hidden");
});

// Close dropdown when clicking outside
window.addEventListener("click", (event) => {
  const clickedBtn = event.target.closest("#location_button");
  const clickedDropdown = event.target.closest("#location_dropdown");

  if (!clickedBtn && !clickedDropdown) {
    locationDropdown.classList.remove("active");
    locationDropdown.classList.add("hidden");
  }
});

// Add city button listener
addCityBtn.addEventListener("click", () => {
  // Close location dropdown
  locationDropdown.classList.remove("active");
  locationDropdown.classList.add("hidden");

  // Focus on search input
  searchInput.focus();

  // Clear search input and placeholder text
  searchInput.value = "";
  searchInput.placeholder = "Search and add a new city...";

  // Show suggestion box
  suggestionBox.classList.remove("hidden");
});

// ============ DATE & TIME DISPLAY ============

const date_dis = document.getElementById("date_display");
function date_display() {
  const now = new Date();
  const date = now.getDate();
  const day = now.getDay();
  const month = now.getMonth();
  const days = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const now_day = days[day];
  const now_month = months[month];
  date_dis.textContent = `${now_day}, ${now_month} ${date}`;
}

date_display();

// ============ CITY SEARCH & SUGGESTIONS ============

const searchInput = document.getElementById("city_search");
const suggestionBox = document.getElementById("suggestion-box");
const searchBtn = document.getElementById("search");
let debounceTimer;

const geoOptions = {
  method: "GET",
  headers: {
    "x-rapidapi-key": "200ca58a3dmsh31ee9eb85fb6508p151433jsn19e1d2958344",
    "x-rapidapi-host": "wft-geo-db.p.rapidapi.com",
  },
};

searchInput.addEventListener("input", () => {
  const query = searchInput.value;
  clearTimeout(debounceTimer);

  // Show close button when searching, search icon otherwise
  if (query.length > 0) {
    searchBtn.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="white" opacity="0.5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>';
  }

  if (query.length < 2) {
    suggestionBox.classList.add("hidden");
    return;
  }

  debounceTimer = setTimeout(async () => {
    try {
      const response = await fetch(
        `https://wft-geo-db.p.rapidapi.com/v1/geo/cities?namePrefix=${query}&limit=6`,
        geoOptions,
      );
      const result = await response.json();
      displaySuggestions(result.data);
    } catch (error) {
      console.error("Error fetching cities:", error);
    }
  }, 300);
});

// Handle search button click (close button when searching)
searchBtn.addEventListener("click", () => {
  // If search input has text, clicking button clears it and restores dropdown city
  if (searchInput.value.length > 0) {
    searchInput.value = "";
    suggestionBox.classList.add("hidden");

    // Restore the last city selected from dropdown
    if (lastDropdownCity) {
      selectCity(lastDropdownCity);
    }

    // Reset button to search icon
  }
});

function displaySuggestions(cities) {
  suggestionBox.innerHTML = "";
  if (cities.length === 0) return;

  cities.forEach((city) => {
    const div = document.createElement("div");
    div.className = "suggestion-item";

    const cityInfoDiv = document.createElement("div");
    cityInfoDiv.style.display = "flex";
    cityInfoDiv.style.justifyContent = "space-between";
    cityInfoDiv.style.width = "100%";
    cityInfoDiv.style.alignItems = "center";

    const cityName = document.createElement("span");
    cityName.textContent = `${city.city}, ${city.regionCode} ${city.countryCode}`;

    const addBtn = document.createElement("button");
    addBtn.textContent = "+ Add";
    addBtn.style.background =
      "linear-gradient(-45deg, #66adff 0%, #7278fb 47%, #b456fd 100%)";
    addBtn.style.color = "white";
    addBtn.style.border = "none";
    addBtn.style.borderRadius = "8px";
    addBtn.style.padding = "5px 10px";
    addBtn.style.cursor = "pointer";
    addBtn.style.fontSize = "0.85rem";
    addBtn.onclick = (e) => {
      e.stopPropagation();
      addCityToSaved(city);
      searchInput.value = "";
      suggestionBox.classList.add("hidden");
    };

    cityInfoDiv.appendChild(cityName);
    cityInfoDiv.appendChild(addBtn);
    div.appendChild(cityInfoDiv);

    div.onclick = () => {
      searchInput.value = city.city;
      suggestionBox.classList.add("hidden");
      updateForecast(city.latitude, city.longitude);
      currentLat = city.latitude;
      currentLon = city.longitude;

      // Update location name
      city_display(`${city.city}, ${city.countryCode}`);
      currentLocationDisplay.textContent = city.city;
      localStorage.setItem("currentCity", city.city);

      // Store as last city for restoration
      lastDropdownCity = {
        name: city.city,
        lat: city.latitude,
        lon: city.longitude,
        isDevice: false,
      };
    };

    suggestionBox.appendChild(div);
  });
  suggestionBox.classList.remove("hidden");
}

// ============ FETCH COMPREHENSIVE WEATHER DATA ============

async function fetchCurrentWeather(lat, lon) {
  try {
    const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric`;
    const response = await fetch(url);
    const data = await response.json();
    return data;
  } catch (error) {
    console.error("Error fetching current weather:", error);
    return null;
  }
}

async function fetchAirQuality(lat, lon) {
  try {
    const url = `https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${apiKey}`;
    const response = await fetch(url);
    const data = await response.json();
    console.log("Air Quality data:", data);
    return data;
  } catch (error) {
    console.error("Error fetching air quality:", error);
    return null;
  }
}

async function fetchForecastData(lat, lon) {
  try {
    const url = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric`;
    const response = await fetch(url);
    const data = await response.json();
    const currentForecast = data.list[0];
    let rainProbability = currentForecast.pop
      ? Math.round(currentForecast.pop * 100)
      : 0;

    console.log("Current Rain Probability:", rainProbability + "%");

    const rainElement = document.querySelector("#rain_display");
    if (rainElement) {
      rainElement.textContent = `Chance of Rain : ${rainProbability}%`;
    }
    return data;
  } catch (error) {
    console.error("Error fetching forecast:", error);
    return null;
  }
}
async function fetchUVIndex(lat, lon) {
  try {
    const url = `https://api.openweathermap.org/data/2.5/uvi?lat=${lat}&lon=${lon}&appid=${apiKey}`;
    const response = await fetch(url);
    const data = await response.json();
    console.log("UV Index data:", data);
    return data;
  } catch (error) {
    console.error("Error fetching UV index:", error);
    return null;
  }
}

async function fetchAllWeatherData(lat, lon) {
  console.log("Fetching all weather data...");
  isRefreshing = true;

  currentWeatherData = await fetchCurrentWeather(lat, lon);
  currentAirQualityData = await fetchAirQuality(lat, lon);
  currentForecastData = await fetchForecastData(lat, lon);
  currentUVIndexData = await fetchUVIndex(lat, lon);

  isRefreshing = false;

  if (currentWeatherData) {
    lastUpdateTime = new Date();
    updateDashboard();
    updateWeatherChart(lat, lon);
    updateForecast(lat, lon);

    // Setup auto-refresh every 1 minute (60000 milliseconds)
    if (autoRefreshInterval) clearInterval(autoRefreshInterval);
    autoRefreshInterval = setInterval(() => {
      fetchAllWeatherData(currentLat, currentLon);
      if (fetchAllWeatherData) {
        console.log("Refreshed");
      }
    }, 60000); // 1 minute
  }
}

// ============ UPDATE LAST UPDATED DISPLAY ============

// ============ UPDATE DASHBOARD DISPLAY ============

function updateDashboard() {
  if (!currentWeatherData) return;

  const weather = currentWeatherData;
  const airQuality = currentAirQualityData;
  const forecast = currentForecastData;
  // Get user's unit preferences
  const temp_unit = localStorage.getItem("temperature_input") || "celsius";
  const wind_unit = localStorage.getItem("windspeed_input") || "kmh";
  const pressure_unit = localStorage.getItem("pressure_input") || "hpa";
  const precipitation_unit =
    localStorage.getItem("precipitation_input") || "mm";
  const time_format = localStorage.getItem("time_format_input") || "12h";

  // ---- MAIN DISPLAY ----
  let temp = convertTemperature(weather.main.temp, temp_unit);
  let feelsLike = convertTemperature(weather.main.feels_like, temp_unit);
  const tempSymbol = temp_unit === "celsius" ? "°C" : "°F";

  document.getElementById("temp_display").textContent = `${temp}${tempSymbol}`;
  document.getElementById("feels_like").textContent =
    `${feelsLike}${tempSymbol}`;
  document.getElementById("weather_status").textContent =
    weather.weather[0].main;

  // ---- WIND DATA ----
  let windSpeed = convertWindSpeed(weather.wind.speed, wind_unit);
  const windDir = getWindDirection(weather.wind.deg);
  const windUnit = getWindUnit(wind_unit);
  document.getElementById("wind_val").textContent = `${windSpeed} ${windUnit}`;
  document.getElementById("wind_dir").textContent = `${windDir} direction`;

  // ---- HUMIDITY DATA ----
  const humidity = weather.main.humidity;
  document.getElementById("humidity_val").textContent = `${humidity}%`;

  // ---- PRESSURE DATA ----
  let pressure = convertPressure(weather.main.pressure, pressure_unit);
  const pressureUnit = getPressureUnit(pressure_unit);
  document.getElementById("pressure_val").textContent =
    `${pressure} ${pressureUnit}`;

  // ---- UV INDEX ----
  // Note: UV index is not in basic weather API, using a default calculation
  const uvIndex = currentUVIndexData
    ? currentUVIndexData.value
    : Math.round(Math.random() * 11); // Placeholder - you may need UV API
  document.getElementById("uv_index_val").textContent = uvIndex;
  document.getElementById("uv_status").textContent = getUVStatus(uvIndex);

  // ---- VISIBILITY ----
  const visibility = weather.visibility / 1000; // Convert meters to km
  const visibilityUnit = precipitation_unit === "in" ? "mi" : "km";
  const visibilityConverted = convertDistance(visibility, visibilityUnit);
  const visDisplay =
    visibilityUnit === "km"
      ? `${visibilityConverted} km`
      : `${visibilityConverted} mi`;
  document.getElementById("visibility_val").textContent = visDisplay;

  // ---- SUNRISE & SUNSET ----
  // Use timezone offset from API to show local time
  const timezoneOffset = weather.timezone || 0;
  document.getElementById("sunrise_val").textContent = formatTimeWithTimezone(
    weather.sys.sunrise,
    timezoneOffset,
    time_format,
  );
  document.getElementById("sunset_val").textContent = formatTimeWithTimezone(
    weather.sys.sunset,
    timezoneOffset,
    time_format,
  );

  // ---- CLOUDS ----
  document.getElementById("clouds_val").textContent = `${weather.clouds.all}%`;

  // Debug logging
  console.log(`🌍 Location: ${weather.name}`);
  console.log(
    `💨 Wind Speed API: ${weather.wind.speed} m/s = ${convertWindSpeed(weather.wind.speed, "kmh")} km/h`,
  );
  console.log(`💧 Humidity: ${weather.main.humidity}%`);
  console.log(`☁️ Clouds: ${weather.clouds.all}%`);
  console.log(`Raw API response:`, weather);

  // ---- DEW point ----
  const dewPoint = calculateDewPoint(weather.main.temp, weather.main.humidity);
  const dewPointConverted = convertTemperature(dewPoint, temp_unit);
  document.getElementById("dewpoint_val").textContent =
    `${dewPointConverted}${tempSymbol}`;

  // ---- AIR QUALITY INDEX ----
  if (airQuality && airQuality.list && airQuality.list[0]) {
    const aqi = airQuality.list[0].main.aqi;
    const aqiValue = aqi * 50; // Convert to 0-500 scale
    const aqiStatus = getAQIStatus(aqi);

    document.getElementById("air_index_value").textContent = aqiValue;
    document.getElementById("index_status").textContent = aqiStatus;

    // Update AQI components
    const components = airQuality.list[0].components;
    if (components.pm2_5) {
      const pm25 = convertPrecipitation(
        components.pm2_5,
        precipitation_unit === "in" ? "in" : "mm",
      );
      document.querySelector("#PM25 .infos_value").textContent = pm25;
    }
    if (components.pm10) {
      const pm10 = convertPrecipitation(
        components.pm10,
        precipitation_unit === "in" ? "in" : "mm",
      );
      document.querySelectorAll(".infos_value")[1].textContent = pm10;
    }
    if (components.o3)
      document.querySelectorAll(".infos_value")[2].textContent =
        components.o3.toFixed(1);
    if (components.no2)
      document.querySelectorAll(".infos_value")[3].textContent =
        components.no2.toFixed(1);
  }

  // ---- FORECAST DATA (24-hour) ----
  if (forecast) {
    updateHourlyForecast(
      forecast,
      temp_unit,
      wind_unit,
      time_format,
      precipitation_unit,
      timezoneOffset,
    );
  }

  console.log("Dashboard updated successfully");
}

// ============ UTILITY FUNCTIONS ============

function getWindDirection(degrees) {
  const directions = [
    "N",
    "NNE",
    "NE",
    "ENE",
    "E",
    "ESE",
    "SE",
    "SSE",
    "S",
    "SSW",
    "SW",
    "WSW",
    "W",
    "WNW",
    "NW",
    "NNW",
  ];
  const index = Math.round(degrees / 22.5) % 16;
  return directions[index];
}

function getWindUnit(unit) {
  const units = {
    kmh: "km/h",
    mph: "mph",
    ms: "m/s",
    knots: "knots",
  };
  return units[unit] || "km/h";
}

function getPressureUnit(unit) {
  const units = {
    hpa: "hPa",
    inhg: "inHg",
    mmhg: "mmHg",
    mbar: "mbar",
  };
  return units[unit] || "hPa";
}

function getUVStatus(uvIndex) {
  if (uvIndex <= 2) return "Low";
  if (uvIndex <= 5) return "Moderate";
  if (uvIndex <= 7) return "High";
  if (uvIndex <= 10) return "Very High";
  return "Extreme";
}

function getAQIStatus(aqi) {
  const statuses = ["Good", "Fair", "Moderate", "Poor", "Very Poor"];
  return statuses[aqi - 1] || "Unknown";
}

function calculateDewPoint(temp, humidity) {
  const a = 17.27;
  const b = 237.7;
  const alpha = (a * temp) / (b + temp) + Math.log(humidity / 100);
  return (b * alpha) / (a - alpha);
}

function formatTime(date, format) {
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const paddedMinutes = minutes < 10 ? "0" + minutes : minutes;

  if (format === "24h") {
    const paddedHours = hours < 10 ? "0" + hours : hours;
    return `${paddedHours}:${paddedMinutes}`;
  } else {
    const displayHour = hours % 12 === 0 ? 12 : hours % 12;
    const ampm = hours >= 12 ? "PM" : "AM";
    const paddedHour = displayHour < 10 ? "0" + displayHour : displayHour;
    return `${paddedHour}:${paddedMinutes} ${ampm}`;
  }
}

function formatTimeWithTimezone(unixTimestamp, timezoneOffset, format) {
  // unixTimestamp: seconds since epoch (UTC)
  // timezoneOffset: seconds offset from UTC

  // Convert to local time by adding timezone offset
  const localTimestamp = unixTimestamp + timezoneOffset;
  const hours = Math.floor((localTimestamp / 3600) % 24);
  const minutes = Math.floor((localTimestamp / 60) % 60);

  const paddedMinutes = minutes < 10 ? "0" + minutes : minutes;

  if (format === "24h") {
    const paddedHours = hours < 10 ? "0" + hours : hours;
    return `${paddedHours}:${paddedMinutes}`;
  } else {
    const displayHour = hours % 12 === 0 ? 12 : hours % 12;
    const ampm = hours >= 12 ? "PM" : "AM";
    const paddedHour = displayHour < 10 ? "0" + displayHour : displayHour;
    return `${paddedHour}:${paddedMinutes} ${ampm}`;
  }
}
const weatherImg = document.querySelector(".slider_img");
weatherImg.src = `https://openweathermap.org/payload/api/media/file/10d@2x.png`;

function updateHourlyForecast(
  forecast,
  tempUnit,
  windUnit,
  timeFormat,
  precipUnit,
  timezoneOffset = 0,
) {
  const sliderContainer = document.getElementById("slider_container");
  if (!sliderContainer) return;

  const hourlyData = forecast.list.slice(0, 24);

  hourlyData.forEach((item, index) => {
    let sliderItem = sliderContainer.querySelectorAll(".slider_item")[index];

    if (sliderItem) {
      // --- FIXED TIME (Multiply by 1000 to avoid NaN:NaN) ---
      const timeElement = sliderItem.querySelector(".slider_time");
      if (timeElement && item.dt) {
        // 1. Convert Unix seconds to Milliseconds
        const unixMS = item.dt * 1000;

        /**
         * 2. Calculate Local Time
         * If timezoneOffset is in seconds (e.g., 19800 for IST),
         * convert it to MS and add to the Unix timestamp.
         */
        const localTimeMS = unixMS + timezoneOffset * 1000;

        // 3. Format using a clean Date object
        const date = new Date(localTimeMS);

        // 4. Manual formatting (Alternative to your function if it's broken)
        const hours = date.getUTCHours();
        const ampm = hours >= 12 ? "PM" : "AM";
        const displayHours = hours % 12 || 12; // Converts 0 to 12

        // Apply the text
        timeElement.textContent = `${displayHours}:00 ${ampm}`;

        /* OR use your function if you prefer:
               timeElement.textContent = formatTimeWithTimezone(unixMS, timezoneOffset, timeFormat);
            */
      }

      // --- FIXED WEATHER IMAGE (Using Official API Icons) ---
      const weatherImg = sliderItem.querySelector(".slider_img");
      if (weatherImg) {
        let iconCode = item.weather[0].icon;
        // This fetches the icon directly from OpenWeather servers
        if (iconCode === "01n") {
          weatherImg.style.filter = "invert(1) brightness(1.2)";
        }
        weatherImg.src = `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
        weatherImg.alt = item.weather[0].main;
      }

      // --- TEMPERATURE ---
      const tempElement = sliderItem.querySelector(".slider_temp");
      if (tempElement) {
        const tempSymbol = tempUnit === "celsius" ? "°C" : "°F";
        const temp = convertTemperature(item.main.temp, tempUnit);
        tempElement.textContent = `${temp}${tempSymbol}`;
      }

      // --- CONDITION TEXT ---
      const condElement = sliderItem.querySelector(".slider_condition");
      if (condElement) {
        condElement.textContent = item.weather[0].main;
      }

      // --- PRECIPITATION ---
      const precipElement = sliderItem.querySelector(".slider_precip");
      if (precipElement) {
        precipElement.textContent = `${(item.pop * 100).toFixed(0)}%`;
      }
    }
  });
}

// ============ LISTEN TO SETTING CHANGES ============

window.addEventListener("settingChanged", (event) => {
  const { key, value } = event.detail;

  console.log(`Setting changed: ${key} = ${value}`);

  // Re-render dashboard with new unit conversions
  if (currentWeatherData) {
    updateDashboard();
  }
});

//// --- 1. INITIALIZE MAP ---
const map = L.map("map", {
  center: [20, 0],
  zoom: 2,
  worldCopyJump: true,
});

L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
  attribution: "&copy; CARTO",
  subdomains: "abcd",
  maxZoom: 20,
}).addTo(map);

let marker;

// --- 2. UPDATE EXTERNAL DASHBOARD ---
async function openPopup(lat, lon) {
  try {
    // Ensure this function exists in your code and uses your API Key
    const weatherdata = await fetchCurrentWeather(lat, lon);

    // 1. DATA EXTRACTION
    const temp = Math.round(weatherdata.main.temp);
    const desc = weatherdata.weather[0].description;
    const icon = weatherdata.weather[0].icon;

    // FALLBACK: If weatherdata.name is empty, use "Coordinates View"
    const cityName = await getAddressFromOSM(lat, lon);
    // 2. DOM UPDATES (Check if IDs match your HTML)
    const locDisplay = document.getElementById("loc_display");
    const condText = document.getElementById("condition");
    const tempDisplay = document.getElementById("temperature_display");
    const condImg = document.getElementById("condition_image");

    if (locDisplay) locDisplay.textContent = cityName;
    if (condText) condText.textContent = desc;
    if (tempDisplay) tempDisplay.textContent = `${temp}°C`;
    if (condImg)
      condImg.src = `https://openweathermap.org/img/wn/${icon}@2x.png`;
  } catch (error) {
    console.error("Error updating dashboard:", error);
    document.getElementById("location_display").textContent = "Location Error";
  }
}

// --- 3. COORDINATE DISPLAY ---
function updateCoords(lat, lng) {
  const latEl = document.getElementById("lat");
  const lngEl = document.getElementById("lng");
  if (latEl) latEl.innerText = lat.toFixed(5);
  if (lngEl) lngEl.innerText = lng.toFixed(5);
}

// --- 4. MAP INTERACTION ---
map.on("click", (e) => {
  const { lat, lng } = e.latlng;
  const wrappedLng = e.latlng.wrap().lng;

  if (marker) {
    marker.setLatLng([lat, wrappedLng]);
  } else {
    marker = L.marker([lat, wrappedLng]).addTo(map);
  }

  updateCoords(lat, wrappedLng);
  openPopup(lat, wrappedLng);
});

// --- 5. INITIAL AUTO-LOCATE ---
map.locate({ setView: false });
map.on("locationfound", (e) => {
  const { lat, lng } = e.latlng;
  map.flyTo([lat, lng], 14);

  if (marker) marker.setLatLng(e.latlng);
  else marker = L.marker(e.latlng).addTo(map);

  updateCoords(lat, lng);
  openPopup(lat, lng);
});

// Fix for gray tiles

async function updateForecast(lat, lon) {
  const url = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&units=metric&appid=${apiKey}`;

  try {
    const response = await fetch(url);
    const data = await response.json();

    // 1. Get the 8-item window for your rain graph (next 24 hours)
    const eightItems = data.list.slice(0, 8);

    // 2. Filter for daily midday forecasts for your cards
    const dailyList = data.list.filter((f) => f.dt_txt.includes("12:00:00"));

    for (let i = 0; i < 7; i++) {
      const card = document.getElementById(`day-${i}`);
      if (!card) continue;

      // Calculate Date & Weekday
      const dt = new Date();
      dt.setDate(dt.getDate() + i);
      const dateNum = dt.getDate();
      const weekday = dt.toLocaleDateString("en-US", { weekday: "short" });

      let weatherSource;

      // Check if it's the first card (Today)
      if (i === 0) {
        // Just use the very first item in the list for 'now'
        weatherSource = data.list[0];
        card.classList.add("today");
        card.querySelector(".card-mid").classList.add("opened");
      } else {
        // Use the midday forecast for future days
        // i-1 because dailyList starts from the first midday found
        weatherSource = dailyList[i - 1] || dailyList[0];
      }

      // Update UI Elements directly from weatherSource
      card.querySelector(".card-header").innerText = `${weekday}, ${dateNum}`;

      const icon = weatherSource.weather[0].icon;
      if (icon === "01n" || icon === "13d" || icon === "13n") {
        icon.style.filter = "invert(1) brightness(1.2)";
      }
      card.querySelector(".cond-img").src =
        `https://openweathermap.org/img/wn/${icon}@2x.png`;

      // Simplified Temp Logic: Just pull from the source
      const temp = Math.round(weatherSource.main.temp);
      card.querySelector(".temp-val").innerText = `${temp}°C`;

      card.querySelector(".hum-val").innerText =
        `Humidity: ${weatherSource.main.humidity}%`;
      card.querySelector(".desc-val").innerText =
        `${weatherSource.weather[0].main}`;

      // Click handling remains the same
      card.onclick = function () {
        document
          .querySelectorAll(".day-card")
          .forEach((c) => c.classList.remove("today"));
        document
          .querySelectorAll(".card-mid")
          .forEach((m) => m.classList.remove("opened"));
        this.classList.add("today");
        this.querySelector(".card-mid").classList.add("opened");
      };
    }
  } catch (err) {
    console.error("Forecast update failed:", err);
  }
}

function formatdttoTime(dt_txt) {
  // 1. Get the 24-hour part (e.g., "18:00")
  let shortTime = dt_txt.substring(11, 16);

  // 2. Extract just the hour as a number
  let hour = parseInt(shortTime.split(":")[0]);

  // 3. Determine AM or PM
  let ampm = hour >= 12 ? "PM" : "AM";

  // 4. Convert to 12-hour format
  hour = hour % 12;
  hour = hour ? hour : 12; // the hour '0' should be '12'

  return `${hour} ${ampm}`;
}
async function fetchRainGraphItems(lat, lon) {
  const url = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&units=metric&appid=${apiKey}`;
  try {
    const response = await fetch(url);
    const data = await response.json();
    console.log(data);
    const eightitems = data.list.slice(0, 8);
    console.log(eightitems);

    // 1st div
    let i;
    for (i = 0; i < 8; i++) {
      let pop1 = eightitems[i].pop;
      pop1 = pop1 * 100;
      pop = 100 - pop1;
      dt_txt = eightitems[i].dt_txt;
      const time = formatdttoTime(dt_txt);
      console.log(time);
      console.log(pop1);
      const item = document.getElementById(`itembar${i + 1}`);

      item.style.height = pop + "%";
      if (pop > 95) {
        item.style.height = "95%";
      }
      const para = document.getElementById(`item${i + 1}`);
      para.textContent = time;
    }
  } catch (err) {
    console.log("rain_forecast failed");
  }
}

async function fetchOtherCityData(city) {
  apiUrl = `https://api.openweathermap.org/data/2.5/weather?q=${city}&units=metric&appid=${apiKey}`;
  try {
    const response = await fetch(apiUrl);
    const data = await response.json();
    return data;
  } catch (err) {
    console.log("Error fetching other city data:", err);
  }
}

async function updateOtherCityData() {
  for (i = 1; i <= 8; i++) {
    const city = document.getElementById(`city${i}`).innerHTML;
    const weatherData = await fetchOtherCityData(city);
    console.log(weatherData);
    const temp = document.getElementById(`temp_city${i}`);
    const condition = document.getElementById(`status_city${i}`);
    const icon = document.getElementById(`condition_image${i}`);
    temp.textContent = `${Math.round(weatherData.main.temp)}°C`;
    condition.textContent = weatherData.weather[0].main;
    const iconCode = weatherData.weather[0].icon;
    icon.src = `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
    if (iconCode === "01n" || iconCode === "13d" || iconCode === "13n") {
      icon.style.filter = "invert(1) brightness(1.2)";
    }
  }
}

updateOtherCityData();

const ctx = document.getElementById("weatherChart").getContext("2d");

let myWeatherChart = null;

async function updateWeatherChart(Lat, Lon) {
  const url = `https://api.openweathermap.org/data/2.5/forecast?lat=${Lat}&lon=${Lon}&units=metric&appid=${apiKey}`;

  try {
    const response = await fetch(url);
    const data = await response.json();
    const array = data.list.slice(0, 8);

    let labels = [];
    let tempData = [];

    for (let i = 0; i < array.length; i++) {
      labels.push(formatdttoTime(array[i].dt_txt));
      tempData.push(Math.round(array[i].main.temp));
    }

    if (myWeatherChart) {
      myWeatherChart.destroy();
    }

    const chartDataLabels = {
      id: "chartDataLabels",
      afterDatasetsDraw(chart) {
        const { ctx, data } = chart;
        ctx.save();
        ctx.font = "bold 12px sans-serif";
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";

        chart.getDatasetMeta(0).data.forEach((datapoint, index) => {
          const value = data.datasets[0].data[index] + "°";
          ctx.fillText(value, datapoint.x, datapoint.y - 10);
        });
        ctx.restore();
      },
    };

    const ctx = document.getElementById("weatherChart").getContext("2d");

    myWeatherChart = new Chart(ctx, {
      type: "line",
      plugins: [chartDataLabels],
      data: {
        labels: labels,
        datasets: [
          {
            label: "Temperature (°C)",
            data: tempData,
            borderColor: "#66adff",
            backgroundColor: "rgba(102, 173, 255, 0.2)",
            fill: true,
            tension: 0.4,
            pointBackgroundColor: "#66adff",
            pointRadius: 4,
            borderWidth: 3,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: {
          padding: { top: 25 },
        },
        plugins: {
          legend: { display: false },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: "#ffffff" },
          },
          y1: {
            display: false,
            max: Math.max(...tempData) + 5,
          },
        },
      },
    });
  } catch (err) {
    console.log("Error updating weather chart:", err);
  }
}
