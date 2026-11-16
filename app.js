// ============================================
// 第一部分：提示词模板
// ============================================

const PROMPT_TEMPLATE = `你是一位擅长拆解工作任务的助手。接下来，我会给你一段工作内容，请你将它拆分为若干具体的工作细项。

拆分要求如下：

1. 取一个标题，标题用【】括起来。之后每个细项单独占一行。
2. 每行直接写该项工作的名称，名称应简洁明确，不要写编号。
3. 名称之后用括号标注该项工作占整体工作量的百分比，百分比使用阿拉伯数字加百分号，例如（15%）。百分比数字的圆括号使用中文全角符号。
4. 所有细项的百分比相加必须正好等于 100%。
5. 不要添加大类标题，不要添加额外说明，不要添加任何格式以外的内容。

示例：

【打扫卫生】

整理客厅杂物（15%）
擦拭所有桌面与柜面（10%）
清扫并拖洗地板（15%）
清洁厨房灶台与油烟机（15%）
清洗卫生间马桶与瓷砖（15%）
更换床单被套并整理卧室（10%）
清理阳台与窗户（10%）
倒垃圾并分类回收（10%）

请在我粘贴工作内容之后，直接输出符合上述格式的拆分结果。下面是需要拆分的工作内容：`;

// ============================================
// 第二部分：数据模型
// ============================================

// 所有标签页
// 每个标签页结构：
// {
//     id: 数字,
//     title: "工作名称",
//     tasks: [
//         { id: 1, name: "整理客厅杂物", weight: 15, progress: 0 }
//     ],
//     sceneType: "fridge"   // 场景类型：fridge 或 mouse-wall
// }
let tabs = [];

// 当前选中的标签页 id
let currentTabId = null;

// 任务 id 使用自增计数器（任务只在所属标签页内唯一即可）
let nextTaskId = 1;

// ============================================
// 第三部分：DOM 元素引用
// ============================================

const tabList = document.getElementById("tab-list");
const tabBar = document.getElementById("tab-bar");
const addTabBtn = document.getElementById("add-tab-btn");
const sceneContainer = document.getElementById("scene-container");
const openTodoBtn = document.getElementById("open-todo-btn");
const todoPanel = document.getElementById("todo-panel");
const todoTitle = document.getElementById("todo-title");
const todoListEl = document.getElementById("todo-list");
const editTodoBtn = document.getElementById("edit-todo-btn");
const collapseBtn = document.getElementById("collapse-btn");
const submitBtn = document.getElementById("submit-btn");
const copyArchiveBtn = document.getElementById("copy-archive-btn");
const guidePanel = document.getElementById("guide-panel");
const guideTextarea = document.getElementById("guide-textarea");
const guideCancelBtn = document.getElementById("guide-cancel-btn");
const copyPromptBtn = document.getElementById("copy-prompt-btn-guide");
const importArchiveBtn = document.getElementById("import-archive-btn");
const parseBtn = document.getElementById("parse-btn-guide");
const editArea = document.getElementById("todo-edit-area");
const editTextarea = document.getElementById("todo-edit-textarea");
const editCancelBtn = document.getElementById("todo-edit-cancel-btn");
const editSaveBtn = document.getElementById("todo-edit-save-btn");
const todoFooter = document.querySelector(".todo-footer");
const editOverlay = document.getElementById("edit-overlay");
const sceneThemeBtn = document.getElementById("scene-theme-btn");
const scenePicker = document.getElementById("scene-picker");
const scenePickerMask = document.getElementById("scene-picker-mask");
const scenePickerList = document.getElementById("scene-picker-list");
const scenePickerCloseBtn = document.getElementById("scene-picker-close-btn");
const deleteTabBtn = document.getElementById("delete-tab-btn");
const confirmDeletePanel = document.getElementById("confirm-delete-panel");
const confirmDeleteMask = document.getElementById("confirm-delete-mask");
const confirmDeleteCancelBtn = document.getElementById(
  "confirm-delete-cancel-btn",
);
const confirmDeleteOkBtn = document.getElementById("confirm-delete-ok-btn");
const toastEl = document.getElementById("toast");

