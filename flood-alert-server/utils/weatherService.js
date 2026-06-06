// utils/weatherService.js
// OpenWeatherMap API Integration

const axios = require('axios');
require('dotenv').config();

const OWM_BASE_URL = 'https://api.openweathermap.org/data/2.5';
const API_KEY = process.env.OPENWEATHER_API_KEY;

/**
 * Fetch current weather for a city
 */
async function fetchCurrentWeather(city, country = 'IN') {
  try {
    if (!API_KEY || API_KEY.startsWith('your_')) {
      // Return mock data if API key not set
      return getMockWeatherData(city);
    }

    const response = await axios.get(`${OWM_BASE_URL}/weather`, {
      params: {
        q: `${city},${country}`,
        appid: API_KEY,
        units: 'metric',
      },
      timeout: 10000,
    });

    const data = response.data;
    return {
      success: true,
      city: data.name,
      country: data.sys.country,
      rainfall_mm: data.rain ? (data.rain['1h'] || data.rain['3h'] / 3 || 0) : 0,
      temperature: data.main.temp,
      humidity: data.main.humidity,
      wind_speed: data.wind.speed,
      description: data.weather[0].description,
      icon: data.weather[0].icon,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    console.error('Weather API error:', error.message);
    return { success: false, error: error.message, ...getMockWeatherData(city) };
  }
}

/**
 * Fetch weather by coordinates (latitude, longitude)
 */
async function fetchWeatherByCoords(lat, lon) {
  try {
    if (!API_KEY || API_KEY.startsWith('your_')) {
      return getMockWeatherData('Location');
    }

    const response = await axios.get(`${OWM_BASE_URL}/weather`, {
      params: { lat, lon, appid: API_KEY, units: 'metric' },
      timeout: 10000,
    });

    const data = response.data;
    return {
      success: true,
      city: data.name,
      rainfall_mm: data.rain ? (data.rain['1h'] || 0) : 0,
      temperature: data.main.temp,
      humidity: data.main.humidity,
      wind_speed: data.wind.speed,
      description: data.weather[0].description,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

/**
 * Fetch 5-day / 3-hour forecast
 */
async function fetchForecast(city, country = 'IN') {
  try {
    if (!API_KEY || API_KEY.startsWith('your_')) {
      return { success: false, error: 'API key not configured' };
    }

    const response = await axios.get(`${OWM_BASE_URL}/forecast`, {
      params: { q: `${city},${country}`, appid: API_KEY, units: 'metric', cnt: 18 },
      timeout: 10000,
    });

    const forecasts = response.data.list.map(item => ({
      time: item.dt_txt,
      rainfall_mm: item.rain ? (item.rain['3h'] / 3 || 0) : 0,
      temperature: item.main.temp,
      humidity: item.main.humidity,
      description: item.weather[0].description,
    }));

    return { success: true, forecasts };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

/**
 * Mock weather data for development/testing
 */
function getMockWeatherData(city) {
  return {
    success: true,
    mock: true,
    city: city || 'Chennai',
    country: 'IN',
    rainfall_mm: parseFloat((Math.random() * 30).toFixed(1)),
    temperature: parseFloat((28 + Math.random() * 6).toFixed(1)),
    humidity: parseFloat((70 + Math.random() * 25).toFixed(1)),
    wind_speed: parseFloat((Math.random() * 15).toFixed(1)),
    description: 'moderate rain',
    icon: '10d',
    timestamp: new Date().toISOString(),
  };
}

module.exports = {
  fetchCurrentWeather,
  fetchWeatherByCoords,
  fetchForecast,
  getMockWeatherData,
};
