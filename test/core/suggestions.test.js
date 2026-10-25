import test from "node:test";
import assert from "node:assert/strict";

import {
  FINISHED_BOUNDARY_CAM,
  LEGACY_UNCOMPENSATED_CENTERLINE,
  analyzeConnectivity,
  analyzeSlatSpanCoverage,
  applyCapsuleBridges,
  createMask,
  erodeMaskPhysical,
  suggestBridges,
  suggestKerfAwareBridges,
  suggestSlatStabilizers,
} from "../../web/core/index.js";
import { diagonalSlatSpanFixture, maskFromAscii, narrowBridgeFixture } from "./fixtures.js";

for (const angleDeg of [-55, 35]) {
test(`diagonal Slats at ${angleDeg} degrees brace every long span despite raster steps and letterboxing`, () => {
  const { mask, config, along, across, segments } = diagonalSlatSpanFixture({ angleDeg, varyingWidth: true });
  const initial = analyzeSlatSpanCoverage(mask, config);
  assert.equal(analyzeConnectivity(mask).componentCount, 1, 'connectivity alone must not imply adequate bracing');
  assert.equal(initial.verified, true);
  assert.equal(initial.complete, false);
  assert.ok(initial.maximumSpanMm > 600);
  assert.ok(initial.unresolvedSpans.length > 30);
  const plan = suggestKerfAwareBridges(mask, { ...config,
    strategy: { mode: 'smart', kind: 'lamele', level: 2, ...config,
      // Deliberately make some otherwise useful stations visually expensive.
      detailAt: ({ y }) => y > 270 && y < 450 ? 1 : 0,
      featureAt: angleDeg === 35 ? ({ y }) => ({ lightness: y > 270 && y < 450 ? 1 : 0,
        strength: 1, tangentAngleDeg: angleDeg + 90, detail: 0, portraitRisk: 0 }) : null,
    } });
  assert.equal(plan.complete, true);
  assert.equal(plan.finalComponentCount, 1);
  assert.equal(plan.slatSpanCoverage.complete, true);
  assert.ok(plan.bridges.length > 40, 'a few sparse ties cannot cover this sheet');
  const project = (point, axis) => point.x * axis.x + point.y * axis.y;
  for (const segment of segments) {
    const attachments = plan.bridges.flatMap((bridge) => [bridge.start, bridge.end])
      .filter((point) => Math.abs(project(point, across) - segment.acrossMm) < 4)
      .map((point) => project(point, along));
    const positions = [segment.minimumAlongMm, ...attachments, segment.maximumAlongMm].sort((a, b) => a - b);
    for (let index = 1; index < positions.length; index += 1) {
      assert.ok(positions[index] - positions[index - 1] <= config.maximumUnsupportedSpanMm + 1,
        `analytic span at offset ${segment.acrossMm} must meet the target within a raster cell`);
    }
  }
});
}

test('a bridge budget cannot report complete Slats coverage just because the finished piece is connected', () => {
  const { mask, config } = diagonalSlatSpanFixture();
  const plan = suggestKerfAwareBridges(mask, { ...config, maximumBridges: 3,
    strategy: { mode: 'smart', kind: 'lamele', level: 2, ...config } });
  assert.equal(plan.finalComponentCount, 1);
  assert.equal(plan.bridges.length, 3);
  assert.equal(plan.complete, false);
  assert.equal(plan.capped, true);
  assert.equal(plan.slatSpanCoverage.verified, true);
  assert.ok(plan.slatSpanCoverage.unresolvedSpans.length > 0);
});

test('existing braces and inferred legacy Slats grids are included in measured span coverage', () => {
  const { mask, config } = diagonalSlatSpanFixture();
  const legacy = { ...config, slatPattern: undefined };
  const braces = suggestSlatStabilizers(mask, legacy);
  const braced = applyCapsuleBridges(mask, braces, config.sheet);
  const coverage = analyzeSlatSpanCoverage(braced, config);
  assert.equal(coverage.complete, true);
  const newPlan = suggestKerfAwareBridges(braced, { ...config,
    strategy: { mode: 'smart', kind: 'lamele', level: 2, ...config } });
  assert.equal(newPlan.complete, true);
  assert.equal(newPlan.slatSpanCoverage.complete, true);
  assert.equal(newPlan.bridges.length, 0, 'existing ties must not be duplicated');
});

