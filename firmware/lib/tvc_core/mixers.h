// Actuator mapping: coaxial throttle mixer and rocket gimbal <-> servo conversion.
#pragma once
#include <algorithm>

namespace tvc {

// Coaxial contra-rotating pair: spin command differs the two motors so the reaction torques no longer cancel.
// out[0] = upper motor, out[1] = lower motor, both 0..1. The spin command is limited so neither motor clips.
inline void mixCoax(float throttle, float spin, float out[2]) {
  const float t = std::clamp(throttle, 0.f, 1.f);
  const float lim = std::min(t, 1.f - t);
  const float s = std::clamp(spin, -lim, lim);
  out[0] = t + s;
  out[1] = t - s;
}

struct ServoMap {
  float centerUs = 1500.f;       // pulse at the mechanical centre (calibrate per servo)
  float usPerDeg = 10.f;         // ~1000 us per 100 deg: calibrate it per servo
  float trimDeg = 0.f;           // mechanical trim
  float minUs = 900.f, maxUs = 2100.f;
  float toUs(float servoDeg) const {
    return std::clamp(centerUs + (servoDeg + trimDeg) * usPerDeg, minUs, maxUs);
  }
};

struct GimbalMap {
  float gearRatio = 2.f;         // 36T sector / 18T pinion: servo moves 2x the gimbal angle
  float limitDeg = 6.5f;         // software limit; the mechanical stop is 7 deg
  float sign = 1.f;              // flip to -1 if a servo is mirrored
  ServoMap servo;
  float clampGimbalDeg(float gimbalDeg) const { return std::clamp(gimbalDeg, -limitDeg, limitDeg); }
  float toServoDeg(float gimbalDeg) const { return sign * clampGimbalDeg(gimbalDeg) * gearRatio; }
  float toUs(float gimbalDeg) const { return servo.toUs(toServoDeg(gimbalDeg)); }
};

}  // namespace tvc
