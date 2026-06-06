-- ============================================================
-- FLOOD ALERT SYSTEM - MySQL Database Schema
-- Run this file to create all required tables
-- ============================================================

CREATE DATABASE IF NOT EXISTS flood_alert_db;
USE flood_alert_db;

-- -------------------------------------------------------
-- Table: users (Admin & Citizens)
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  phone VARCHAR(20),
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'citizen') DEFAULT 'citizen',
  is_subscribed_email BOOLEAN DEFAULT TRUE,
  is_subscribed_sms BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- -------------------------------------------------------
-- Table: locations
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS locations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  area_name VARCHAR(150) NOT NULL,
  latitude DECIMAL(10, 8) NOT NULL,
  longitude DECIMAL(11, 8) NOT NULL,
  elevation DECIMAL(8, 2) NOT NULL COMMENT 'Elevation in meters above sea level',
  drainage_capacity DECIMAL(8, 2) NOT NULL COMMENT 'Drainage capacity in mm/hour',
  district VARCHAR(100),
  city VARCHAR(100) DEFAULT 'Chennai',
  state VARCHAR(100) DEFAULT 'Tamil Nadu',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- -------------------------------------------------------
-- Table: rainfall_data
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS rainfall_data (
  id INT AUTO_INCREMENT PRIMARY KEY,
  location_id INT NOT NULL,
  rainfall_mm DECIMAL(8, 2) NOT NULL COMMENT 'Rainfall in millimeters',
  humidity DECIMAL(5, 2),
  temperature DECIMAL(5, 2),
  wind_speed DECIMAL(6, 2),
  source ENUM('api', 'manual', 'sensor') DEFAULT 'api',
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (location_id) REFERENCES locations(id) ON DELETE CASCADE,
  INDEX idx_location_time (location_id, timestamp)
);

-- -------------------------------------------------------
-- Table: historical_floods
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS historical_floods (
  id INT AUTO_INCREMENT PRIMARY KEY,
  location_id INT NOT NULL,
  flood_date DATE NOT NULL,
  flood_severity ENUM('low', 'medium', 'high', 'extreme') NOT NULL,
  rainfall_mm DECIMAL(8, 2),
  flood_duration_hours INT,
  damage_description TEXT,
  source VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (location_id) REFERENCES locations(id) ON DELETE CASCADE
);

-- -------------------------------------------------------
-- Table: flood_predictions
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS flood_predictions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  location_id INT NOT NULL,
  risk_score DECIMAL(5, 2) NOT NULL,
  risk_level ENUM('low', 'medium', 'high') NOT NULL,
  rainfall_intensity DECIMAL(8, 2),
  elevation_factor DECIMAL(5, 2),
  drainage_factor DECIMAL(5, 2),
  historical_factor DECIMAL(5, 2),
  predicted_time TIMESTAMP NOT NULL COMMENT 'Time for which prediction is made',
  hours_ahead INT NOT NULL COMMENT '1 to 6 hours ahead',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (location_id) REFERENCES locations(id) ON DELETE CASCADE,
  INDEX idx_location_predicted (location_id, predicted_time)
);

-- -------------------------------------------------------
-- Table: alerts
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS alerts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  location_id INT,
  alert_message TEXT NOT NULL,
  alert_level ENUM('low', 'medium', 'high', 'critical') NOT NULL,
  alert_type ENUM('flood', 'evacuation', 'traffic', 'system') DEFAULT 'flood',
  is_active BOOLEAN DEFAULT TRUE,
  sent_email BOOLEAN DEFAULT FALSE,
  sent_sms BOOLEAN DEFAULT FALSE,
  email_recipients_count INT DEFAULT 0,
  sms_recipients_count INT DEFAULT 0,
  created_by INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (location_id) REFERENCES locations(id) ON DELETE SET NULL,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

-- -------------------------------------------------------
-- Table: citizen_reports
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS citizen_reports (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_name VARCHAR(100) NOT NULL,
  user_email VARCHAR(150),
  location VARCHAR(255) NOT NULL,
  latitude DECIMAL(10, 8),
  longitude DECIMAL(11, 8),
  image_url VARCHAR(500),
  water_level ENUM('ankle', 'knee', 'waist', 'chest', 'above_chest') NOT NULL,
  description TEXT,
  is_verified BOOLEAN DEFAULT FALSE,
  verified_by INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL
);

