#include <Arduino.h>
#include <DHT.h>
#include <TinyGPSPlus.h>
#include <HardwareSerial.h>
#include <Preferences.h>

// ================= USER CONFIGURATION =================
// 1. SMS alert number is configured dynamically from Account Settings on the website:
#define TARGET_PHONE_NUMBER ""

// 2. Telemetry Ingestion Endpoint:
const char* SERVER_URL = "https://esp32-sentinel-monitor-187t-ankur1212s.vercel.app/api/readings";

#define UNIT_CALLSIGN         "CARGOGUARD-01"
#define UPLOAD_INTERVAL_MS    9000   // Telemetry upload interval (9 seconds - stable carrier socket)
#define SMS_COOLDOWN_MS       30000  // Minimum cooldown between SMS alerts (30 seconds)
// ======================================================

// --- PIN DEFINITIONS ---
#define DHTPIN        4      // DHT11 Data Pin
#define DHTTYPE       DHT11
#define DOOR_PIN      32     // Piezoelectric Proximity Door Switch Pin
#define DOOR_OPEN_STATE HIGH // Change to LOW if your switch pulls LOW when door opens
#define GPS_RX_PIN    25     // ESP32 RX1 <- NEO-6M GPS TX
#define GPS_TX_PIN    26     // ESP32 TX1 -> NEO-6M GPS RX
#define MODEM_TX_PIN  1      // ESP32 TX0 (GPIO 1) -> A7670C RXD
#define MODEM_RX_PIN  3      // ESP32 RX0 (GPIO 3) <- A7670C TXD

DHT dht(DHTPIN, DHTTYPE);
TinyGPSPlus gps;
HardwareSerial gpsSerial(1); // Hardware UART1 for GPS (Pins 25 & 26)
Preferences prefs;

String targetPhoneNumber = TARGET_PHONE_NUMBER;

bool modemOnline = false;
unsigned long lastUploadTime = 0;
unsigned long lastSmsTime = 0;
unsigned long lastModemRetry = 0;
unsigned long lastLbsCheck = 0;
unsigned long lastImmediateAlertUpload = 0;
int httpFailCount = 0;
bool initialBootSmsSent = false;

volatile bool doorEventLatched = false;
volatile unsigned long doorEdgeCount = 0;
bool doorInterruptArmed = false;

void IRAM_ATTR onDoorPinEdge() {
  if (!doorInterruptArmed) return;
  doorEventLatched = true;
  doorEdgeCount++;
}

// Default vehicle location: Rashtriya Raksha University (RRU), Lavad, Dahegam
float currentLat = 23.154455;
float currentLon = 72.885000;
String locationSource = "CELL_TOWER";

// Drain UART1 into TinyGPSPlus so NMEA sentences aren't dropped during modem waits
void feedGPS() {
  while (gpsSerial.available() > 0) {
    gps.encode(gpsSerial.read());
  }
}

void smartDelay(unsigned long ms) {
  unsigned long start = millis();
  while (millis() - start < ms) {
    feedGPS();
    delay(5);
  }
}

bool updateGPSLocation() {
  feedGPS();
  if (gps.location.isValid() && gps.location.lat() != 0.0 && gps.location.lng() != 0.0) {
    currentLat = gps.location.lat();
    currentLon = gps.location.lng();
    locationSource = "GPS";
    return true;
  }
  return false;
}

bool detectDoorOpen() {
  // Accept either a hardware-latched piezo/proximity edge or a sustained open level
  if (doorEventLatched) {
    return true;
  }
  if (digitalRead(DOOR_PIN) == DOOR_OPEN_STATE) {
    smartDelay(20);
    return (digitalRead(DOOR_PIN) == DOOR_OPEN_STATE);
  }
  return false;
}

// Helper to send AT command to modem on Serial (TX0/RX0) safely
String sendAT(String cmd, unsigned long timeout = 1500) {
  while (Serial.available()) Serial.read();
  Serial.println(cmd);
  String resp = "";
  unsigned long start = millis();
  while (millis() - start < timeout) {
    feedGPS();
    while (Serial.available() > 0) {
      char c = (char)Serial.read();
      if (c != '\0' && resp.length() < 256) {
        resp += c;
      }
    }
    if (resp.indexOf("OK") != -1 || resp.indexOf("ERROR") != -1) break;
    delay(10);
  }
  return resp;
}