test('a shortened slat receives a local correction when regular rows leave its tip over target', () => {
  const mask = createMask(41, 101);
  const anchorMask = createMask(41, 101);
  for (let x = 0; x < mask.width; x += 1) {
    mask.data[x] = mask.data[100 * mask.width + x] = 1;
    anchorMask.data[x] = anchorMask.data[100 * mask.width + x] = 1;
    mask.data[50 * mask.width + x] = 1;
  }
  for (const x of [3, 11, 19, 27, 35]) {
    for (let y = x === 19 ? 20 : 0; y <= (x === 19 ? 90 : 100); y += 1) mask.data[y * mask.width + x] = 1;
  }
  const config = { sheet: { widthMm: 41, heightMm: 101 }, anchorMask, widthMm: 6,
    barAngleDeg: 90, slatPitchMm: 8, maximumUnsupportedSpanMm: 30, organicVariation: 0,
    slatPattern: { origin: { x: 35.5, y: 0 }, count: 5 } };
  const bridges = suggestSlatStabilizers(mask, config);
  const local = bridges.filter((bridge) => bridge.spanCorrection);
  assert.ok(local.length > 0);
  assert.ok(local.flatMap((bridge) => [bridge.start, bridge.end])
    .some((point) => point.x === 19.5 && point.y > 28 && point.y < 50), 'the extra tie belongs inside the shortened slat');
  const covered = analyzeSlatSpanCoverage(applyCapsuleBridges(mask, bridges, config.sheet), config);
  assert.equal(covered.complete, true);
  assert.ok(covered.maximumSpanMm <= 30);
});

test("automatic suggestions deterministically bridge an island to supported material", () => {
  const mask = maskFromAscii([
    "#######",
    "#.....#",
    "#..#..#",
    "#.....#",
    "#######",
  ]);
  const config = { sheet: { widthMm: 7, heightMm: 5 }, widthMm: 1 };
  const first = suggestBridges(mask, config);
  const second = suggestBridges(mask, config);

  assert.deepEqual(first, second);
  assert.equal(first.length, 1);
  assert.deepEqual(first[0].start, { x: 3.5, y: 2.5 });
  assert.deepEqual(first[0].end, { x: 3.5, y: 0.5 });
  assert.equal(first[0].lengthMm, 2);

  const bridged = applyCapsuleBridges(mask, first, config.sheet);
  assert.equal(analyzeConnectivity(bridged).islandCount, 0);
});

test("explicit anchors are honoured and alternatives are bounded per island", () => {
  const mask = maskFromAscii([
    ".###.....",
    ".........",
    ".....###.",
    ".....###.",
    ".........",
  ]);
  const anchorMask = createMask(mask.width, mask.height);
  anchorMask.data[1] = 1;
  const suggestions = suggestBridges(mask, {
    sheet: { widthMm: 9, heightMm: 5 },
    anchorMask,
    widthMm: 2,
    maxPerIsland: 2,
  });

  assert.equal(suggestions.length, 2);
  assert.ok(suggestions.every((bridge) => bridge.islandComponentId === 2));
  assert.deepEqual(suggestions.map((bridge) => bridge.rank), [1, 2]);
  assert.ok(suggestions[0].lengthMm <= suggestions[1].lengthMm);
});

test("no suggestions are emitted when everything is already supported", () => {
  const mask = maskFromAscii(["###"]);
  assert.deepEqual(suggestBridges(mask, {
    sheet: { widthMm: 3, heightMm: 1 },
    widthMm: 1,
  }), []);
});

