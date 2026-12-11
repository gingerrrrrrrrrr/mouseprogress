// ============================================
// 场景相关：主题列表 + 各场景的内容函数 
// ============================================

const SCENES = [
  { type: "mice", label: "小鼠砌墙", color: "#e6f2f6" },
  { type: "fillfridge", label: "装满冰箱", color: "#e8f1f7" },
  { type: "cleanfridge", label: "打扫冰箱", color: "#e8f1f7" },
  { type: "ant", label: "蚂蚁丰收", color: "#cee8c4" },
];

/**
 * 冰箱场景的内容（暂时用图标占位，之后换成真实画面）
 */
function fridgeContent(tab, progress) {
  return "🧊";
}

/**
 * 老鼠场景的内容（暂时用图标占位，之后换成真实画面）
 */
function miceContent(tab, progress) {
  return "🐭";
}

/**
 * 根据场景类型，取出对应场景的内容
 */
function getSceneContent(sceneType, tab, progress) {
  if (sceneType === "fridge") return fridgeContent(tab, progress);
  if (sceneType === "mice") return miceContent(tab, progress);
  return "🧊";
}

// ============================================
// 老鼠砌墙场景（第 1 步：常量 + 进度换算）
// ============================================

// 墙的层数。先暂定 10，素材确定后按实际层数改这一个数。
const MICE_LAYERS = 10;

// 每层的砖排素材，相邻层依次取，形成交替。
const MICE_BRICK_IMAGES = ["mouse-wall-brick01", "mouse-wall-brick02"];

// 场景板尺寸：背景图就是 800×1280。
const MICE_BOARD = { W: 800, H: 1280 };

// 背景图（纯天空）。
const MICE_BG_IMAGE = "mouse-wall-background";

// 墙在设计板上的位置。砖排图宽 800、高 103，10 层不重叠往上叠，
// 底层底边贴着画面底部，最上层顶边在 250。
const MICE_WALL = {
  left: 0,
  right: 800,
  bottom: 1280,
  brickH: 103,
};

// 普通地面老鼠的两个随机位置，写的是贴图底边中心的横坐标。
const MICE_GROUND_MOUSE_SPOTS = [180, 620];

// 老鼠贴图底边对齐的地面线，普通地面老鼠和欢呼图都用它。
const MICE_GROUND_Y = 1370;

// 投影相对老鼠往右下偏移的距离，按 800×1280 的板算
const MICE_SHADOW_OFFSET = { x: 20, y: 20 };

// 欢呼图：一张图里含两只老鼠，放在墙根正中间。
const MICE_CHEER_IMAGE = "mouse-celebrate";
const MICE_START_IMAGE = "mouse-start";
const MICE_HEAD_IMAGE = "mouse-wall-head";

// 两张并排图和墙头图的显示尺寸，按素材原始像素。
const MICE_START_SIZE = { w: 569, h: 392 };
const MICE_CHEER_SIZE = { w: 588, h: 446 };
const MICE_HEAD_SIZE = { w: 800, h: 363 };

// 墙头干活、地面铲水泥两套素材，01 / 02 分别对应两只老鼠。
const MICE_WORK_IMAGES = ["mouse-01-work", "mouse-02-work"];
const MICE_STAND_IMAGES = ["mouse-01-stand", "mouse-02-stand"];

// 老鼠在画面上的显示尺寸。先按 180 宽，高度照原图比例算；
// 觉得太大或太小，改这四个数即可。
const MICE_WORK_SIZE = { w: 315, h: 481 };
const MICE_STAND_SIZE = { w: 313, h: 447 };

// 把总进度（0~100）换算成墙和老鼠的状态
function calcMiceWall(progress) {
  const unit = 100 / MICE_LAYERS;
  const p = Math.max(0, Math.min(100, progress));

  // 进度 0：不画墙，也不画骑墙老鼠
  if (p === 0) {
    return { layers: 0, topLayerIndex: -1, topFraction: 0, mouseX: null };
  }

  // 进度 100：墙满，骑墙老鼠不存在
  if (p === 100) {
    return {
      layers: MICE_LAYERS,
      topLayerIndex: MICE_LAYERS - 1,
      topFraction: 1,
      mouseX: null,
    };
  }

  const full = Math.floor(p / unit);
  const fraction = (p - full * unit) / unit;

  // 正好砌满若干层：老鼠停在这层最左端
  if (Math.abs(fraction) < 1e-9) {
    return {
      layers: full,
      topLayerIndex: full - 1,
      topFraction: 1,
      mouseX: MICE_WALL.left,
    };
  }

  // 有一层正在露出来：老鼠站在断点上
  return {
    layers: full + 1,
    topLayerIndex: full,
    topFraction: fraction,
    mouseX: MICE_WALL.right - fraction * (MICE_WALL.right - MICE_WALL.left),
  };
}

// ============================================
// 老鼠砌墙场景（第 2 步：把墙画出来）
// ============================================

// 把「中心横坐标 + 底边纵坐标」换算成绝对定位的样式
function mouseBox(img, cx, baseY, w, h, flip) {
  const leftPct = ((cx - w / 2) / MICE_BOARD.W) * 100;
  const bottomPct = ((MICE_BOARD.H - baseY) / MICE_BOARD.H) * 100;
  const wPct = (w / MICE_BOARD.W) * 100;
  const hPct = (h / MICE_BOARD.H) * 100;

  let style = `left:${leftPct}%;bottom:${bottomPct}%;width:${wPct}%;height:${hPct}%;`;
  if (flip) style += "transform:scaleX(-1);";

  return `<img class="mice-mouse" src="${ASSET_DIR}${img}.png" style="${style}">`;
}

// 按墙的可见轮廓生成 clip-path 多边形
function wallClipPath(state) {
  const W = MICE_BOARD.W;
  const H = MICE_BOARD.H;
  const bottom = MICE_WALL.bottom;
  const brickH = MICE_WALL.brickH;

  const topTop = bottom - (state.topLayerIndex + 1) * brickH;
  const topBottom = topTop + brickH;

  const points =
    state.topFraction === 1
      ? [
          // 所有层都满了，墙是一个完整矩形
          [0, topTop],
          [W, topTop],
          [W, bottom],
          [0, bottom],
        ]
      : [
          // 底部满层 + 最上层只占右侧，整体呈 L 形
          [0, bottom],
          [0, topBottom],
          [state.mouseX, topBottom],
          [state.mouseX, topTop],
          [W, topTop],
          [W, bottom],
        ];

  return (
    "polygon(" +
    points.map(([x, y]) => `${(x / W) * 100}%${(y / H) * 100}%`).join(", ") +
    ")"
  );
}

// 和 mouseBox 一样定位，但往右下偏一点，用带 .mice-shadow 的图
function shadowBox(img, cx, baseY, w, h, flip) {
  const leftPct = ((cx + MICE_SHADOW_OFFSET.x - w / 2) / MICE_BOARD.W) * 100;
  const bottomPct =
    ((MICE_BOARD.H - (baseY + MICE_SHADOW_OFFSET.y)) / MICE_BOARD.H) * 100;
  const wPct = (w / MICE_BOARD.W) * 100;
  const hPct = (h / MICE_BOARD.H) * 100;

  let style = `left:${leftPct}%;bottom:${bottomPct}%;width:${wPct}%;height:${hPct}%;`;
  if (flip) style += "transform:scaleX(-1);";

  return `<img class="mice-shadow" src="${ASSET_DIR}${img}.png" style="${style}">`;
}