// Query A7670 Cellular LBS (Base Station Triangulation)
bool updateCellularLBS() {
  Serial.println("[LBS] Requesting cell tower triangulation (AT+CLBS=1)...");
  while (Serial.available()) Serial.read();
  Serial.println("AT+CLBS=1");

  String resp = "";
  unsigned long start = millis();
  // Wait up to 5 seconds for the cell tower URC (+CLBS: ...)
  while (millis() - start < 5000) {
    feedGPS();
    while (Serial.available() > 0) {
      char c = (char)Serial.read();
      if (c != '\0' && resp.length() < 256) {
        resp += c;
      }
    }
    if (resp.indexOf("+CLBS:") != -1 && resp.indexOf("\n", resp.indexOf("+CLBS:")) != -1) {
      break;
    }
    delay(20);
  }
  resp.trim();
  Serial.printf("[LBS] Modem Response: [%s]\n", resp.c_str());

  int idx = resp.indexOf("+CLBS:");
  if (idx != -1) {
    int firstComma = resp.indexOf(',', idx);
    if (firstComma != -1) {
      int retCode = resp.substring(idx + 6, firstComma).toInt();
      if (retCode == 0) {
        int secondComma = resp.indexOf(',', firstComma + 1);
        int thirdComma = resp.indexOf(',', secondComma + 1);
        if (secondComma != -1 && thirdComma != -1) {
          String sLat = resp.substring(firstComma + 1, secondComma);
          String sLon = resp.substring(secondComma + 1, thirdComma);
          sLat.trim();
          sLon.trim();
          float pLat = sLat.toFloat();
          float pLon = sLon.toFloat();
          if (pLat != 0.0 && pLon != 0.0) {
            currentLat = pLat;
            currentLon = pLon;
            locationSource = "4G-LBS";
            Serial.printf("[LBS] SUCCESS! Coordinates: %.6f, %.6f\n", currentLat, currentLon);
            return true;
          }
        }
      } else {
        Serial.printf("[LBS] Cell tower status code: %d\n", retCode);
      }
    }
  }
  return false;
}

// Generate Google Maps link
String getGoogleMapsLink() {
  if (currentLat != 0.0 && currentLon != 0.0) {
    return "https://maps.google.com/?q=" + String(currentLat, 6) + "," + String(currentLon, 6);
  }
  return "Searching...";
}

// Forward declarations
void sendSMS(String text);
bool isValidAlertPhone(const String& phone);

// Initialize 4G Modem Network parameters
void initModemNetwork() {
  Serial.println("[MODEM] Configuring 4G network parameters...");
  sendAT("AT+CPIN?", 1000);

  // Wait for 4G network registration
  Serial.println("[MODEM] Waiting for cellular network registration...");
  for (int i = 0; i < 10; i++) {
    String reg = sendAT("AT+CEREG?", 1000);
    if (reg.indexOf(",1") != -1 || reg.indexOf(", 1") != -1 ||
        reg.indexOf(",5") != -1 || reg.indexOf(", 5") != -1) {
      Serial.println("[MODEM] Registered on cellular network!");
      break; 
    }
    delay(1000);
  }

  // APN and Internet Context
  sendAT("AT+CGDCONT=1,\"IP\",\"airtelgprs.com\"", 1500);
  sendAT("AT+NETOPEN", 2000);

  // SSL Context (TLS 1.2, no CA check, enable SNI for Vercel/Cloudflare)
  sendAT("AT+CSSLCFG=\"sslversion\",0,4", 400);
  sendAT("AT+CSSLCFG=\"authmode\",0,0", 400);
  sendAT("AT+CSSLCFG=\"enableSNI\",0,1", 400);

  // Query 4G physical cell tower
  Serial.println("[CELL-TOWER] Querying physical cell tower mast info (AT+CPSI?)...");
  String cpsi = sendAT("AT+CPSI?", 1000);
  Serial.println(cpsi);

  Serial.println("[BOOT] Modem network online and ready!");
  if (!initialBootSmsSent && isValidAlertPhone(targetPhoneNumber)) {
    sendSMS("CARGOGUARD: Vehicle Tracking System Online!");
    initialBootSmsSent = true;
  }
}

