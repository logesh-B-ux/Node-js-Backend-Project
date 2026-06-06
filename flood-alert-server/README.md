# 🌊 Flood Alert System — Server

**Hyperlocal Urban Flood Forecasting and Alert Web Platform**  
Full backend server with automated email (Nodemailer) and SMS (Twilio) notifications.

---

## 📁 Folder Structure

```
flood-alert-server/
├── server.js                   ← Main entry point
├── package.json
├── .env.example                ← Copy to .env and fill in credentials
│
├── config/
│   └── db.js                   ← MySQL connection pool
│
├── routes/
│   ├── index.js                ← Central router
│   ├── authRoutes.js
│   ├── locationRoutes.js
│   ├── rainfallRoutes.js
│   ├── predictionRoutes.js
│   ├── alertRoutes.js
│   ├── reportRoutes.js
│   └── weatherRoutes.js
│
├── controllers/
│   ├── authController.js       ← Register, Login, Profile
│   ├── locationController.js   ← CRUD for locations
│   ├── rainfallController.js   ← Rainfall data management
│   ├── predictionController.js ← Flood risk prediction
│   ├── alertController.js      ← Alerts + bulk email/SMS
│   └── reportController.js     ← Citizen flood reports + image upload
│
├── middleware/
│   └── auth.js                 ← JWT authentication middleware
│
├── utils/
│   ├── emailService.js         ← Nodemailer email service (bulk + templates)
│   ├── smsService.js           ← Twilio SMS service (bulk + templates)
│   ├── floodPredictor.js       ← Flood risk algorithm
│   ├── weatherService.js       ← OpenWeatherMap integration
│   └── scheduler.js            ← node-cron auto tasks
│
├── database/
│   └── schema.sql              ← MySQL schema + seed data
│
└── uploads/                    ← Citizen report images (auto-created)
```

---

## ⚙️ Setup Instructions

### 1. Install Dependencies
```bash
cd flood-alert-server
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env
# Edit .env with your real credentials
```

### 3. Setup MySQL Database
```bash
mysql -u root -p < database/schema.sql
```

### 4. Start the Server
```bash
# Development (with auto-reload)
npm run dev

# Production
npm start
```

---

## 🔑 Environment Variables (.env)

| Variable | Description |
|---|---|
| `DB_HOST` | MySQL host (default: localhost) |
| `DB_USER` | MySQL username |
| `DB_PASSWORD` | MySQL password |
| `DB_NAME` | Database name |
| `JWT_SECRET` | Secret key for JWT tokens |
| `EMAIL_USER` | Gmail address for sending alerts |
| `EMAIL_PASSWORD` | Gmail App Password (not account password) |
| `TWILIO_ACCOUNT_SID` | Twilio Account SID |
| `TWILIO_AUTH_TOKEN` | Twilio Auth Token |
| `TWILIO_PHONE_NUMBER` | Your Twilio phone number (+E.164 format) |
| `OPENWEATHER_API_KEY` | OpenWeatherMap API key |

### 📧 Gmail Setup (App Password)
1. Go to Google Account → Security
2. Enable 2-Step Verification
3. Go to App Passwords → Generate for "Mail"
4. Use that 16-character password as `EMAIL_PASSWORD`

### 📱 Twilio Setup
1. Sign up at https://www.twilio.com
2. Get a free phone number
3. Copy Account SID, Auth Token, and Phone Number to .env

---

## 📡 API Endpoints

### Auth
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login, returns JWT token |
| GET  | `/api/auth/profile` | Get profile (auth required) |
| PUT  | `/api/auth/profile` | Update notification preferences |
| GET  | `/api/auth/users` | List all users (admin only) |

### Locations
| Method | Endpoint | Description |
|---|---|---|
| GET  | `/api/locations` | Get all locations |
| GET  | `/api/locations/:id` | Get one location |
| POST | `/api/locations` | Add location (admin) |
| PUT  | `/api/locations/:id` | Update location (admin) |
| DELETE | `/api/locations/:id` | Delete location (admin) |

