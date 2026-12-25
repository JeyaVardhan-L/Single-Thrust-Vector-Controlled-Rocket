// The few RK-1 figures the theory page's interactive figures start from. The geometry itself lives in scripts/cad/rk1.mjs.
export const ROCKET = {
  gimbalRangeDeg: 7,                                       // mechanical limit of each gimbal axis
  gear: { module: 1, pinionTeeth: 20, sectorTeeth: 46 },   // the geared example, at RK-1's linkage ratio of 2.3 : 1
};
export const GEAR_RATIO = ROCKET.gear.sectorTeeth / ROCKET.gear.pinionTeeth;