// Send SMS alert via A7670C on Serial
void sendSMS(String text) {
  if (!isValidAlertPhone(targetPhoneNumber)) {
    Serial.println("[SMS] Skipped: no alert phone number configured in Account Settings yet.");
    return;
  }

  while (Serial.available()) Serial.read();

  sendAT("AT+CSCS=\"GSM\"", 500);
  sendAT("AT+CMGF=1", 500);

  while (Serial.available()) Serial.read();
  Serial.print("AT+CMGS=\"");
  Serial.print(targetPhoneNumber);
  Serial.println("\"");

  // Wait specifically for '>' prompt from modem
  unsigned long start = millis();
  bool promptReady = false;
  while (millis() - start < 3000) {
    feedGPS();
    if (Serial.available()) {
      char c = (char)Serial.read();
      if (c == '>') {
        promptReady = true;
        break;
      }
    }
    delay(5);
  }

  if (promptReady) {
    Serial.print(text);
    smartDelay(100);
    Serial.write(26); // ASCII 26 (Ctrl+Z) commits the SMS

    // Wait for modem network dispatch to complete without echoing bytes back into RXD
    start = millis();
    while (millis() - start < 8000) {
      feedGPS();
      if (Serial.available()) {
        char c = (char)Serial.read();
        if (c == 'K') break; // "OK" received from modem
      }
      delay(20);
    }
  } else {
    Serial.write(27); // Escape (0x1B) cancels stuck prompt
  }

  // Allow UART bus to settle and clear any trailing characters
  smartDelay(300);
  while (Serial.available()) Serial.read();
}

bool isValidAlertPhone(const String& phone) {
  if (phone.length() < 9 || phone.length() > 16) return false;
  if (phone.charAt(0) != '+') return false;
  for (unsigned int i = 1; i < phone.length(); i++) {
    if (!isDigit(phone.charAt(i))) return false;
  }
  return true;
}

void syncAlertPhoneFromResponse(const String& body) {
  int keyIdx = body.indexOf("\"alert_phone\"");
  if (keyIdx == -1) return;
  int colonIdx = body.indexOf(':', keyIdx);
  if (colonIdx == -1) return;

  // Skip whitespace after ':' and ensure value is a JSON string (not null)
  unsigned int valIdx = (unsigned int)(colonIdx + 1);
  while (valIdx < body.length() && (body.charAt(valIdx) == ' ' || body.charAt(valIdx) == '\t')) {
    valIdx++;
  }
  if (valIdx >= body.length() || body.charAt(valIdx) != '"') {
    return;
  }

  int firstQuote = (int)valIdx;
  int secondQuote = body.indexOf('"', firstQuote + 1);
  if (secondQuote == -1) return;

  String nextPhone = body.substring(firstQuote + 1, secondQuote);
  nextPhone.trim();
  if (isValidAlertPhone(nextPhone) && nextPhone != targetPhoneNumber) {
    targetPhoneNumber = nextPhone;
    prefs.putString("alert_phone", targetPhoneNumber);
    Serial.printf("[CONFIG] Updated SMS alert number from dashboard: %s\n", targetPhoneNumber.c_str());
  }
}

// Upload JSON payload over 4G LTE to Backend
bool postTelemetryToCloud(String json) {
  bool uploadOk = false;
  sendAT("AT+HTTPTERM", 500);
  String initResp = sendAT("AT+HTTPINIT", 1200);
  if (initResp.indexOf("ERROR") != -1) {
    sendAT("AT+HTTPTERM", 600);
    smartDelay(200);
    sendAT("AT+HTTPINIT", 1200);
  }

  sendAT("AT+HTTPPARA=\"URL\",\"" + String(SERVER_URL) + "\"", 1000);
  sendAT("AT+HTTPPARA=\"SSLCFG\",0", 500);
  sendAT("AT+HTTPPARA=\"CONTENT\",\"application/json\"", 500);
  sendAT("AT+HTTPPARA=\"USERAGENT\",\"Mozilla/5.0 (Windows NT 10.0; Win64; x64)\"", 500);

  while (Serial.available()) Serial.read();
  Serial.println("AT+HTTPDATA=" + String(json.length()) + ",5000");

  // Wait specifically for DOWNLOAD prompt (break early on ERROR)
  unsigned long start = millis();
  bool downloadReady = false;
  String dataPromptResp = "";
  while (millis() - start < 3000) {
    feedGPS();
    while (Serial.available() > 0) {
      char c = (char)Serial.read();
      if (c != '\0' && dataPromptResp.length() < 128) {
        dataPromptResp += c;
      }
    }
    if (dataPromptResp.indexOf("DOWNLOAD") != -1) {
      downloadReady = true;
      break;
    }
    if (dataPromptResp.indexOf("ERROR") != -1) {
      break;
    }
    delay(5);
  }

  if (downloadReady) {
    Serial.print(json); // Exact payload bytes
    smartDelay(200);

    while (Serial.available()) Serial.read();
    Serial.println("AT+HTTPACTION=1");

    // Wait for HTTP action response (+HTTPACTION: 1,200,...)
    start = millis();
    String actionResp = "";
    while (millis() - start < 12000) {
      feedGPS();
      while (Serial.available()) {
        char c = (char)Serial.read();
        actionResp += c;
      }
      if (actionResp.indexOf("+HTTPACTION:") != -1 &&
          actionResp.indexOf("\n", actionResp.indexOf("+HTTPACTION:")) != -1) {
        break;
      }
      if (actionResp.indexOf("ERROR") != -1) {
        break;
      }
      delay(5);
    }

    if (actionResp.indexOf(",200,") != -1 || actionResp.indexOf(",200") != -1) {
      Serial.println("[HTTP] Upload Success: 200 OK!");
      httpFailCount = 0; // Reset error counter on successful upload
      uploadOk = true;

      // Read full server JSON response until +HTTPREAD: 0 trailer completes
      while (Serial.available()) Serial.read();
      Serial.println("AT+HTTPREAD=0,256");
      String readResp = "";
      unsigned long readStart = millis();
      while (millis() - readStart < 1500) {
        feedGPS();
        while (Serial.available() > 0) {
          char c = (char)Serial.read();
          if (c != '\0' && readResp.length() < 400) {
            readResp += c;
          }
        }
        if (readResp.indexOf("+HTTPREAD: 0") != -1 || readResp.indexOf("ERROR") != -1) break;
        delay(5);
      }
      syncAlertPhoneFromResponse(readResp);
    } else {
      Serial.print("[HTTP] Upload Result: ");
      Serial.println(actionResp);
      httpFailCount++;
    }
  } else {
    Serial.print("[HTTP] Modem not ready for DOWNLOAD prompt: ");
    Serial.println(dataPromptResp);
    httpFailCount++;
  }

  sendAT("AT+HTTPTERM", 600);
  smartDelay(100);

  // Self-Healing Network Watchdog: automatically recovers when Airtel carrier drops the socket
  if (httpFailCount >= 2) {
    Serial.printf("\n[WATCHDOG] Cellular link interrupted (%d failures). Re-establishing 4G socket...\n", httpFailCount);
    sendAT("AT+NETCLOSE", 800);
    delay(500);
    sendAT("AT+NETOPEN", 2500);
    httpFailCount = 0;
  }

  return uploadOk;
}

