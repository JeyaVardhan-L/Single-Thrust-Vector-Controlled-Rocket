# Wiring: RK-1

Pin map source of truth: [`firmware/rocket/include/pins.h`](../firmware/rocket/include/pins.h). Nothing has been wired or
powered yet.

```mermaid
flowchart LR
  BAT[3S 2200 mAh] --> SW[Arming loop] --> PDB[Power leads + capacitors]
  PDB --> ESCA[ESC A] --> M1[Motor winding A, front prop]
  PDB --> ESCB[ESC B] --> M2[Motor winding B, rear prop]
  PDB --> BEC[Servo regulator 8.4 V] --> SV[Two gimbal servos]
  PDB --> REG[5 V regulator] --> MCU[Teensy 4.1]
  MCU -->|pins 2, 5| ESCA & ESCB
  MCU -->|pins 3, 4| SV
  MCU --- IMU & RX[ELRS receiver] & GNSS[GNSS pair] & FLOW[Flow + range]
```

| Pin | Function | Connected to |
|---|---|---|
| 10 / 11 / 12 / 13 | SPI0 CS / MOSI / MISO / SCK | ICM-42688-P |
| 9 | IMU interrupt | ICM-42688-P INT1 |
| 0 / 1 | Serial1 RX / TX, 420 000 baud | ELRS receiver (CRSF) |
| 7 / 8 | Serial2 RX / TX | GNSS receiver (no driver written yet) |
| 2 / 5 | ESC signals, 400 Hz PWM | the two motor channels |
| 3 / 4 | Servo axis 1 / axis 2 | gimbal servos |
| 24 | Remove-before-flight sense | pull-up; inserted pin grounds it |
| 25 | Arm switch | pull-up; on grounds it |
| 38 | Pack voltage | divider to the ADC; set the ratio for 3S before trusting it |
| 6 / 28 | Buzzer / status LED | |

## Rules

- The arming loop breaks the battery lead. It goes in last and comes out first.
- ESC signal lines get 10 kΩ pull-downs so a floating pin never commands thrust.
- Props off for every wiring test; motor leads unplugged when testing software.
- Motor leads leave a slack loop at the gimbal. Move both axes through 7° and check that nothing pulls.
- Keep motor leads at least 20 mm from the IMU and the receiver antenna.
