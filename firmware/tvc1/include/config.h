// TVC-1 settings. Check every one of these on the bench before the propeller goes on.
#pragma once

constexpr char WIFI_SSID[] = "TVC1";
constexpr char WIFI_PASS[] = "tvc1-change-me";   // CHANGE THIS. Anyone with it can run the motor.

// pins (ESP32 DevKit)
constexpr int PIN_ESC = 25, PIN_SERVO1 = 26 /* axis Y: front/back */, PIN_SERVO2 = 27 /* axis X: left/right */;
constexpr int PIN_SDA = 21, PIN_SCL = 22, PIN_VBAT = 34, PIN_LED = 2;

// servos (calibrate: bench steps B2 and B3 in docs/tvc1)
constexpr float SERVO1_SIGN = 1.f, SERVO2_SIGN = 1.f;     // set to -1 if the prop end swings the wrong way
constexpr float SERVO1_CENTRE_US = 1500.f, SERVO2_CENTRE_US = 1500.f;
constexpr float US_PER_DEG = 10.f;
constexpr float VBAT_DIV = 57.f / 10.f;                   // 47 k / 10 k