// 把总进度画成「背景 + 若干层砖」。这一版先不接老鼠和两个特殊状态。
function renderMice(progress) {
  const state = calcMiceWall(progress);
  const html = ['<div class="mice-scene">'];

  html.push(`<img class="mice-bg" src="${ASSET_DIR}${MICE_BG_IMAGE}.png">`);

  for (let i = 0; i < state.layers; i++) {
    const img = MICE_BRICK_IMAGES[i % MICE_BRICK_IMAGES.length];

    // 第 i 层（0 是最底层）：底边 = bottom - i * brickH
    const top = MICE_WALL.bottom - (i + 1) * MICE_WALL.brickH;
    const topPct = (top / MICE_BOARD.H) * 100;
    const hPct = (MICE_WALL.brickH / MICE_BOARD.H) * 100;

    let style = `left:0;top:${topPct}%;width:100%;height:${hPct}%;z-index:${i + 1}`;

    // 正在露出的最上层：从右往左显示，左侧被裁掉
    if (i === state.topLayerIndex && state.topFraction < 1) {
      const cut = (1 - state.topFraction) * 100;
      style += `;clip-path:inset(0 0 0 ${cut}%)`;
    }

    html.push(
      `<img class="mice-brick" src="${ASSET_DIR}${img}.png" style="${style}">`,
    );
  }

  // 中间状态的两只普通老鼠。0% 和 100% 先不画，等特殊图接上再说。
  if (progress > 0 && progress < 100) {
    const topIndex = randomInt(0, 1); // 0 = 01 号在墙头
    const side = randomInt(0, 1); // 0 = 下面站左边

    const topLayerTop =
      MICE_WALL.bottom - (state.topLayerIndex + 1) * MICE_WALL.brickH + 282;
    const standX = MICE_GROUND_MOUSE_SPOTS[side];

    // 投影层：整层按墙的轮廓裁，只让影子落在墙上
    html.push(
      `<div class="mice-shadow-clip" style="clip-path:${wallClipPath(state)}">`,
    );
    html.push(
      shadowBox(
        MICE_WORK_IMAGES[topIndex],
        state.mouseX - 50,
        topLayerTop,
        MICE_WORK_SIZE.w,
        MICE_WORK_SIZE.h,
        false,
      ),
    );
    html.push(
      shadowBox(
        MICE_STAND_IMAGES[1 - topIndex],
        standX,
        MICE_GROUND_Y,
        MICE_STAND_SIZE.w,
        MICE_STAND_SIZE.h,
        side === 1,
      ),
    );
    html.push("</div>");

    // 老鼠本体
    html.push(
      mouseBox(
        MICE_WORK_IMAGES[topIndex],
        state.mouseX - 50,
        topLayerTop,
        MICE_WORK_SIZE.w,
        MICE_WORK_SIZE.h,
        false,
      ),
    );
    html.push(
      mouseBox(
        MICE_STAND_IMAGES[1 - topIndex],
        standX,
        MICE_GROUND_Y,
        MICE_STAND_SIZE.w,
        MICE_STAND_SIZE.h,
        side === 1,
      ),
    );
  }

  // 0%：没有墙，只有两只并排站在墙根
  if (progress === 0) {
    html.push(
      mouseBox(
        MICE_START_IMAGE,
        MICE_BOARD.W / 2,
        MICE_GROUND_Y - 75,
        MICE_START_SIZE.w,
        MICE_START_SIZE.h,
        false,
      ),
    );
  }

  // 100%：满墙 + 墙头 + 两只并排庆祝
  if (progress === 100) {
    const headStyle = `left:0;top:0;width:100%;height:${
      (MICE_HEAD_SIZE.h / MICE_BOARD.H) * 100
    }%;z-index:11`;
    html.push(
      `<img class="mice-head" src="${ASSET_DIR}${MICE_HEAD_IMAGE}.png" style="${headStyle}">`,
    );

    // 庆祝图的投影：满墙时整块墙都是可落影的区域
    html.push(
      `<div class="mice-shadow-clip" style="clip-path:${wallClipPath(state)}">`,
    );
    html.push(
      shadowBox(
        MICE_CHEER_IMAGE,
        MICE_BOARD.W / 2,
        MICE_GROUND_Y - 83,
        MICE_CHEER_SIZE.w,
        MICE_CHEER_SIZE.h,
        false,
      ),
    );
    html.push("</div>");

    html.push(
      mouseBox(
        MICE_CHEER_IMAGE,
        MICE_BOARD.W / 2,
        MICE_GROUND_Y - 83,
        MICE_CHEER_SIZE.w,
        MICE_CHEER_SIZE.h,
        false,
      ),
    );
  }

  html.push("</div>");
  return html.join("");
}

// 统一出口用的包装
function renderMiceScene(tab, progress) {
  return renderMice(progress);
}

// ============================================
// 蚂蚁丰收场景（第 1 步：99 个点位 + 调试点）
// ============================================

const ANT_BOARD = { W: 800, H: 1280 };

// 改成您实际的背景图文件名（不带 .png）。
const ANT_BG_IMAGE = "ant-background";

const ANT_FINISH_IMAGE = "ant-finish";
const ANT_START_IMAGE = "ant-ant-start";
const ANT_START_SIZE = { w: 158, h: 102 };

const ANT_LOOKS = ["ant-ant01", "ant-ant02", "ant-ant03"];
const ANT_LOOK_SIZES = [
  { w: 150, h: 163 },
  { w: 152, h: 166 },
  { w: 151, h: 165 },
];

const ANT_FOODS = [
  "ant-food01",
  "ant-food02",
  "ant-food03",
  "ant-food04",
  "ant-food05",
  "ant-food06",
  "ant-food07",
  "ant-food08",
  "ant-food09",
];
const ANT_FOOD_SIZES = [
  { w: 101, h: 86 },
  { w: 93, h: 57 },
  { w: 104, h: 72 },
  { w: 105, h: 92 },
  { w: 98, h: 70 },
  { w: 121, h: 86 },
  { w: 123, h: 47 },
  { w: 119, h: 81 },
  { w: 118, h: 100 },
];

const ANT_COUNT = 33;
const ANT_GAP = 3;

// 蚂蚁整体缩放：1 是素材原始尺寸，0.8 就是缩到八成。
// 本体、影子、手里的食物一起跟着缩。
const ANT_SCALE = 0.7;

// 食物中心相对蚂蚁图左上角的位置，先放在右上角，之后您再调。
const ANT_FOOD_OFFSET = { x: 140, y: 50 };

// 食物自身的随机旋转与颜色微调范围。只在这个范围里抽，之后不再变。
const ANT_FOOD_ROTATE_MIN = -12;
const ANT_FOOD_ROTATE_MAX = 12;
const ANT_FOOD_SATURATE_MIN = 0.5;
const ANT_FOOD_SATURATE_MAX = 1.15;
const ANT_FOOD_BRIGHTNESS_MIN = 0.6;
const ANT_FOOD_BRIGHTNESS_MAX = 1.5;

// antTrailPoints 沿用上一条消息里的 99 个点。
const antTrailPoints = [
  { x: 790, y: 70 },
  { x: 733, y: 94 },
  { x: 677, y: 116 },
  { x: 620, y: 136 },
  { x: 563, y: 153 },
  { x: 507, y: 169 },
  { x: 450, y: 182 },
  { x: 393, y: 194 },
  { x: 337, y: 203 },
  { x: 280, y: 211 },
  { x: 223, y: 216 },
  { x: 167, y: 219 },

  { x: 10, y: 230 },
  { x: 55, y: 249 },
  { x: 101, y: 267 },
  { x: 146, y: 284 },
  { x: 191, y: 299 },
  { x: 237, y: 313 },
  { x: 282, y: 326 },
  { x: 327, y: 337 },
  { x: 373, y: 347 },
  { x: 418, y: 356 },
  { x: 463, y: 363 },
  { x: 509, y: 369 },
  { x: 554, y: 374 },
  { x: 599, y: 377 },
  { x: 645, y: 379 },

  { x: 790, y: 380 },
  { x: 745, y: 399 },
  { x: 699, y: 417 },
  { x: 654, y: 434 },
  { x: 609, y: 449 },
  { x: 563, y: 463 },
  { x: 518, y: 476 },
  { x: 473, y: 487 },
  { x: 427, y: 497 },
  { x: 382, y: 506 },
  { x: 337, y: 513 },
  { x: 291, y: 519 },
  { x: 246, y: 524 },
  { x: 201, y: 527 },
  { x: 155, y: 529 },

  { x: 10, y: 530 },
  { x: 55, y: 549 },
  { x: 101, y: 567 },
  { x: 146, y: 584 },
  { x: 191, y: 599 },
  { x: 237, y: 613 },
  { x: 282, y: 626 },
  { x: 327, y: 637 },
  { x: 373, y: 647 },
  { x: 418, y: 656 },
  { x: 463, y: 663 },
  { x: 509, y: 669 },
  { x: 554, y: 674 },
  { x: 599, y: 677 },
  { x: 645, y: 679 },

  { x: 790, y: 690 },
  { x: 745, y: 709 },
  { x: 699, y: 727 },
  { x: 654, y: 744 },
  { x: 609, y: 759 },
  { x: 563, y: 773 },
  { x: 518, y: 786 },
  { x: 473, y: 797 },
  { x: 427, y: 807 },
  { x: 382, y: 816 },
  { x: 337, y: 823 },
  { x: 291, y: 829 },
  { x: 246, y: 834 },
  { x: 201, y: 837 },
  { x: 155, y: 839 },

  { x: 10, y: 850 },
  { x: 55, y: 869 },
  { x: 101, y: 887 },
  { x: 146, y: 904 },
  { x: 191, y: 919 },
  { x: 237, y: 933 },
  { x: 282, y: 946 },
  { x: 327, y: 957 },
  { x: 373, y: 967 },
  { x: 418, y: 976 },
  { x: 463, y: 983 },
  { x: 509, y: 989 },
  { x: 554, y: 994 },
  { x: 599, y: 997 },
  { x: 645, y: 999 },

  { x: 790, y: 1040 },
  { x: 749, y: 1066 },
  { x: 707, y: 1090 },
  { x: 667, y: 1111 },
  { x: 625, y: 1129 },
  { x: 584, y: 1145 },
  { x: 543, y: 1159 },
  { x: 501, y: 1170 },
  { x: 460, y: 1179 },
  { x: 419, y: 1185 },
  { x: 378, y: 1189 },
  { x: 337, y: 1190 },
];
// 每只蚂蚁的外表与食物，开计划时定一套，之后不再变。
// 给一只蚂蚁抽一套外观、食物、食物旋转与滤镜
function makeAntCast() {
  return {
    look: randomInt(0, ANT_LOOKS.length - 1),
    food: randomInt(0, ANT_FOODS.length - 1),
    rotate: randomInt(ANT_FOOD_ROTATE_MIN, ANT_FOOD_ROTATE_MAX),
    saturate: randomFloat(ANT_FOOD_SATURATE_MIN, ANT_FOOD_SATURATE_MAX),
    brightness: randomFloat(ANT_FOOD_BRIGHTNESS_MIN, ANT_FOOD_BRIGHTNESS_MAX),
  };
}