-- -------------------------------------------------------
-- Table: evacuation_routes
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS evacuation_routes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  location_id INT,
  route_name VARCHAR(200) NOT NULL,
  start_point VARCHAR(255),
  end_point VARCHAR(255),
  start_lat DECIMAL(10, 8),
  start_lng DECIMAL(11, 8),
  end_lat DECIMAL(10, 8),
  end_lng DECIMAL(11, 8),
  distance_km DECIMAL(6, 2),
  is_safe BOOLEAN DEFAULT TRUE,
  road_condition ENUM('clear', 'congested', 'blocked') DEFAULT 'clear',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (location_id) REFERENCES locations(id) ON DELETE SET NULL
);

-- -------------------------------------------------------
-- Table: alert_log (tracks who was notified)
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS alert_log (
  id INT AUTO_INCREMENT PRIMARY KEY,
  alert_id INT NOT NULL,
  user_id INT,
  channel ENUM('email', 'sms') NOT NULL,
  recipient VARCHAR(200),
  status ENUM('sent', 'failed', 'pending') DEFAULT 'pending',
  sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  error_message TEXT,
  FOREIGN KEY (alert_id) REFERENCES alerts(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================================
-- SEED DATA - Sample locations (Chennai flood-prone areas)
-- ============================================================

INSERT INTO locations (area_name, latitude, longitude, elevation, drainage_capacity, district, city) VALUES
('Adyar', 13.0067, 80.2206, 1.5, 15.0, 'Chennai', 'Chennai'),
('Velachery', 12.9788, 80.2209, 2.0, 12.0, 'Chennai', 'Chennai'),
('Tambaram', 12.9249, 80.1000, 3.5, 18.0, 'Kanchipuram', 'Chennai'),
('Manali', 13.1647, 80.2572, 1.0, 10.0, 'Chennai', 'Chennai'),
('Perambur', 13.1133, 80.2344, 4.0, 20.0, 'Chennai', 'Chennai'),
('Kolathur', 13.1219, 80.2156, 3.0, 16.0, 'Chennai', 'Chennai'),
('Porur', 13.0346, 80.1577, 5.0, 22.0, 'Chennai', 'Chennai'),
('Sholinganallur', 12.9010, 80.2279, 2.5, 14.0, 'Chennai', 'Chennai');

-- Sample admin user (password: Admin@123 - change in production)
INSERT INTO users (name, email, phone, password_hash, role, is_subscribed_email, is_subscribed_sms) VALUES
('System Admin', 'admin@floodalert.com', '+919999999999',
 '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin', TRUE, TRUE);

-- Sample historical flood data
INSERT INTO historical_floods (location_id, flood_date, flood_severity, rainfall_mm, flood_duration_hours, damage_description) VALUES
(1, '2023-11-15', 'high', 185.5, 48, 'Major flooding in Adyar river area'),
(1, '2021-11-09', 'extreme', 210.0, 72, 'Severe flooding, many evacuated'),
(2, '2023-11-16', 'medium', 120.0, 24, 'Moderate flooding in low-lying areas'),
(2, '2021-11-10', 'high', 165.0, 36, 'Roads flooded, traffic disrupted'),
(4, '2023-11-15', 'high', 175.0, 60, 'Manali industrial area flooded');

-- Sample evacuation routes
INSERT INTO evacuation_routes (location_id, route_name, start_point, end_point, distance_km, is_safe) VALUES
(1, 'Adyar to Anna Nagar Relief Camp', 'Adyar Bridge', 'Anna Nagar Tower', 12.5, TRUE),
(1, 'Adyar to Besant Nagar Higher Ground', 'Adyar Signal', 'Besant Nagar Beach Road', 3.2, TRUE),
(2, 'Velachery to Guindy Relief Center', 'Velachery Lake', 'Guindy Industrial Estate', 8.0, TRUE),
(3, 'Tambaram to Chromepet High Ground', 'Tambaram Station', 'Chromepet Bus Stand', 5.5, TRUE);
