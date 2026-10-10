// ============================================
// 场景相关：主题列表 + 各场景的内容函数
// ============================================

const SCENES = [
  { type: "fridge", label: "冰箱剩菜", color: "#e8f1f7" },
  { type: "mice", label: "小鼠砌墙", color: "#f6efe6" },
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
  // 其他场景先走旧的占位
  return `<div style="font-size:48px;">${getSceneContent(tab.sceneType, tab, progress)}</div>`;
}

// 根据场景类型取背景色。app.js 只问这一个函数，不关心每个场景颜色怎么来。
function getSceneBackground(sceneType) {
  const scene = SCENES.find((s) => s.type === sceneType);
  return scene ? scene.color : "#ffffff";
}