// 每只蚂蚁的外表、食物、食物旋转与滤镜，开计划时定一套，之后不再变。
function ensureAntCast(tab) {
  if (!tab.antCast) {
    tab.antCast = [];
    for (let i = 0; i < ANT_COUNT; i++) {
      tab.antCast.push(makeAntCast());
    }
    return;
  }

  // 早先生成的搭配没有旋转和滤镜，补一次；已有的字段不动
  for (const cast of tab.antCast) {
    if (cast.rotate === undefined) {
      cast.rotate = randomInt(ANT_FOOD_ROTATE_MIN, ANT_FOOD_ROTATE_MAX);
      cast.saturate = randomFloat(ANT_FOOD_SATURATE_MIN, ANT_FOOD_SATURATE_MAX);
      cast.brightness = randomFloat(
        ANT_FOOD_BRIGHTNESS_MIN,
        ANT_FOOD_BRIGHTNESS_MAX,
      );
    }
  }
}

// 画一只蚂蚁：点位、切线角、左右翻转、手边的食物
function antItemHtml(pointIndex, cast) {
  const point = antTrailPoints[pointIndex];
  const lookSize = ANT_LOOK_SIZES[cast.look];
  const foodSize = ANT_FOOD_SIZES[cast.food];

  // 用前后两点求行进方向。拐点处前后跨了坡道，
  // 改用“本点 → 下一点”的方向，避免把下一段的方向带进来。
  const prev = antTrailPoints[Math.max(0, pointIndex - 1)];
  const next =
    antTrailPoints[Math.min(antTrailPoints.length - 1, pointIndex + 1)];
  const beforeX = point.x - prev.x;
  const afterX = next.x - point.x;
  const isTurn = beforeX * afterX < 0;
  const dx = isTurn ? next.x - point.x : next.x - prev.x;
  const dy = isTurn ? next.y - point.y : next.y - prev.y;
  const flip = dx < 0;
  let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (flip) angle -= 180;

  const leftPct = (point.x / ANT_BOARD.W) * 100;
  const topPct = (point.y / ANT_BOARD.H) * 100;
  const wPct = (lookSize.w / ANT_BOARD.W) * 100;
  const hPct = (lookSize.h / ANT_BOARD.H) * 100;

  // 食物按“中心对齐手部点”来摆，再叠一层自己的旋转与颜色微调
  const foodLeftPct = ((ANT_FOOD_OFFSET.x - foodSize.w / 2) / lookSize.w) * 100;
  const foodTopPct = ((ANT_FOOD_OFFSET.y - foodSize.h / 2) / lookSize.h) * 100;
  const foodWPct = (foodSize.w / lookSize.w) * 100;
  const foodHPct = (foodSize.h / lookSize.h) * 100;
  const foodStyle =
    `left:${foodLeftPct}%;top:${foodTopPct}%;width:${foodWPct}%;height:${foodHPct}%;` +
    `transform:rotate(${cast.rotate}deg);` +
    `filter:saturate(${cast.saturate}) brightness(${cast.brightness});`;

  return `<div class="ant-item" style="left:${leftPct}%;top:${topPct}%;width:${wPct}%;height:${hPct}%;transform:translate(-50%,-100%) rotate(${angle}deg) scaleX(${flip ? -1 : 1}) scale(${ANT_SCALE});"><img class="ant-shadow" src="${ASSET_DIR}${ANT_LOOKS[cast.look]}.png"><img class="ant-food" src="${ASSET_DIR}${ANT_FOODS[cast.food]}.png" style="${foodStyle}"><img class="ant-body" src="${ASSET_DIR}${ANT_LOOKS[cast.look]}.png"></div>`;
}

function renderAntScene(tab, progress) {
  if (progress >= 100) {
    return `<div class="ant-scene"><img class="ant-bg" src="${ASSET_DIR}${ANT_FINISH_IMAGE}.png"></div>`;
  }

  if (progress <= 0) {
    // 站姿图单独往左挪 100，避开右上角的清单按钮；行走点位不动
    const point = { x: antTrailPoints[0].x - 100, y: antTrailPoints[0].y };
    const size = ANT_START_SIZE;
    return `<div class="ant-scene"><img class="ant-bg" src="${ASSET_DIR}${ANT_BG_IMAGE}.png"><div class="ant-item" style="left:${(point.x / ANT_BOARD.W) * 100}%;top:${(point.y / ANT_BOARD.H) * 100}%;width:${(size.w / ANT_BOARD.W) * 100}%;height:${(size.h / ANT_BOARD.H) * 100}%;transform:translate(-50%,-100%) scale(${ANT_SCALE});"><img class="ant-body" src="${ASSET_DIR}${ANT_START_IMAGE}.png"></div></div>`;
  }

  ensureAntCast(tab);

  // 进度决定领头的第 1 只停在哪一格；后面每只相隔 3 个点位
  const head = 1 + Math.floor((progress / 100) * 99);
  const items = [];

  // 从队尾（点位号小、最靠上）画到队头（点位号大、最靠下）。
  // 后插入的是靠下的蚂蚁，会自然盖住靠上的蚂蚁。
  const lastShown = Math.min(ANT_COUNT - 1, Math.floor((head - 1) / ANT_GAP));
  for (let i = lastShown; i >= 0; i--) {
    items.push(antItemHtml(head - i * ANT_GAP - 1, tab.antCast[i]));
  }

  return `<div class="ant-scene"><img class="ant-bg" src="${ASSET_DIR}${ANT_BG_IMAGE}.png">${items.join("")}</div>`;
}

// ============================================
// 冰箱场景的数据（第 1 步：基础数据 + 布局模板）
// ============================================

// 图片编号写法：场景-类别-三位编号
//   场景：fillfridge（装满冰箱）/ cleanfridge（打扫冰箱）
//   类别：food（食材）/ item（抽屉遮盖等物品）
//   编号：001、002…… 三位数，不会跟别的场景撞上
// 例如：fillfridge-food-001、cleanfridge-food-001、fillfridge-item-900

// 设计板尺寸：所有坐标都写在这张 800 宽、1280 高的板里，
// 渲染时整张板随屏幕等比缩放，冰箱和里面的东西一起缩放。
const FRIDGE_BOARD = { W: 800, H: 1280 };

// // 10 个格子的整个储物区范围（先估，之后在浏览器里慢慢调）
// // 单位是设计板像素。2 列 × 5 行，像一块竖着的 2×5 巧克力。
// const FRIDGE_GRID_AREA = {
//   left: 60, // 储物区最左边
//   top: 100, // 储物区最上边
//   right: 770, // 储物区最右边
//   bottom: 1160, // 储物区最下边
// };

// 最下面两行（第 3、4 行）是"抽屉里"的样子。
// 渲染时，在这 4 格前面整体叠一张半透明遮盖 PNG，让里面的东西看起来有点模糊。
// 这张遮盖图始终显示在最前面。编号还没定，先占个位，等您定。
const FRIDGE_DRAWER_ROWS = [3, 4];
const FRIDGE_DRAWER_COVER = "fillfridge-item-900";