// ============================================
// 第四部分：工具函数
// ============================================

/**
 * 根据 id 查找当前标签页
 */
function getCurrentTab() {
  return tabs.find((t) => t.id === currentTabId);
}

/**
 * 根据 id 查找标签页
 */
function getTabById(tabId) {
  return tabs.find((t) => t.id === tabId);
}

// 轻提示：顶部横幅显示一行文字，约 2 秒后自动淡出
let toastTimer = null;
function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.remove("hidden");
  void toastEl.offsetWidth; // 先让元素进入布局，再触发过渡，淡入才播得出
  toastEl.classList.add("show");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove("show");
    setTimeout(() => toastEl.classList.add("hidden"), 260);
  }, 2000);
}

// ============================================
// 第五部分：文本解析模块
// ============================================

/**
 * 解析用户输入的文本，提取标题和工作细项
 * @param {string} text - 用户粘贴的原始文本
 * @returns {{ title: string, tasks: Array }}
 */
function parseTasks(text) {
  const lines = text.trim().split("\n");
  const tasks = [];
  let title = "任务";
  let lineNumber = 1;

  for (const line of lines) {
    const trimmedLine = line.trim();

    // 跳过空行
    if (!trimmedLine) continue;

    // 检查是否为标题行：【标题】
    const titleMatch = trimmedLine.match(/^【(.+)】$/);
    if (titleMatch) {
      title = titleMatch[1].trim();
      continue;
    }

    // 匹配工作细项：名称（百分比%），编号可写可不写
    const taskMatch = trimmedLine.match(
      /^(?:\d+[.．、]\s*)?(.+?)\s*[（(](\d+(?:\.\d+)?)[%％][）)]$/,
    );

    if (!taskMatch) {
      throw new Error(`第 ${lineNumber} 行格式无法识别：` + trimmedLine);
    }

    const name = taskMatch[1].trim();
    const weight = parseFloat(taskMatch[2]);

    tasks.push({
      id: nextTaskId,
      name: name,
      weight: weight,
      progress: 0,
    });
    nextTaskId++;
    lineNumber++;
  }

  // 校验百分比之和
  const totalWeight = tasks.reduce((sum, t) => sum + t.weight, 0);
  if (Math.abs(totalWeight - 100) > 0.05) {
    throw new Error(`百分比之和为 ${totalWeight}%，需要接近 100%`);
  }

  return { title, tasks };
}

// ============================================
// 第六部分：进度计算模块
// ============================================

/**
 * 计算单项贡献值 = 完成百分比 × 权重百分比
 */
function calculateContribution(task) {
  return (task.progress / 100) * task.weight;
}

/**
 * 计算当前标签页的整体进度
 */
function calculateTotalProgress() {
  const tab = getCurrentTab();
  if (!tab || tab.tasks.length === 0) return 0;

  // 所有任务都完成时，直接返回 100，避免小数累加出 99.99/100.01
  const allDone = tab.tasks.every((t) => t.progress === 100);
  if (allDone) return 100;

  // 所有任务都未开始时，直接返回 0，避免累计出 0.01
  const allZero = tab.tasks.every((t) => t.progress === 0);
  if (allZero) return 0;

  const total = tab.tasks.reduce((sum, task) => {
    return sum + calculateContribution(task);
  }, 0);
  return Math.round(total * 100) / 100;
}

// ============================================
// 第七部分：标签页管理
// ============================================

/**
 * 创建一个新标签页
 */
function createTab(title, tasks, sceneType) {
  const tab = {
    id: Date.now(),
    title: title || "任务",
    tasks: tasks || [],
    sceneType: sceneType || "fridge",
  };
  tabs.push(tab);
  return tab;
}

/**
 * 切换到指定标签页
 */
function switchTab(tabId) {
  currentTabId = tabId;
  renderTabBar();
  renderScene();
  // 关闭清单面板
  todoPanel.classList.add("hidden");
  saveToStorage();
}

/**
 * 渲染标签页栏
 */
function renderTabBar() {
  tabList.innerHTML = "";

  for (const tab of tabs) {
    const btn = document.createElement("button");
    btn.className = "tab-item";
    if (tab.id === currentTabId) {
      btn.classList.add("active");
    }
    btn.textContent = tab.title;
    btn.addEventListener("click", () => switchTab(tab.id));
    tabList.appendChild(btn);
  }
}

