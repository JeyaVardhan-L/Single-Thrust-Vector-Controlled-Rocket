// TVC V4: V3's hardware and wiring with the Tvc4Mode controller (cascade, gyro filter, throttle scheduling,
// anti-windup, backlash take-up), a 500 Hz loop and gains that can be tuned from the phone at /tune while disarmed.
// IMU mounting: chip flat, face up, chip +X arrow toward the FRONT of the vehicle.
// Logic: lib/tvc_core/tvc4_mode.h (host-tested). Do the bench checks in docs/v4 with the PROPELLERS OFF first.
#include <Arduino.h>
#include <Preferences.h>
#include <WebServer.h>
#include <WiFi.h>
#include <Wire.h>

#include "config.h"
#include "mixers.h"
#include "tvc4_mode.h"
#include "../../rocket-app/web_ui.h"   // same phone page as TVC-1

using namespace tvc;

static Tvc4Mode flight;
static Preferences prefs;
static WebServer server(80);
static PhoneInput cmd;                 // last command from the phone
static Tvc1Output out;
static bool stabilise = false, anyCmd = false, imuOk = false;
static uint8_t imuAddr = 0x68;
static uint32_t lastCmdMs = 0, nextUs = 0, loops = 0;
static float leanF = 0, leanR = 0, rateF = 0, rateR = 0, vbat = 0, biasX = 0, biasY = 0, biasZ = 0, rateZ = 0;
static int seq = 0;

static void pwmUs(int ch, int hz, float us) { ledcWrite(ch, (uint32_t)(us * hz / 1e6f * 16383.f)); }

// ---------------- IMU (registers common to MPU-6050 and MPU-9250) ----------------
static bool wr(uint8_t reg, uint8_t v) { Wire.beginTransmission(imuAddr); Wire.write(reg); Wire.write(v); return Wire.endTransmission() == 0; }
static bool rd(int16_t acc[3], int16_t gyr[3]) {
  Wire.beginTransmission(imuAddr); Wire.write(0x3B);
  if (Wire.endTransmission(false) != 0 || Wire.requestFrom((int)imuAddr, 14) != 14) return false;
  int16_t v[7];
  for (auto& x : v) { const int hi = Wire.read(), lo = Wire.read(); x = (int16_t)((hi << 8) | lo); }
  for (int i = 0; i < 3; ++i) { acc[i] = v[i]; gyr[i] = v[4 + i]; }
  return true;
}
static bool imuBegin() {
  if (!wr(0x6B, 0x01)) { imuAddr = 0x69; if (!wr(0x6B, 0x01)) return false; }
  delay(50);
  wr(0x1A, 0x03);          // 42 Hz low-pass: prop vibration
  wr(0x1B, 0x08);          // gyro +-500 deg/s  (65.5 LSB per deg/s)
  wr(0x1C, 0x08);          // accel +-4 g
  int16_t a[3], g[3];
  float sx = 0, sy = 0, sz = 0;
  for (int i = 0; i < 500; ++i) { if (!rd(a, g)) return false; sx += g[0]; sy += g[1]; sz += g[2]; delay(2); }   // keep still: gyro bias
  biasX = sx / 500; biasY = sy / 500; biasZ = sz / 500;
  leanF = atan2f(-a[0], a[2]) * RAD_TO_DEG;
  leanR = atan2f(a[1], a[2]) * RAD_TO_DEG;
  return true;
}
static void imuUpdate(float dt) {
  static int misses = 0;
  int16_t a[3], g[3];
  if (!rd(a, g)) { if (++misses > 10) imuOk = false; return; }
  misses = 0;
  rateF = (g[1] - biasY) / 65.5f;         // rotation about chip +Y (left) tips the top to the front
  rateZ = (g[2] - biasZ) / 65.5f;           // positive = counter-clockwise seen from above
  rateR = (g[0] - biasX) / 65.5f;         // rotation about chip +X (front) tips the top to the right
  if (!out.flight.armed && fabsf(rateF) < 1.5f && fabsf(rateR) < 1.5f && fabsf(rateZ) < 1.5f) {   // still: track gyro drift
    biasX += 0.0005f * (g[0] - biasX); biasY += 0.0005f * (g[1] - biasY); biasZ += 0.0005f * (g[2] - biasZ);
  }
  leanF += rateF * dt;
  leanR += rateR * dt;
  // correct drift from gravity only while the motor is quiet: in flight the accelerometer sees thrust, not "down"
  if (!out.flight.armed || out.flight.throttle < 0.15f) {
    leanF += 0.01f * (atan2f(-a[0], a[2]) * RAD_TO_DEG - leanF);
    leanR += 0.01f * (atan2f(a[1], a[2]) * RAD_TO_DEG - leanR);
  }
}