void setup() {
  // 1. Primary Hardware Serial (TX0 = GPIO 1, RX0 = GPIO 3) for both USB and A7670C Modem
  Serial.begin(115200, SERIAL_8N1, MODEM_RX_PIN, MODEM_TX_PIN);
  delay(1000);
  Serial.println("\n==============================================");
  Serial.println("       CARGOGUARD TACTICAL SYSTEM BOOT        ");
  Serial.println("==============================================");

  // 1.5 Load persisted SMS alert phone number from ESP32 NVS
  prefs.begin("cargoguard", false);
  String storedPhone = prefs.getString("alert_phone", "");
  if (isValidAlertPhone(storedPhone)) {
    targetPhoneNumber = storedPhone;
    Serial.printf("[CONFIG] Active SMS alert target: %s\n", targetPhoneNumber.c_str());
  } else {
    targetPhoneNumber = "";
    Serial.println("[CONFIG] No SMS alert number saved yet; waiting for Account Settings sync.");
  }

  // 2. Hardware GPS (UART1) on GPIO 25 & 26
  gpsSerial.setRxBufferSize(2048);
  gpsSerial.begin(9600, SERIAL_8N1, GPS_RX_PIN, GPS_TX_PIN);
  Serial.println("[GPS] Initialized on RX:25, TX:26 at 9600 baud (2048B RX buffer).");

  // 3. Sensors
  dht.begin();
  pinMode(DHTPIN, INPUT_PULLUP);
  pinMode(DOOR_PIN, INPUT_PULLUP);
  attachInterrupt(
    digitalPinToInterrupt(DOOR_PIN),
    onDoorPinEdge,
    DOOR_OPEN_STATE == HIGH ? RISING : FALLING
  );
  doorEventLatched = false;
  doorInterruptArmed = true;
  Serial.printf("[SENSORS] DHT11 (GPIO 4), Door Proximity Switch (GPIO 32, initial=%d).\n", digitalRead(DOOR_PIN));

  delay(1500);
  Serial.println("[MODEM] Testing AT communication on TX0/RX0 (115200 baud)...");
  for (int i = 0; i < 5; i++) {
    String atResp = sendAT("AT", 600);
    atResp.trim();
    if (atResp.indexOf("OK") != -1) {
      Serial.println("[MODEM] Communication established! (OK)");
      modemOnline = true;
      break;
    }
    Serial.printf("[MODEM] Sync attempt %d: [%s]\n", i + 1, atResp.c_str());
    delay(300);
  }

  if (modemOnline) {
    initModemNetwork();
  } else {
    Serial.println("[MODEM] Modem not responding yet. Running in offline sensor mode.");
    Serial.println("[MODEM] Ensure A7670C TXD->RX0 and RXD->TX0, with common GND.");
  }

  Serial.println("[BOOT] Sentinel system armed and active!");
}

