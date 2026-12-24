// Hardware watchdog for Teensy 4.x (i.MX RT1062 RTWDOG, "WDOG3"), on its own 32 kHz clock.
//
// It covers what the safety supervisor cannot: a program that stops running. If the control loop
// does not call watchdogFeed() for the timeout, the chip resets. The pins stop driving pulses, and
// the ESCs are expected to cut the motors on signal loss (check that at the bench, stage 1).
//
// Register sequence as in the widely used WDT_T4 library (tonton81/WDT_T4, Watchdog_t4.tpp).
// Not yet run on a board. On a PC the three functions are only declared; the simulated board in
// firmware/test/bench_sim.cpp defines them.
#pragma once
#include <Arduino.h>

#ifdef __IMXRT1062__

inline bool watchdogCausedReset() {
  const bool was = SRC_SRSR & SRC_SRSR_WDOG3_RST_B;
  SRC_SRSR = SRC_SRSR_WDOG3_RST_B;  // write 1 to clear, so the next boot reports its own cause
  return was;
}

inline void watchdogBegin(uint32_t timeoutMs) {
  IOMUXC_GPR_GPR16 |= 0x200000;       // needed for the reset to restart cleanly (as in WDT_T4)
  CCM_CCGR5 |= CCM_CCGR5_WDOG3(3);    // clock on
  __disable_irq();                    // the unlock window is only a few hundred clock cycles
  if (WDOG3_CS & WDOG_CS_CMD32EN) {
    WDOG3_CNT = 0xD928C520;
  } else {
    volatile uint16_t* cnt16 = reinterpret_cast<volatile uint16_t*>(IMXRT_WDOG3_ADDRESS + 4);  // CNT
    *cnt16 = 0xC520;
    *cnt16 = 0xD928;
  }
  WDOG3_WIN = 0;
  WDOG3_TOVAL = timeoutMs * 32;       // ticks of the 32 kHz low-power oscillator, at most 65535
  WDOG3_CS = WDOG_CS_FLG | WDOG_CS_UPDATE | WDOG_CS_CMD32EN | WDOG_CS_CLK(1) | WDOG_CS_EN;
  __enable_irq();
}

inline void watchdogFeed() {
  __disable_irq();
  WDOG3_CNT = 0xB480A602;
  __enable_irq();
}

#else

void watchdogBegin(uint32_t timeoutMs);
void watchdogFeed();
bool watchdogCausedReset();

#endif
