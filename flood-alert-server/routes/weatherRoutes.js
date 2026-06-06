// routes/weatherRoutes.js
const router = require('express').Router();
const { fetchCurrentWeather, fetchForecast, fetchWeatherByCoords } = require('../utils/weatherService');

// GET /api/weather/current?city=Chennai&country=IN
router.get('/current', async (req, res) => {
  const { city = process.env.OPENWEATHER_CITY || 'Chennai', country = 'IN' } = req.query;
  const data = await fetchCurrentWeather(city, country);
  res.json(data);
});

// GET /api/weather/forecast?city=Chennai
router.get('/forecast', async (req, res) => {
  const { city = process.env.OPENWEATHER_CITY || 'Chennai', country = 'IN' } = req.query;
  const data = await fetchForecast(city, country);
  res.json(data);
});

// GET /api/weather/coords?lat=13.00&lon=80.22
router.get('/coords', async (req, res) => {
  const { lat, lon } = req.query;
  if (!lat || !lon) return res.status(400).json({ success: false, message: 'lat and lon required' });
  const data = await fetchWeatherByCoords(parseFloat(lat), parseFloat(lon));
  res.json(data);
});

module.exports = router;