void loop() {
  // Dual Positioning Strategy:
  // Priority 1: High-precision satellite GPS
  if (updateGPSLocation()) {
    // GPS fix active and coordinates updated
  }
  // Priority 2: Indoor Cellular LBS Triangulation (Attempt every 60 seconds)
  else if (modemOnline && (millis() - lastLbsCheck > 60000)) {
    lastLbsCheck = millis();
    updateCellularLBS();
  }

  // 2. Periodic background check for modem if currently offline
  if (!modemOnline && (millis() - lastModemRetry > 6000)) {
    lastModemRetry = millis();
    String resp = sendAT("AT", 300);
    if (resp.indexOf("OK") != -1) {
      Serial.println("\n>>> [MODEM] Modem connection detected! Initializing 4G network... <<<");
      modemOnline = true;
      initModemNetwork();
    }
  }

  // 3. Read Piezoelectric Door Proximity Switch (GPIO 32)
  bool isDoorOpen = detectDoorOpen();
  bool isAlert = isDoorOpen;
  bool shouldUploadNow = (millis() - lastUploadTime >= UPLOAD_INTERVAL_MS) ||
                         (isDoorOpen && (millis() - lastImmediateAlertUpload >= 2500));

  // 4. Telemetry Upload to Backend (run BEFORE SMS so dashboard updates immediately)
  if (shouldUploadNow) {
    lastUploadTime = millis();
    if (isDoorOpen) {
      lastImmediateAlertUpload = millis();
    }

    // Read DHT11
    float temp = dht.readTemperature();
    float hum = dht.readHumidity();
    if (isnan(temp) || isnan(hum)) {
      delay(200);
      temp = dht.readTemperature();
      hum = dht.readHumidity();
    }

    // Refresh GPS state right before logging/uploading in case a fix just arrived
    updateGPSLocation();

    // Diagnostic log to USB Serial Monitor
    Serial.printf("[DIAG] Temp: %.1fC | Hum: %.1f%% | Door: %s (Pin32=%d, Edges=%lu) | Loc: %.4f,%.4f [%s] (Fix: %s, Sats: %d, Chars: %lu, FailCS: %lu) | 4G: %s\n",
      isnan(temp) ? 0.0 : temp,
      isnan(hum) ? 0.0 : hum,
      isDoorOpen ? "OPEN!" : "CLOSED",
      digitalRead(DOOR_PIN),
      (unsigned long)doorEdgeCount,
      currentLat,
      currentLon,
      locationSource.c_str(),
      gps.location.isValid() ? "YES" : "NO",
      gps.satellites.value(),
      gps.charsProcessed(),
      gps.failedChecksum(),
      modemOnline ? "ONLINE" : "SEARCHING"
    );

    // If modem is online, post over 4G LTE
    if (modemOnline) {
      String payload = "{";
      payload += "\"unit_id\":\"" + String(UNIT_CALLSIGN) + "\",";
      payload += "\"temp\":" + String(isnan(temp) ? 0.0 : temp, 1) + ",";
      payload += "\"hum\":" + String(isnan(hum) ? 0.0 : hum, 1) + ",";
      payload += "\"lat\":" + String(currentLat, 6) + ",";
      payload += "\"lon\":" + String(currentLon, 6) + ",";
      payload += "\"source\":\"" + locationSource + "\",";
      payload += "\"alert\":" + String(isAlert ? "true" : "false") + ",";
      payload += "\"door_open\":" + String(isDoorOpen ? "true" : "false");
      payload += "}";

      bool uploaded = postTelemetryToCloud(payload);
      if (uploaded && digitalRead(DOOR_PIN) != DOOR_OPEN_STATE) {
        doorEventLatched = false;
      }
    } else if (digitalRead(DOOR_PIN) != DOOR_OPEN_STATE) {
      doorEventLatched = false;
    }
  }

  // 5. SMS Alert Dispatch (after telemetry push so dashboard stays live)
  if (isAlert && modemOnline && (millis() - lastSmsTime > SMS_COOLDOWN_MS)) {
    String msg = "CARGOGUARD ALERT: Cargo Door Opened!\n";
    msg += "Location: " + getGoogleMapsLink();
    sendSMS(msg);
    lastSmsTime = millis();
  }

  smartDelay(50);
}