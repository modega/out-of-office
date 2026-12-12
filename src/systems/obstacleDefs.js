/**
 * Gameplay definitions for the nine obstacle types (§4). Pure data shared by the generator,
 * collision and the meshes, so visuals and colliders stay in sync.
 *
 * Collider coordinates are in track space: `halfWidth` is lateral (around the lane centre),
 * `depth` runs along the track and is centred on the obstacle position, `y0..y1` is height.
 */

/** @typedef {'jump' | 'slide' | 'lane'} ObstacleAction */
/**
 * @typedef {'lounger' | 'sandcastle' | 'crabs' | 'limbo' | 'net' | 'palm' | 'tikiCart' | 'luggage' | 'surfRack'} ObstacleId
 */

/**
 * @typedef {object} ObstacleDef
 * @property {ObstacleId} id
 * @property {ObstacleAction} action
 * @property {string} label
 * @property {number} halfWidth
 * @property {number} depth
 * @property {number} y0
 * @property {number} y1
 * @property {string} cause Game-over text when this obstacle ends the run.
 */

/** @type {Readonly<Record<ObstacleId, ObstacleDef>>} */
export const OBSTACLE_DEFS = {
  lounger: {
    id: 'lounger',
    action: 'jump',
    label: 'beach lounger',
    halfWidth: 0.9,
    depth: 0.8,
    y0: 0,
    y1: 0.9,
    cause: 'Tripped over a beach lounger',
  },
  sandcastle: {
    id: 'sandcastle',
    action: 'jump',
    label: 'sandcastle',
    halfWidth: 0.8,
    depth: 1.2,
    y0: 0,
    y1: 0.9,
    cause: 'Tripped over a sandcastle',
  },
  crabs: {
    id: 'crabs',
    action: 'jump',
    label: 'crab crossing',
    halfWidth: 1.0,
    depth: 0.7,
    y0: 0,
    y1: 0.45,
    cause: 'Pinched by a crab',
  },
  limbo: {
    id: 'limbo',
    action: 'slide',
    label: 'limbo bar',
    halfWidth: 1.0,
    depth: 0.3,
    y0: 1.0,
    y1: 2.6,
    cause: 'Lost at limbo',
  },
  net: {
    id: 'net',
    action: 'slide',
    label: 'volleyball net',
    halfWidth: 1.0,
    depth: 0.2,
    y0: 1.0,
    y1: 2.6,
    cause: 'Tangled in a volleyball net',
  },
  palm: {
    id: 'palm',
    action: 'slide',
    label: 'leaning palm trunk',
    halfWidth: 1.05,
    depth: 0.7,
    y0: 1.0,
    y1: 2.4,
    cause: 'Headbutted a palm tree',
  },
  tikiCart: {
    id: 'tikiCart',
    action: 'lane',
    label: 'tiki bar cart',
    halfWidth: 0.95,
    depth: 2.6,
    y0: 0,
    y1: 2.5,
    cause: 'Crashed into the tiki bar',
  },
  luggage: {
    id: 'luggage',
    action: 'lane',
    label: 'stack of luggage',
    halfWidth: 0.85,
    depth: 1.4,
    y0: 0,
    y1: 2.2,
    cause: 'Buried under the luggage',
  },
  surfRack: {
    id: 'surfRack',
    action: 'lane',
    label: 'surfboard rack',
    halfWidth: 0.95,
    depth: 1.8,
    y0: 0,
    y1: 2.4,
    cause: 'Wiped out on a surfboard rack',
  },
};

/** @type {readonly ObstacleId[]} */
export const OBSTACLE_IDS = /** @type {ObstacleId[]} */ (Object.keys(OBSTACLE_DEFS));

/** @type {Readonly<Record<ObstacleAction, readonly ObstacleId[]>>} */
export const OBSTACLES_BY_ACTION = {
  jump: OBSTACLE_IDS.filter((id) => OBSTACLE_DEFS[id].action === 'jump'),
  slide: OBSTACLE_IDS.filter((id) => OBSTACLE_DEFS[id].action === 'slide'),
  lane: OBSTACLE_IDS.filter((id) => OBSTACLE_DEFS[id].action === 'lane'),
};

export const CAUSE_SWIM = 'Went for a swim';
export const CAUSE_DOUBLE_STUMBLE = 'Caught slacking';