// 抽屉遮盖（半透明蒙版）覆盖的区域：最下面四个格子（第 4、5 行）的外接矩形。
// 四个数含义和 FRIDGE_CELL_GEOMETRY 一样，都是设计板像素：
//   left 左缘、top 上缘、width 宽、height 高。
const FRIDGE_DRAWER_COVER_AREA = {
  left: 75,
  top: 806,
  width: 700,
  height: 400,
};

// 最上面一排（格 0、1）下边缘的白色蒙版：盖住物品超出下边缘的部分，程序生成，不用素材。
// 四个数都是设计板像素；top 取第一排下缘 = 98 + 212 = 310。
// height 是这条白条的厚度，您按需要的遮挡范围改。
const FRIDGE_TOP_COVER_AREA = {
  left: 40,
  top: 306,
  width: 700,
  height: 7,
};

// 一套布局 = 一个格子里摆什么。
//
// items 里每个物体：
//   img  图片编号（见上面"场景-类别-三位编号"）
//   cx   物体中心相对本格左缘的横向偏移
//   cy   物体底边相对本格横线的偏移（0 = 正好贴线，负数 = 往上挪）
//   w    物体宽（设计板像素）
//   h    物体高（设计板像素）
//   z    前后层级，数字越大越靠前
//   val  这个物体占的进度值（%）。每格所有物体的 val 加起来是 10。

