import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
let remote;
const places = new Map();
function remember(layers, x, y, z) {
  const layer = layers.place;
  if (!layer) return;
  for (let i = 0; i < layer.length; i++) {
    const feature = layer.feature(i);
    const name = feature.properties.name;
    if (!name) continue;
    const point = feature.loadGeometry()[0][0];
    const position = L.CRS.EPSG3857.pointToLatLng(
      L.point(
        x + point.x / layer.extent,
        y + point.y / layer.extent,
      ).multiplyBy(512),
      z + 1,
    );
    places.set(name, position);
  }
}
window.placeName = (point) => {
  let closest = "",
    distance = 3500;
  for (const [name, position] of places) {
    const d = position.distanceTo(point);
    if (d < distance) {
      distance = d;
      closest = name;
    }
  }
  return closest;
};
async function getTile({ x, y, z }) {
  const local = z === 12 && x >= 2417 && x <= 2420 && y >= 2043 && y <= 2045;
  if (!local)
    remote ??= fetch("https://tiles.openfreemap.org/planet")
      .then((r) => r.json())
      .then((data) => data.tiles[0]);
  const url = local
    ? "tiles/" + x + "-" + y + ".pbf"
    : L.Util.template(await remote, { x, y, z });
  const response = await fetch(url);
  if (!response.ok) throw Error("Map unavailable");
  return new VectorTile(
    new PbfReader(new Uint8Array(await response.arrayBuffer())),
  ).layers;
}
function paint(ctx, layers, z) {
  ctx.scale(2, 2);
  function draw(name, style) {
    const layer = layers[name];
    if (!layer) return;
    const scale = 512 / layer.extent;
    for (let i = 0; i < layer.length; i++) {
      const f = layer.feature(i);
      const props = f.properties;
      const color = style(props.class, props);
      if (!color) continue;
      ctx.beginPath();
      for (const line of f.loadGeometry()) {
        line.forEach(({ x, y }, index) =>
          index
            ? ctx.lineTo(x * scale, y * scale)
            : ctx.moveTo(x * scale, y * scale),
        );
      }
      if (Array.isArray(color)) {
        ctx.strokeStyle = color[0];
        ctx.lineWidth = color[1];
        ctx.stroke();
      } else {
        ctx.fillStyle = color;
        ctx.fill("evenodd");
      }
    }
  }
  draw(
    "landuse",
    (c) =>
      ({
        residential: "#20252b",
        commercial: "#272a32",
        industrial: "#292e34",
        grass: "#1d3932",
        cemetery: "#203f33",
        recreation_ground: "#254737",
      })[c],
  );
  draw("landcover", (c) => (c === "wood" ? "#1a3b31" : "#203830"));
  draw("park", () => "#1f4034");
  draw("water", () => "#133950");
  draw("waterway", () => ["#163951", 2]);
  if (z >= 14) draw("building", () => "#30343a");
  const widths = {
    motorway: 5,
    trunk: 4.5,
    primary: 4,
    secondary: 3.3,
    tertiary: 2.6,
    minor: 1.6,
    service: 1,
    path: 0.65,
  };
  draw("transportation", (c) => {
    const w = widths[c] || 0.7;
    return [
      w >= 3 ? "#535961" : w >= 2 ? "#414950" : w > 1 ? "#353c44" : "#2d333b",
      w * (z > 12 ? 1.5 : 1),
    ];
  });
  const labels = [];
  for (const name of ["place", "transportation_name"]) {
    const layer = layers[name];
    if (!layer) continue;
    for (let i = 0; i < layer.length; i++) {
      const f = layer.feature(i),
        p = f.properties;
      const road = name !== "place";
      if (
        !p.name ||
        (road &&
          !["primary", "trunk", "secondary", "motorway"].includes(p.class))
      )
        continue;
      const points = f.loadGeometry()[0],
        mid = Math.floor(points.length / 2);
      const x = (points[mid].x * 512) / layer.extent,
        y = (points[mid].y * 512) / layer.extent;
      if (
        x < 32 ||
        x > 480 ||
        y < 10 ||
        y > 502 ||
        labels.some((a) => Math.abs(x - a.x) < 95 && Math.abs(y - a.y) < 52)
      )
        continue;
      labels.push({ x, y });
      ctx.save();
      ctx.translate(x, y);
      if (road && mid) {
        const prev = points[mid - 1];
        ctx.rotate(
          Math.atan((points[mid].y - prev.y) / (points[mid].x - prev.x)),
        );
      }
      const city = p.class === "city";
      ctx.font = city
        ? "bold 21px sans-serif"
        : road
          ? "11px sans-serif"
          : "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = road ? "#858e97" : city ? "#c4ccd3" : "#a2abb3";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#242a30";
      const label = road ? p.name : p.name.toUpperCase();
      ctx.strokeText(label, 0, 0);
      ctx.fillText(label, 0, 0);
      ctx.restore();
    }
  }
}
window.baseMap = () =>
  new (L.GridLayer.extend({
    createTile(coords, done) {
      const tile = document.createElement("canvas");
      tile.width = tile.height = 1024;
      const ctx = tile.getContext("2d");
      const z = coords.z - 1;
      getTile({ ...coords, z })
        .then((layers) => {
          remember(layers, coords.x, coords.y, z);
          paint(ctx, layers, z);
          done(null, tile);
        })
        .catch(async (error) => {
          remote = null;
          const factor = 2 ** (z - 12);
          const x = Math.floor(coords.x / factor),
            y = Math.floor(coords.y / factor);
          if (factor <= 1 || x < 2417 || x > 2420 || y < 2043 || y > 2045)
            return done(error, tile);
          try {
            const layers = await getTile({ x, y, z: 12 });
            ctx.translate(
              -(coords.x % factor) * 1024,
              -(coords.y % factor) * 1024,
            );
            ctx.scale(factor, factor);
            paint(ctx, layers, 12);
            done(null, tile);
          } catch {
            done(error, tile);
          }
        });
      return tile;
    },
  }))({
    tileSize: 512,
    maxNativeZoom: 15,
    maxZoom: 19,
    minZoom: 2,
    attribution: "© OpenStreetMap · OpenFreeMap · OpenMapTiles",
  });
