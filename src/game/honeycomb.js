/**
 * Axial-coordinate Hexagonal Honeycomb Maze Generator (Shogun's Honeycomb — Shogun Castle).
 * Pointy-top hexes with exact wall-segment geometry, swinging doorway specs,
 * fake Mud-Pit trap doors, Golden Exit gate, and hex-graph BFS pathfinding for Guards!
 */

export const DEFAULT_HEX_R = 4.4;
export const DOOR_HALF_W = 0.96; // wide, spacious double swinging doors

// 6 axial neighbor directions matching pointy-top hex edges 0..5
// Edge i connects vertex i and vertex (i+1)%6 where vertex k angle = k*60° - 30°
// Outward normal of edge i is at angle = i*60° (0°, 60°, 120°, 180°, 240°, 300°)
const DIRS = [
  { dq: 1, dr: 0 },   // 0: East       (0°)
  { dq: 0, dr: 1 },   // 1: South-East (60°)
  { dq: -1, dr: 1 },  // 2: South-West (120°)
  { dq: -1, dr: 0 },  // 3: West       (180°)
  { dq: 0, dr: -1 },  // 4: North-West (240°)
  { dq: 1, dr: -1 },  // 5: North-East (300°)
];

export function hexKey(q, r) {
  return `${q},${r}`;
}

export function axialToWorld(q, r, hexR = DEFAULT_HEX_R) {
  const x = hexR * Math.sqrt(3) * (q + r / 2);
  const z = hexR * 1.5 * r;
  return { x, z };
}