// 装满冰箱的布局
const FILLFRIDGE_LAYOUTS = {
  L01: {
    items: [
      {
        img: "fillfridge-food-bottle-03",
        cx: 100,
        cy: 0,
        w: 57,
        h: 148,
        z: 1,
        val: 2,
      },
      {
        img: "fillfridge-food-bowl-01",
        cx: 175,
        cy: 0,
        w: 123,
        h: 95,
        z: 2,
        val: 4,
      },
      {
        img: "fillfridge-food-bottle-01",
        cx: 260,
        cy: 5,
        w: 50,
        h: 131,
        z: 3,
        val: 2,
      },
      {
        img: "fillfridge-food-bottle-02",
        cx: 42,
        cy: 0,
        w: 51,
        h: 139,
        z: 4,
        val: 2,
      },
    ],
  },
  L02: {
    items: [
      {
        img: "fillfridge-food-bottle-04",
        cx: 35,
        cy: 0,
        w: 53,
        h: 122,
        z: 1,
        val: 2,
      },
      {
        img: "fillfridge-food-bottle-05",
        cx: 250,
        cy: 0,
        w: 52,
        h: 140,
        z: 2,
        val: 2,
      },
      {
        img: "fillfridge-food-bottle-06",
        cx: 195,
        cy: 0,
        w: 63,
        h: 152,
        z: 3,
        val: 2,
      },
      {
        img: "fillfridge-food-bowl-02",
        cx: 120,
        cy: 0,
        w: 122,
        h: 98,
        z: 4,
        val: 4,
      },
    ],
  },
  L03: {
    items: [
      {
        img: "fillfridge-food-bowl-03",
        cx: 90,
        cy: 0,
        w: 162,
        h: 155,
        z: 1,
        val: 6,
      },
      {
        img: "fillfridge-food-veg-01",
        cx: 250,
        cy: 0,
        w: 89,
        h: 83,
        z: 2,
        val: 2,
      },
      {
        img: "fillfridge-food-veg-02",
        cx: 195,
        cy: 0,
        w: 89,
        h: 86,
        z: 3,
        val: 2,
      },
    ],
  },
  L04: {
    items: [
      {
        img: "fillfridge-food-bottle-07",
        cx: 150,
        cy: 0,
        w: 61,
        h: 200,
        z: 1,
        val: 2,
      },
      {
        img: "fillfridge-food-bottle-08",
        cx: 225,
        cy: 0,
        w: 83,
        h: 137,
        z: 2,
        val: 2,
      },
      {
        img: "fillfridge-food-bowl-04",
        cx: 55,
        cy: 0,
        w: 92,
        h: 97,
        z: 3,
        val: 2,
      },
      {
        img: "fillfridge-food-bottle-09",
        cx: 100,
        cy: 0,
        w: 60,
        h: 199,
        z: 4,
        val: 3,
      },
      {
        img: "fillfridge-food-veg-03",
        cx: 260,
        cy: 0,
        w: 73,
        h: 71,
        z: 5,
        val: 1,
      },
    ],
  },
  L05: {
    items: [
      {
        img: "fillfridge-food-bottle-10",
        cx: 130,
        cy: 0,
        w: 57,
        h: 190,
        z: 1,
        val: 3,
      },
      {
        img: "fillfridge-food-bottle-11",
        cx: 250,
        cy: 0,
        w: 67,
        h: 114,
        z: 2,
        val: 2,
      },
      {
        img: "fillfridge-food-bottle-12",
        cx: 200,
        cy: 0,
        w: 66,
        h: 89,
        z: 3,
        val: 2,
      },
      {
        img: "fillfridge-food-bottle-13",
        cx: 40,
        cy: 0,
        w: 58,
        h: 121,
        z: 4,
        val: 2,
      },
      {
        img: "fillfridge-food-bowl-05",
        cx: 85,
        cy: 3,
        w: 52,
        h: 74,
        z: 5,
        val: 1,
      },
    ],
  },
  L06: {
    items: [
      {
        img: "fillfridge-food-bottle-14",
        cx: 260,
        cy: 0,
        w: 64,
        h: 86,
        z: 1,
        val: 2,
      },
      {
        img: "fillfridge-food-bottle-30",
        cx: 150,
        cy: 0,
        w: 69,
        h: 134,
        z: 2,
        val: 2,
      },
      {
        img: "fillfridge-food-bread-01",
        cx: 60,
        cy: 0,
        w: 107,
        h: 94,
        z: 3,
        val: 3,
      },
      {
        img: "fillfridge-food-bread-02",
        cx: 210,
        cy: 0,
        w: 131,
        h: 67,
        z: 4,
        val: 2,
      },
      {
        img: "fillfridge-food-bowl-06",
        cx: 110,
        cy: 3,
        w: 65,
        h: 62,
        z: 5,
        val: 1,
      },
    ],
  },
  L07: {
    items: [
      {
        img: "fillfridge-food-veg-04",
        cx: 110,
        cy: 0,
        w: 208,
        h: 152,
        z: 1,
        val: 4,
      },
      {
        img: "fillfridge-food-veg-05",
        cx: 250,
        cy: 5,
        w: 102,
        h: 79,
        z: 2,
        val: 2,
      },
      {
        img: "fillfridge-food-veg-07",
        cx: 120,
        cy: 3,
        w: 87,
        h: 86,
        z: 3,
        val: 2,
      },
      {
        img: "fillfridge-food-veg-08",
        cx: 170,
        cy: 0,
        w: 81,
        h: 96,
        z: 4,
        val: 2,
      },
    ],
  },
  L08: {
    items: [
      {
        img: "fillfridge-food-bread-04",
        cx: 230,
        cy: 0,
        w: 124,
        h: 89,
        z: 1,
        val: 3,
      },
      {
        img: "fillfridge-food-bottle-15",
        cx: 190,
        cy: 0,
        w: 61,
        h: 148,
        z: 2,
        val: 2,
      },
      {
        img: "fillfridge-food-bowl-07",
        cx: 60,
        cy: 0,
        w: 100,
        h: 130,
        z: 3,
        val: 3,
      },
      {
        img: "fillfridge-food-bowl-09",
        cx: 130,
        cy: 0,
        w: 104,
        h: 78,
        z: 4,
        val: 2,
      },
    ],
  },
  L09: {
    items: [
      {
        img: "fillfridge-food-bottle-17",
        cx: 220,
        cy: 0,
        w: 55,
        h: 138,
        z: 1,
        val: 2,
      },
      {
        img: "fillfridge-food-bowl-08",
        cx: 50,
        cy: 0,
        w: 93,
        h: 86,
        z: 2,
        val: 2,
      },
      {
        img: "fillfridge-food-bottle-16",
        cx: 260,
        cy: 0,
        w: 57,
        h: 109,
        z: 3,
        val: 1,
      },
      {
        img: "fillfridge-food-bowl-11",
        cx: 130,
        cy: 0,
        w: 183,
        h: 79,
        z: 4,
        val: 3,
      },
      {
        img: "fillfridge-food-bread-03",
        cx: 220,
        cy: 3,
        w: 90,
        h: 60,
        z: 5,
        val: 2,
      },
    ],
  },
  L10: {
    items: [
      {
        img: "fillfridge-food-bowl-12",
        cx: 60,
        cy: 0,
        w: 82,
        h: 104,
        z: 1,
        val: 2,
      },
      {
        img: "fillfridge-food-bowl-13",
        cx: 220,
        cy: 0,
        w: 129,
        h: 107,
        z: 2,
        val: 3,
      },
      {
        img: "fillfridge-food-bread-05",
        cx: 130,
        cy: 0,
        w: 124,
        h: 61,
        z: 3,
        val: 3,
      },
      {
        img: "fillfridge-food-bread-07",
        cx: 260,
        cy: 0,
        w: 78,
        h: 59,
        z: 4,
        val: 2,
      },
    ],
  },
  L11: {
    items: [
      {
        img: "fillfridge-food-bread-08",
        cx: 220,
        cy: 0,
        w: 162,
        h: 91,
        z: 1,
        val: 5,
      },
      {
        img: "fillfridge-food-bowl-15",
        cx: 80,
        cy: 0,
        w: 146,
        h: 109,
        z: 2,
        val: 5,
      },
    ],
  },
  L12: {
    items: [
      {
        img: "fillfridge-food-bowl-17",
        cx: 200,
        cy: 0,
        w: 180,
        h: 94,
        z: 1,
        val: 5,
      },
      {
        img: "fillfridge-food-bottle-30",
        cx: 55,
        cy: 0,
        w: 69,
        h: 134,
        z: 2,
        val: 3,
      },
      {
        img: "fillfridge-food-bowl-05",
        cx: 95,
        cy: 0,
        w: 52,
        h: 74,
        z: 3,
        val: 2,
      },
    ],
  },
  L13: {
    items: [
      {
        img: "fillfridge-food-bottle-19",
        cx: 265,
        cy: 0,
        w: 56,
        h: 176,
        z: 1,
        val: 2,
      },
      {
        img: "fillfridge-food-bottle-20",
        cx: 40,
        cy: 0,
        w: 60,
        h: 154,
        z: 2,
        val: 2,
      },
      {
        img: "fillfridge-food-bowl-16",
        cx: 200,
        cy: 0,
        w: 95,
        h: 64,
        z: 3,
        val: 2,
      },
      {
        img: "fillfridge-food-bottle-22",
        cx: 155,
        cy: 0,
        w: 55,
        h: 188,
        z: 4,
        val: 2,
      },
      {
        img: "fillfridge-food-bottle-21",
        cx: 100,
        cy: 3,
        w: 78,
        h: 153,
        z: 5,
        val: 2,
      },
    ],
  },
  L14: {
    items: [
      {
        img: "fillfridge-food-bottle-23",
        cx: 200,
        cy: 0,
        w: 65,
        h: 92,
        z: 1,
        val: 3,
      },
      {
        img: "fillfridge-food-bowl-17",
        cx: 90,
        cy: 0,
        w: 180,
        h: 94,
        z: 2,
        val: 5,
      },
      {
        img: "fillfridge-food-bowl-18",
        cx: 260,
        cy: 0,
        w: 61,
        h: 55,
        z: 3,
        val: 2,
      },
    ],
  },
  L15: {
    items: [
      {
        img: "fillfridge-food-veg-12",
        cx: 90,
        cy: 0,
        w: 158,
        h: 97,
        z: 1,
        val: 4,
      },
      {
        img: "fillfridge-food-veg-13",
        cx: 170,
        cy: 0,
        w: 189,
        h: 125,
        z: 2,
        val: 4,
      },
      {
        img: "fillfridge-food-veg-14",
        cx: 245,
        cy: 0,
        w: 110,
        h: 46,
        z: 3,
        val: 2,
      },
    ],
  },
  L16: {
    items: [
      {
        img: "fillfridge-food-bowl-07",
        cx: 130,
        cy: 0,
        w: 100,
        h: 130,
        z: 1,
        val: 4,
      },
      {
        img: "fillfridge-food-bread-34",
        cx: 60,
        cy: 5,
        w: 93,
        h: 64,
        z: 2,
        val: 2,
      },
      {
        img: "fillfridge-food-bread-30",
        cx: 250,
        cy: 0,
        w: 73,
        h: 47,
        z: 3,
        val: 2,
      },
      {
        img: "fillfridge-food-veg-28",
        cx: 190,
        cy: 0,
        w: 58,
        h: 64,
        z: 4,
        val: 2,
      },
    ],
  },
  L17: {
    items: [
      {
        img: "fillfridge-food-bread-11",
        cx: 90,
        cy: 0,
        w: 173,
        h: 69,
        z: 1,
        val: 3,
      },
      {
        img: "fillfridge-food-bowl-10",
        cx: 140,
        cy: 5,
        w: 118,
        h: 82,
        z: 2,
        val: 3,
      },
      {
        img: "fillfridge-food-bread-09",
        cx: 250,
        cy: 0,
        w: 88,
        h: 77,
        z: 3,
        val: 2,
      },
      {
        img: "fillfridge-food-veg-11",
        cx: 180,
        cy: 0,
        w: 63,
        h: 67,
        z: 4,
        val: 1,
      },
      {
        img: "fillfridge-food-veg-17",
        cx: 230,
        cy: 3,
        w: 68,
        h: 63,
        z: 5,
        val: 1,
      },
    ],
  },
  L18: {
    items: [
      {
        img: "fillfridge-food-veg-18",
        cx: 230,
        cy: 0,
        w: 70,
        h: 49,
        z: 1,
        val: 2,
      },
      {
        img: "fillfridge-food-veg-19",
        cx: 150,
        cy: 5,
        w: 141,
        h: 103,
        z: 2,
        val: 3,
      },
      {
        img: "fillfridge-food-veg-22",
        cx: 265,
        cy: 0,
        w: 56,
        h: 52,
        z: 3,
        val: 2,
      },
      {
        img: "fillfridge-food-veg-20",
        cx: 45,
        cy: 0,
        w: 58,
        h: 50,
        z: 4,
        val: 2,
      },
      {
        img: "fillfridge-food-veg-21",
        cx: 90,
        cy: 3,
        w: 49,
        h: 43,
        z: 5,
        val: 1,
      },
    ],
  },
  L19: {
    items: [
      {
        img: "fillfridge-food-bread-12",
        cx: 215,
        cy: 5,
        w: 155,
        h: 80,
        z: 1,
        val: 3,
      },
      {
        img: "fillfridge-food-bread-13",
        cx: 80,
        cy: 5,
        w: 143,
        h: 94,
        z: 2,
        val: 3,
      },
      {
        img: "fillfridge-food-bottle-28",
        cx: 240,
        cy: 0,
        w: 57,
        h: 195,
        z: 3,
        val: 3,
      },
      {
        img: "fillfridge-food-veg-21",
        cx: 195,
        cy: 5,
        w: 49,
        h: 43,
        z: 4,
        val: 1,
      },
    ],
  },
  L20: {
    items: [
      {
        img: "fillfridge-food-veg-11",
        cx: 100,
        cy: 0,
        w: 63,
        h: 67,
        z: 1,
        val: 2,
      },
      {
        img: "fillfridge-food-bottle-22",
        cx: 150,
        cy: 5,
        w: 55,
        h: 188,
        z: 2,
        val: 3,
      },
      {
        img: "fillfridge-food-veg-28",
        cx: 50,
        cy: 0,
        w: 58,
        h: 64,
        z: 3,
        val: 2,
      },
      {
        img: "fillfridge-food-bowl-15",
        cx: 225,
        cy: 5,
        w: 146,
        h: 109,
        z: 4,
        val: 3,
      },
    ],
  },
  L21: {
    items: [
      {
        img: "fillfridge-food-bread-14",
        cx: 240,
        cy: 0,
        w: 100,
        h: 65,
        z: 1,
        val: 2,
      },
      {
        img: "fillfridge-food-veg-33",
        cx: 150,
        cy: 0,
        w: 61,
        h: 79,
        z: 2,
        val: 2,
      },
      {
        img: "fillfridge-food-veg-34",
        cx: 120,
        cy: 0,
        w: 57,
        h: 77,
        z: 3,
        val: 2,
      },
      {
        img: "fillfridge-food-bottle-25",
        cx: 195,
        cy: 5,
        w: 70,
        h: 115,
        z: 4,
        val: 2,
      },
      {
        img: "fillfridge-food-bread-35",
        cx: 70,
        cy: 3,
        w: 116,
        h: 54,
        z: 5,
        val: 2,
      },
    ],
  },
  L22: {
    items: [
      {
        img: "fillfridge-food-bottle-26",
        cx: 200,
        cy: 0,
        w: 80,
        h: 189,
        z: 1,
        val: 4,
      },
      {
        img: "fillfridge-food-veg-24",
        cx: 70,
        cy: 0,
        w: 132,
        h: 112,
        z: 2,
        val: 3,
      },
      {
        img: "fillfridge-food-bowl-14",
        cx: 140,
        cy: 2,
        w: 105,
        h: 63,
        z: 3,
        val: 2,
      },
      {
        img: "fillfridge-food-bread-21",
        cx: 250,
        cy: 3,
        w: 72,
        h: 50,
        z: 4,
        val: 1,
      },
    ],
  },
  L23: {
    items: [
      {
        img: "fillfridge-food-bottle-27",
        cx: 230,
        cy: 0,
        w: 45,
        h: 150,
        z: 1,
        val: 2,
      },
      {
        img: "fillfridge-food-veg-23",
        cx: 265,
        cy: 0,
        w: 56,
        h: 58,
        z: 2,
        val: 1,
      },
      {
        img: "fillfridge-food-veg-31",
        cx: 200,
        cy: 0,
        w: 54,
        h: 58,
        z: 3,
        val: 1,
      },
      {
        img: "fillfridge-food-bread-18",
        cx: 110,
        cy: 0,
        w: 159,
        h: 65,
        z: 4,
        val: 4,
      },
      {
        img: "fillfridge-food-bottle-33",
        cx: 50,
        cy: 0,
        w: 66,
        h: 123,
        z: 5,
        val: 2,
      },
    ],
  },
  L24: {
    items: [
      {
        img: "fillfridge-food-bottle-27",
        cx: 40,
        cy: 0,
        w: 45,
        h: 150,
        z: 1,
        val: 2,
      },
      {
        img: "fillfridge-food-bottle-29",
        cx: 170,
        cy: 0,
        w: 84,
        h: 197,
        z: 2,
        val: 4,
      },
      {
        img: "fillfridge-food-veg-31",
        cx: 120,
        cy: 5,
        w: 54,
        h: 58,
        z: 3,
        val: 1,
      },
      {
        img: "fillfridge-food-bread-06",
        cx: 70,
        cy: 5,
        w: 71,
        h: 42,
        z: 4,
        val: 1,
      },
      {
        img: "fillfridge-food-bowl-19",
        cx: 240,
        cy: 0,
        w: 103,
        h: 65,
        z: 5,
        val: 2,
      },
    ],
  },
  L25: {
    items: [
      {
        img: "fillfridge-food-bread-23",
        cx: 140,
        cy: 0,
        w: 86,
        h: 81,
        z: 1,
        val: 2,
      },
      {
        img: "fillfridge-food-bottle-31",
        cx: 190,
        cy: 0,
        w: 56,
        h: 177,
        z: 2,
        val: 2,
      },
      {
        img: "fillfridge-food-bottle-30",
        cx: 50,
        cy: 0,
        w: 69,
        h: 134,
        z: 3,
        val: 2,
      },
      {
        img: "fillfridge-food-bread-26",
        cx: 90,
        cy: 0,
        w: 91,
        h: 56,
        z: 4,
        val: 2,
      },
      {
        img: "fillfridge-food-bread-24",
        cx: 240,
        cy: 0,
        w: 116,
        h: 60,
        z: 5,
        val: 2,
      },
    ],
  },
  L26: {
    items: [
      {
        img: "fillfridge-food-bottle-32",
        cx: 190,
        cy: 0,
        w: 54,
        h: 156,
        z: 1,
        val: 3,
      },
      {
        img: "fillfridge-food-bottle-30",
        cx: 60,
        cy: 0,
        w: 69,
        h: 134,
        z: 2,
        val: 3,
      },
      {
        img: "fillfridge-food-bowl-20",
        cx: 250,
        cy: 0,
        w: 59,
        h: 87,
        z: 3,
        val: 2,
      },
      {
        img: "fillfridge-food-bread-16",
        cx: 120,
        cy: 0,
        w: 98,
        h: 71,
        z: 4,
        val: 2,
      },
    ],
  },
  L27: {
    items: [
      {
        img: "fillfridge-food-bowl-21",
        cx: 90,
        cy: 0,
        w: 97,
        h: 99,
        z: 1,
        val: 3,
      },
      {
        img: "fillfridge-food-bowl-23",
        cx: 210,
        cy: 0,
        w: 172,
        h: 70,
        z: 2,
        val: 5,
      },
      {
        img: "fillfridge-food-bowl-22",
        cx: 40,
        cy: 0,
        w: 66,
        h: 78,
        z: 3,
        val: 2,
      },
    ],
  },
  L28: {
    items: [
      {
        img: "fillfridge-food-bottle-07",
        cx: 190,
        cy: 0,
        w: 61,
        h: 200,
        z: 1,
        val: 3,
      },
      {
        img: "fillfridge-food-bottle-10",
        cx: 140,
        cy: 0,
        w: 57,
        h: 190,
        z: 2,
        val: 2,
      },
      {
        img: "fillfridge-food-bowl-25",
        cx: 220,
        cy: 0,
        w: 166,
        h: 83,
        z: 4,
        val: 3,
      },
      {
        img: "fillfridge-food-bread-22",
        cx: 80,
        cy: 0,
        w: 124,
        h: 55,
        z: 5,
        val: 2,
      },
    ],
  },
  L29: {
    items: [
      {
        img: "fillfridge-food-bowl-12",
        cx: 250,
        cy: 0,
        w: 82,
        h: 104,
        z: 1,
        val: 3,
      },
      {
        img: "fillfridge-food-bowl-27",
        cx: 90,
        cy: 0,
        w: 178,
        h: 84,
        z: 2,
        val: 5,
      },
      {
        img: "fillfridge-food-veg-35",
        cx: 180,
        cy: 0,
        w: 101,
        h: 76,
        z: 3,
        val: 2,
      },
    ],
  },
  L30: {
    items: [
      {
        img: "fillfridge-food-bowl-13",
        cx: 210,
        cy: 0,
        w: 129,
        h: 107,
        z: 1,
        val: 4,
      },
      {
        img: "fillfridge-food-bottle-01",
        cx: 130,
        cy: 0,
        w: 50,
        h: 131,
        z: 2,
        val: 2,
      },
      {
        img: "fillfridge-food-bowl-26",
        cx: 70,
        cy: 0,
        w: 113,
        h: 68,
        z: 3,
        val: 3,
      },
      {
        img: "fillfridge-food-bread-31",
        cx: 250,
        cy: 5,
        w: 92,
        h: 49,
        z: 4,
        val: 1,
      },
    ],
  },
  // ↑ 新的布局继续往下加，编号 L03、L04……
};

