/*
  Visualization of East Baton Rouge crime incidents CSV.
  This sketch uses the same simple structure as the original grades example:
  - preload(): load the CSV (header included)
  - setup(): compute bounds and draw a point for each incident using lon/lat
  - draw(): empty (static visualization created in setup)

  Mapping decisions (simple, reproducible):
  - Position: longitude -> x, latitude -> y (mapped to canvas bounds)
  - Color: based on the "CRIME AGAINST" field (PERSON/PROPERTY/SOCIETY/OTHER)
  - Size: fixed small circle for each incident
  - Legend and a small top-left summary are drawn.
*/

let incidents; // p5.Table
let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
let categoriesGlobal = [];
let slices = []; // populated each frame: [{a0,a1,cat,cx,cy,r}]
let pieCx, pieCy, pieR;
let dataReady = false;

// load the CSV asynchronously in setup to avoid long blocking preload

function setup() {
  createCanvas(1000, 700);
  background(255);
  // start loading data asynchronously
  loadTable("East_Baton_Rouge_Parish_Combined_Crime_Incidents_20251117.csv", 'csv', 'header',
    function(tbl) {
      incidents = tbl;
      prepareData();
      dataReady = true;
    },
    function(err) {
      console.error('Failed to load CSV:', err);
    }
  );


function prepareData() {
  if (!incidents) return;
  const rows = incidents.getRowCount();
  print('Rows:', rows);

  // find geographic bounds (skip rows without coordinates)
  for (let i = 0; i < rows; i++) {
    const r = incidents.getRow(i);
    const lon = parseFloat(r.get('LONGITUDE'));
    const lat = parseFloat(r.get('LATITUDE'));
    if (!isNaN(lon) && !isNaN(lat)) {
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }
  }

  // fallback in case no valid coordinates were found
  if (!isFinite(minLon) || !isFinite(minLat)) {
    minLon = -91.3; maxLon = -90.9; // rough Baton Rouge bounds
    minLat = 30.33; maxLat = 30.62;
  }

  // aggregate simple counts for a small summary
  const counts = {};
  // count by 'CRIME AGAINST'
  for (let i = 0; i < rows; i++) {
    const r = incidents.getRow(i);
    const k = (r.get('CRIME AGAINST') || 'OTHER').toString().trim();
    counts[k] = (counts[k] || 0) + 1;
  }

  // build categories array with colors
  const colorMap = {
    'PERSON': color(230, 60, 60),
    'PROPERTY': color(60, 120, 230),
    'SOCIETY': color(80, 200, 120),
    'OTHER': color(120, 120, 120)
  };

  const categories = Object.keys(counts).map(k => {
    // if not a known category, put it in OTHER color
    const base = colorMap[k] ? colorMap[k] : colorMap['OTHER'];
    return { key: k, count: counts[k], color: base };
  });

  // prepare global categories and pie geometry (drawing happens in draw())
  categories.sort((a, b) => b.count - a.count);
  categoriesGlobal = categories;
  pieCx = width * 0.5;
  pieCy = height * 0.55;
  pieR = min(width, height) * 0.3;
}
}

