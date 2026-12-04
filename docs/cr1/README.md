# CR-1: a contra-rotating unit from two ordinary motors

A stand-in for a CRM2413-type motor, made from motors you already have. It is the part to get right before a new airframe is drawn around it.

[3D view](../../web/cr1.html) · [cut files](../../hardware/cr1/cr1-files.zip)

![Exploded drawing](../../hardware/cr1/drawings/six-exploded.svg)

## 1. Layout

The upper motor hangs shaft-down, the lower motor stands shaft-up, and both propellers sit between them. Two identical flat "spiders" are clamped by three threaded rods with tube spacers, 13 mm outside the propeller tips.

A real contra-rotating motor has one shaft inside the other and needs no outer frame. This unit needs the three rods: that is the price of using ordinary motors.

## 2. Pick the size

| | Mini, 5 inch | 6 inch | 10 inch |
|---|---|---|---|
| Motors | 2 x 2205 or 2212, about 2200KV | 2 x 2212, 2200KV | 2 x A2212, 1000KV |
| Props | 5045, one CW and one CCW | 6 x 4 or 6 x 3, one CW and one CCW | 1045, one CW and one CCW |
| Battery, ESCs | 3S, 2 x 30 A | 3S, 2 x 30 A | 3S, 2 x 30 A |
| Spacers / rods | 120 / 144 mm | 125 / 149 mm | 135 / 159 mm |
| Good for | the smallest vehicle | small slim vehicle | more thrust for the same current |

**The mini needs motors with the same 16 x 19 mm mounting holes, or a changed hole pattern in `scripts/cad/cr1.mjs`. Never put a 10 inch prop on a 2200KV motor**: it overloads the motor and ESC. Use two motors of the same type in one unit.

Thrust is not stated here on purpose: cheap motors vary a lot, and the lower prop works in the upper prop's wash. Measure it (section 6).

## 3. Buy and cut

| Part | Qty |
|---|---|
| 5 mm birch plywood: `spider-5in`, `spider-6in` or `spider-10in` | 2 |
| 5 mm birch plywood: `stand-beam`, glued as two layers | 2 |
| M4 threaded rod, M4 nylock nuts | 3 rods, 6 nuts |
| Tube, 8 mm outside, bore 4.3 mm or more | 3 equal lengths |
| M3 x 10 screws for the motors | 8 |
| M3 x 25 screws and nuts, unit to beam | 2 |
| A door hinge, an M4 bolt (scale foot), a wooden block, a clamp, a kitchen scale | 1 each |

**Measure first:** from the motor's mounting face to the middle of the propeller, with your prop adapter. The files assume 45 mm. If yours differs, change `baseToProp` in `scripts/cad/cr1.mjs` and run `npm run cr1`.

## 4. Assemble

1. Cut the three spacer tubes together and sand them to the same length (within 0.2 mm).
2. Bolt one motor to each spider with four M3 screws and thread-lock. The holes fit the 16 x 19 mm cross pattern; check yours.
3. Pass the rods through the bottom spider, fit nuts, slide on the tubes, fit the top spider and nuts. Tighten a little at a time.
4. Sight down the unit: both shafts must line up. Spin each shaft by hand.
5. Route the lower motor's wires up the outside of one rod and tie them every 30 mm, so they cannot reach a prop.

## 5. Wire and flash

Same electronics and code as [V4](../v4/README.md): ESC upper on GPIO25, ESC lower on GPIO14, [`firmware/v4`](https://github.com/JeyaVardhan-L/Single-Thrust-Vector-Controlled-Rocket/tree/main/firmware/v4). Servos and IMU are not needed yet. Use **bench mode** on the phone page. Circuit: [diagram](../../hardware/v4/drawings/circuit.svg).

## 6. Test, in this order

Stand behind a shield, wear eye protection, keep hands and wires clear.

| | Do | Must see |
|---|---|---|
| 1 | Props off, arm, lowest throttle | the two motors turn opposite ways seen from above (swap two wires of one motor if not) |
| 2 | Fit one CW and one CCW prop so each pushes air **down** | paper under the unit is blown down by each motor alone |
| 3 | Check by hand | at least 5 mm everywhere between blades, rods and wires |
| 4 | Mount on the stand (below), 20 % throttle for 10 s | no rattle, no part moving |
| 5 | Feel and tighten | screws and nuts still tight, prop adapters tight |
| 6 | Steps of 10 % up to full, 5 s each | write down scale reading, current, battery voltage, motor temperature |

Stop if a motor is too hot to touch, current passes the ESC or motor rating, or anything vibrates.

**Stand:** screw the hinge under the middle of the beam and to a block at the table edge, so one end sticks out 230 mm. Bolt the unit under that end. Put the M4 foot bolt at the other end on the scale and tie a weight there, a little heavier than the unit. Zero the scale. With power on, the reading is the thrust.

## 7. What decides the next step

The vehicle needs **measured thrust at least 1.5 x its weight**. With the unit's thrust known, the airframe (long thin legs, slim body, gimbal above the upper motor) can be sized to fit. Send the table from step 6.