### Rainfall
| Method | Endpoint | Description |
|---|---|---|
| GET  | `/api/rainfall` | Get rainfall data |
| GET  | `/api/rainfall/latest` | Latest per location |
| GET  | `/api/rainfall/chart/:id` | Chart.js ready data |
| POST | `/api/rainfall` | Add manually (admin) |
| POST | `/api/rainfall/fetch-weather` | Fetch from OpenWeatherMap (admin) |

### Flood Prediction
| Method | Endpoint | Description |
|---|---|---|
| GET  | `/api/flood/predict` | Predict all locations (1-6hr) |
| GET  | `/api/flood/predict/:id` | Predict one location |
| GET  | `/api/flood/predictions/recent` | Recent DB predictions |
| GET  | `/api/flood/history/:id` | Historical flood data |
| POST | `/api/flood/history` | Add historical data (admin) |

### Alerts (with Email + SMS)
| Method | Endpoint | Description |
|---|---|---|
| GET  | `/api/alerts` | Get all alerts |
| GET  | `/api/alerts/log` | Notification log (admin) |
| POST | `/api/alerts` | **Create alert → sends email + SMS to ALL** |
| POST | `/api/alerts/send-custom` | Send custom message (admin) |
| POST | `/api/alerts/auto-check` | Check predictions and auto-alert |
| PUT  | `/api/alerts/:id/deactivate` | Deactivate alert |

### Reports
| Method | Endpoint | Description |
|---|---|---|
| GET  | `/api/reports` | All citizen reports |
| POST | `/api/reports` | Submit report (with image upload) |
| PUT  | `/api/reports/:id/verify` | Verify report (admin) |
| DELETE | `/api/reports/:id` | Delete report (admin) |

### Weather
| Method | Endpoint | Description |
|---|---|---|
| GET  | `/api/weather/current?city=Chennai` | Current weather |
| GET  | `/api/weather/forecast?city=Chennai` | 5-day forecast |
| GET  | `/api/weather/coords?lat=13&lon=80` | Weather by coordinates |

---

## 🔔 How Email & SMS Works

### When an alert is created (`POST /api/alerts`):
1. The system fetches **ALL users** with `is_subscribed_email = 1` from DB
2. Sends a **beautiful HTML email** to every subscribed user via Nodemailer
3. Fetches all users with `is_subscribed_sms = 1` and `phone != null`
4. Sends **SMS** to every subscribed phone via Twilio
5. Logs every notification in the `alert_log` table

### Automated (Cron Jobs):
- **Every 5 minutes**: Fetches weather from OpenWeatherMap → stores in DB
- **Every 10 minutes**: Runs flood prediction for all locations → auto-creates alerts and sends notifications for high/medium risk
- **Every 1 hour**: Deactivates alerts older than 12 hours

---

## 🧪 Test the API

### Create an alert and send to everyone:
```bash
curl -X POST http://localhost:5000/api/alerts \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "location_id": 1,
    "alert_message": "⚠️ Flood warning in Adyar. Avoid travel and follow evacuation routes.",
    "alert_level": "high",
    "risk_score": 8,
    "send_email": true,
    "send_sms": true
  }'
```

### Get flood predictions:
```bash
curl http://localhost:5000/api/flood/predict
```

---

## 🏗️ Flood Risk Algorithm

```
Flood Risk Score = Rainfall Factor (0-4)
                 + Historical Flood Factor (0-3)
                 + Low Elevation Factor (0-3)
                 - Drainage Capacity Factor (0-3)
                 × Time Degradation (1.0-1.25)

Score 0-3   → 🟢 LOW RISK
Score 4-6   → 🟡 MEDIUM RISK
Score 7-10  → 🔴 HIGH RISK
```

---

## 📋 Default Admin Login
- Email: `admin@floodalert.com`
- Password: `Admin@123`
- ⚠️ Change this immediately in production!
