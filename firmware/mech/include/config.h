// Pins and settings shared by the side-rod and top-lever builds. Servo travel per gimbal angle is in mech_table.h.
#pragma once

constexpr char WIFI_SSID[] = "TVC-MECH";
constexpr char WIFI_PASS[] = "tvcmech123";   // change it (8+ characters): the motors will not arm until you do

constexpr int PIN_ESC = 25, PIN_ESC2 = 14, PIN_SERVO1 = 26, PIN_SERVO2 = 27;   // upper ESC, lower ESC, servo A, servo B
constexpr int PIN_SDA = 21, PIN_SCL = 22, PIN_VBAT = 34, PIN_LED = 2;
constexpr float VBAT_DIV = 5.7f;             // 47 k / 10 k divider

// Set these on the bench: centre pulses that make the mechanism sit straight, and -1 for a servo that moves the wrong way.
constexpr float SERVO1_CENTRE_US = 1500.f, SERVO2_CENTRE_US = 1500.f;
constexpr float SERVO1_SIGN = 1.f, SERVO2_SIGN = 1.f;
constexpr float US_PER_SERVO_DEG = 10.f;     // MG90S: about 10 us per degree

// Contra-rotating yaw damping (both builds). -1 if the correction helps the turn instead of fighting it.
constexpr float YAW_SIGN = 1.f, YAW_KD = 0.0015f;   // throttle difference per degree/second
