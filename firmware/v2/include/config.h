// TVC V2 settings. Check every one of these on the bench before the propeller goes on.
#pragma once

constexpr char WIFI_SSID[] = "TVC-V2";
constexpr char WIFI_PASS[] = "tvc-v2-change-me";   // CHANGE THIS. Anyone with it can run the motor.

// pins (ESP32 DevKit)
constexpr int PIN_ESC = 25 /* upper */, PIN_ESC2 = 14 /* lower */, PIN_SERVO1 = 26 /* axis Y: front/back */, PIN_SERVO2 = 27 /* axis X: left/right */;
constexpr int PIN_SDA = 21, PIN_SCL = 22, PIN_VBAT = 34, PIN_LED = 2;

// servos (calibrate: bench steps B2 and B3 in docs/v2)
constexpr float SERVO1_SIGN = 1.f, SERVO2_SIGN = 1.f;     // set to -1 if the prop end swings the wrong way (gears reverse the direction: check on the bench)
constexpr float SERVO1_CENTRE_US = 1500.f, SERVO2_CENTRE_US = 1500.f;
constexpr float US_PER_DEG1 = 40.f;                       // outer axis: 10 us per servo degree x 4:1 gears
constexpr float US_PER_DEG2 = 25.f;                       // inner axis: 10 us per servo degree x 2.5:1 gears
constexpr float VBAT_DIV = 57.f / 10.f;                   // 47 k / 10 k
constexpr float YAW_KD = 0.0008f;                         // throttle difference per deg/s of spin
constexpr float YAW_SIGN = 1.f;                          // flip if the spin damping makes the spin worse (bench check B6)
