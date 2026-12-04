# V5: Side-servo pushrod gimbal

Servos stand beside the motor and pull short upright rods. A two-axis thrust-vectoring mechanism for one 28 mm class motor, tilting ±8° on both axes, clamped to a stand.

[Interactive 3D model](../../web/mech.html?m=v5) · [All print files (zip)](../../hardware/v5/v5-files.zip)

![assembled](../../hardware/v5/drawings/assembled.svg)

![exploded](../../hardware/v5/drawings/exploded.svg)

## Why you might build it
- Good: Short stiff rods; servos stay low and easy to reach.
- Cost: The two axes affect each other a little (the servo table corrects it).
- Servo travel for ±8° of tilt: A ±39°, B ±38.9°
- Pushrod length between hole centres: A 28.1 mm, B 28.1 mm

## Parts
Printed (PETG, 0.2 mm layers, 4 walls, 40 % infill):

| File | Part | Size (mm) |
|---|---|---|
| [base.stl](../../hardware/v5/print/base.stl) | Mounting ring + two servo posts | 69 × 69 × 66 |
| [ring.stl](../../hardware/v5/print/ring.stl) | Gimbal ring | 50 × 50 × 10 |
| [carrier.stl](../../hardware/v5/print/carrier.stl) | Motor carrier with two lugs | 67 × 64 × 60 |

Bought: 2212-class motor (28 mm, 16 × 19 mm M3 holes, for example 2200 KV), 5 inch propeller, 30 A ESC, ESP32 DevKit, MPU-6050 or MPU-9250, 3S LiPo, 5 V 3 A BEC, 2 × MG90S, 2 × pushrod (1.5 mm wire), 4 × M3 × 10 pivot screws, M3 × 6 motor screws, 47 kΩ and 10 kΩ resistors.

## Assembly
1. **Print.** Print the mounting ring, gimbal ring and carrier.
2. **Gimbal.** Hang the carrier in the ring on two M3 screws, then the ring in the mounting ring on two M3 screws. Tighten until there is no play but the gimbal still swings under its own weight.
3. **Servos.** Screw both servos to their posts, shafts pointing outward. Power the ESP32 and both servos, leave the wheel centred, and fit the horns so the mechanism sits straight.
4. **Rods.** Bend two pushrods from 1.5 mm steel wire with a Z-bend at each end, to the length in the guide. Hook each rod from the outer hole of a servo horn to the lug on the carrier.
5. **Motor.** Fit the motor under the carrier with four M3 × 6. Propeller off.

## Wiring
![circuit](../../hardware/v5/drawings/circuit.svg)

| From | To |
|---|---|
| Battery + / − | switch, ESC power, BEC input |
| BEC 5 V / GND | ESP32 VIN / GND, both servos red / brown |
| GPIO25 | ESC signal (leave the ESC's red 5 V wire unconnected) |
| GPIO26 | servo A signal |
| GPIO27 | servo B signal |
| GPIO21 / GPIO22 / 3V3 / GND | IMU SDA / SCL / VCC / GND |
| Battery + through 47 kΩ, 10 kΩ to GND | GPIO34 (battery voltage) |

## Controller code
[firmware/mech](../../firmware/mech) with environment `v5`:

```
cd firmware/mech
pio run -e v5 -t upload
```

Join the Wi-Fi network TVC-MECH and open http://192.168.4.1. In direct mode the wheel tilts the motor; in stabilise mode the IMU (mounted flat on the fixed part, arrow to +X) tilts it against the lean of the stand. The servo angles come from `mech_table.h`, generated from this CAD, so the linkage geometry is already corrected.

## Bench checks (propeller off)
1. Set `SERVO1_CENTRE_US` and `SERVO2_CENTRE_US` so the motor hangs straight.
2. Move the wheel right: the propeller end must move right. Forward: it must move forward. Flip `SERVO1_SIGN` or `SERVO2_SIGN` if not.
3. Sweep to the corners: no binding, no buzzing, no wire pulled tight.
