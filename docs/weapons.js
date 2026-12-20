// Sample the weapon in the hand's coordinate system. p is distance along
// the shaft and q is distance across it, positive on the clockwise side.
const rigWeapons = (() => {
  const lights = ["iuglj", "iuglj", "PVQML", "CYFZI"];

  function draw(pose, config, pen) {
    const [x, y] = pose.hand;
    const { weapon } = config;
    const angle = pose.angle * Math.PI / 180;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const [shade, mid, glow, light, shine] = lights[pose.phase] || lights[0];
    const dagger = weapon === "dagger", spear = weapon === "spear";
    const pommel = spear ? -7 : dagger ? -3.5 : -4;
    const jewel = spear ? 12 : dagger ? 3 : weapon === "sword" ? 3.3 : 13;

    function metal(p, q) {
      const width = Math.abs(q);
      // Leather grip, capped with brass.
      if (p >= pommel - .85 && p < pommel + .8 && width < 1.45)
        return q < -.3 ? "K" : q < .5 ? "J" : "H";
      if (p < pommel + .6) return;

      if (weapon === "sword" || dagger) {
        const extent = dagger ? 3.5 : 3.65;
        const guard = jewel + (dagger ? -.32 : .25) * width;
        if (width < extent && Math.abs(p - guard) < 1.12)
          return p > guard ? "K" : "H";
        if (p < jewel) return width < .95 ? "N" : undefined;
        const reach = dagger ? 12 : 17;
        const taper = (reach + 1 - p) * (dagger ? .35 : .49);
        if (p > reach + .42 || width >= Math.min(dagger ? 1.85 : 1.55, taper)) return;
        if (p > reach - 3) return q < .2 ? "w" : glow;
        if (q < -.42) return "w";
        if (Math.abs(p + .51*q - 5.8) < .7) return glow;
        return q <= .45 ? light : pose.phase === 1 ? glow : shade;
      }

      // A wrapped wooden haft connects the grip to the socket.
      if (p < 10 && width < 1.08) {
        if (Math.abs(p - 3.4) < .86 || Math.abs(p - 9.1) < .7)
          return q < .1 ? "K" : "J";
        return q < -.4 ? "J" : q < .45 ? "H" : "N";
      }
      if (spear) {
        if (p < 12.5 && width < 1.45) return q < 0 ? "E" : "A";
        if (p >= 11.5 && p <= 20.4 && width < Math.min(2.6, (21-p)*.39, (p-10.4)*.87)) {
          if (width < .55) return light;
          if (q < 0) return "w";
          return width > 1.4 ? shade : glow;
        }
        return;
      }

      // Raised central band around the eye of the axe or hammer.
      const d = Math.abs(p - 13);
      if (width < 1.65 && d < 3.5) return d > 2.1 ? "H" : q < 0 ? "K" : "J";
      if (weapon === "hammer") {
        // Broad striking faces with bevelled corners and luminous channels.
        if (width > 5.45 || d > 3.62 || width+d > 8.32) return;
        if (width > 4.4) return p > 12 ? shine : "E";
        if (width > 3.35) return d > 2.15 ? "U" : glow;
        if (d > 2.5) return p > 13 ? "E" : "A";
        return d + width < 4 ? mid : "A";
      }
      if (weapon === "axe") {
        // A swept beard on the cutting side and a short pick on the back.
        if (q < -1.5 && width + d*1.35 < 5.7) return p > 13 ? "T" : "U";
        if (q <= 1.5 || p < 10.5 - 1.05*(q-1.5) || p > 16.8) return;
        const edge = 6.2 - .068*(p-12)**2;
        if (q > edge) return;
        if (edge-q < 1.12) return "w";
        if (edge-q < 2.1) return glow;
        return p > 14.5 ? "E" : p > 10.5 ? "U" : shade;
      }
    }

    const pixels = [];
    const radius = spear ? 21 : dagger ? 13 : 18;
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const color = metal(dx*cos + dy*sin, dy*cos - dx*sin);
        if (color) pixels.push([x+dx, y+dy, color]);
      }
    }
    // Derive a continuous one-pixel outline after rotation.
    for (const [px, py] of pixels) {
      pen(px-1, py, "k");
      pen(px+1, py, "k");
      pen(px, py-1, "k");
      pen(px, py+1, "k");
    }
    for (const [px, py, color] of pixels) pen(px, py, color);
    const cx = x + Math.round(jewel*cos), cy = y + Math.round(jewel*sin);
    pen(cx, cy-1, "K");
    pen(cx-1, cy, shade);
    pen(cx+1, cy, "H");
    pen(cx, cy+1, "H");
    pen(cx, cy, glow);
  }

  return {draw};
})();