test("one-piece suggestions join components even when every component touches a boundary", () => {
  const mask = maskFromAscii(["#...#"]);
  const suggestions = suggestBridges(mask, {
    sheet: { widthMm: 5, heightMm: 1 },
    widthMm: 1,
    anchorBoundary: true,
    requireSingleComponent: true,
  });

  assert.equal(suggestions.length, 1);
  const joined = applyCapsuleBridges(mask, suggestions, { widthMm: 5, heightMm: 1 });
  assert.equal(analyzeConnectivity(joined).componentCount, 1);
});

test("smart suggestions build one global neighbour tree instead of wiring every island to the root", () => {
  const mask = maskFromAscii(["#...#...#"]);
  const anchorMask = createMask(mask.width, mask.height);
  anchorMask.data[0] = 1;
  const suggestions = suggestBridges(mask, {
    sheet: { widthMm: 9, heightMm: 1 },
    anchorMask,
    anchorBoundary: false,
    requireSingleComponent: true,
    widthMm: 1,
    strategy: { mode: "smart", kind: "line-art", level: 2 },
  });

  assert.equal(suggestions.length, 2);
  assert.deepEqual(suggestions.map((bridge) => bridge.componentIds), [[1, 2], [2, 3]]);
  assert.ok(suggestions.every((bridge) => bridge.fallback === false));
  const joined = applyCapsuleBridges(mask, suggestions, { widthMm: 9, heightMm: 1 });
  assert.equal(analyzeConnectivity(joined, { anchorMask, anchorBoundary: false }).componentCount, 1);
});

test("the aesthetic strategy moves an equal-length tie away from protected detail", () => {
  const mask = createMask(7, 9);
  for (let y = 0; y < mask.height; y += 1) {
    mask.data[y * mask.width] = 1;
    mask.data[y * mask.width + 6] = 1;
  }
  const anchorMask = createMask(mask.width, mask.height);
  anchorMask.data[0] = 1;
  const suggestions = suggestBridges(mask, {
    sheet: { widthMm: 7, heightMm: 9 },
    anchorMask,
    widthMm: 1,
    requireSingleComponent: true,
    strategy: {
      mode: "smart",
      kind: "lamele",
      level: 2,
      preferredAngleDeg: 0,
      detailAt: ({ y }) => y < 4 ? 1 : 0,
    },
  });

  assert.equal(suggestions.length, 1);
  assert.ok(suggestions[0].start.y >= 4, "the tie should move below protected detail");
  assert.equal(suggestions[0].angleErrorDeg, 0);
  assert.equal(suggestions[0].detailPenalty, 0);
});

test("follow-features planning moves an equal bridge out of bright image areas", () => {
  const mask = createMask(7, 11);
  for (let y = 0; y < mask.height; y += 1) {
    mask.data[y * mask.width] = 1;
    mask.data[y * mask.width + 6] = 1;
  }
  const anchorMask = createMask(mask.width, mask.height);
  anchorMask.data[0] = 1;
  const suggestions = suggestBridges(mask, {
    sheet: { widthMm: 7, heightMm: 11 },
    anchorMask,
    widthMm: 1,
    requireSingleComponent: true,
    strategy: {
      mode: "smart",
      kind: "lamele",
      level: 2,
      preferredAngleDeg: 0,
      detailAt: null,
      featureAt: ({ y }) => ({
        lightness: y < 6 ? 1 : 0,
        strength: 0,
        tangentAngleDeg: 0,
      }),
    },
  });

  assert.equal(suggestions.length, 1);
  assert.ok(suggestions[0].start.y >= 6, "the bridge should hide in the dark half");
  assert.equal(suggestions[0].visibilityPenalty, 0);
  assert.equal(suggestions[0].followsFeatures, true);
});