// ============================================
// 第八部分：待办清单渲染
// ============================================

/**
 * 渲染待办清单列表
 */
function renderTodoList() {
  const tab = getCurrentTab();
  if (!tab) return;

  // 更新标题
  todoTitle.textContent = tab.title;

  // 渲染清单项
  todoListEl.innerHTML = "";

  // for (const task of tab.tasks) {
  //   const item = document.createElement("div");
  //   item.className = "todo-item";
  //   item.dataset.taskId = task.id;

  //   item.innerHTML = `
  //           <span class="task-name">${task.name}（${Math.round(task.weight)}%）</span>
  //           <input type="checkbox" class="task-checkbox" ${task.progress === 100 ? "checked" : ""}>
  //           <input type="range" class="task-slider" min="0" max="100" value="${task.progress}">
  //           <span class="task-progress">${task.progress}%</span>
  //       `;

  for (let index = 0; index < tab.tasks.length; index++) {
    const task = tab.tasks[index];
    const item = document.createElement("div");
    item.className = "todo-item";
    item.dataset.taskId = task.id;

    item.innerHTML = `
            <span class="task-index">${index + 1}</span>
            <span class="task-name">${task.name}</span>
            <span class="task-weight">${Math.round(task.weight)}%</span>
            <div class="task-slider-wrap">
              <input type="range" class="task-slider" min="0" max="100" value="${task.progress}">
              <span class="task-progress">${task.progress}%</span>
            </div>
            <input type="checkbox" class="task-checkbox"${task.progress === 100 ? "checked" : ""}>
        `;

    // 绑定事件
    const checkbox = item.querySelector(".task-checkbox");
    const slider = item.querySelector(".task-slider");

    checkbox.addEventListener("change", () => {
      slider.value = checkbox.checked ? 100 : 0;
      updateTaskProgress(task.id, parseInt(slider.value, 10));
    });

    slider.addEventListener("input", () => {
      const val = parseInt(slider.value, 10);
      updateTaskProgress(task.id, val);
      checkbox.checked = val === 100;
    });

    todoListEl.appendChild(item);
  }
}

/**
 * 更新单个任务的完成度
 */
function updateTaskProgress(taskId, progress) {
  const tab = getCurrentTab();
  if (!tab) return;

  const task = tab.tasks.find((t) => t.id === taskId);
  if (!task) return;

  task.progress = progress;

  // 更新界面显示
  const item = document.querySelector(`.todo-item[data-task-id="${taskId}"]`);
  if (item) {
    item.querySelector(".task-progress").textContent = `${progress}%`;
  }
  saveToStorage();
}

// ============================================
// 第九部分：场景渲染
// ============================================

/**
 * 渲染场景
 */
function renderScene() {
  const tab = getCurrentTab();
  const bg = tab ? getSceneBackground(tab.sceneType) : "#ffffff";

  sceneContainer.style.backgroundColor = bg;
  tabBar.style.backgroundColor = bg;

  if (!tab) {
    sceneContainer.innerHTML = "";
    return;
  }

  const progress = calculateTotalProgress();
  const sceneHtml = renderSceneContent(tab, progress);

  sceneContainer.innerHTML = `
    <div class="scene-wrap">
      ${sceneHtml}
      <div class="scene-progress">${progress.toFixed(2)}%</div>
    </div>
  `;
  saveToStorage();
}

// ============================================
// 第十部分：事件处理
// ============================================

/**
 * 引导面板：解析文本并生成第一个标签页
 */
function handleParse() {
  const text = guideTextarea.value.trim();

  if (!text) {
    showToast("请先粘贴工作细项文本");
    return;
  }

  try {
    const { title, tasks } = parseTasks(text);
    const tab = createTab(title, tasks, "fridge");
    currentTabId = tab.id;

    renderTabBar();
    renderScene();

    // 隐藏引导面板，显示召唤清单按钮
    guidePanel.classList.add("hidden");
    openTodoBtn.classList.remove("hidden");

    guideTextarea.value = "";
    saveToStorage();
  } catch (error) {
    showToast(error.message);
  }
}