function draw() {
  // redraw each frame so we can show hover tooltips
  background(245);
  fill(0);
  textSize(16);
  textAlign(LEFT, TOP);
  text('East Baton Rouge — Crime incidents (pie chart)', 10, 10);

  if (!dataReady) {
    // show loading message
    fill(0);
    textSize(14);
    textAlign(LEFT, TOP);
    text('Loading CSV data...', 10, 36);
    return;
  }

  if (!categoriesGlobal || categoriesGlobal.length === 0) return;

  // draw pie and capture slice positions
  slices = [];
  drawSimplePie(pieCx, pieCy, pieR, categoriesGlobal);

  // draw legend on the right
  drawLegend(categoriesGlobal);

  // detect hover over a slice
  const mx = mouseX;
  const my = mouseY;
  let hover = null;
  const dx = mx - pieCx;
  const dy = my - pieCy;
  const md = sqrt(dx * dx + dy * dy);
  if (md <= pieR) {
    // compute mouse angle
    let ma = atan2(dy, dx);
    // ensure ma in -PI..PI
    // slices angles are in radians relative to -HALF_PI start
    for (let i = 0; i < slices.length; i++) {
      const s = slices[i];
      let a0 = s.a0;
      let a1 = s.a1;
      // normalize both to -PI..PI by wrapping
      // handle wrap-around: if a1 < a0 then a1 += TWO_PI
      if (a1 < a0) a1 += TWO_PI;
      let ma2 = ma;
      if (ma2 < a0) ma2 += TWO_PI;
      if (ma2 >= a0 && ma2 <= a1) {
        hover = s;
        break;
      }
    }
  }

  // if hovering, draw tooltip and highlight the slice
  if (hover) {
    // highlight: draw slightly larger translucent arc
    noStroke();
    fill(255, 255, 255, 120);
    arc(pieCx, pieCy, (pieR + 8) * 2, (pieR + 8) * 2, hover.a0, hover.a1, PIE);
    // tooltip box near mouse
    const info = `${hover.cat.key}\nCount: ${hover.cat.count}`;
    drawTooltip(mx + 12, my + 12, info);
  }
}

function drawLegend(categories) {
  const legendX = width - 240;
  const legendY = 60;
  const legendW = 220;
  const legendH = max(120, categories.length * 22 + 40);
  fill(250, 250, 250, 230);
  stroke(200);
  rect(legendX, legendY - 20, legendW, legendH, 6);
  noStroke();
  fill(0);
  textSize(14);
  textAlign(LEFT, TOP);
  text('Legend', legendX + 12, legendY - 12);

  const total = categories.reduce((s, c) => s + c.count, 0);
  let ly = legendY + 4;
  textSize(12);
  for (let i = 0; i < categories.length; i++) {
    const c = categories[i];
    const pct = ((c.count / total) * 100).toFixed(1);
    // swatch
    fill(c.color);
    ellipse(legendX + 18, ly + 6, 12, 12);
    // text: key, count, pct
    fill(0);
    textAlign(LEFT, CENTER);
    text(`${c.key} — ${c.count} (${pct}%)`, legendX + 36, ly + 6);
    ly += 22;
  }
}

function drawTooltip(x, y, txt) {
  push();
  textSize(12);
  textAlign(LEFT, TOP);
  const lines = txt.split('\n');
  let w = 0;
  for (const line of lines) {
    w = max(w, textWidth(line));
  }
  const h = lines.length * 16 + 8;
  fill(255, 250);
  stroke(0);
  rect(x, y, w + 12, h, 6);
  noStroke();
  fill(0);
  let ty = y + 6;
  for (const line of lines) {
    text(line, x + 6, ty);
    ty += 16;
  }
  pop();
}

// ----------------------
// 3D Pie/Column helper
// ----------------------
// simple 2D pie chart
function drawSimplePie(cx, cy, r, categories) {
  // categories: [{key, count, color}]
  const total = categories.reduce((s, c) => s + c.count, 0);
  if (total === 0) return;

  // sort categories by count desc for stable ordering
  categories.sort((a, b) => b.count - a.count);


  let a0 = -HALF_PI; // start at top
  noStroke();
  for (let i = 0; i < categories.length; i++) {
    const c = categories[i];
    const angle = c.count / total * TWO_PI;
    const a1 = a0 + angle;

    fill(c.color);
    stroke(255);
    strokeWeight(1);
    arc(cx, cy, r * 2, r * 2, a0, a1, PIE);

    // record slice for hover detection
    slices.push({ a0: a0, a1: a1, cat: c, cx: cx, cy: cy, r: r });

    a0 = a1;
  }

  // small center label with total
  fill(255);
  stroke(0);
  strokeWeight(1);
  ellipse(cx, cy, r * 0.5, r * 0.5);
  noStroke();
  fill(0);
  textSize(14);
  textAlign(CENTER, CENTER);
  text('Total\n' + total, cx, cy);
}