test("follow-features planning aligns ties with a strong local feature when possible", () => {
  const mask = createMask(9, 9);
  for (let y = 0; y < mask.height; y += 1) {
    mask.data[y * mask.width] = 1;
    mask.data[y * mask.width + 8] = 1;
  }
  const anchorMask = createMask(mask.width, mask.height);
  anchorMask.data[0] = 1;
  const suggestions = suggestBridges(mask, {
    sheet: { widthMm: 9, heightMm: 9 },
    anchorMask,
    widthMm: 1,
    requireSingleComponent: true,
    strategy: {
      mode: "smart",
      kind: "generic",
      level: 2,
      featureAt: ({ y }) => ({
        lightness: 0.2,
        strength: y < 4 ? 1 : 0,
        tangentAngleDeg: y < 4 ? 90 : 0,
      }),
    },
  });

  assert.equal(suggestions.length, 1);
  assert.ok(suggestions[0].start.y >= 4, "the bridge should avoid crossing the misaligned feature");
  assert.equal(suggestions[0].featureAlignmentPenalty, 0);
});

test("follow-features planning prefers dark hair over an equally dark central face feature", () => {
  const mask = createMask(7, 11);
  for (let y = 0; y < mask.height; y += 1) {
    mask.data[y * mask.width] = 1;
    mask.data[y * mask.width + 6] = 1;
  }
  const anchorMask = createMask(mask.width, mask.height);
  anchorMask.data[0] = 1;
  const suggestions = suggestBridges(mask, {
    sheet: { widthMm: 7, heightMm: 11 },
    anchorMask,
    widthMm: 1,
    requireSingleComponent: true,
    strategy: {
      mode: "smart",
      kind: "lamele",
      level: 2,
      preferredAngleDeg: 0,
      featureAt: ({ y }) => ({
        lightness: 0.2,
        strength: 1,
        tangentAngleDeg: 0,
        portraitRisk: y >= 3 && y <= 7 ? 1 : 0,
      }),
    },
  });

  assert.equal(suggestions.length, 1);
  assert.ok(suggestions[0].start.y < 3 || suggestions[0].start.y > 7);
  assert.equal(suggestions[0].portraitPenalty, 0);
});

test("smart bridge width includes material lost to kerf", () => {
  const mask = maskFromAscii(["#...#"]);
  const suggestions = suggestBridges(mask, {
    sheet: { widthMm: 5, heightMm: 1 },
    widthMm: 1,
    minimumWebMm: 2,
    kerfMm: 1,
    geometryInterpretation: LEGACY_UNCOMPENSATED_CENTERLINE,
    requireSingleComponent: true,
    strategy: { mode: "smart", kind: "generic", level: 1 },
  });
  assert.equal(suggestions.length, 1);
  assert.equal(suggestions[0].width, 3);
});

test("finished-boundary smart bridges use the requested finished width without adding kerf", () => {
  const mask = maskFromAscii(["#...#"]);
  const suggestions = suggestBridges(mask, {
    sheet: { widthMm: 5, heightMm: 1 },
    widthMm: 1,
    minimumWebMm: 2,
    kerfMm: 1,
    geometryInterpretation: FINISHED_BOUNDARY_CAM,
    requireSingleComponent: true,
    strategy: { mode: "smart", kind: "generic", level: 1 },
  });
  assert.equal(suggestions.length, 1);
  assert.equal(suggestions[0].width, 2);
});

test("a smart bridge retains the requested full web after kerf", () => {
  const mask = createMask(21, 11);
  for (let y = 2; y <= 8; y += 1) {
    for (let x = 1; x <= 5; x += 1) mask.data[y * mask.width + x] = 1;
    for (let x = 15; x <= 19; x += 1) mask.data[y * mask.width + x] = 1;
  }
  const sheet = { widthMm: 21, heightMm: 11 };
  const suggestions = suggestBridges(mask, {
    sheet,
    widthMm: 1,
    minimumWebMm: 3,
    kerfMm: 2,
    geometryInterpretation: LEGACY_UNCOMPENSATED_CENTERLINE,
    requireSingleComponent: true,
    strategy: {
      mode: "smart",
      kind: "lamele",
      level: 2,
      preferredAngleDeg: 0,
      detailAt: null,
      featureAt: null,
    },
  });
  const bridged = applyCapsuleBridges(mask, suggestions, sheet);
  const afterKerf = erodeMaskPhysical(bridged, 1, sheet);

  assert.equal(suggestions[0].width, 5);
  assert.equal(analyzeConnectivity(afterKerf).componentCount, 1);
});

