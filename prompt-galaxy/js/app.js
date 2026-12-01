/* 提示词汇总 · 交互逻辑 */
(function () {
  const $ = (s) => document.querySelector(s);
  const LS_FAV = "pg_favs";
  const LS_MINE = "pg_mine";
  const LS_VARS = "pg_vars";

  const state = {
    board: "graphic",
    cat: "全部",
    q: "",
    favs: new Set(JSON.parse(localStorage.getItem(LS_FAV) || "[]")),
    mine: JSON.parse(localStorage.getItem(LS_MINE) || "[]"),
    vars: JSON.parse(localStorage.getItem(LS_VARS) || "[]"),
    upData: null,
    current: null,
  };

  const all = () => [...state.mine, ...SEED_PROMPTS];
  const byBoard = () => all().filter((p) => p.board === state.board);
  const countBy = (key) =>
    all().reduce((m, p) => ((m[p[key]] = (m[p[key]] || 0) + 1), m), {});

  /* ---------- 封面空白兑底:按该卡片自己的提示词重新生成 ---------- */
  window.PG_coverFallback = function (el) {
    if (el.dataset.fbDone) return;
    el.dataset.fbDone = "1";
    const p = decodeURIComponent(el.dataset.fb || "");
    if (p) el.src = img(p.slice(0, 200), "portrait_4_3");
  };

  /* ---------- 封面自动重试:API 按 prompt 缓存,cache-buster 仅绕过浏览器缓存 ---------- */
  const MAX_RETRIES = 8;
  const RETRY_DELAY = 6000;
  window.PG_imgRetry = function (imgEl) {
    if (!imgEl.src || !imgEl.src.startsWith(IMG_BASE)) return;
    clearTimeout(imgEl._retryTimer);
    const n = +(imgEl.dataset.retries || 0);
    if (n >= MAX_RETRIES) return;
    imgEl.dataset.retries = n + 1;
    imgEl._retryTimer = setTimeout(() => {
      try {
        const u = new URL(imgEl.src, location.href);
        u.searchParams.set("_r", n + 1);
        imgEl.src = u.toString();
      } catch (e) { /* ignore */ }
    }, RETRY_DELAY);
  };

  /* ---------- 图片上传压缩(存 localStorage,限浏览器本地) ---------- */
  function compressImage(file, cb) {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      const max = 640;
      const sc = Math.min(1, max / Math.max(im.width, im.height));
      const c = document.createElement("canvas");
      c.width = Math.round(im.width * sc);
      c.height = Math.round(im.height * sc);
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      cb(c.toDataURL("image/jpeg", 0.82));
      URL.revokeObjectURL(url);
    };
    im.onerror = () => { URL.revokeObjectURL(url); toast("图片读取失败"); };
    im.src = url;
  }

  /* ---------- 渲染:统计 / 精选 / 工具 / 模型 ---------- */
  function renderMeta() {
    $("#statTotal").textContent = all().length;
    $("#statCats").textContent = BOARDS.graphic.cats.length + BOARDS.video.cats.length;
    $("#countGraphic").textContent = "(" + all().filter((p) => p.board === "graphic").length + ")";
    $("#countVideo").textContent = "(" + all().filter((p) => p.board === "video").length + ")";
    $("#boardDesc").textContent = BOARDS[state.board].desc;

    const picks = [...all()].sort((a, b) => (b.hot || 0) - (a.hot || 0)).slice(0, 6);
    $("#pickList").innerHTML = picks
      .map(
        (p) => `<button class="pick" data-id="${p.id}">
          <img src="${p.cover}" alt="${p.title}" loading="lazy" data-fb="${encodeURIComponent(p.prompt)}" onerror="PG_coverFallback(this)" onload="PG_imgRetry(this)" />
          <span class="pick-info"><b>${p.title}</b><span>${p.cat} · ${p.model}</span></span>
        </button>`
      )
      .join("");

    /* 热门生成工具:固定列表,按库内使用次数排序 */
    const tc = countBy("tool");
    [...TOOLS]
      .sort((a, b) => (tc[b.name] || 0) - (tc[a.name] || 0))
      .forEach((t, i) => {
        t._rank = i + 1;
        t._count = tc[t.name] || 0;
      });
    $("#toolList").innerHTML = TOOLS.map(
      (t) => `<li><span class="rank">${t._rank}</span>
        <span class="t-main"><span class="t-name">${t.name}</span><span class="t-type">${t.type}</span>
        <span class="t-note">${t.note}</span></span>
        <span class="t-count">${t._count} 条</span></li>`
    ).join("");

    /* 热门生成模型:按库内使用次数排序 */
    const mc = countBy("model");
    $("#modelList").innerHTML = [...MODELS]
      .map((m) => ({ m, c: mc[m] || 0 }))
      .sort((a, b) => b.c - a.c)
      .map(
        (x, i) => `<li><span class="rank${i === 0 ? " top" : ""}">${i + 1}</span>
        <span class="t-main"><span class="t-name">${x.m}</span></span>
        <span class="t-count">${x.c} 条</span></li>`
      )
      .join("");
  }

  /* ---------- 渲染:分类 pills + 卡片流 ---------- */
  function filtered() {
    return byBoard().filter((p) => {
      if (state.cat !== "全部" && p.cat !== state.cat) return false;
      if (state.q) {
        const hay = (p.title + p.desc + p.prompt + p.tags.join("") + p.tool + p.model).toLowerCase();
        if (!hay.includes(state.q.toLowerCase())) return false;
      }
      return true;
    });
  }

  function renderPills() {
    const cats = ["全部", ...BOARDS[state.board].cats];
    if (!cats.includes(state.cat)) state.cat = "全部";
    $("#pills").innerHTML = cats
      .map((c) => `<button class="pill${c === state.cat ? " active" : ""}" data-cat="${c}">${c}</button>`)
      .join("");
  }

  function renderGrid() {
    const list = filtered();
    $("#emptyTip").hidden = list.length > 0;
    $("#grid").innerHTML = list
      .map((p, i) => {
        const fav = state.favs.has(p.id);
        return `<article class="card" style="animation-delay:${Math.min(i, 8) * 55}ms">
          <button class="card-cover" data-id="${p.id}" aria-label="查看 ${p.title}">
            <img src="${p.cover}" alt="${p.title}" loading="lazy" data-fb="${encodeURIComponent(p.prompt)}" onerror="PG_coverFallback(this)" onload="PG_imgRetry(this)" />
            <span class="badge-model-top">${p.model}</span>
            ${p.mine ? '<span class="badge-mine">我提交的</span>' : ""}
            <span class="badge-tool">${p.tool}</span>
          </button>
          <div class="card-body">
            <span class="card-cat">${p.cat}</span>
            <h3 class="card-title">${p.title}</h3>
            <p class="card-desc">${p.desc}</p>
            <div class="card-foot">
              <button class="btn btn-line" data-id="${p.id}">查看提示词</button>
              <button class="fav-btn${fav ? " on" : ""}" data-fav="${p.id}" title="收藏">${fav ? "★" : "☆"}</button>
            </div>
          </div>
        </article>`;
      })
      .join("");
  }

  const renderAll = () => { renderMeta(); renderPills(); renderGrid(); };

  /* ---------- 详情弹窗 ---------- */
  function openDetail(id) {
    const p = all().find((x) => x.id === id);
    if (!p) return;
    state.current = p;
    $("#dCover").dataset.fb = encodeURIComponent(p.prompt);
    delete $("#dCover").dataset.fbDone;
    delete $("#dCover").dataset.retries;
    $("#dCover").src = p.cover;
    $("#dTool").textContent = "工具 " + p.tool;
    $("#dRatio").textContent = "画幅 " + p.ratio;
    $("#dModel").textContent = "模型 " + p.model;
    $("#dCat").textContent = (p.board === "graphic" ? "平面设计 / " : "视频创作 / ") + p.cat;
    $("#dTitle").textContent = p.title;
    $("#dPrompt").textContent = p.prompt;
    $("#promptWrap").classList.add("collapsed");
    $("#expandBtn").textContent = "展开全部 ⌄";
    $("#dStruct").innerHTML = (p.structure || [])
      .map((s) => `<li><b>${s.part}</b>${s.text}</li>`)
      .join("") || "<li>该提示词暂未拆解结构。</li>";
    $("#dTags").innerHTML = p.tags.map((t) => `<span>${t}</span>`).join("");
    $("#dTips").innerHTML = (p.tips || []).map((t) => `<li>${t}</li>`).join("");
    syncFavBtn();
    switchDTab("full");
    show("detailModal");
  }

  function switchDTab(tab) {
    document.querySelectorAll(".d-tab").forEach((b) => b.classList.toggle("active", b.dataset.dtab === tab));
    $("#paneFull").hidden = tab !== "full";
    $("#paneStruct").hidden = tab !== "struct";
  }

  function syncFavBtn() {
    const on = state.current && state.favs.has(state.current.id);
    $("#dFavBtn").textContent = on ? "★ 已收藏" : "☆ 收藏";
    $("#dFavBtn").classList.toggle("on", !!on);
  }

  /* ---------- 收藏 ---------- */
  function toggleFav(id) {
    state.favs.has(id) ? state.favs.delete(id) : state.favs.add(id);
    localStorage.setItem(LS_FAV, JSON.stringify([...state.favs]));
    toast(state.favs.has(id) ? "已加入收藏" : "已取消收藏");
    renderMeta(); renderGrid(); syncFavBtn();
  }

  /* ---------- 复制 ---------- */
  async function copyPrompt() {
    if (!state.current) return;
    const text = state.current.prompt;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    toast("提示词已复制,去生成同款吧");
  }

  /* ---------- 提交表单:结构八要素 + 自动汇总 ---------- */
  function buildStructGrids() {
    const field = (k, prefix) =>
      `<label>${k}<input data-${prefix}="${k}" placeholder="${k}…" /></label>`;
    $("#posGrid").innerHTML = STRUCT_KEYS.map((k) => field(k, "pos")).join("");
    $("#negGrid").innerHTML = NEG_KEYS.map((k) => field(k, "neg")).join("");
  }

  function readStruct(prefix) {
    const out = {};
    document.querySelectorAll(`#submitForm [data-${prefix}]`).forEach((inp) => {
      const v = inp.value.trim();
      if (v) out[inp.dataset[prefix]] = v;
    });
    return out;
  }

  function joinParts(obj) {
    return Object.entries(obj).map(([k, v]) => `${k}:${v}`).join(",");
  }

  function assembleSnapshot() {
    return {
      uniPos: $("#uniPos").value.trim(),
      uniNeg: $("#uniNeg").value.trim(),
      pos: readStruct("pos"),
      neg: readStruct("neg"),
    };
  }

  /* 正反提示词 → 提示词正文 */
  function assemblePrompt() {
    const sd = assembleSnapshot();
    const posLine = [sd.uniPos, joinParts(sd.pos)].filter(Boolean).join(",");
    const negLine = [sd.uniNeg, joinParts(sd.neg)].filter(Boolean).join(",");
    const parts = [];
    if (posLine) parts.push(posLine);
    if (negLine) parts.push("反面提示词:" + negLine);
    const ta = $("#autoPrompt");
    if (posLine || negLine) {
      ta.value = parts.join("\n");
      $("#autoHint").textContent = "已根据提示词结构自动汇总正文,可继续手动编辑。";
    }
  }

  /* ---------- 提示词解析填入(离线规则词典) ---------- */
  const NEG_WORDS = [
    "模糊", "低质量", "低清", "噪点", "水印", "文字错误", "变形", "畸形", "崩坏",
    "多指", "缺指", "断指", "多余手指", "过曝", "死黑", "拉伸", "劣质", "重影", "鬼影",
    "lowres", "low quality", "worst quality", "bad anatomy", "bad hands",
    "missing fingers", "extra fingers", "jpeg artifacts", "watermark", "blurry", "deformed",
  ];
  const NEG_ANATOMY = /anatomy|hands|fingers|畸形|变形|多指|缺指|断指|崩坏/;
  const POS_DICT = {
    风格: ["赛博朋克", "国潮", "水墨", "极简", "瑞士", "复古", "未来主义", "蒸汽波", "酸性", "高级感", "氛围感", "日系", "美式", "欧式", "插画", "写实", "油画", "水彩", "版画", "扁平", "皮克斯", "美漫", "胶片", "二次元", "动漫", "卡通", "像素", "涂鸦", "波普", "侘寂", "工业风", "奶油风", "轻奢", "暗黑", "治愈", "电影感", "cyberpunk", "anime", "cartoon", "pixar", "minimalist", "luxury", "vintage"],
    构图: ["仰拍", "俯拍", "特写", "中景", "远景", "全景", "大远景", "对称", "留白", "竖版", "横版", "方形", "网格", "中心构图", "三分法", "低机位", "高机位", "微距", "环绕", "一镜到底", "运镜", "机位", "镜头", "景深", "前景", "背景虚化", "虚化", "构图", "视角", "第一人称", "过肩", "鸟瞰", "平移", "推拉", "close up", "wide shot", "macro", "dutch angle"],
    光影: ["逆光", "轮廓光", "柔光", "硬光", "侧光", "顶光", "底光", "霓虹", "光斑", "高光", "反光", "剪影", "色温", "暖光", "冷光", "丁达尔", "体积光", "自然光", "窗光", "烛光", "灯光", "闪光灯", "眩光", "光晕", "散射光", "rim light", "backlight", "soft light", "golden hour", "neon light"],
    场景: ["雨夜", "夜晚", "白天", "黄昏", "日出", "日落", "街道", "都市", "城市", "乡村", "森林", "海边", "山谷", "公路", "雪山", "沙漠", "草原", "演播室", "办公室", "教室", "厨房", "客厅", "卧室", "咖啡厅", "酒吧", "商场", "展馆", "舞台", "屋檐", "天桥", "阳台", "天台", "公园", "操场", "古镇", "庭院", "night", "city", "street", "studio", "forest", "beach", "mountain"],
    动作: ["撑伞", "转身", "回眸", "微笑", "大笑", "挥手", "点头", "摇头", "举杯", "阅读", "弹奏", "舞蹈", "旋转", "漂浮", "坠落", "奔跑", "行走", "凝视", "伸手", "拥抱", "跳", "跑", "走", "坐", "躺", "飞", "walk", "run", "jump", "dance", "spin", "float"],
    细节: ["细节丰富", "毛发", "纹理", "质感", "毛孔", "颗粒", "清晰", "锐利", "精致", "细腻", "材质", "布料", "金属感", "玻璃质感", "水珠", "露珠", "磨损", "做旧", "高清细节", "detailed", "texture", "sharp"],
    质量词: ["masterpiece", "best quality", "8k", "4k", "uhd", "超高清", "高清", "专业", "获奖", "高赞", "爆款", "顶级", "award", "trending", "professional", "high quality"],
  };
  const POS_ORDER = ["风格", "构图", "光影", "场景", "动作", "细节", "质量词"];

  function parseRaw() {
    const raw = $("#rawPrompt").value;
    if (!raw.trim()) return toast("请先在「提示词」框输入内容");
    const tokens = raw.split(/[,，、;；\n]+/).map((s) => s.trim()).filter(Boolean);
    const pos = {}, neg = {};
    const push = (o, k, v) => { o[k] = o[k] ? o[k] + "、" + v : v; };
    tokens.forEach((t) => {
      const l = t.toLowerCase();
      const bad = NEG_WORDS.find((w) => l.includes(w.toLowerCase()));
      if (bad) { push(neg, NEG_ANATOMY.test(bad) ? "主体" : "质量词", t); return; }
      for (const part of POS_ORDER) {
        if (POS_DICT[part].some((w) => l.includes(w.toLowerCase()))) { push(pos, part, t); return; }
      }
      push(pos, "主体", t);
    });
    STRUCT_KEYS.forEach((k) => {
      const inp = document.querySelector(`#submitForm [data-pos="${k}"]`);
      if (inp) inp.value = pos[k] || "";
    });
    NEG_KEYS.forEach((k) => {
      const inp = document.querySelector(`#submitForm [data-neg="${k}"]`);
      if (inp) inp.value = neg[k] || "";
    });
    assemblePrompt();
    toast("已解析 " + tokens.length + " 个词语并填入正/反面提示词");
  }

  /* ---------- 工具/模型下拉:支持自定义输入 ---------- */
  const CUSTOM_OPT = '<option value="__custom__">＋ 自定义…</option>';
  function fillSelects() {
    const board = $('#submitForm [name="board"]').value;
    $("#catSelect").innerHTML = BOARDS[board].cats.map((c) => `<option>${c}</option>`).join("");
    $("#toolSelect").innerHTML =
      [...TOOLS, { name: "Qwen Chat" }, { name: "通义万相" }]
        .map((t) => `<option>${t.name}</option>`).join("") + CUSTOM_OPT;
    $("#modelSelect").innerHTML =
      MODELS.map((m) => `<option>${m}</option>`).join("") + CUSTOM_OPT;
  }

  function toggleCustom(sel, inp) {
    inp.hidden = sel.value !== "__custom__";
    if (!inp.hidden) inp.focus();
  }

  function resolveCustom(sel, inp, label) {
    if (sel.value !== "__custom__") return sel.value;
    const v = inp.value.trim();
    if (!v) { toast("请输入自定义" + label + "名称"); inp.focus(); return null; }
    return v;
  }

  function onSubmit(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    const tool = resolveCustom($("#toolSelect"), $("#toolCustom"), "工具");
    if (!tool) return;
    const model = resolveCustom($("#modelSelect"), $("#modelCustom"), "模型");
    if (!model) return;
    const sd = assembleSnapshot();
    const structList = [];
    if (sd.uniPos) structList.push({ part: "统一正面", text: sd.uniPos });
    Object.entries(sd.pos).forEach(([k, v]) => structList.push({ part: "正面·" + k, text: v }));
    Object.entries(sd.neg).forEach(([k, v]) => structList.push({ part: "反面·" + k, text: v }));
    if (sd.uniNeg) structList.push({ part: "统一反面", text: sd.uniNeg });
    const item = {
      id: "u" + Date.now(),
      mine: true,
      board: f.get("board"),
      cat: f.get("cat"),
      title: f.get("title").trim(),
      desc: (f.get("desc") || "").trim() || "站长提交的私藏提示词。",
      cover: state.upData || img((f.get("prompt") || "").trim().slice(0, 200) || "ai prompt cover art", "portrait_4_3"),
      tool,
      model,
      ratio: f.get("ratio"),
      tags: (f.get("tags") || "").split(/[,，]/).map((s) => s.trim()).filter(Boolean),
      prompt: f.get("prompt").trim(),
      structure: structList.length ? structList : [{ part: "完整提示词", text: "见「完整提示词」页签,可直接复制使用。" }],
      structData: sd,
      tips: ["由站长提交收录,欢迎反馈出图效果。"],
      featured: false,
      hot: 0,
    };
    state.mine.unshift(item);
    localStorage.setItem(LS_MINE, JSON.stringify(state.mine));
    e.target.reset();
    $("#uniPos").value = ""; $("#uniNeg").value = "";
    $("#toolCustom").value = ""; $("#toolCustom").hidden = true;
    $("#modelCustom").value = ""; $("#modelCustom").hidden = true;
    resetUp();
    fillSelects();
    $("#autoHint").textContent = "提示:填写上方正/反提示词后,此处自动汇总。";
    hide("submitModal");
    state.board = item.board;
    syncBoardTabs();
    renderAll();
    toast("提交成功,已收录进「" + BOARDS[item.board].short + "」板块");
  }

  function exportMine() {
    if (!state.mine.length) return toast("还没有提交过提示词");
    const blob = new Blob([JSON.stringify(state.mine, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "my-prompts.json";
    a.click();
    URL.revokeObjectURL(a.href);
    toast("已导出 JSON,可交给站长收录");
  }

  /* ---------- 反推提示词 ---------- */
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

  function saveVars() { localStorage.setItem(LS_VARS, JSON.stringify(state.vars)); }

  function renderVarRows() {
    const box = $("#varRows");
    if (!state.vars.length) {
      box.innerHTML = '<p class="var-empty">暂无控制变量,点击下方「＋ 新增变量」添加,例:模型 = 固定 Seedream 5.0、场景 = 保持不变。</p>';
      return;
    }
    box.innerHTML = state.vars
      .map(
        (v, i) => `<div class="var-row">
          <input data-vi="${i}" data-vk="k" value="${esc(v.k)}" placeholder="变量名,如:模型" />
          <input data-vi="${i}" data-vk="v" value="${esc(v.v)}" placeholder="取值/约束,如:固定 Seedream 5.0 不变" />
          <button type="button" class="var-del" data-vdel="${i}" title="删除">✕</button>
        </div>`
      )
      .join("");
  }

  function genReverse() {
    const f = new FormData($("#reverseForm"));
    const hint = (f.get("hint") || "").trim();
    const vars = state.vars
      .map((v) => (v.k.trim() || v.v.trim() ? `${v.k.trim()}:${v.v.trim()}` : ""))
      .filter(Boolean);
    const lang = f.get("lang");
    const lines = [];
    lines.push(`你是资深 AI 提示词逆向工程师。请分析我提供的${f.get("target")},反推出可直接复用的完整提示词。`);
    if (hint) lines.push("参考提示词/画面描述:" + hint + "。");
    lines.push(`输出要求:输出${lang}提示词,含正向提示词与反向提示词。`);
    if (vars.length) lines.push("控制变量(反推及后续任何改写都必须遵守,不得改动这些维度):" + vars.join(";") + "。");
    lines.push("请按 ①完整正向提示词 ②反向提示词 ③模型与参数建议(画幅/时长) 三段输出。");
    $("#reverseOut").value = lines.join("\n");
    toast("反推提示词已生成");
  }

  /* ---------- 弹窗 / Toast 工具 ---------- */
  function show(id) { $("#" + id).hidden = false; document.body.style.overflow = "hidden"; }
  function hide(id) { $("#" + id).hidden = true; document.body.style.overflow = ""; }
  let toastTimer;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
  }

  function syncBoardTabs() {
    document.querySelectorAll(".board-tab").forEach((b) => b.classList.toggle("active", b.dataset.board === state.board));
  }

  /* ---------- 事件绑定 ---------- */
  document.querySelectorAll(".board-tab").forEach((b) =>
    b.addEventListener("click", () => {
      state.board = b.dataset.board;
      state.cat = "全部";
      syncBoardTabs();
      renderPills(); renderGrid(); renderMeta();
      $("#boards").scrollIntoView({ behavior: "smooth", block: "start" });
    })
  );

  $("#pills").addEventListener("click", (e) => {
    const pill = e.target.closest(".pill");
    if (!pill) return;
    state.cat = pill.dataset.cat;
    renderPills(); renderGrid();
  });

  $("#grid").addEventListener("click", (e) => {
    const fav = e.target.closest("[data-fav]");
    if (fav) return toggleFav(fav.dataset.fav);
    const open = e.target.closest("[data-id]");
    if (open) openDetail(open.dataset.id);
  });

  $("#pickList").addEventListener("click", (e) => {
    const pick = e.target.closest("[data-id]");
    if (pick) openDetail(pick.dataset.id);
  });

  $("#searchInput").addEventListener("input", (e) => {
    state.q = e.target.value.trim();
    renderGrid();
  });

  document.querySelectorAll(".d-tab").forEach((b) => b.addEventListener("click", () => switchDTab(b.dataset.dtab)));
  $("#expandBtn").addEventListener("click", () => {
    const w = $("#promptWrap");
    w.classList.toggle("collapsed");
    $("#expandBtn").textContent = w.classList.contains("collapsed") ? "展开全部 ⌄" : "收起 ⌃";
  });
  $("#copyBtn").addEventListener("click", copyPrompt);
  $("#dFavBtn").addEventListener("click", () => state.current && toggleFav(state.current.id));

  /* 提交弹窗:结构板块位于完整提示词内部,输入即汇总 */
  $("#submitModal").addEventListener("input", (e) => {
    if (e.target.closest("#sPaneStruct")) assemblePrompt();
  });
  $("#submitOpenBtn").addEventListener("click", () => { fillSelects(); resetUp(); show("submitModal"); });
  $('#submitForm [name="board"]').addEventListener("change", fillSelects);
  $("#toolSelect").addEventListener("change", () => toggleCustom($("#toolSelect"), $("#toolCustom")));
  $("#modelSelect").addEventListener("change", () => toggleCustom($("#modelSelect"), $("#modelCustom")));
  $("#submitForm").addEventListener("submit", onSubmit);
  $("#parseBtn").addEventListener("click", parseRaw);
  $("#exportBtn").addEventListener("click", exportMine);

  /* 封面上传(提交弹窗) */
  function resetUp() {
    state.upData = null;
    $("#upFile").value = "";
    $("#upPreview").hidden = true;
    $("#upHint").hidden = false;
    $("#upClearBtn").hidden = true;
  }
  $("#upDrop").addEventListener("click", (e) => {
    if (!e.target.closest("#upClearBtn")) $("#upFile").click();
  });
  $("#upFile").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    compressImage(file, (dataUrl) => {
      state.upData = dataUrl;
      $("#upPreview").src = dataUrl;
      $("#upPreview").hidden = false;
      $("#upHint").hidden = true;
      $("#upClearBtn").hidden = false;
    });
  });
  $("#upClearBtn").addEventListener("click", (e) => { e.stopPropagation(); resetUp(); });

  /* 反推图区:上传参考图 / 按提示词生成示意图 */
  $("#rvDrop").addEventListener("click", () => $("#rvFile").click());
  $("#rvFile").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    compressImage(file, (dataUrl) => {
      $("#rvPreview").src = dataUrl;
      $("#rvPreview").hidden = false;
      $("#rvDrop .up-hint").hidden = true;
    });
  });
  $("#rvGenImgBtn").addEventListener("click", () => {
    const hint = $("#rvHint").value.trim();
    if (!hint) return toast("请先填写提示词");
    $("#rvPreview").src = img(hint.slice(0, 200), "portrait_4_3");
    $("#rvPreview").hidden = false;
    $("#rvDrop .up-hint").hidden = true;
    toast("示意图已生成");
  });

  /* 反推提示词 */
  $("#reverseOpenBtn").addEventListener("click", () => { renderVarRows(); show("reverseModal"); });
  $("#addVarBtn").addEventListener("click", () => {
    state.vars.push({ k: "", v: "" });
    saveVars(); renderVarRows();
  });
  $("#varRows").addEventListener("input", (e) => {
    const inp = e.target.closest("input[data-vi]");
    if (!inp) return;
    state.vars[+inp.dataset.vi][inp.dataset.vk] = inp.value;
    saveVars();
  });
  $("#varRows").addEventListener("click", (e) => {
    const del = e.target.closest("[data-vdel]");
    if (!del) return;
    state.vars.splice(+del.dataset.vdel, 1);
    saveVars(); renderVarRows();
  });
  $("#genReverseBtn").addEventListener("click", genReverse);
  $("#copyReverseBtn").addEventListener("click", async () => {
    const t = $("#reverseOut").value;
    if (!t) return toast("请先生成反推提示词");
    try {
      await navigator.clipboard.writeText(t);
    } catch {
      const ta = $("#reverseOut");
      ta.select();
      document.execCommand("copy");
    }
    toast("反推提示词已复制");
  });

  document.querySelectorAll("[data-close]").forEach((b) =>
    b.addEventListener("click", () => hide(b.dataset.close))
  );
  document.querySelectorAll(".modal").forEach((m) =>
    m.addEventListener("click", (e) => { if (e.target === m) hide(m.id); })
  );
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") document.querySelectorAll(".modal:not([hidden])").forEach((m) => hide(m.id));
  });

  buildStructGrids();
  renderAll();
})();
