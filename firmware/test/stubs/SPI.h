// Host stand-in for the Teensy SPI API (declarations only), see Arduino.h.
#pragma once
#include <Arduino.h>

struct SPISettings {
  SPISettings(uint32_t clock, int bitOrder, int dataMode);
};
class SPIClass {
 public:
  void begin();
  void beginTransaction(const SPISettings& s);
  void endTransaction();
  uint8_t transfer(uint8_t v);
};
extern SPIClass SPI;