// 每个场景，每行允许用哪些布局
const FRIDGE_ROW_LAYOUTS = {
  fillfridge: {
    //例如 0: ["L03", "L04"],
    0: [
      "L01",
      "L02",
      "L03",
      "L04",
      "L05",
      "L06",
      "L07",
      "L08",
      "L09",
      "L10",
      "L11",
      "L12",
      "L13",
      "L14",
      "L15",
      "L16",
      "L17",
      "L19",
      "L20",
      "L21",
      "L22",
      "L23",
      "L24",
      "L25",
      "L26",
      "L27",
      "L28",
      "L29",
      "L30",
    ],
    1: [
      "L01",
      "L02",
      "L03",
      "L04",
      "L05",
      "L06",
      "L07",
      "L08",
      "L09",
      "L10",
      "L11",
      "L12",
      "L13",
      "L14",
      "L15",
      "L16",
      "L17",
      "L19",
      "L20",
      "L21",
      "L22",
      "L23",
      "L24",
      "L25",
      "L26",
      "L27",
      "L28",
      "L29",
      "L30",
    ],
    2: [
      "L01",
      "L02",
      "L03",
      "L04",
      "L05",
      "L06",
      "L07",
      "L08",
      "L09",
      "L10",
      "L11",
      "L12",
      "L13",
      "L14",
      "L15",
      "L16",
      "L17",
      "L19",
      "L20",
      "L21",
      "L22",
      "L23",
      "L24",
      "L25",
      "L26",
      "L27",
      "L28",
      "L29",
      "L30",
    ],
    3: [
      "L01",
      "L02",
      "L03",
      "L06",
      "L07",
      "L08",
      "L09",
      "L10",
      "L11",
      "L12",
      "L14",
      "L15",
      "L16",
      "L17",
      "L21",
      "L27",
      "L29",
      "L30",
    ],
    4: [
      "L01",
      "L02",
      "L03",
      "L06",
      "L07",
      "L08",
      "L09",
      "L10",
      "L11",
      "L12",
      "L14",
      "L15",
      "L16",
      "L17",
      "L21",
      "L27",
      "L29",
      "L30",
    ],
  },
};

