// TVC-1 flight logic: one motor on a two-axis direct-drive gimbal. Portable C++17, covered by the host tests.
// Arming, throttle ramps, kill and link-loss failsafe are PhoneMode (phone_mode.h). This file adds the gimbal.
//
// Directions: "lean" is how far the TOP of the vehicle leans toward the front or the right (degrees).
// "swing" is how far the PROP END of the motor (the bottom) swings toward the front or the right (degrees).
// Thrust below the centre of gravity: a lean to the right is corrected by swinging the prop end to the LEFT.
#pragma once
#include <algorithm>
#include "phone_mode.h"

namespace tvc {

struct Tvc1Config {
  float kp = 0.6f;            // degrees of swing per degree of lean error
  float kd = 0.18f;           // degrees of swing per degree/second of lean rate
  float ki = 0.10f;
  float iLimitDeg = 2.f;
  float limitDeg = 8.f;       // mechanical limit of the printed gimbal (checked in the CAD at 8 degrees)
  float slewDegPerS = 150.f;  // limits the gyroscopic load on the servos from the spinning prop
  float maxLeanDeg = 4.f;     // lean setpoint at full wheel
  float abortLeanDeg = 30.f;  // beyond this the motor stops
  float minControlThrottle = 0.15f;
};

struct Tvc1Output {
  PhoneOutput flight;
  float swingFront = 0.f, swingRight = 0.f;   // degrees
  bool tiltAbort = false;
};

class Tvc1Mode {
 public:
  explicit Tvc1Mode(const Tvc1Config& c = Tvc1Config(), const PhoneConfig& p = PhoneConfig()) : c_(c), phone_(p) {}

  /** stabilise: use the IMU (flight). false: the wheel moves the gimbal directly (bench and thrust stand only). */
  Tvc1Output update(PhoneInput in, bool stabilise, bool imuOk, float leanFront, float leanRight, float rateFront, float rateRight) {
    Tvc1Output o;
    if (stabilise && !imuOk) in.kill = in.kill || phone_.armed();                    // lost the sensor: stop
    if (stabilise && !imuOk && !phone_.armed()) in.armReq = false;                   // and never arm without it
    if (stabilise && phone_.armed() && (std::fabs(leanFront) > c_.abortLeanDeg || std::fabs(leanRight) > c_.abortLeanDeg)) { in.kill = true; o.tiltAbort = true; }
    o.flight = phone_.update(in);

    float x = std::clamp(in.wheelX, -1.f, 1.f), y = std::clamp(in.wheelY, -1.f, 1.f);
    if (o.flight.state == PhoneState::Failsafe) { x = 0.f; y = 0.f; }
    float front = 0.f, right = 0.f;
    if (!stabilise) {
      front = y * c_.limitDeg;
      right = x * c_.limitDeg;
    } else if (imuOk) {
      const float eF = leanFront - y * c_.maxLeanDeg, eR = leanRight - x * c_.maxLeanDeg;
      if (o.flight.armed && o.flight.throttle > c_.minControlThrottle) {
        iF_ = std::clamp(iF_ + c_.ki * eF * in.dt, -c_.iLimitDeg, c_.iLimitDeg);
        iR_ = std::clamp(iR_ + c_.ki * eR * in.dt, -c_.iLimitDeg, c_.iLimitDeg);
      } else { iF_ = iR_ = 0.f; }
      front = -(c_.kp * eF + c_.kd * rateFront + iF_);      // prop end moves opposite to the lean: pushes the top back
      right = -(c_.kp * eR + c_.kd * rateRight + iR_);
      // The pilot's setpoint needs no sign change: a wanted lean to the front first swings the prop end front, then holds it.
    }
    front = std::clamp(front, -c_.limitDeg, c_.limitDeg);
    right = std::clamp(right, -c_.limitDeg, c_.limitDeg);
    const float step = c_.slewDegPerS * in.dt;
    sF_ += std::clamp(front - sF_, -step, step);
    sR_ += std::clamp(right - sR_, -step, step);
    o.swingFront = sF_;
    o.swingRight = sR_;
    return o;
  }

 private:
  Tvc1Config c_;
  PhoneMode phone_;
  float iF_ = 0, iR_ = 0, sF_ = 0, sR_ = 0;
};

}  // namespace tvc