/**
 * 引导面板：复制提示词
 */
function handleCopyPrompt() {
  navigator.clipboard
    .writeText(PROMPT_TEMPLATE)
    .then(() => {
      showToast("提示词已复制到剪贴板，请发送给 AI");
    })
    .catch(() => {
      showToast("复制失败，请手动复制");
    });
}

/**
 * 导入存档：弹出输入框让用户粘贴存档文本
 */
function handleImportArchive() {
  const text = prompt("请粘贴存档文本：");

  if (text === null) return; // 用户点了取消

  if (!text.trim()) {
    showToast("存档内容为空");
    return;
  }

  try {
    const importedTabs = parseArchiveText(text);
    mergeImportedTabs(importedTabs);

    // 如果当前没有选中的标签页，就选中第一个导入的
    if (!currentTabId || !getCurrentTab()) {
      currentTabId = importedTabs[0].id;
    }

    renderTabBar();
    renderScene();

    guidePanel.classList.add("hidden");
    openTodoBtn.classList.remove("hidden");

    saveToStorage();
    showToast("存档导入成功");
  } catch (error) {
    showToast(error.message);
  }
}

/**
 * 复制存档文本到剪贴板
 */
function handleCopyArchive() {
  const text = generateArchiveText();
  if (!text) {
    showToast("当前没有可导出的内容");
    return;
  }

  navigator.clipboard
    .writeText(text)
    .then(() => {
      showToast("存档已复制到剪贴板，请粘贴到备忘录保存");
    })
    .catch(() => {
      showToast("复制失败，请手动复制");
    });
}

/**
 * 打开清单：先把面板显示出来（此刻还在屏幕右侧外），再滑入屏幕内
 */
function showTodoPanel() {
  todoPanel.classList.remove("hidden");
  void todoPanel.offsetWidth; // 强制一次布局，确认面板已显示，过渡才能播放
  todoPanel.classList.add("open");
}

/**
 * 收起清单：animated 为 true 时先滑出、动画结束再隐藏；false 时瞬间隐藏
 */
function hideTodoPanel(animated) {
  if (animated && todoPanel.classList.contains("open")) {
    todoPanel.classList.remove("open");
    todoPanel.addEventListener(
      "transitionend",
      () => {
        if (!todoPanel.classList.contains("open")) {
          todoPanel.classList.add("hidden");
        }
      },
      { once: true },
    );
  } else {
    todoPanel.classList.remove("open");
    todoPanel.classList.add("hidden");
  }
}

/**
 * 打开待办清单
 */
function handleOpenTodo() {
  renderTodoList();
  showTodoPanel(); // 原来是 todoPanel.classList.remove("hidden")
}

/**
 * 收起待办清单
 */
function handleCollapseTodo() {
  renderScene();
  hideTodoPanel(true); // 原来是 todoPanel.classList.add("hidden")
}

/**
 * 提交进度
 */
function handleSubmit() {
  const progress = calculateTotalProgress();
  renderScene();
  hideTodoPanel(true); // 原来是 todoPanel.classList.add("hidden")
}

/**
 * 引导面板：取消新建，返回上一个标签页
 */
function handleGuideCancel() {
  guidePanel.classList.add("hidden");
  openTodoBtn.classList.remove("hidden");
  guideTextarea.value = "";
}

/**
 * 添加新标签页（通过引导面板）
 */
function handleAddTab() {
  guidePanel.classList.remove("hidden");
  openTodoBtn.classList.add("hidden");
  guideCancelBtn.classList.toggle("hidden", tabs.length === 0);
}

/**
 * 给某个元素挂上「横向滑动」手势。
 * 向左滑触发 onSwipeLeft，向右滑触发 onSwipeRight。
 * 落在输入控件（进度条、勾选框、文本框、按钮）上的操作不参与滑动判定。
 */
