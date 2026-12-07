// Colours for the 3D viewers: the site's accent for what moves the rocket, neutrals for everything else, thin outlines.
const NEUTRAL = {
  light: { frame: 0xa9a9b3, light: 0xd8d8df, dark: 0x55555e, edge: 0x111113 },
  dark: { frame: 0xa6a2a8, light: 0xd6d2ca, dark: 0x75757f, edge: 0x121214 },
};
const roleOf = (id) => {
  if (/pushrod|rods?$|legs|feet|battery|brain|electronic|esc|board|strut|screw/i.test(id)) return 'dark';
  if (/servo|motor-?(?!plate)|prop(?!.*disc)|pinion|sector|horn|gear/i.test(id) && !/plate|mount/i.test(id)) return 'accent';
  if (/plate|deck|ring|guard|disc/i.test(id)) return 'light';
  return 'frame';
};

/** entries: [{ id, mat, meshes }]. Colours them now and again whenever the theme changes. */
export function paint(T, entries) {
  const edge = new T.LineBasicMaterial({ transparent: true, opacity: 0.45 });
  for (const e of entries) {
    if (e.id === 'neck') continue;                                 // it bends: no static outline
    for (const m of e.meshes) m.add(new T.LineSegments(new T.EdgesGeometry(m.geometry, 32), edge));
  }
  const apply = () => {
    const dark = window.TVCTheme.get() === 'dark', n = NEUTRAL[dark ? 'dark' : 'light'], accent = window.TVCTheme.three().accent;
    edge.color.setHex(n.edge);
    for (const e of entries) { const r = roleOf(e.id); e.mat.color.setHex(r === 'accent' ? accent : n[r]); }
  };
  addEventListener('themechange', apply);
  apply();
}
