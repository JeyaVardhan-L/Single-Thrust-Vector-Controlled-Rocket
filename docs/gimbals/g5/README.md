# Gimbal 5: Flexing-neck thruster

The motor hangs on a bending neck and is pulled by two long thin rods. Two axes, ±8°. It is the steering heart of the [V7 build](../../v7/README.md).

[Interactive 3D model](../../../web/model.html?m=g5) · [All print files (zip)](../../../hardware/gimbals/g5/g5-files.zip)

![assembled](../../../hardware/gimbals/g5/drawings/assembled.svg)

![exploded](../../../hardware/gimbals/g5/drawings/exploded.svg)

## Why you might build it
- Good: No bearings or pivot screws; very light.
- Cost: The neck is a wear part and bends sideways under load, so its pivot point is only approximate.
- Servo travel for ±8° of tilt: A ±28.6°, B ±28.4°
- Pushrod length between hole centres: A 113.0 mm, B 113.0 mm

## Parts
Printed (PETG, 0.2 mm layers, 4 walls, 40 % infill):

| File | Part | Qty | Size (mm) |
|---|---|---|---|
| [base.stl](../../../hardware/gimbals/g5/print/base.stl) | Top disc with two servo seats | 1 | 80 × 80 × 41 |
| [neck.stl](../../../hardware/gimbals/g5/print/neck.stl) | Flexing neck | 1 | 22 × 22 × 62 |
| [carrier.stl](../../../hardware/gimbals/g5/print/carrier.stl) | Motor carrier with two lugs | 1 | 50 × 50 × 52 |

Bought: 2212-class motor (28 mm, 16 × 19 mm M3 holes), 5 inch propeller, 30 A ESC, ESP32 DevKit, MPU-6050 or MPU-9250, 3S LiPo, 5 V 3 A BEC, 2 × MG90S, 2 × pushrod (1.5 mm wire), M3 × 6 motor screws, 47 kΩ and 10 kΩ resistors.

## Assembly
1. **Print.** Print the parts listed below.
2. **Neck.** Print the neck in nylon or PETG, solid, standing up. Glue its top under the disc, centred, and the carrier cap onto its bottom. Let it cure fully.
3. **Servos.** Screw both servos to the seats on the disc. Power the ESP32 and both servos, leave the wheel centred, and fit the horns so the gimbal sits straight.
4. **Rods.** Bend two pushrods from 1.5 mm steel wire with a Z-bend at each end, to the length in the guide. Hook each rod from the outer hole of a servo horn to the lug low on the carrier.
5. **Motor.** Fit the motor under the carrier with four M3 × 6. Propeller off.

## Wiring
![circuit](../../../hardware/gimbals/g5/drawings/circuit.svg)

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
[firmware/mech](../../../firmware/mech) with environment `v7`:

```
cd firmware/mech
pio run -e v7 -t upload
```

Join the Wi-Fi network TVC-MECH and open http://192.168.4.1. In direct mode the wheel tilts the thrust; in stabilise mode the IMU (flat, arrow to +X) tilts it against the lean. The servo angles come from `mech_table.h`, generated from this CAD, so the linkage geometry is already corrected.

## Bench checks (propellers off)
1. Set `SERVO1_CENTRE_US` and `SERVO2_CENTRE_US` so the motor hangs straight.
2. Move the wheel right: the lower end must move right. Forward: it must move forward. Flip `SERVO1_SIGN` or `SERVO2_SIGN` if not.
3. Sweep to the corners: no binding, no buzzing, no wire pulled tight.
