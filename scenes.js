// ============================================
// 场景相关：主题列表 + 各场景的内容函数
// ============================================

const SCENES = [
  { type: "fridge", label: "冰箱剩菜", color: "#e8f1f7" },
  { type: "mice", label: "小鼠砌墙", color: "#e6f2f6" },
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

  return `<div class="ant-item" style="left:${leftPct}%;top:${topPct}%;width:${wPct}%;height:${hPct}%;transform:translate(-50%,-100%) rotate(${angle}deg) scaleX(${flip ? -1 : 1});"><img class="ant-shadow" src="${ASSET_DIR}${ANT_LOOKS[cast.look]}.png"><img class="ant-food" src="${ASSET_DIR}${ANT_FOODS[cast.food]}.png" style="${foodStyle}"><img class="ant-body" src="${ASSET_DIR}${ANT_LOOKS[cast.look]}.png"></div>`;
}

function renderAntScene(tab, progress) {
  if (progress >= 100) {
    return `<div class="ant-scene"><img class="ant-bg" src="${ASSET_DIR}${ANT_FINISH_IMAGE}.png"></div>`;
  }

  if (progress <= 0) {
    // 站姿图单独往左挪 100，避开右上角的清单按钮；行走点位不动
    const point = { x: antTrailPoints[0].x - 100, y: antTrailPoints[0].y };
    const size = ANT_START_SIZE;
    return `<div class="ant-scene"><img class="ant-bg" src="${ASSET_DIR}${ANT_BG_IMAGE}.png"><div class="ant-item" style="left:${(point.x / ANT_BOARD.W) * 100}%;top:${(point.y / ANT_BOARD.H) * 100}%;width:${(size.w / ANT_BOARD.W) * 100}%;height:${(size.h / ANT_BOARD.H) * 100}%;transform:translate(-50%,-100%);"><img class="ant-body" src="${ASSET_DIR}${ANT_START_IMAGE}.png"></div></div>`;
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
//   场景：fridge
//   类别：food（食材）/ item（容器、物品）
//   编号：001、002…… 三位数，不会跟别的场景撞上
// 例如：fridge-food-001、fridge-item-001

// 设计板尺寸：所有坐标都写在这张 800 宽、1280 高的板里，
// 渲染时整张板随屏幕等比缩放，冰箱和里面的东西一起缩放。
const FRIDGE_BOARD = { W: 800, H: 1280 };
// 每多少进度（%）拆成一份去抵扣。先暂定 5，以后要调就改这一个数。
const FRIDGE_STEP = 5;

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
const FRIDGE_DRAWER_COVER = "fridge-item-900";

// 抽屉遮盖（半透明蒙版）覆盖的区域：最下面四个格子（第 4、5 行）的外接矩形。
// 四个数含义和 FRIDGE_CELL_GEOMETRY 一样，都是设计板像素：
//   left 左缘、top 上缘、width 宽、height 高。
const FRIDGE_DRAWER_COVER_AREA = {
  left: 75,
  top: 806,
  width: 700,
  height: 400,
};

// 一套布局 = 一个格子里摆什么。
// type 有三种：
//   "single"   只有一个会变化的内容（通常装在容器里），按进度用蒙版遮掉内容
//   "ordered"  多个物体，从前往后（items 数组顺序）固定抵扣
//   "random"   多个物体，每次从剩下的里随机挑一件抵扣
//
// items 里每个物体：
//   img  图片编号（见上面"场景-类别-三位编号"）
//   cx   物体中心相对本格左缘的横向偏移（格子宽 300，150 就是正中间）
//   cy   物体底边相对本格横线的偏移（0 = 正好贴线，负数 = 往上挪）
//   w    物体宽（设计板像素）
//   h    物体高（设计板像素）
//   z    前后层级，数字越大越靠前
//   val  这个物体占的进度值（%）。val = 0 表示纯装饰层（如容器的前后景），
//        不参与抵扣、始终显示，也不会被蒙版遮。
const FRIDGE_LAYOUTS = {
  // 一碗汤（单个内容装在容器里）
  L01: {
    type: "single",
    items: [
      { img: "fridge-item-001", cx: 150, cy: 0, w: 260, h: 134, z: 1, val: 0 }, // 容器背面
      { img: "fridge-food-001", cx: 150, cy: 0, w: 260, h: 134, z: 2, val: 10 }, // 内容（会随进度被遮掉）
      { img: "fridge-item-002", cx: 150, cy: 0, w: 260, h: 134, z: 3, val: 0 }, // 容器前面
    ],
  },

  // 白菜批：固定顺序从前往后抵扣（4+2+3+1=10）
  L02: {
    type: "ordered",
    items: [
      { img: "fridge-food-002", cx: 100, cy: 0, w: 150, h: 150, z: 1, val: 4 },
      { img: "fridge-food-003", cx: 150, cy: 0, w: 200, h: 60, z: 2, val: 2 },
      { img: "fridge-food-004", cx: 250, cy: 0, w: 120, h: 100, z: 3, val: 3 },
      { img: "fridge-food-005", cx: 230, cy: 0, w: 50, h: 50, z: 4, val: 1 },
    ],
  },

  // 三个西瓜：随机挑一件抵扣（3.34+3.33+3.33≈10）
  L03: {
    type: "random",
    items: [
      { img: "fridge-food-006", cx: 70, cy: 0, w: 150, h: 90, z: 1, val: 3.34 },
      {
        img: "fridge-food-006",
        cx: 150,
        cy: 0,
        w: 150,
        h: 90,
        z: 2,
        val: 3.33,
      },
      {
        img: "fridge-food-006",
        cx: 230,
        cy: 0,
        w: 150,
        h: 90,
        z: 3,
        val: 3.33,
      },
    ],
  },

  // 另一碗汤（第二套 single，用来对比不同汤的显示）
  L04: {
    type: "single",
    items: [
      { img: "fridge-item-001", cx: 150, cy: 0, w: 260, h: 134, z: 1, val: 0 }, // 容器背面
      { img: "fridge-food-007", cx: 150, cy: 0, w: 260, h: 134, z: 2, val: 10 }, // 内容
      { img: "fridge-item-002", cx: 150, cy: 0, w: 260, h: 134, z: 3, val: 0 }, // 容器前面
    ],
  },

  // ↑ 新的布局继续往下加，编号 L05、L06……
};

// 每一行（0 在最上）允许用哪些布局。
// 新建场景时，某格会从它所在行允许的布局里随机挑一套。
// 规则您来定：比如某几行只出新切水果、某几行能出整颗菜……
const FRIDGE_ROW_LAYOUTS = {
  0: ["L01", "L02", "L03", "L04"],
  1: ["L01", "L02", "L03", "L04"],
  2: ["L01", "L02", "L03", "L04"],
  3: ["L01", "L02", "L03", "L04"],
  4: ["L01", "L02", "L03", "L04"],
};

// ============================================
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

// 生成一份冰箱快照：给 10 个格子各自随机挑一套布局，
// 记录"这个时候还剩哪些物体"以及零头。之后抵扣、渲染都靠它。
function buildFridgeSnapshot() {
  const cells = [];
  for (let i = 0; i < 10; i++) {
    // i 从 0 到 9，两列、每列 5 个：
    //   i=0,1 → 第 0 行（最上）；i=2,3 → 第 1 行 …… i=8,9 → 第 4 行（最下）
    const row = Math.floor(i / 2);

    // 这一行允许哪些布局，随机挑一套
    const list = FRIDGE_ROW_LAYOUTS[row];
    const layoutId = list[randomInt(0, list.length - 1)];
    const layout = FRIDGE_LAYOUTS[layoutId];

    cells.push({
      layoutId: layoutId,
      remaining: layout.items.map((item) => ({ ...item })), // 复制一份给这个格子用
      carry: 0, // 零头，一开始是 0
    });
  }
  return { cells: cells };
}

// ============================================
// 冰箱场景（第 3 步：格内抵扣）
// ============================================

// ---------- 抵扣系统（可正可负） ----------

// 取这个格子所对应布局里的"食物"（val > 0 的），按模板顺序
function cellFoods(cell) {
  return FRIDGE_LAYOUTS[cell.layoutId].items.filter((it) => it.val > 0);
}

// 这个格子的总价值（食物 val 之和，正常是 10）
function cellTotal(cell) {
  return cellFoods(cell).reduce((s, it) => s + it.val, 0);
}

// 这个格子已经被吃掉/遮掉的总量（%）
function cellConsumed(cell) {
  const remain = cell.remaining.reduce(
    (s, it) => s + (it.val > 0 ? it.val : 0),
    0,
  );
  const total = cellTotal(cell);
  const raw = total - remain + cell.carry;
  return Math.max(0, Math.min(total, raw));
}

// 固定顺序：amount 正 = 从前往后吃；amount 负 = 从后往前补（镜像）
function applyOrdered(cell, amount) {
  const foods = cellFoods(cell);
  cell.carry += amount;

  if (amount >= 0) {
    // 吃：从头一排一件件吃掉
    while (
      cell.remaining.length &&
      cell.remaining[0].val > 0 &&
      cell.carry >= cell.remaining[0].val
    ) {
      cell.carry -= cell.remaining[0].val;
      cell.remaining.shift();
    }
    if (!cell.remaining.some((it) => it.val > 0)) {
      const overflow = cell.carry;
      cell.carry = 0;
      return overflow;
    }
    return 0;
  } else {
    // 补：镜像着从后往前补回来
    while (cell.carry < 0) {
      const start = foods.length - cell.remaining.length; // remaining 是 foods 的后缀
      if (start <= 0) {
        const overflow = cell.carry; // 满了还多补，溢出去
        cell.carry = 0;
        return overflow;
      }
      const target = foods[start - 1]; // 要补回的最近一件
      if (target.val > -cell.carry) break; // 不够补整件，carry 留着当负零头

      cell.carry += target.val;
      cell.remaining.unshift({ ...target }); // 插回最前面（镜像 shift）
    }
    return 0;
  }
}

// 随机：amount 正 = 随机吃一件；amount 负 = 随机补一件
function applyRandom(cell, amount) {
  const foods = cellFoods(cell);
  cell.carry += amount;

  if (amount >= 0) {
    // 吃：随机挑一件值 <= 零头的扣掉
    while (true) {
      const cur = cell.remaining.filter((it) => it.val > 0);
      if (cur.length === 0) {
        const overflow = cell.carry;
        cell.carry = 0;
        return overflow;
      }
      const canRemove = cur.filter((it) => it.val <= cell.carry);
      if (canRemove.length === 0) return 0;
      const pick = canRemove[randomInt(0, canRemove.length - 1)];
      cell.carry -= pick.val;
      cell.remaining.splice(cell.remaining.indexOf(pick), 1);
    }
  } else {
    // 补：随机挑一件值 <= 需要补的量，塞回来
    while (cell.carry < 0) {
      const cur = cell.remaining.filter((it) => it.val > 0);
      if (cur.length >= foods.length) {
        const overflow = cell.carry;
        cell.carry = 0;
        return overflow;
      }
      const canAdd = foods.filter((f) => f.val <= -cell.carry);
      if (canAdd.length === 0) return 0;

      const pick = canAdd[randomInt(0, canAdd.length - 1)];
      cell.carry += pick.val;
      cell.remaining.push({ ...pick });
    }
    return 0;
  }
}

// 单个内容：amount 正 = 遮更多；amount 负 = 露回来（carry 在 0~val 之间走）
function applySingle(cell, amount) {
  const content = cell.remaining.find((it) => it.val > 0);
  if (!content) return amount;
  cell.carry += amount;
  if (cell.carry > content.val) {
    const overflow = cell.carry - content.val;
    cell.carry = content.val;
    return overflow;
  }
  if (cell.carry < 0) {
    const overflow = cell.carry;
    cell.carry = 0;
    return overflow;
  }
  return 0;
}

// 分派：按格子的布局类型，交给对应函数
function applyCell(cell, amount) {
  const type = FRIDGE_LAYOUTS[cell.layoutId].type;
  if (type === "ordered") return applyOrdered(cell, amount);
  if (type === "random") return applyRandom(cell, amount);
  if (type === "single") return applySingle(cell, amount);
  return amount;
}

// 喂一份 progress（可正可负）：随机挑一个还能做对应操作的格子
function applyOneShareSigned(snapshot, share) {
  let left = share;
  let guard = 0;
  while (Math.abs(left) > 0.1) {
    if (++guard > 10) break; // 兜底：转满 10 次就停，防止卡死
    const open = snapshot.cells.filter((c) => {
      if (share > 0) return cellConsumed(c) < cellTotal(c);
      return cellConsumed(c) > 0;
    });
    if (open.length === 0) break;
    const cell = open[randomInt(0, open.length - 1)];
    left = applyCell(cell, left);
  }
}

// 总入口：delta 是本次进度变化量（%），正 = 多做完了（吃），负 = 进度掉回去（补）
function applySceneProgress(snapshot, delta) {
  let amount = Math.abs(delta);
  const sign = delta >= 0 ? 1 : -1;
  const shares = [];
  while (amount >= FRIDGE_STEP) {
    shares.push(FRIDGE_STEP);
    amount -= FRIDGE_STEP;
  }
  if (amount > 0.1) shares.push(amount);
  for (const share of shares) {
    applyOneShareSigned(snapshot, share * sign);
  }
}

// ============================================
// 冰箱场景（第 4 步：渲染成画面）
// ============================================

// 图片统一放这个文件夹，图片路径 = 文件夹 + 编号 + ".png"
const ASSET_DIR = "assets/";

// 冰箱背景图的文件名（先占位，等您确认实际文件叫什么）
const FRIDGE_BG_IMAGE = "fridge-bg.png";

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
  { left: 75, top: 93, width: 350, height: 212 }, // 格 0：第 1 行 左
  { left: 425, top: 93, width: 350, height: 212 }, // 格 1：第 1 行 右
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
function renderFridge(snapshot) {
  const html = ['<div class="fridge-scene">'];

  // 背景图
  html.push(
    '<img class="fridge-bg" src="' + ASSET_DIR + FRIDGE_BG_IMAGE + '">',
  );

  // 一个个格子、一个个物体地画
  for (let i = 0; i < 10; i++) {
    const g = cellGeometry(i);
    const cell = snapshot.cells[i];

    for (const item of cell.remaining) {
      const cx = g.left + item.cx;
      const bottomY = g.baseLine + item.cy;
      const left = cx - item.w / 2;
      const top = bottomY - item.h;

      const leftPct = (left / FRIDGE_BOARD.W) * 100;
      const topPct = (top / FRIDGE_BOARD.H) * 100;
      const wPct = (item.w / FRIDGE_BOARD.W) * 100;
      const hPct = (item.h / FRIDGE_BOARD.H) * 100;

      let style = `left:${leftPct}%;top:${topPct}%;width:${wPct}%;height:${hPct}%;z-index:${item.z}`;

      // single 的内容层：进度减少时，从顶部往下遮掉一块（汤面下降）
      if (FRIDGE_LAYOUTS[cell.layoutId].type === "single" && item.val > 0) {
        const covered = cell.carry / item.val; // 已经遮掉的比例（0~1）
        const topCut = Math.min(covered, 1) * 100; // 顶部往里裁掉的百分比
        style += `;clip-path:inset(${topCut}% 0 0 0)`;
      }

      html.push(
        `<img class="fridge-item" src="${ASSET_DIR}${item.img}.png" style="${style}">`,
      );
    }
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

  html.push("</div>");
  return html.join("");
}

// 一份快照里所有格子加起来，已经被吃掉/遮掉的总量（%）
function snapshotConsumed(snapshot) {
  return snapshot.cells.reduce((s, c) => s + cellConsumed(c), 0);
}

// 把一份快照重置成「满」或「空」两种明确状态，用在进度为 0 / 100 的兜底上。
// full = true：每格恢复成完整剩余（满）；full = false：每格只保留 val = 0 的装饰层（空）。
function resetFridgeSnapshot(snapshot, full) {
  snapshot.cells.forEach((cell) => {
    const layout = FRIDGE_LAYOUTS[cell.layoutId];
    cell.remaining = layout.items
      .map((item) => ({ ...item }))
      .filter((item) => (full ? true : item.val === 0));
    cell.carry = 0;
  });
}

// 冰箱场景的渲染流程：确保有快照 → 把进度变化同步进快照 → 画成 HTML
function renderFridgeScene(tab, progress) {
  if (!tab.sceneSnapshots) {
    tab.sceneSnapshots = {};
  }
  if (!tab.sceneSnapshots.fridge) {
    tab.sceneSnapshots.fridge = buildFridgeSnapshot();
  }
  const snapshot = tab.sceneSnapshots.fridge;

  // 兜底：进度为 0 时整箱满，进度为 100 时整箱空
  if (progress === 0) {
    resetFridgeSnapshot(snapshot, true);
    return renderFridge(snapshot);
  }
  if (progress === 100) {
    resetFridgeSnapshot(snapshot, false);
    return renderFridge(snapshot);
  }

  const delta = progress - snapshotConsumed(snapshot);
  if (Math.abs(delta) > 0.1) {
    applySceneProgress(snapshot, delta);
  }
  return renderFridge(snapshot);
}

// ============================================
// 场景统一出口
// ============================================
// app.js 只调这一个函数拿画面，不感知每个场景各自怎么做。
// 每个场景的"生成快照、同步进度、画 HTML"都在自己这里做完，这里只按场景类型分派。
// 以后改场景、或把某个场景拆成独立文件，都只动下面这几行分派，app.js 一行不用碰。
function renderSceneContent(tab, progress) {
  if (tab.sceneType === "fridge") {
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