function addSwipeGesture(root, onSwipeLeft, onSwipeRight) {
  let startX = 0;
  let startY = 0;
  let tracking = false;

  root.addEventListener("pointerdown", (event) => {
    if (event.target.closest('input[type="range"], textarea')) {
      tracking = false;
      return;
    }
    startX = event.clientX;
    startY = event.clientY;
    tracking = true;
  });

  root.addEventListener("pointerup", (event) => {
    if (!tracking) return;
    tracking = false;

    const dx = event.clientX - startX;
    const dy = event.clientY - startY;

    if (Math.abs(dx) < 40) return; // 横向没滑够 40px 不算
    if (Math.abs(dx) <= Math.abs(dy)) return; // 纵向占主导说明是上下滚动

    if (dx < 0 && onSwipeLeft) onSwipeLeft();
    if (dx > 0 && onSwipeRight) onSwipeRight();
  });
}

// ============================================
// 第十一部分：初始化
// ============================================

function init() {
  // 引导面板按钮
  parseBtn.addEventListener("click", handleParse);
  copyPromptBtn.addEventListener("click", handleCopyPrompt);
  guideCancelBtn.addEventListener("click", handleGuideCancel);
  importArchiveBtn.addEventListener("click", handleImportArchive);

  // 场景中召唤清单按钮
  openTodoBtn.addEventListener("click", handleOpenTodo);

  // 待办清单按钮
  collapseBtn.addEventListener("click", handleCollapseTodo);
  submitBtn.addEventListener("click", handleSubmit);
  copyArchiveBtn.addEventListener("click", handleCopyArchive);

  // 场景主题按钮
  sceneThemeBtn.addEventListener("click", openScenePicker);
  scenePickerMask.addEventListener("click", closeScenePicker);
  scenePickerCloseBtn.addEventListener("click", closeScenePicker);

  // 删除标签页
  deleteTabBtn.addEventListener("click", openConfirmDelete);
  confirmDeleteMask.addEventListener("click", closeConfirmDelete);
  confirmDeleteCancelBtn.addEventListener("click", closeConfirmDelete);
  confirmDeleteOkBtn.addEventListener("click", confirmDeleteTab);

  // 编辑清单按钮
  editTodoBtn.addEventListener("click", handleOpenEdit);
  editCancelBtn.addEventListener("click", handleCancelEdit);
  editSaveBtn.addEventListener("click", handleSaveEdit);

  // 添加标签页按钮
  addTabBtn.addEventListener("click", handleAddTab);

  // 横向滑动：场景上向左滑打开清单，清单上向右滑收起
  addSwipeGesture(
    sceneContainer,
    () => {
      if (todoPanel.classList.contains("hidden")) handleOpenTodo();
    },
    null,
  );

  addSwipeGesture(todoPanel, null, () => {
    if (editArea.classList.contains("hidden")) handleCollapseTodo();
  });

  // 尝试恢复之前保存的数据
  const saved = loadFromStorage();
  if (saved && saved.tabs && saved.tabs.length > 0) {
    // 有保存的数据，直接恢复
    tabs = saved.tabs;
    currentTabId = saved.currentTabId;
    nextTaskId = saved.nextTaskId;

    renderTabBar();
    renderScene();

    guidePanel.classList.add("hidden");
    openTodoBtn.classList.remove("hidden");
    todoPanel.classList.add("hidden");
  } else {
    // 没有保存的数据，显示引导面板
    guidePanel.classList.remove("hidden");
    guideCancelBtn.classList.add("hidden");
    openTodoBtn.classList.add("hidden");
    todoPanel.classList.add("hidden");
  }
}

// ============================================
// 存档导出模块
// ============================================

/**
 * 将当前所有标签页生成存档文本
 * @returns {string} 存档纯文本
 */
function generateArchiveText() {
  if (tabs.length === 0) return "";

  let lines = [];

  for (const tab of tabs) {
    lines.push(`【标签页:${tab.title}】 场景:${tab.sceneType} id:${tab.id}`);
    for (const task of tab.tasks) {
      lines.push(
        `${task.name}（${formatWeight(task.weight)}%）@${task.progress}`,
      );
    }
    if (tab.sceneSnapshots) {
      for (const [scene, snap] of Object.entries(tab.sceneSnapshots)) {
        lines.push(`【快照:${scene}】${JSON.stringify(snap)}`);
      }
    }
    lines.push("");
  }

  return lines.join("\n").trim();
}

