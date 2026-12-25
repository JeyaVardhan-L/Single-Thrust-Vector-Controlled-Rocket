# What would it take to survive a harder push?

RK-1 as drawn lands after a 1.25 N push and never after a 2 N one. This study changes one thing at a time and flies it
again. It is simulation on tuning seeds 40 to 99; the held-out benchmark seeds are not used.

```bash
uv run python -m tvcsim.push_study     # writes summary.json and push.png
```

## Result: share of flights that still landed

| Change | 1.5 N | 2.0 N | 2.5 N | 3.0 N |
|---|---|---|---|---|
| RK-1 as drawn | 87 % | 0 % | 0 % | 0 % |
| Software only: full thrust while recovering | 2 % | 0 % | 0 % | 0 % |
| 30 % more thrust, used while recovering | 0 % | 0 % | 0 % | 0 % |
| Gimbal travel 9° instead of 6.5° | 100 % | 32 % | 0 % | 0 % |
| Gimbal travel 12° | 100 % | 93 % | 5 % | 0 % |
| **Battery moved to the top** | **100 %** | **100 %** | **82 %** | 7 % |
| **Battery on top and 9°** | **100 %** | **100 %** | **100 %** | **70 %** |
| Battery on top, 9° and full thrust while recovering | 100 % | 100 % | 55 % | 8 % |

![share of flights that landed against push strength](push.png)

## Why

A push at the top of the stack sets the vehicle spinning. The gimbal can only stop it so fast, and it must do so before
the tilt passes 30°. Moving the battery from the middle to the top raises the centre of mass 33 mm. That makes the
gimbal's lever longer (78 to 111 mm) and the vehicle slower to spin (inertia 0.019 to 0.028 kg m²).

More thrust was expected to help and did not: the extra thrust also pushes a tilted vehicle harder sideways and upward.

## Before acting on it

- **The battery move is not drawn in the CAD.** The top plate carries the antennas; they need a new place. The tip-over
  angle would fall from 27.8° to about 25.7° (estimate), still above the 25° requirement. Rod bending and vibration with
  a mass on top have not been looked at.
- **9° is nearly possible as drawn.** The CAD check at 9° finds one failure: 9 mm of propeller clearance where 12 are
  required.
- **12° is not possible as drawn:** the servo horns hit the frame and the propeller comes within 2 mm.
- Each variant uses the same PID gains, scaled by the controller to its inertia and lever arm. None was retuned.