test("kerf-aware suggestions repair a neck that is connected only before cutting", () => {
  const mask = narrowBridgeFixture();
  const sheet = { widthMm: 15, heightMm: 15 };
  assert.equal(analyzeConnectivity(mask).componentCount, 1);
  assert.ok(analyzeConnectivity(erodeMaskPhysical(mask, 0.5, sheet)).componentCount > 1);

  const repair = suggestKerfAwareBridges(mask, {
    sheet,
    widthMm: 1,
    minimumWebMm: 2,
    kerfMm: 1,
    geometryInterpretation: LEGACY_UNCOMPENSATED_CENTERLINE,
    requireSingleComponent: true,
    strategy: { mode: "smart", kind: "generic", level: 2 },
  });
  const repaired = applyCapsuleBridges(mask, repair.bridges, sheet);
  const afterKerf = erodeMaskPhysical(repaired, 0.5, sheet);

  assert.ok(repair.bridges.length > 0);
  assert.equal(repair.initialComponentCount, 2);
  assert.equal(repair.finalComponentCount, 1);
  assert.equal(repair.complete, true);
  assert.ok(repair.bridges.every((bridge) => bridge.repairPhase === "postKerf"));
  assert.equal(analyzeConnectivity(afterKerf).componentCount, 1);
});

test("manufacturing repair can target full minimum-web connectivity", () => {
  const mask = narrowBridgeFixture();
  const sheet = { widthMm: 15, heightMm: 15 };
  const repair = suggestKerfAwareBridges(mask, {
    sheet,
    widthMm: 1,
    minimumWebMm: 2,
    kerfMm: 0,
    targetMinimumWebConnectivity: true,
    requireSingleComponent: true,
    strategy: { mode: "smart", kind: "generic", level: 2 },
  });
  const repaired = applyCapsuleBridges(mask, repair.bridges, sheet);
  const fullWidthCore = erodeMaskPhysical(repaired, 1, sheet);

  assert.ok(repair.initialComponentCount > 1);
  assert.ok(repair.bridges.length > 0);
  assert.equal(repair.complete, true);
  assert.equal(analyzeConnectivity(fullWidthCore).componentCount, 1);
});

test("kerf-aware repair stops at its explicit bridge budget", () => {
  const mask = createMask(25, 7);
  for (const x of [1, 5, 9, 13, 17, 21]) {
    for (let y = 1; y < 6; y += 1) mask.data[y * mask.width + x] = 1;
  }
  const repair = suggestKerfAwareBridges(mask, {
    sheet: { widthMm: 25, heightMm: 7 },
    widthMm: 1,
    kerfMm: 0,
    minimumWebMm: 0,
    requireSingleComponent: true,
    maximumBridges: 2,
    strategy: { mode: "smart", kind: "generic", level: 1 },
  });

  assert.equal(repair.bridges.length, 2);
  assert.equal(repair.capped, true);
  assert.equal(repair.complete, false);
});

test("the secure strategy adds a separated backup tie", () => {
  const mask = createMask(9, 13);
  for (let y = 0; y < mask.height; y += 1) {
    mask.data[y * mask.width + 1] = 1;
    mask.data[y * mask.width + 7] = 1;
  }
  const suggestions = suggestBridges(mask, {
    sheet: { widthMm: 9, heightMm: 13 },
    widthMm: 1,
    requireSingleComponent: true,
    strategy: { mode: "smart", kind: "lamele", level: 3, preferredAngleDeg: 0 },
  });

  assert.equal(suggestions.length, 2);
  assert.equal(suggestions.filter((bridge) => bridge.redundant).length, 1);
  assert.notEqual(suggestions[0].start.y, suggestions[1].start.y);
});