// ============================================
// 存档导入模块
// ============================================

/**
 * 解析存档文本，还原成标签页数据（不含任务 id，恢复时重新自增）
 * @param {string} text - 用户粘贴的存档文本
 * @returns {Array} 解析出的标签页数组
 */
function parseArchiveText(text) {
  const lines = text.trim().split("\n");

  const result = [];
  let currentTab = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue; // 跳过空行

    // 匹配标签页头：`【标签页:标题】 场景:fridge id:1727760000000`
    const tabMatch = line.match(/^【标签页:(.+?)】\s*场景:(\S+)\s*id:(\d+)$/);
    if (tabMatch) {
      const title = tabMatch[1];
      const sceneType = tabMatch[2];
      const id = parseInt(tabMatch[3], 10);

      currentTab = {
        id: id,
        title: title,
        sceneType: sceneType,
        tasks: [],
      };
      result.push(currentTab);
      continue;
    }

    // 匹配快照行：`【快照:场景名】{...json...}`
    const snapshotMatch = line.match(/^【快照:(.+?)】(.*)$/);
    if (snapshotMatch && currentTab) {
      if (!currentTab.sceneSnapshots) {
        currentTab.sceneSnapshots = {};
      }
      currentTab.sceneSnapshots[snapshotMatch[1]] = JSON.parse(
        snapshotMatch[2],
      );
      continue;
    }

    // 匹配任务行：`名称（权重%）@进度`
    const taskMatch = line.match(/^(.+?)（(\d+(?:\.\d+)?)%）@(\d+)$/);
    if (taskMatch && currentTab) {
      currentTab.tasks.push({
        id: nextTaskId, // 恢复时重新自增分配 id
        name: taskMatch[1],
        weight: parseFloat(taskMatch[2]),
        progress: parseInt(taskMatch[3], 10),
      });
      nextTaskId++;
      continue;
    }

    // 走到这里说明这一行无法识别
    throw new Error("存档中有无法识别的行：" + line);
  }

  if (result.length === 0) {
    throw new Error("存档中没有有效的标签页");
  }

  return result;
}

/**
 * 按 id 合并导入的标签页到当前数据
 * 规则：id 冲突用存档替换，不冲突则追加；当前有而存档没有的保留
 * @param {Array} importedTabs - 解析出的标签页数组
 */
function mergeImportedTabs(importedTabs) {
  for (const imported of importedTabs) {
    // 查找当前数据里有没有相同 id 的标签页
    const existingIndex = tabs.findIndex((t) => t.id === imported.id);

    if (existingIndex !== -1) {
      // id 冲突：用导入的整份替换
      tabs[existingIndex] = imported;
    } else {
      // id 不冲突：追加为新标签页
      tabs.push(imported);
    }
  }
}

// ============================================
// 第十二部分：本地存储模块
// ============================================

// 本地存储的键名，用来标识这份数据在 localStorage 里存的位置
const STORAGE_KEY = "progress_cartoon_data";

/**
 * 将当前所有数据和状态保存到 localStorage
 */
function saveToStorage() {
  const data = {
    tabs: tabs,
    currentTabId: currentTabId,
    nextTaskId: nextTaskId,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    // 如果存储失败（比如容量满或浏览器禁用），静默忽略，不影响使用
    console.warn("数据保存失败：", error);
  }
}

/**
 * 从 localStorage 读取之前保存的数据
 * @returns {Object|null} 如果之前没有保存过，返回 null
 */
function loadFromStorage() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;

  try {
    return JSON.parse(raw);
  } catch (error) {
    console.warn("数据读取失败：", error);
    return null;
  }
}

// ============================================
// 第十三部分：编辑清单模块
// ============================================

/**
 * 把权重格式化成「最多两位小数」的显示值：整数显示整数，小数点后多余的 0 去掉
 * 例如：15 → 15，33.30 → 33.3，33.33 → 33.33
 * @param {number} weight - 权重值
 * @returns {number} 格式化后的数字
 */
function formatWeight(weight) {
  return Number(weight.toFixed(2));
}