// 按场景取对应的布局表
function fridgeLayoutsOf(sceneType) {
  // 打扫冰箱暂时直接沿用装满冰箱的布局；
  return FILLFRIDGE_LAYOUTS;
}

// 打扫冰箱借用装满冰箱的"每行可用布局"
function fridgeRowLayoutsOf(sceneType) {
  return FRIDGE_ROW_LAYOUTS[
    sceneType === "cleanfridge" ? "fillfridge" : sceneType
  ];
} // ============================================
// 冰箱场景（第 2 步：生成一份快照）
// ============================================

// 在 [min, max] 之间随机抽一个整数（抽布局时用）
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// 在 [min, max] 之间随机抽一个小数，保留两位
function randomFloat(min, max) {
  return Math.round((min + Math.random() * (max - min)) * 100) / 100;
}

// 生成一份冰箱快照：给 10 个格子各自随机挑一套布局。
// startFull = true：每格从"全部物体都在"开始（打扫冰箱用）；
// startFull = false：每格从空开始（装满冰箱用）。
function buildFridgeSnapshot(sceneType, startFull) {
  const layouts = fridgeLayoutsOf(sceneType);
  const cells = [];
  const used = new Set();
  for (let i = 0; i < 10; i++) {
    // i 从 0 到 9，两列、每列 5 个：
    //   i=0,1 → 第 0 行（最上）；i=2,3 → 第 1 行 …… i=8,9 → 第 4 行（最下）
    const row = Math.floor(i / 2);

    // 这一行允许哪些布局；先把整箱里已经用过的剔掉，避免重复
    const list = fridgeRowLayoutsOf(sceneType)[row];
    let pool = list.filter((id) => !used.has(id));
    if (pool.length === 0) pool = list; // 这一行的候选都用完了，只好允许重复
    const layoutId = pool[randomInt(0, pool.length - 1)];
    used.add(layoutId);
    const items = layouts[layoutId].items;

    cells.push({
      layoutId: layoutId,
      present: startFull ? items.map((_, index) => index) : [],
    });
  }
  return { startFull: startFull, cells: cells };
}
// ============================================
// 冰箱场景（第 3 步：把已出现价值结算到目标值）
// ============================================

// 这个格子里已经出现的物体价值合计
function cellPresentValue(cell, layouts) {
  const items = layouts[cell.layoutId].items;
  return cell.present.reduce((s, i) => s + items[i].val, 0);
}

// 整箱已经出现的物体价值合计
function snapshotPresentValue(snapshot, layouts) {
  return snapshot.cells.reduce(
    (s, cell) => s + cellPresentValue(cell, layouts),
    0,
  );
}

// 把整箱的「已出现价值」推到 target：
// 目标比现在大 → 从还没出现的物体里随机加；
// 目标比现在小 → 从已经出现的物体里随机减。
// 每次只抽价值不超过差额的，抽不到就停下，差额留到下次。
function settleFridgeSnapshot(snapshot, target, layouts) {
  let diff = target - snapshotPresentValue(snapshot, layouts);
  let guard = 0;

  while (Math.abs(diff) > 0.1 && guard++ < 100) {
    const candidates = [];

    snapshot.cells.forEach((cell, cellIndex) => {
      const items = layouts[cell.layoutId].items;

      items.forEach((item, itemIndex) => {
        const has = cell.present.includes(itemIndex);

        if (diff > 0 && !has && item.val <= diff) {
          candidates.push({ cellIndex, itemIndex, val: item.val });
        }
        if (diff < 0 && has && item.val <= -diff) {
          candidates.push({ cellIndex, itemIndex, val: item.val });
        }
      });
    });

    if (candidates.length === 0) break;

    const pick = candidates[randomInt(0, candidates.length - 1)];
    const cell = snapshot.cells[pick.cellIndex];

    if (diff > 0) {
      cell.present.push(pick.itemIndex);
      diff -= pick.val;
    } else {
      cell.present = cell.present.filter((i) => i !== pick.itemIndex);
      diff += pick.val;
    }
  }
}

// ============================================
// 冰箱场景（第 4 步：渲染成画面）
// ============================================

// 图片统一放这个文件夹，图片路径 = 文件夹 + 编号 + ".png"
const ASSET_DIR = "assets/";

// 打扫冰箱"脏"的随机范围。每个脏物品各抽一次，不存档，重开会变。
const CLEAN_GRIME_ANGLE = 90; // 左右各最多躺倒的角度
const CLEAN_GRIME_SATURATE_MIN = 0.55; // 饱和度最低降到这个
const CLEAN_GRIME_SATURATE_MAX = 0.8;
const CLEAN_GRIME_BRIGHTNESS_MIN = 0.6; // 明度最低降到这个
const CLEAN_GRIME_BRIGHTNESS_MAX = 0.85;

// 冰箱背景图的文件名
const FRIDGE_BG_IMAGE = "fillfridge-bg.png";

// 10 个格子的位置，按格子编号 0~9 的顺序写（2 列 × 5 行）：
//   0,1 = 第 1 行（最上）  2,3 = 第 2 行 …… 8,9 = 第 5 行（最下）
// 每个格子是一个矩形，四个数（都在 800×1280 设计板里）：
//   left    格子左缘的 x
//   top     格子上缘的 y
//   width   格子的宽
//   height  格子的高
// 物体贴的那条底线 = top + height（下缘），在 cellGeometry 里自动算，不用填。
// 隔板不单独填：左右格之间的竖隔板宽 = 右格 left − 左格(left + width)，
// 上下格之间的横隔板高 = 下层 top − 上层(top + height)。
// 下面是现在估算、暂时紧挨着的数值，您按需逐个微调。
const FRIDGE_CELL_GEOMETRY = [
  { left: 75, top: 98, width: 350, height: 212 }, // 格 0：第 1 行 左
  { left: 425, top: 98, width: 350, height: 212 }, // 格 1：第 1 行 右
  { left: 75, top: 324, width: 350, height: 212 }, // 格 2：第 2 行 左
  { left: 425, top: 324, width: 350, height: 212 }, // 格 3：第 2 行 右
  { left: 75, top: 564, width: 350, height: 212 }, // 格 4：第 3 行 左
  { left: 425, top: 564, width: 350, height: 212 }, // 格 5：第 3 行 右
  { left: 75, top: 756, width: 350, height: 212 }, // 格 6：第 4 行 左
  { left: 425, top: 756, width: 350, height: 212 }, // 格 7：第 4 行 右
  { left: 75, top: 963, width: 350, height: 212 }, // 格 8：第 5 行 左
  { left: 425, top: 963, width: 350, height: 212 }, // 格 9：第 5 行 右
];

// 算出第 i 个格子在设计板里的位置（左缘 + 物体贴的底线）
function cellGeometry(i) {
  const c = FRIDGE_CELL_GEOMETRY[i];
  return {
    left: c.left,
    baseLine: c.top + c.height,
  };
}

// 把一份快照画成冰箱画面，返回一串 HTML（给外层塞进页面用）
function renderFridge(snapshot, layouts) {
  const html = ['<div class="fridge-scene">'];

  // 背景图
  html.push(
    '<img class="fridge-bg" src="' + ASSET_DIR + FRIDGE_BG_IMAGE + '">',
  );

  // 一个个格子、一个个物体地画，只画已经出现的
  for (let i = 0; i < 10; i++) {
    const g = cellGeometry(i);
    const cell = snapshot.cells[i];
    const items = layouts[cell.layoutId].items;

    items.forEach((item, itemIndex) => {
      if (!cell.present.includes(itemIndex)) return;

      const cx = g.left + item.cx;
      const bottomY = g.baseLine + item.cy;
      const left = cx - item.w / 2;
      const top = bottomY - item.h;

      const leftPct = (left / FRIDGE_BOARD.W) * 100;
      const topPct = (top / FRIDGE_BOARD.H) * 100;
      const wPct = (item.w / FRIDGE_BOARD.W) * 100;
      const hPct = (item.h / FRIDGE_BOARD.H) * 100;

      const style = `left:${leftPct}%;top:${topPct}%;width:${wPct}%;height:${hPct}%;z-index:${item.z}`;

      html.push(
        `<img class="fridge-item" src="${ASSET_DIR}${item.img}.png" style="${style}">`,
      );
    });
  }

  // 抽屉那两行（第 3、4 行）前面，整体叠一张半透明遮盖
  {
    const d = FRIDGE_DRAWER_COVER_AREA;
    html.push(
      '<img class="fridge-drawer" src="' +
        ASSET_DIR +
        FRIDGE_DRAWER_COVER +
        '.png" style="left:' +
        (d.left / FRIDGE_BOARD.W) * 100 +
        "%;top:" +
        (d.top / FRIDGE_BOARD.H) * 100 +
        "%;width:" +
        (d.width / FRIDGE_BOARD.W) * 100 +
        "%;height:" +
        (d.height / FRIDGE_BOARD.H) * 100 +
        '%;">',
    );
  }

  // 最上面一排下边缘的白色蒙版，始终在最前，盖住超出下边缘的物品
  {
    const t = FRIDGE_TOP_COVER_AREA;
    html.push(
      '<div class="fridge-top-cover" style="left:' +
        (t.left / FRIDGE_BOARD.W) * 100 +
        "%;top:" +
        (t.top / FRIDGE_BOARD.H) * 100 +
        "%;width:" +
        (t.width / FRIDGE_BOARD.W) * 100 +
        "%;height:" +
        (t.height / FRIDGE_BOARD.H) * 100 +
        '%;"></div>',
    );
  }

  html.push("</div>");
  return html.join("");
}

