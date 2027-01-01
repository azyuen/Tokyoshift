// Exhaust anchor coordinates are in the original, untrimmed body PNG pixels.
// Keyed by actual artwork, NOT by car ID: crew/loan/demo aliases automatically
// share their source calibration, and hero/LBWK conversions get their own.
// Entries are [x, y, optional size multiplier, optional angle in radians].
// Side profiles hide far-side pipes; do not invent a second visible outlet.
// The array allows individually placed outlets when distinct tips are drawn.
export const EXHAUST_ANCHORS = {
  'TS020_hero_body': [[14, 370]], // inferred
  'amuse_s2000_gt1_hero_body': [[154, 343]],
  'calsonicR390_hero_body': [[19, 361]], // inferred
  'castrolNSX_hero_body': [[54, 334]], // inferred
  'esprit_nsx_hero_body': [[63, 356]], // inferred
  'essots020_hero_body': [[13, 370]], // inferred
  'jun_hyper_lemon_evo5_hero_body': [[77, 356]],
  'liberty_walk_180sx_hero_body': [[32, 370]], // inferred
  'liberty_walk_240z_hero_body': [[155, 348]],
  'liberty_walk_350z_hero_body': [[101, 348]], // inferred
  'liberty_walk_a60_supra_hero_body': [[32, 374]], // inferred
  'liberty_walk_aruken240z_hero_body': [[152, 348]],
  'liberty_walk_mx5_nb_hero_body': [[176, 356]], // inferred
  'liberty_walk_r32_hero_body': [[43, 383]], // inferred
  'liberty_walk_r34_hero_body': [[22, 378]], // inferred
  'liberty_walk_r35_hero_body': [[50, 361]],
  'liberty_walk_s15_hero_body': [[22, 378]], // inferred
  'mazda787B_hero_body': [[393, 316, 0.55, -0.40]], // side exit (inferred)
  'mcrae22B_hero_body': [[158, 348]],
  'mines_r34_hero_body': [[63, 352]], // inferred
  'r390_hero_body': [[20, 361]], // inferred
  're_amemiya_rx7_hero_body': [[128, 348]], // inferred
  'renown787B_hero_body': [[393, 321, 0.55, -0.40]], // side exit (inferred)
  'rwb_stella_artois_porsche_hero_body': [[70, 365]],
  'spoon_ek9_hero_body': [[205, 352]], // inferred
  'tommievoVI_hero_body': [[87, 343]],
  'top_secret_supra_hero_body': [[65, 352]],
  'veilside_fortune_rx7_hero_body': [[117, 356]], // inferred
  'zerosportsgc8_hero_body': [[160, 343]],
  '180sx_stock_body': [[133, 339]], // inferred
  '240z_stock_body': [[164, 343]],
  '3000gt_stock_body': [[90, 370]],
  '300zx_stock_body': [[89, 356]],
  '350Z_stock_body': [[149, 343]], // inferred
  'B4RSK_stock_body': [[70, 352]], // inferred
  'WRXGDB_stock_body': [[98, 356]], // inferred
  'XT_stock_body': [[158, 339]], // inferred
  'a60_stock_body': [[85, 334]], // inferred
  'ae86_stock_body': [[25, 336]],
  'celicaGT4_stock_body': [[153, 361]], // inferred
  'chaser_stock_body': [[95, 339]], // inferred
  'crx_stock_body': [[197, 365]], // inferred
  'dc2_stock_body': [[135, 348]], // inferred
  'eclipse_stock_body': [[82, 352]], // inferred
  'ef_stock_body': [[112, 340]],
  'ek9_stock_body': [[67, 344]],
  'evo5_stock_body': [[102, 356]], // inferred
  'evo6_stock_body': [[36, 352]], // inferred
  'familia_stock_body': [[117, 343]],
  'forester_stock_body': [[104, 352]], // inferred
  'fto_stock_body': [[157, 352]],
  'galant_stock_body': [[48, 348]],
  'gc8_stock_body': [[30, 332]],
  'jza80_stock_body': [[86, 365]],
  'magna_stock_body': [[66, 343]], // inferred
  'mx5_stock_body': [[203, 339]],
  'mx6_stock_body': [[93, 352]],
  'nsx_stock_body': [[94, 339]],
  'prelude_stock_body': [[124, 361]],
  'r32_stock_body': [[67, 348]],
  'r34_stock_body': [[46, 343]],
  'rx7fc_stock_body': [[127, 352]],
  'rx7fd_stock_body': [[129, 352]],
  'rx8_stock_body': [[125, 365]], // inferred
  's15_stock_body': [[83, 356]], // inferred
  's2000_stock_body': [[157, 356]],
  'sa22c_stock_body': [[120, 356]],
  'soarer_stock_body': [[84, 356]],
  'starion_stock_body': [[123, 352]],
  'svx_stock_body': [[102, 352]],
  'sw20_stock_body': [[179, 361]],
  'wrxgf8_stock_body': [[79, 361]],
};

export function getExhaustAnchors(visual = {}) {
  const key = String(visual.bodyPath || '').split('?')[0].split('/').pop()?.replace(/\.png$/i, '');
  // Unknown art must not create a flame floating in space. Add an audited
  // entry when a new body is authored (the roster test enforces coverage).
  return EXHAUST_ANCHORS[key] || [];
}