// ---------------- web ----------------
static int iarg(const char* n, int d) { return server.hasArg(n) ? server.arg(n).toInt() : d; }
static void handleControl() {
  cmd.armReq = iarg("a", 0) == 1;
  cmd.kill = iarg("k", 0) == 1;
  cmd.throttle = constrain(iarg("t", 0), 0, 1000) / 1000.f;
  cmd.limit = constrain(iarg("l", 500), 0, 1000) / 1000.f;
  cmd.wheelX = constrain(iarg("x", 0), -1000, 1000) / 1000.f;
  cmd.wheelY = constrain(iarg("y", 0), -1000, 1000) / 1000.f;
  if (!out.flight.armed && !cmd.armReq) stabilise = iarg("m", 0) == 1;    // the mode changes only while disarmed
  seq = iarg("n", 0);
  lastCmdMs = millis();
  anyCmd = true;
  char b[200];
  snprintf(b, sizeof(b), "{\"s\":%d,\"t\":%d,\"b\":%d,\"lf\":%.1f,\"lr\":%.1f,\"sf\":%.1f,\"sr\":%.1f,\"imu\":%d,\"m\":%d,\"n\":%d}", (int)out.flight.state,
           (int)lroundf(out.flight.throttle * 1000), (int)lroundf(vbat * 1000), leanF, leanR, out.swingFront, out.swingRight, imuOk, stabilise, seq);
  server.sendHeader("Cache-Control", "no-store");
  server.send(200, "application/json", b);
}

// ---------------- tuning (only while disarmed, kept in flash) ----------------
struct Gain { const char* key; const char* label; float Tvc4Config::*field; float lo, hi; };
static const Gain GAINS[] = {{"ka", "Angle gain", &Tvc4Config::ka, 0.5f, 6.f}, {"kr", "Rate gain", &Tvc4Config::kr, 0.02f, 0.3f},
                             {"ki", "Integral gain", &Tvc4Config::ki, 0.f, 0.5f}, {"bl", "Gear play, degrees", &Tvc4Config::backlashDeg, 0.f, 1.5f}};
