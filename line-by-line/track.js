// Line by Line: plain helpers for the track's shape, used by index.html (moved out of it on
// 11 Dec 2026 to keep it under 800 lines). A line's shape is a list of [lat, lon] points (path),
// with how far along the line each point is, in metres (pc, worked out in index.html with dm).

// Unpack a track shape. build_network.py packs each line's points into a short string the way
// Google Maps does ("encoded polyline"): every point is the step from the one before, in 5-bit
// pieces, each piece a letter. It makes the map file about a third of the size.
// https://developers.google.com/maps/documentation/utilities/polylinealgorithm
function decodePath(text){
  const out = []; let i = 0, lat = 0, lon = 0;
  const next = () => { let n = 0, shift = 0, b; // one number: 5 bits a letter, lowest first
    do { b = text.charCodeAt(i++) - 63; n |= (b & 0x1f) << shift; shift += 5; } while(b >= 0x20);
    return n & 1 ? ~(n >> 1) : n >> 1; }; // the lowest bit says if it's negative
  while(i < text.length){ lat += next(); lon += next(); out.push([lat/1e5, lon/1e5]); }
  return out;
}

// Metres between two [lat, lon] points (near enough over a short step)
const dm = (a,b) => { const k = Math.cos((a[0]+b[0])/2*Math.PI/180); return Math.hypot((b[1]-a[1])*111320*k, (b[0]-a[0])*110540); };

// Point on a line's track at a given distance along it
function posAt(ln,p){
  const pc = ln.pc; let lo = 0, hi = pc.length-1;
  if(p <= 0) return ln.path[0]; if(p >= pc[hi]) return ln.path[hi];
  while(hi-lo > 1){ const mid = (lo+hi)>>1; if(pc[mid] <= p) lo = mid; else hi = mid; }
  const f = (p-pc[lo])/((pc[hi]-pc[lo])||1), a = ln.path[lo], b = ln.path[hi];
  return [a[0]+(b[0]-a[0])*f, a[1]+(b[1]-a[1])*f];
}
// The track shape between two distances along a line
function slice(ln,c0,c1){
  const out = [posAt(ln,c0)];
  ln.pc.forEach((d,i) => { if(d > c0 && d < c1) out.push(ln.path[i]); });
  out.push(posAt(ln,c1)); return out;
}
// Space out trains that share a stretch: each group is the trains on one (a line can have more than
// one stretch). A train too close to the one in front slows down a little, one too far behind speeds up
// (t.f: 0.5 to 1.5 times its usual speed).
function headway(groups){
  groups.forEach(g => {
    const cyc = 2*(g[0].b-g[0].a);
    g.forEach(t => t.ph = t.dir>0 ? t.p-t.a : cyc-(t.p-t.a));
    const s = [...g].sort((x,y) => x.ph-y.ph), target = cyc/g.length;
    s.forEach((t,k) => { const gap = k+1 < s.length ? s[k+1].ph - t.ph : s[0].ph + cyc - t.ph; t.f = Math.max(.5, Math.min(1.5, 1 + .8*(gap-target)/target)); });
  });
}