test("connected slats receive staggered stabilizers at the requested span", () => {
  const mask = createMask(21, 21);
  const anchorMask = createMask(21, 21);
  for (const x of [1, 5, 9, 13, 17]) {
    for (let y = 0; y < mask.height; y += 1) mask.data[y * mask.width + x] = 1;
  }
  for (let x = 0; x < mask.width; x += 1) {
    mask.data[x] = 1;
    mask.data[(mask.height - 1) * mask.width + x] = 1;
    anchorMask.data[x] = 1;
    anchorMask.data[(mask.height - 1) * mask.width + x] = 1;
  }
  const config = {
    sheet: { widthMm: 21, heightMm: 21 },
    anchorMask,
    widthMm: 2,
    minimumWebMm: 1,
    kerfMm: 0,
    requireSingleComponent: true,
    strategy: {
      mode: "smart",
      kind: "lamele",
      level: 2,
      preferredAngleDeg: 0,
      barAngleDeg: 90,
      slatPitchMm: 4,
      maximumUnsupportedSpanMm: 6,
      organicVariation: 0,
      detailAt: null,
      featureAt: null,
    },
  };
  const first = suggestBridges(mask, config);
  const second = suggestBridges(mask, config);

  assert.deepEqual(first, second, "stabilizer placement must be deterministic");
  assert.ok(first.length >= 4);
  assert.ok(first.every((bridge) => bridge.stabilizer && bridge.role === "stabilizer"));
  assert.ok(first.every((bridge) => Math.abs(bridge.start.y - bridge.end.y) <= 1.1),
    "ties should be perpendicular to the vertical slats");
  const stations = [...new Set(first.map((bridge) => bridge.stationMm))].sort((a, b) => a - b);
  const supportedPositions = [1.5, ...stations, 19.5];
  for (let index = 1; index < supportedPositions.length; index += 1) {
    assert.ok(supportedPositions[index] - supportedPositions[index - 1] <= 6 + 1e-9);
  }
  for (const slatCenter of [1.5, 5.5, 9.5, 13.5, 17.5]) {
    const positions = [1.5, 19.5, ...first.flatMap((bridge) => [bridge.start, bridge.end])
      .filter((point) => Math.abs(point.x - slatCenter) <= 1.1).map((point) => point.y)]
      .sort((a, b) => a - b);
    for (let index = 1; index < positions.length; index += 1) {
      assert.ok(positions[index] - positions[index - 1] <= 6 + 1e-9,
        `slat at ${slatCenter} must respect its own target span`);
    }
  }
});

test("slat stabilizers also move into dark feature bands", () => {
  const mask = createMask(21, 21);
  const anchorMask = createMask(21, 21);
  for (const x of [1, 5, 9, 13, 17]) {
    for (let y = 0; y < mask.height; y += 1) mask.data[y * mask.width + x] = 1;
  }
  for (let x = 0; x < mask.width; x += 1) {
    mask.data[x] = 1;
    mask.data[(mask.height - 1) * mask.width + x] = 1;
    anchorMask.data[x] = 1;
    anchorMask.data[(mask.height - 1) * mask.width + x] = 1;
  }
  const suggestions = suggestBridges(mask, {
    sheet: { widthMm: 21, heightMm: 21 },
    anchorMask,
    widthMm: 2,
    minimumWebMm: 1,
    kerfMm: 0,
    requireSingleComponent: true,
    strategy: {
      mode: "smart",
      kind: "lamele",
      level: 2,
      preferredAngleDeg: 0,
      barAngleDeg: 90,
      slatPitchMm: 4,
      maximumUnsupportedSpanMm: 8,
      organicVariation: 1,
      featureAt: ({ y }) => ({ lightness: y < 7 ? 1 : 0, strength: 0, tangentAngleDeg: 0 }),
    },
  });

  assert.ok(suggestions.length > 0);
  assert.ok(suggestions.every((bridge) => bridge.stabilizer && bridge.followsFeatures));
  assert.ok(suggestions.every((bridge) => bridge.visibilityPenalty === 0),
    "every feasible stabilizer should avoid the bright band");
  assert.ok(suggestions.every((bridge) => bridge.stationMm >= 7));
});