// 画打扫冰箱：所有物品都在，已经变干净的正常画；还脏的躺倒、降饱和降明度。
// 每一行套一个裁剪框，超出该行地板的部分会被裁掉、看不见，也不会挡住别的东西。
function renderCleanFridge(snapshot, layouts) {
  const html = ['<div class="fridge-scene">'];
  html.push(
    '<img class="fridge-bg" src="' + ASSET_DIR + FRIDGE_BG_IMAGE + '">',
  );

  for (let row = 0; row < 5; row++) {
    const leftCell = FRIDGE_CELL_GEOMETRY[row * 2];
    const rightCell = FRIDGE_CELL_GEOMETRY[row * 2 + 1];
    const boxLeft = leftCell.left;
    const boxTop = leftCell.top;
    const boxWidth = rightCell.left + rightCell.width - boxLeft;
    const boxHeight = leftCell.height;

    // 这一行的裁剪框
    html.push(
      '<div class="fridge-row-box" style="left:' +
        (boxLeft / FRIDGE_BOARD.W) * 100 +
        "%;top:" +
        (boxTop / FRIDGE_BOARD.H) * 100 +
        "%;width:" +
        (boxWidth / FRIDGE_BOARD.W) * 100 +
        "%;height:" +
        (boxHeight / FRIDGE_BOARD.H) * 100 +
        '%;">',
    );

    for (let col = 0; col < 2; col++) {
      const i = row * 2 + col;
      const g = cellGeometry(i);
      const cell = snapshot.cells[i];
      const items = layouts[cell.layoutId].items;

      items.forEach((item, itemIndex) => {
        const clean = cell.present.includes(itemIndex);

        const cx = g.left + item.cx;
        const bottomY = g.baseLine + item.cy;
        const left = cx - item.w / 2;
        const top = bottomY - item.h;

        const leftPct = ((left - boxLeft) / boxWidth) * 100;
        const topPct = ((top - boxTop) / boxHeight) * 100;
        const wPct = (item.w / boxWidth) * 100;
        const hPct = (item.h / boxHeight) * 100;

        let wrapStyle = `left:${leftPct}%;top:${topPct}%;width:${wPct}%;height:${hPct}%;z-index:${item.z}`;
        let imgStyle = "";

        if (!clean) {
          const angle = randomInt(-CLEAN_GRIME_ANGLE, CLEAN_GRIME_ANGLE);
          const sat = randomFloat(
            CLEAN_GRIME_SATURATE_MIN,
            CLEAN_GRIME_SATURATE_MAX,
          );
          const bright = randomFloat(
            CLEAN_GRIME_BRIGHTNESS_MIN,
            CLEAN_GRIME_BRIGHTNESS_MAX,
          );
          wrapStyle += `;transform:rotate(${angle}deg)`;
          imgStyle = `filter:saturate(${sat}) brightness(${bright})`;
        }

        const imgUrl = `${ASSET_DIR}${item.img}.png`;
        const grime = clean
          ? ""
          : `<img class="fridge-grime" src="${imgUrl}" style="-webkit-mask-image:linear-gradient(to bottom, rgba(0,0,0,1), rgba(0,0,0,0));-webkit-mask-repeat:no-repeat;mask-image:linear-gradient(to bottom, rgba(0,0,0,1), rgba(0,0,0,0));mask-repeat:no-repeat;">`;
        html.push(
          `<div class="fridge-item-wrap" style="${wrapStyle}">` +
            `<img class="fridge-item" src="${imgUrl}" style="${imgStyle}">` +
            grime +
            `</div>`,
        );
      });
    }

    html.push("</div>");
  }

  // 抽屉那两行的半透明遮盖
  {
    const d = FRIDGE_DRAWER_COVER_AREA;
    html.push(
      '<img class="fridge-drawer" src="' +
        ASSET_DIR +
        FRIDGE_DRAWER_COVER +
        '.png" style="left:' +
        (d.left / FRIDGE_BOARD.W) * 100 +
        "%;top:" +
        (d.top / FRIDGE_BOARD.H) * 100 +
        "%;width:" +
        (d.width / FRIDGE_BOARD.W) * 100 +
        "%;height:" +
        (d.height / FRIDGE_BOARD.H) * 100 +
        '%;">',
    );
  }

  // 最上面一排下边缘的白色蒙版
  {
    const t = FRIDGE_TOP_COVER_AREA;
    html.push(
      '<div class="fridge-top-cover" style="left:' +
        (t.left / FRIDGE_BOARD.W) * 100 +
        "%;top:" +
        (t.top / FRIDGE_BOARD.H) * 100 +
        "%;width:" +
        (t.width / FRIDGE_BOARD.W) * 100 +
        "%;height:" +
        (t.height / FRIDGE_BOARD.H) * 100 +
        '%;"></div>',
    );
  }

  html.push("</div>");
  return html.join("");
}

// 冰箱场景的渲染流程：确保有快照 → 把已出现价值结算到目标 → 画成 HTML
function renderFridgeScene(tab, progress) {
  if (!tab.sceneSnapshots) {
    tab.sceneSnapshots = {};
  }

  const key = tab.sceneType;
  const startFull = false;
  const layouts = fridgeLayoutsOf(key);
  let snapshot = tab.sceneSnapshots[key];

  // 当前场景允许的布局编号（打扫冰箱借用装满冰箱那套）
  const allowed = new Set(Object.values(fridgeRowLayoutsOf(key)).flat());

  // 快照的起始状态、结构或布局编号对不上（换过场景、旧结构、换过布局表），丢掉重建
  const usable =
    !!snapshot &&
    !!snapshot.cells &&
    !!snapshot.cells[0] &&
    !!snapshot.cells[0].present &&
    snapshot.cells.every((cell) => allowed.has(cell.layoutId));

  if (!usable || snapshot.startFull !== startFull) {
    snapshot = buildFridgeSnapshot(key, startFull);
    tab.sceneSnapshots[key] = snapshot;
  }

  // 两个场景都是进度越高、干净/丰盛的东西越多，进度直接当价值用。
  const target = progress;
  settleFridgeSnapshot(snapshot, target, layouts);
  return key === "cleanfridge"
    ? renderCleanFridge(snapshot, layouts)
    : renderFridge(snapshot, layouts);
}
// ============================================
// 场景统一出口
// ============================================
// app.js 只调这一个函数拿画面，不感知每个场景各自怎么做。
// 每个场景的"生成快照、同步进度、画 HTML"都在自己这里做完，这里只按场景类型分派。
// 以后改场景、或把某个场景拆成独立文件，都只动下面这几行分派，app.js 一行不用碰。
function renderSceneContent(tab, progress) {
  if (tab.sceneType === "cleanfridge" || tab.sceneType === "fillfridge") {
    return renderFridgeScene(tab, progress);
  }
  if (tab.sceneType === "mice") {
    return renderMiceScene(tab, progress);
  }
  if (tab.sceneType === "ant") {
    return renderAntScene(tab, progress);
  }
  // 其他场景先走旧的占位
  return `<div style="font-size:48px;">${getSceneContent(tab.sceneType, tab, progress)}</div>`;
}

// 根据场景类型取背景色。app.js 只问这一个函数，不关心每个场景颜色怎么来。
function getSceneBackground(sceneType) {
  const scene = SCENES.find((s) => s.type === sceneType);
  return scene ? scene.color : "#ffffff";
}