static void handleTune() {
  const bool locked = flight.armed();
  String h = F("<!doctype html><meta name=viewport content='width=device-width'><body style='font:18px sans-serif;padding:16px'><h2>V4 tuning</h2>");
  if (locked) h += F("<p>Disarm to change values.</p>");
  for (const auto& g : GAINS) {
    float& v = flight.config().*g.field;
    if (!locked && server.hasArg(g.key)) { v = constrain(server.arg(g.key).toFloat(), g.lo, g.hi); prefs.putFloat(g.key, v); }
  }
  h += F("<form>");
  for (const auto& g : GAINS)
    h += String("<p>") + g.label + " (" + String(g.lo, 2) + " to " + String(g.hi, 2) + ")<br><input name=" + g.key + " value=" + String(flight.config().*g.field, 3) + " inputmode=decimal></p>";
  h += F("<button>Save</button></form><p><a href=/>Back to flight page</a></p>");
  server.send(200, "text/html", h.c_str());
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_LED, OUTPUT);
  ledcSetup(0, 400, 14); ledcAttachPin(PIN_ESC, 0); pwmUs(0, 400, 1000);        // motors off first
  ledcSetup(1, 400, 14); ledcAttachPin(PIN_ESC2, 1); pwmUs(1, 400, 1000);
  ledcSetup(2, 50, 14); ledcAttachPin(PIN_SERVO1, 2); pwmUs(2, 50, SERVO1_CENTRE_US);
  ledcSetup(3, 50, 14); ledcAttachPin(PIN_SERVO2, 3); pwmUs(3, 50, SERVO2_CENTRE_US);
  Wire.begin(PIN_SDA, PIN_SCL, 400000);
  imuOk = imuBegin();                                                           // vehicle must stand still for 1 second
  prefs.begin("tvc4", false);
  for (const auto& g : GAINS) flight.config().*g.field = constrain(prefs.getFloat(g.key, flight.config().*g.field), g.lo, g.hi);
  WiFi.mode(WIFI_AP);
  WiFi.setSleep(false);
  WiFi.softAP(WIFI_SSID, WIFI_PASS, 6, 0, 2);
  server.on("/", HTTP_GET, [] { server.send_P(200, "text/html", INDEX_HTML); });
  server.on("/c", HTTP_GET, handleControl);
  server.on("/tune", HTTP_GET, handleTune);
  server.on("/generate_204", HTTP_GET, [] { server.send(204); });
  server.onNotFound([] { server.send(404, "text/plain", "not found"); });
  server.begin();
  Serial.printf("TVC V4: Wi-Fi '%s', http://%s/  imu=%d\n", WIFI_SSID, WiFi.softAPIP().toString().c_str(), imuOk);
  nextUs = micros();
}

void loop() {
  server.handleClient();
  const uint32_t now = micros();
  if ((int32_t)(now - nextUs) < 0) { yield(); return; }
  constexpr uint32_t PERIOD = 2000;                                             // 500 Hz
  nextUs += PERIOD;
  if ((int32_t)(now - nextUs) > (int32_t)(4 * PERIOD)) nextUs = now + PERIOD;
  const float dt = 0.002f;
  if (imuOk) imuUpdate(dt);

  PhoneInput in = cmd;
  in.dt = dt;
  in.msSinceCmd = anyCmd ? millis() - lastCmdMs : 1000000UL;
  out = flight.update(in, stabilise, imuOk, leanF, leanR, rateF, rateR);

  float spin = 0, m[2] = {0, 0};
  if (out.flight.armed && out.flight.throttle > 0.15f && imuOk) spin = constrain(YAW_SIGN * YAW_KD * rateZ, -0.08f, 0.08f);
  mixCoax(out.flight.throttle, spin, m);
  pwmUs(0, 400, out.flight.armed ? 1000 + 1000 * m[0] : 1000);    // upper motor
  pwmUs(1, 400, out.flight.armed ? 1000 + 1000 * m[1] : 1000);    // lower motor
  pwmUs(2, 50, SERVO1_CENTRE_US + SERVO1_SIGN * out.swingFront * US_PER_DEG1);
  pwmUs(3, 50, SERVO2_CENTRE_US + SERVO2_SIGN * out.swingRight * US_PER_DEG2);
  digitalWrite(PIN_LED, out.flight.armed);
  if (++loops % 50 == 0) vbat += 0.2f * (analogReadMilliVolts(PIN_VBAT) * 0.001f * VBAT_DIV - vbat);
  if (loops % 250 == 0)
    Serial.printf("state=%d mode=%d thr=%.2f lean=%.1f/%.1f swing=%.1f/%.1f vbat=%.2f\n", (int)out.flight.state, stabilise, out.flight.throttle,
                  leanF, leanR, out.swingFront, out.swingRight, vbat);
}
