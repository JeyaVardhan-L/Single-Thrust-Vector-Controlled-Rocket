// Host stand-in for the Arduino/Teensy API, declarations only: lets tests/test_firmware.py build
// firmware/rk1-c/src/main.cpp without the Teensy toolchain. firmware/test/bench_sim.cpp defines them.
#pragma once
#include <cstddef>
#include <cstdint>

#define LOW 0
#define HIGH 1
#define INPUT 0
#define OUTPUT 1
#define INPUT_PULLUP 2
#define MSBFIRST 1
#define SPI_MODE0 0
#define constrain(x, lo, hi) ((x) < (lo) ? (lo) : ((x) > (hi) ? (hi) : (x)))

void pinMode(int pin, int mode);
int digitalRead(int pin);
void digitalWrite(int pin, int value);
void analogWrite(int pin, int value);
void analogWriteResolution(int bits);
void analogWriteFrequency(int pin, float hz);
uint32_t micros();
uint32_t millis();
void delay(uint32_t ms);
void delayMicroseconds(uint32_t us);

struct HardwareSerialStub {
  void begin(uint32_t baud);
  int available();
  int read();
  int availableForWrite();
  size_t println(const char* s);
  int printf(const char* fmt, ...) __attribute__((format(printf, 2, 3)));
};
extern HardwareSerialStub Serial, Serial1, Serial2;