export function hexVertex(cx, cz, i, hexR = DEFAULT_HEX_R) {
  const a = ((60 * i - 30) * Math.PI) / 180;
  return {
    x: cx + hexR * Math.cos(a),
    z: cz + hexR * Math.sin(a),
  };
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a solvable, loop-rich Shogun's Honeycomb Maze!
 * Pass an integer `seed` for deterministic Daily Seeded Mazes!
 */
export function generateHoneycombMaze(radius = 2, hexR = DEFAULT_HEX_R, extraLoopChance = 0.16, seed = null) {
  const rand = seed !== null && seed !== undefined ? mulberry32(Number(seed) || 1) : Math.random;
  const cells = new Map();
  const cellList = [];

  for (let q = -radius; q <= radius; q++) {
    const r1 = Math.max(-radius, -q - radius);
    const r2 = Math.min(radius, -q + radius);
    for (let r = r1; r <= r2; r++) {
      const pos = axialToWorld(q, r, hexR);
      const cell = {
        id: cellList.length,
        key: hexKey(q, r),
        q,
        r,
        x: pos.x,
        z: pos.z,
        edges: ['wall', 'wall', 'wall', 'wall', 'wall', 'wall'],
        neighbors: [null, null, null, null, null, null],
      };
      cells.set(cell.key, cell);
      cellList.push(cell);
    }
  }

  // Link neighbors
  for (const c of cellList) {
    for (let d = 0; d < 6; d++) {
      const nk = hexKey(c.q + DIRS[d].dq, c.r + DIRS[d].dr);
      if (cells.has(nk)) c.neighbors[d] = cells.get(nk);
    }
  }

  // Randomized DFS spanning tree (guarantees EVERY room is reachable!)
  const startCell = cells.get(hexKey(0, radius)); // South entrance chamber

  // Pick a TRUE RANDOM far outer perimeter room for the Exit every single round!
  const minExitHexDist = radius + Math.max(1, Math.floor(radius * 0.65));
  const exitCandidates = [];
  for (const c of cellList) {
    if (c === startCell) continue;
    const hexDist =
      (Math.abs(c.q - startCell.q) +
        Math.abs(c.q + c.r - (startCell.q + startCell.r)) +
        Math.abs(c.r - startCell.r)) /
      2;
    if (hexDist < minExitHexDist) continue;
    const outerDirs = [];
    for (let d = 0; d < 6; d++) {
      if (!c.neighbors[d]) outerDirs.push(d);
    }
    if (outerDirs.length > 0) {
      exitCandidates.push({ cell: c, outerDirs });
    }
  }
  const chosenExit =
    exitCandidates[Math.floor(rand() * exitCandidates.length)] || {
      cell: cells.get(hexKey(0, -radius)),
      outerDirs: [4],
    };
  const exitCell = chosenExit.cell;
  const exitDir = chosenExit.outerDirs[Math.floor(rand() * chosenExit.outerDirs.length)];

  const visited = new Set([startCell.key]);
  const stack = [startCell];

  while (stack.length > 0) {
    const curr = stack[stack.length - 1];
    const unvisitedDirs = [];
    for (let d = 0; d < 6; d++) {
      const nb = curr.neighbors[d];
      if (nb && !visited.has(nb.key)) unvisitedDirs.push(d);
    }

    if (unvisitedDirs.length > 0) {
      const d = unvisitedDirs[Math.floor(rand() * unvisitedDirs.length)];
      const nb = curr.neighbors[d];
      curr.edges[d] = 'open';
      nb.edges[(d + 3) % 6] = 'open';
      visited.add(nb.key);
      stack.push(nb);
    } else {
      stack.pop();
    }
  }

  // Open a mode-tuned fraction of remaining interior walls for real dead-ends & tactical loops!
  for (const c of cellList) {
    for (let d = 0; d < 3; d++) {
      const nb = c.neighbors[d];
      if (nb && c.edges[d] === 'wall' && rand() < extraLoopChance) {
        c.edges[d] = 'open';
        nb.edges[(d + 3) % 6] = 'open';
      }
    }
  }

  // Exit Door placed on the randomized far outer edge!
  exitCell.edges[exitDir] = 'exit';

  // Place 4–6 hilarious FAKE MUD-PIT DOORS on random outer perimeter edges (not on startCell!)
  const outerCandidates = [];
  for (const c of cellList) {
    if (c === startCell || c === exitCell) continue;
    for (let d = 0; d < 6; d++) {
      if (!c.neighbors[d] && c.edges[d] === 'wall') {
        outerCandidates.push({ cell: c, dir: d });
      }
    }
  }
  for (let i = outerCandidates.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [outerCandidates[i], outerCandidates[j]] = [outerCandidates[j], outerCandidates[i]];
  }
  const mudDoorCount = radius === 2 ? 5 : 8;
  for (let i = 0; i < Math.min(mudDoorCount, outerCandidates.length); i++) {
    const pick = outerCandidates[i];
    pick.cell.edges[pick.dir] = 'mud';
  }

  // Build deduplicated physical wall segments & interactive swinging doors
  const wallSegments = []; // { ax, az, bx, bz, isLockedDoor }
  const doors = []; // { id, x, z, angle, type: 'open'|'exit'|'mud', cellA, cellB, swingL, swingR, velL, velR }
  const seenEdges = new Set();

  for (const c of cellList) {
    for (let d = 0; d < 6; d++) {
      const nb = c.neighbors[d];
      const edgeId = nb
        ? c.id < nb.id
          ? `${c.id}-${nb.id}`
          : `${nb.id}-${c.id}`
        : `outer-${c.id}-${d}`;
      if (seenEdges.has(edgeId)) continue;
      seenEdges.add(edgeId);

      const v1 = hexVertex(c.x, c.z, d, hexR);
      const v2 = hexVertex(c.x, c.z, (d + 1) % 6, hexR);
      const edgeType = c.edges[d];

      const mx = (v1.x + v2.x) / 2;
      const mz = (v1.z + v2.z) / 2;
      const ex = v2.x - v1.x;
      const ez = v2.z - v1.z;
      const edgeLen = Math.hypot(ex, ez);
      const ux = ex / edgeLen;
      const uz = ez / edgeLen;
      const edgeAngle = Math.atan2(ex, ez); // along the wall

      if (edgeType === 'wall') {
        wallSegments.push({
          ax: v1.x,
          az: v1.z,
          bx: v2.x,
          bz: v2.z,
          mx,
          mz,
          edgeLen,
          edgeAngle,
          isLocked: Boolean(nb), // interior walls look like locked doors!
        });
      } else {
        // Doorway! Leave a 2 * DOOR_HALF_W gap in the center with solid jamb walls on both sides
        const jambLen = (edgeLen - DOOR_HALF_W * 2) / 2;
        const j1x = v1.x + ux * jambLen;
        const j1z = v1.z + uz * jambLen;
        const j2x = v2.x - ux * jambLen;
        const j2z = v2.z - uz * jambLen;

        wallSegments.push({ ax: v1.x, az: v1.z, bx: j1x, bz: j1z, jamb: true, edgeAngle });
        wallSegments.push({ ax: j2x, az: j2z, bx: v2.x, bz: v2.z, jamb: true, edgeAngle });

        // Outward normal angle of this edge
        const normalAngle = (d * 60 * Math.PI) / 180;
        doors.push({
          id: doors.length,
          x: mx,
          z: mz,
          j1x,
          j1z,
          j2x,
          j2z,
          ux,
          uz,
          edgeAngle,
          nx: Math.cos(normalAngle),
          nz: Math.sin(normalAngle),
          type: edgeType, // 'open' | 'exit' | 'mud'
          cellA: c,
          cellB: nb,
          swingL: 0,
          swingR: 0,
          velL: 0,
          velR: 0,
          meshL: null,
          meshR: null,
        });
      }
    }
  }

  // Compute exit podium world position just outside the Golden Exit Door
  const exitDoor = doors.find((d) => d.type === 'exit');
  const exitPodium = {
    x: exitDoor.x + exitDoor.nx * 3.8,
    z: exitDoor.z + exitDoor.nz * 3.8,
  };

  const arenaRadius = hexR * (radius * 1.85 + 1.45);

  return {
    radius,
    hexR,
    cells,
    cellList,
    startCell,
    exitCell,
    exitDoor,
    exitPodium,
    wallSegments,
    doors,
    arenaRadius,
  };
}

/**
 * True open-doorway line-of-sight check:
 * A Guard can ONLY see the Contestant if they are in the SAME room
 * or in an adjacent room connected by an OPEN doorway! Never through solid walls.
 */
export function canGuardSeePlayer(guardCell, playerCell) {
  if (!guardCell || !playerCell) return false;
  if (guardCell === playerCell) return true;
  for (let d = 0; d < 6; d++) {
    if (guardCell.edges[d] === 'open' && guardCell.neighbors[d] === playerCell) {
      return true;
    }
  }
  return false;
}

/**
 * Finds the hex cell closest to world (x, z).
 */
export function findNearestCell(maze, x, z) {
  let best = maze.cellList[0];
  let bestD = Infinity;
  for (let i = 0; i < maze.cellList.length; i++) {
    const c = maze.cellList[i];
    const d = (c.x - x) ** 2 + (c.z - z) ** 2;
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

/**
 * Guaranteed-clean BFS shortest path between two hex chambers through OPEN doorways only!
 * Returns an array of cell objects [nextCell, ..., goalCell].
 */
export function findHexPath(startCell, goalCell) {
  if (!startCell || !goalCell || startCell === goalCell) return [];

  const queue = [startCell];
  const prev = new Map();
  prev.set(startCell.id, null);

  while (queue.length > 0) {
    const curr = queue.shift();
    if (curr === goalCell) {
      const path = [];
      let node = curr;
      while (node && node !== startCell) {
        path.push(node);
        node = prev.get(node.id);
      }
      path.reverse();
      return path;
    }

    for (let d = 0; d < 6; d++) {
      if (curr.edges[d] !== 'open') continue;
      const nb = curr.neighbors[d];
      if (nb && !prev.has(nb.id)) {
        prev.set(nb.id, curr);
        queue.push(nb);
      }
    }
  }

  return [];
}

/**
 * Smooth circle vs wall-segment collision with sliding + reports if a locked door was bonked!
 */
export function resolveMazeCollision(pos, radius, wallSegments) {
  let hitLocked = false;
  const wallHalfT = 0.16;
  const minDist = radius + wallHalfT;

  for (let i = 0; i < wallSegments.length; i++) {
    const s = wallSegments[i];
    const dx = s.bx - s.ax;
    const dz = s.bz - s.az;
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 1e-6) continue;

    const t = Math.max(0, Math.min(1, ((pos.x - s.ax) * dx + (pos.z - s.az) * dz) / lenSq));
    const cx = s.ax + t * dx;
    const cz = s.az + t * dz;
    const px = pos.x - cx;
    const pz = pos.z - cz;
    const distSq = px * px + pz * pz;

    if (distSq < minDist * minDist) {
      const dist = Math.sqrt(distSq) || 0.001;
      const push = minDist - dist;
      pos.x += (px / dist) * push;
      pos.z += (pz / dist) * push;
      if (s.isLocked) hitLocked = true;
    }
  }

  return hitLocked;
}