/**
 * 将当前标签页（标题 + 所有任务）拼成可供编辑的文本
 * @param {Object} tab - 要转换的标签页
 * @returns {string} 文本，第一行 [标题]，其余每行「名称（权重%）」
 */
function tasksToText(tab) {
  if (!tab) return "";

  const lines = [`【${tab.title}】`];
  for (const task of tab.tasks) {
    lines.push(`${task.name}（${formatWeight(task.weight)}%）`);
  }
  return lines.join("\n");
}

/**
 * 解析编辑框里的文本，还原成任务数组
 * 规则：第一行可能是 [标题]，其余每行「名称（权重%）」
 * 进度尽量按名字保留：同名任务沿用旧进度，新任务进度为 0
 * @param {string} text - 编辑框里的文本
 * @param {Object} tab - 当前标签页（用来匹配保留进度）
 * @returns {{ title: string, tasks: Array }}
 */
function parseEditText(text, tab) {
  const lines = text.trim().split("\n");
  let title = tab ? tab.title : "任务";
  const newTasks = [];
  const usedProgress = new Set();

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // 标题行
    const titleMatch = trimmed.match(/^【(.+)】$/);
    if (titleMatch) {
      title = titleMatch[1].trim();
      continue;
    }

    // 任务行：名称（权重%）
    const taskMatch = trimmed.match(/^(.+?)[（(](\d+(?:\.\d+)?)[%％][）)]$/);
    if (!taskMatch) {
      throw new Error("无法识别的行：" + trimmed);
    }

    const name = taskMatch[1].trim();
    const weight = parseFloat(taskMatch[2]);

    // 尽量保留进度：在旧任务里找「同名且还没被认领」的任务
    let progress = 0;
    if (tab) {
      const oldTask = tab.tasks.find(
        (t) => t.name === name && !usedProgress.has(t.id),
      );
      if (oldTask) {
        progress = oldTask.progress;
        usedProgress.add(oldTask.id);
      }
    }

    newTasks.push({ name: name, weight: weight, progress: progress });
  }

  return { title: title, tasks: newTasks };
}

/**
 * 把任务的权重按当前总和重新归一化，使总和回到 100
 * 思路：每项按比例折算成小数（保留 2 位），内部存小数，显示时再取整
 * @param {Array} tasks - 任务数组（每项有 weight）
 * @returns {Array} 归一化后的小数权重数组，顺序与 tasks 一致
 */
function normalizeWeights(tasks) {
  const total = tasks.reduce((sum, t) => sum + t.weight, 0);
  if (total === 0) {
    return tasks.map(() => 0);
  }

  return tasks.map((t) => {
    const exact = (t.weight / total) * 100;
    return Math.round(exact * 100) / 100; // 保留 2 位小数
  });
}

/**
 * 校验任务权重总和，必要时弹窗询问并归一化
 * 总和接近 100（容差 0.05）就直接通过；偏差较大时询问用户
 * @param {Array} tasks - 解析出的任务数组
 * @returns {Array|null} 返回可用任务数组；用户选择"返回修改"时返回 null
 */
function confirmAndNormalize(tasks) {
  const total = tasks.reduce((sum, t) => sum + t.weight, 0);

  // 总和已在容差内，直接通过
  if (Math.abs(total - 100) <= 0.05) {
    return tasks;
  }

  // 偏差较大，弹窗询问
  const choice = confirm(
    "百分比之和为 " +
      formatWeight(total) +
      "%，不是 100%。\n" +
      "点“确定”：按比例自动换算到 100%；\n" +
      "点“取消”：返回继续修改。",
  );

  if (!choice) {
    return null; // 用户想回去修改
  }

  // 归一化，把新权重写回每一项
  const weights = normalizeWeights(tasks);
  for (let i = 0; i < tasks.length; i++) {
    tasks[i].weight = weights[i];
  }
  return tasks;
}

/**
 * 切换编辑状态：进入或退出编辑态
 * @param {boolean} on - true 进入编辑态；false 退出
 */