test("feature-aware slats add a second sparse station rather than crossing a bright face", () => {
  const mask = createMask(21, 21);
  const anchorMask = createMask(21, 21);
  for (const x of [1, 5, 9, 13, 17]) {
    for (let y = 0; y < mask.height; y += 1) mask.data[y * mask.width + x] = 1;
  }
  for (let x = 0; x < mask.width; x += 1) {
    mask.data[x] = 1;
    mask.data[(mask.height - 1) * mask.width + x] = 1;
    anchorMask.data[x] = 1;
    anchorMask.data[(mask.height - 1) * mask.width + x] = 1;
  }
  const suggestions = suggestBridges(mask, {
    sheet: { widthMm: 21, heightMm: 21 },
    anchorMask,
    widthMm: 2,
    minimumWebMm: 1,
    kerfMm: 0,
    requireSingleComponent: true,
    strategy: {
      mode: "smart",
      kind: "lamele",
      level: 2,
      preferredAngleDeg: 0,
      barAngleDeg: 90,
      slatPitchMm: 4,
      maximumUnsupportedSpanMm: 11,
      organicVariation: 0,
      featureAt: ({ y }) => ({
        lightness: y >= 7 && y <= 14 ? 1 : 0,
        strength: 0,
        tangentAngleDeg: 0,
        portraitRisk: y >= 7 && y <= 14 ? 1 : 0,
      }),
    },
  });

  const stations = [...new Set(suggestions.map((bridge) => bridge.stationMm))];
  assert.ok(stations.length >= 2, "a second sparse row creates room to avoid the face");
  assert.ok(suggestions.every((bridge) => bridge.stationMm < 7 || bridge.stationMm > 14));
  assert.ok(suggestions.every((bridge) => bridge.portraitPenalty === 0));
  for (const slatCenter of [1.5, 5.5, 9.5, 13.5, 17.5]) {
    const positions = [1.5, 19.5, ...suggestions.flatMap((bridge) => [bridge.start, bridge.end])
      .filter((point) => Math.abs(point.x - slatCenter) <= 1.1)
      .map((point) => point.y)].sort((a, b) => a - b);
    for (let index = 1; index < positions.length; index += 1) {
      assert.ok(positions[index] - positions[index - 1] <= 11 + 1e-9,
        `slat at ${slatCenter} must still respect its maximum span`);
    }
  }
});

test("slat stabilizers stay inside individual slat ends rather than following the global extent", () => {
  const mask = createMask(41, 41);
  const anchorMask = createMask(41, 41);
  for (const x of [3, 11, 19, 27, 35]) {
    const first = x === 19 ? 8 : 0;
    const last = x === 19 ? 32 : 40;
    for (let y = first; y <= last; y += 1) mask.data[y * mask.width + x] = 1;
  }
  for (let x = 0; x < mask.width; x += 1) {
    mask.data[x] = mask.data[40 * mask.width + x] = 1;
    anchorMask.data[x] = anchorMask.data[40 * mask.width + x] = 1;
    // Join the shorter slat at its centre so this tests bracing, not connectivity.
    mask.data[20 * mask.width + x] = 1;
  }
  const suggestions = suggestBridges(mask, {
    sheet: { widthMm: 41, heightMm: 41 }, anchorMask,
    widthMm: 2, minimumWebMm: 1, kerfMm: 0, requireSingleComponent: true,
    strategy: {
      mode: "smart", kind: "lamele", level: 2, preferredAngleDeg: 0,
      barAngleDeg: 90, slatPitchMm: 8, maximumUnsupportedSpanMm: 10,
      organicVariation: 1,
    },
  });
  const attachments = suggestions.filter((bridge) => bridge.stabilizer)
    .flatMap((bridge) => [bridge.start, bridge.end])
    .filter((point) => point.x === 19.5);
  assert.ok(attachments.length > 0, "the shorter slat should still receive interior braces");
  assert.ok(attachments.every((point) => point.y >= 10.5 && point.y <= 30.5),
    "bridge attachments need clearance from both local tips");
  // The retained rail at y=20 already braces the shorter slat. New ties
  // should clear that existing connection rather than duplicate it.
  const positions = [8.5, 20.5, ...attachments.map((point) => point.y), 32.5].sort((a, b) => a - b);
  for (let index = 1; index < positions.length; index += 1) {
    assert.ok(positions[index] - positions[index - 1] <= 10,
      "interior placement must still brace the shorter slat at its target span");
  }
});

