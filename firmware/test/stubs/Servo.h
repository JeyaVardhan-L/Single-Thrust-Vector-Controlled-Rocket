// Host stand-in for the Teensy Servo API (declarations only), see Arduino.h.
#pragma once
class Servo {
 public:
  void attach(int pin, int minUs, int maxUs);
  void writeMicroseconds(int us);
};