function setEditMode(on) {
  if (on) {
    // 进入编辑态：隐藏列表、底部按钮、"编辑"和"收起"按钮，显示编辑框和遮罩
    todoListEl.classList.add("hidden");
    todoFooter.classList.add("hidden");
    editTodoBtn.classList.add("hidden");
    collapseBtn.classList.add("hidden");
    editArea.classList.remove("hidden");
    editOverlay.classList.remove("hidden");
  } else {
    // 退出编辑态：恢复列表、底部按钮、"编辑"和"收起"按钮，隐藏编辑框和遮罩
    todoListEl.classList.remove("hidden");
    todoFooter.classList.remove("hidden");
    editTodoBtn.classList.remove("hidden");
    collapseBtn.classList.remove("hidden");
    editArea.classList.add("hidden");
    editOverlay.classList.add("hidden");
    renderTodoList();
  }
}

/**
 * 点"编辑"按钮：把当前清单转成文本，填入编辑框并进入编辑态
 */
function handleOpenEdit() {
  const tab = getCurrentTab();
  if (!tab) return;

  editTextarea.value = tasksToText(tab);
  setEditMode(true);
}

/**
 * 点"取消"按钮：不保存，退回查看清单
 */
function handleCancelEdit() {
  setEditMode(false);
}

/**
 * 点"保存"按钮：解析编辑框内容，校验并写回数据
 */
function handleSaveEdit() {
  const tab = getCurrentTab();
  if (!tab) return;

  const text = editTextarea.value.trim();

  let parsed;
  try {
    parsed = parseEditText(text, tab);
  } catch (error) {
    showToast(error.message);
    return;
  }

  const tasks = confirmAndNormalize(parsed.tasks);
  if (!tasks) {
    return;
  }

  for (const task of tasks) {
    task.id = nextTaskId++;
  }
  tab.title = parsed.title;
  tab.tasks = tasks;

  setEditMode(false);
  renderTabBar();
  renderScene();
  saveToStorage();
}

// ============================================
// 第十四部分：场景主题选择
// ============================================

/**
 * 打开场景主题选择面板
 */
function openScenePicker() {
  renderScenePickerList();
  scenePicker.classList.remove("hidden");
}

/**
 * 关闭场景主题选择面板
 */
function closeScenePicker() {
  scenePicker.classList.add("hidden");
}

/**
 * 把 SCENES 里的主题渲染成选择列表
 */
function renderScenePickerList() {
  const tab = getCurrentTab();

  scenePickerList.innerHTML = "";

  for (const scene of SCENES) {
    const btn = document.createElement("button");
    btn.className = "scene-option";
    if (tab && tab.sceneType === scene.type) {
      btn.classList.add("active");
    }
    btn.textContent = scene.label;
    btn.addEventListener("click", () => selectScene(scene.type));
    scenePickerList.appendChild(btn);
  }
}

/**
 * 选中某个场景主题，应用到当前标签页
 */
function selectScene(type) {
  const tab = getCurrentTab();
  if (!tab) return;

  tab.sceneType = type;
  closeScenePicker();
  renderScene();
  saveToStorage();
}

// ============================================
// 第十五部分：删除标签页
// ============================================

/**
 * 打开删除确认弹窗
 */
function openConfirmDelete() {
  confirmDeletePanel.classList.remove("hidden");
}

/**
 * 关闭删除确认弹窗
 */
function closeConfirmDelete() {
  confirmDeletePanel.classList.add("hidden");
}

/**
 * 真正删除当前标签页
 */
function confirmDeleteTab() {
  const index = tabs.findIndex((t) => t.id === currentTabId);
  if (index === -1) return;

  // 从数组里删掉当前标签页
  tabs.splice(index, 1);

  // 关闭弹窗和清单面板
  closeConfirmDelete();
  hideTodoPanel(false);

  if (tabs.length === 0) {
    // 全部删光：回到引导面板
    currentTabId = null;
    sceneContainer.innerHTML = "";
    guidePanel.classList.remove("hidden");
    openTodoBtn.classList.add("hidden");
    guideCancelBtn.classList.add("hidden");
  } else {
    // 还有别的标签页：切到删除位置相邻的那个
    const next = tabs[Math.min(index, tabs.length - 1)];
    currentTabId = next.id;
    renderTabBar();
    renderScene();
  }

  saveToStorage();
}

init();
