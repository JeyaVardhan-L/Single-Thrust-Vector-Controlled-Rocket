// Single source of truth for geometry (millimetres) and key design parameters.
// The three.js models, the tutorials and the docs all quote these numbers.
// Coordinate system for the 3D models: Y is up, ground is y = 0, X/Z are horizontal.

export const ROCKET = {
  name: 'RK-1 TVC Rocket',
  frameSize: 110,         // square frame outer size
  frameThickness: 4,
  rodOffset: 47,          // rod position from axis (x and z), 4 rods on the diagonals
  rodRadius: 3,           // 6 mm rods
  rodBottomY: 135,           // 8 mm below the gimbal mount; rod length 400 mm
  rodTopY: 535,
  gimbalY: 150,           // gimbal pivot height
  landingFrameY: 238,
  landingFrameSize: 133,  // diamond: rotated 45 deg, corners on the leg axes
  batteryFrameY: 322,
  pcbFrameY: 406,
  telemetryFrameY: 490,
  motorTube: { od: 32, id: 29, length: 200, y0: 52 },
  gear: { module: 1, pinionTeeth: 18, sectorTeeth: 36 }, // ratio 2:1  (CAD: gear36t1, gear36t2)
  gimbalRangeDeg: 7,      // mechanical gimbal limit each axis
  legs: 4,
  legHingeRadius: 94,
  legHingeY: 238,
  footRadius: 255,
  legRadius: 4,
};

export const GEAR_RATIO = ROCKET.gear.sectorTeeth / ROCKET.gear.pinionTeeth;