test("slat stabilizers leave clearance from cut mouths even when the bars merge into solid letterbox metal", () => {
  const mask = createMask(61, 61);
  const anchorMask = createMask(61, 61);
  for (let y = 0; y < 61; y += 1) {
    for (let x = 0; x < 61; x += 1) {
      const solidBorder = y < 20 || y >= 51;
      mask.data[y * 61 + x] = solidBorder || [6, 14, 22, 30, 38, 46, 54].includes(x) ? 1 : 0;
      anchorMask.data[y * 61 + x] = y === 0 || y === 60 ? 1 : 0;
    }
  }
  for (const organicVariation of [0, 1]) for (const followFeatures of [false, true]) {
    const bridges = suggestSlatStabilizers(mask, {
      sheet: { widthMm: 61, heightMm: 61 }, anchorMask,
      widthMm: 2, barAngleDeg: 90, slatPitchMm: 8, maximumUnsupportedSpanMm: 25,
      organicVariation,
      featureAt: followFeatures
        ? ({ y }) => ({ lightness: y < 24 ? 0 : 0.5, strength: 0, tangentAngleDeg: 0 })
        : null,
    });
    assert.ok(bridges.length > 0, 'interior ties should still be available');
    for (const bridge of bridges) for (const point of [bridge.start, bridge.end]) {
      assert.ok(point.y >= 24 && point.y < 47,
        'the whole attachment must clear both ends of the cut, not just stay in retained metal');
    }
  }
});

test("organic slat stabilizers vary independently without exceeding the span target", () => {
  const mask = createMask(31, 31);
  const anchorMask = createMask(31, 31);
  for (const x of [1, 6, 11, 16, 21, 26]) {
    for (let y = 0; y < mask.height; y += 1) mask.data[y * mask.width + x] = 1;
  }
  for (let x = 0; x < mask.width; x += 1) {
    mask.data[x] = 1;
    mask.data[(mask.height - 1) * mask.width + x] = 1;
    anchorMask.data[x] = 1;
    anchorMask.data[(mask.height - 1) * mask.width + x] = 1;
  }
  const config = {
    sheet: { widthMm: 31, heightMm: 31 },
    anchorMask,
    widthMm: 2,
    minimumWebMm: 1,
    kerfMm: 0,
    requireSingleComponent: true,
    strategy: {
      mode: "smart",
      kind: "lamele",
      level: 2,
      preferredAngleDeg: 0,
      barAngleDeg: 90,
      slatPitchMm: 5,
      maximumUnsupportedSpanMm: 8,
      organicVariation: 0.85,
    },
  };
  const first = suggestBridges(mask, config);
  const second = suggestBridges(mask, config);

  assert.deepEqual(first, second, "organic placement must remain repeatable");
  assert.ok(first.some((bridge) => Math.abs(bridge.organicOffsetMm) >= 0.5));
  const byNominalStation = Map.groupBy(first, (bridge) => bridge.nominalStationMm);
  assert.ok([...byNominalStation.values()].some((bridges) =>
    new Set(bridges.map((bridge) => bridge.stationMm)).size > 1),
  "ties at one nominal station should no longer form a rigid row");

  for (const slatCenter of [1.5, 6.5, 11.5, 16.5, 21.5, 26.5]) {
    const positions = [1.5, 29.5, ...first.flatMap((bridge) => [bridge.start, bridge.end])
      .filter((point) => Math.abs(point.x - slatCenter) <= 1.1)
      .map((point) => point.y)].sort((a, b) => a - b);
    for (let index = 1; index < positions.length; index += 1) {
      assert.ok(positions[index] - positions[index - 1] <= 8 + 1e-9,
        `slat at ${slatCenter} exceeds its target span`);
    }
  }
});
