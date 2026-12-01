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
    negSel: new Set(),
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

    const tc = countBy("tool");
    [...TOOLS]
      .sort((a, b) => (tc[b.name] || 0) - (tc[a.name] || 0))
      .forEach((t, i) => { t._rank = i + 1; t._count = tc[t.name] || 0; });
    $("#toolList").innerHTML = TOOLS.map(
      (t) => `<li><span class="rank">${t._rank}</span>
        <span class="t-main"><span class="t-name">${t.name}</span><span class="t-type">${t.type}</span>
        <span class="t-note">${t.note}</span></span>
        <span class="t-count">${t._count} 条</span></li>`
    ).join("");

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
  async function copyText(text, msg) {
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
    toast(msg || "已复制到剪贴板");
  }

  /* ============================================================
   * 提交弹窗 · 提示词结构(生图 / 生视频 双套)
   * ============================================================ */
  const NEG_GROUPS_IMG = {
    "主体失真": ["包装拉伸", "瓶盖错位", "Logo重绘"],
    "肢体与物体接触错误": ["多指", "手瓶融合"],
    "构图与画质问题": ["透视错误", "主体遮挡", "过曝", "背景杂乱"],
    "文字与标识错误": ["标签乱码", "额外文字", "水印"],
  };
  const NEG_GROUPS_VID = {
    "主体连续性错误": ["人物变脸", "包装变形", "道具数量跳变"],
    "动作与物理错误": ["多指", "手瓶融合", "穿模", "动作跳帧"],
    "镜头与画面稳定性问题": ["镜头抖动", "突然切镜", "曝光闪烁", "背景漂移"],
    "文字与声音问题": ["额外字幕", "水印"],
  };

  const activeSet = () => $('#submitForm [name="board"]').value;

  function v(id) { const el = $("#" + id); return el ? el.value.trim() : ""; }

  function collectFields() {
    if (activeSet() === "graphic") {
      const ratio = [v("imgRatio"), v("imgPx")].filter(Boolean).join(" ");
      const refs = [...document.querySelectorAll("#refRows input")].map((i) => i.value.trim()).filter(Boolean);
      const textMode = v("imgTextMode");
      const text = textMode === "添加指定文案" ? textMode + ":" + v("imgTextCopy") : textMode;
      return [
        ["画幅与尺寸", ratio],
        ["画面风格", v("imgStyle")],
        ["场景与背景", v("imgScene")],
        ["主体与细节", v("imgSubject")],
        ["参考图要求", refs.map((r, i) => `图${i + 1}${/^[图文]\d/.test(r) ? "" : ":" + r}`).join(";") || (refs.length ? refs.join(";") : "")],
        ["构图与机位", v("imgCompose")],
        ["光线与配色", v("imgLight")],
        ["文字与留白", text],
        ["留白", v("imgMargin")],
      ];
    }
    const segs = [...document.querySelectorAll("#segRows .seg-row")].map((row) => {
      const [a, b, c] = row.querySelectorAll("input");
      const av = a.value.trim(), bv = b.value.trim(), cv = c.value.trim();
      if (!cv) return "";
      return (av || bv ? `${av}-${bv}秒` : "") + (av || bv ? ":" : "") + cv;
    }).filter(Boolean);
    const sound = [["旁白", v("vidVo")], ["环境声", v("vidAmb")], ["字幕", v("vidSub")]]
      .filter((x) => x[1]).map((x) => x.join(":")).join(",");
    return [
      ["时长与画幅", v("vidDur")],
      ["首帧参考", v("vidFirst")],
      ["尾帧参考", v("vidLast")],
      ["需沿用内容", v("vidKeep")],
      ["场景与主体", v("vidScene")],
      ["分段动作", segs.join(";")],
      ["运镜与收尾", v("vidCam")],
      ["连贯性要求", v("vidConsist")],
      ["声音与字幕", sound],
    ];
  }

  function negList() {
    const groups = activeSet() === "graphic" ? NEG_GROUPS_IMG : NEG_GROUPS_VID;
    const allTags = Object.values(groups).flat();
    const custom = v("negCustom").split(/[、,，]/).map((s) => s.trim()).filter(Boolean);
    const sel = [...state.negSel].filter((t) => allTags.includes(t));
    return [...sel, ...custom];
  }

  function suggestNeg(posText) {
    const groups = activeSet() === "graphic" ? NEG_GROUPS_IMG : NEG_GROUPS_VID;
    const allTags = Object.values(groups).flat();
    const add = (...ts) => ts.forEach((t) => { if (allTags.includes(t)) state.negSel.add(t); });
    if (/手持|拿起|抬手|握|持|拿/.test(posText)) add("多指", "手瓶融合");
    if (/包装|标签|logo|瓶/i.test(posText)) {
      if (activeSet() === "graphic") add("标签乱码", "Logo重绘");
      else add("包装变形");
    }
    if (/保留包装原字/.test(posText)) add("额外文字", "标签乱码");
    if (/悬浮|漂浮/.test(posText)) {
      [...state.negSel].forEach((t) => { if (/漂浮|悬浮/.test(t)) state.negSel.delete(t); });
    }
  }

  function renderNegChips() {
    const groups = activeSet() === "graphic" ? NEG_GROUPS_IMG : NEG_GROUPS_VID;
    $("#negChips").innerHTML = Object.entries(groups)
      .map(
        ([g, tags]) => `<div class="neg-group"><span class="neg-group-title">${g}</span>
          ${tags.map((t) => `<button type="button" class="chip chip-neg${state.negSel.has(t) ? " on" : ""}" data-neg="${t}">${t}</button>`).join("")}
        </div>`
      )
      .join("");
  }

  function assemble() {
    const fields = collectFields().filter(([, val]) => val);
    const pos = fields.map(([k, val]) => `${k}:${val}`).join(",");
    const neg = negList();
    const parts = [];
    if (pos) parts.push(pos);
    if (neg.length) parts.push("反面提示词:" + neg.join("、"));
    if (pos || neg.length) {
      $("#autoPrompt").value = parts.join("\n");
      $("#autoHint").textContent = "已根据提示词结构自动汇总正文,可继续手动编辑。";
    }
  }

  function refreshStructure() {
    const isImg = activeSet() === "graphic";
    $("#stImg").hidden = !isImg;
    $("#stVid").hidden = isImg;
    suggestNeg(collectFields().map(([, val]) => val).join(" "));
    renderNegChips();
    assemble();
  }

  /* ---------- 动态行:参考图 / 分段动作 / 多镜头 ---------- */
  function addRefRow(val = "") {
    const n = document.querySelectorAll("#refRows input").length + 1;
    const div = document.createElement("div");
    div.className = "dyn-row";
    div.innerHTML = `<span class="dyn-no">图${n}</span><input placeholder="例:参考场景 / 参考产品包装(需准确保留瓶型、标签、Logo 和比例)" value="${val}" /><button type="button" class="var-del" title="删除">✕</button>`;
    $("#refRows").appendChild(div);
  }
  function addSegRow() {
    const div = document.createElement("div");
    div.className = "dyn-row seg-row";
    div.innerHTML = `<input class="seg-a" placeholder="起始秒" /><input class="seg-b" placeholder="结束秒" /><input class="seg-c" placeholder="动作,例:人物抬手拿起产品" /><button type="button" class="var-del" title="删除">✕</button>`;
    $("#segRows").appendChild(div);
  }
  function addShotRow(d = {}) {
    const n = document.querySelectorAll("#shotRows .shot-row").length + 1;
    const div = document.createElement("div");
    div.className = "dyn-row shot-row";
    div.innerHTML = `<span class="dyn-no">镜头${n}</span>
      <input class="sh-dur" placeholder="时长" value="${d.dur || ""}" />
      <input class="sh-img" placeholder="生图提示词" value="${d.img || ""}" />
      <input class="sh-vid" placeholder="生视频提示词" value="${d.vid || ""}" />
      <input class="sh-neg" placeholder="负面提示词" value="${d.neg || ""}" />
      <button type="button" class="btn btn-line sh-copy" title="复制本镜">⧉</button>
      <button type="button" class="var-del" title="删除">✕</button>`;
    $("#shotRows").appendChild(div);
    updateShotCounts();
  }
  function updateShotCounts() {
    const limit = +$("#shotLimit").value || 300;
    document.querySelectorAll("#shotRows .shot-row").forEach((row) => {
      row.querySelectorAll("input").forEach((inp) => {
        const over = inp.value.length > limit;
        inp.classList.toggle("over", over);
        inp.title = `${inp.value.length}/${limit} 字`;
      });
    });
  }

  /* ---------- 解析填入(离线词典 → 生图新字段) ---------- */
  const NEG_WORDS = [
    "模糊", "低质量", "低清", "噪点", "水印", "文字错误", "变形", "畸形", "崩坏",
    "多指", "缺指", "断指", "多余手指", "过曝", "死黑", "拉伸", "劣质", "重影", "鬼影",
    "lowres", "low quality", "worst quality", "bad anatomy", "bad hands",
    "missing fingers", "extra fingers", "jpeg artifacts", "watermark", "blurry", "deformed",
  ];
  const POS_DICT = {
    画面风格: ["商业摄影", "棚拍", "插画", "写实", "油画", "水彩", "扁平", "国潮", "水墨", "极简", "复古", "未来主义", "赛博朋克", "日系", "胶片", "二次元", "动漫", "卡通", "皮克斯", "美漫", "高级感", "氛围感", "电影感", "masterpiece", "best quality", "8k", "4k", "超高清", "高清", "专业", "获奖"],
    场景与背景: ["药店", "街道", "都市", "城市", "雨夜", "夜晚", "黄昏", "日出", "森林", "海边", "山谷", "公路", "演播室", "办公室", "厨房", "咖啡厅", "商场", "舞台", "古镇", "庭院", "货架", "背景"],
    构图与机位: ["仰拍", "俯拍", "特写", "近景", "中景", "远景", "全景", "对称", "留白", "竖版", "横版", "网格", "居中", "三分法", "机位", "镜头", "景深", "视角", "微距", "环绕", "鸟瞰", "侧拍"],
    光线与配色: ["逆光", "轮廓光", "柔光", "硬光", "侧光", "顶光", "霓虹", "光斑", "高光", "剪影", "色温", "暖光", "冷光", "丁达尔", "自然光", "烛光", "眩光", "光晕", "配色", "色调"],
    主体与细节: ["少女", "人物", "模特", "产品", "瓶", "杯", "手表", "香水", "机器人", "猫", "狗", "建筑", "花", "食物", "咖啡", "手持", "拿", "站", "坐", "姿态", "材质", "纹理", "细节"],
  };
  const NEG_TAG_ALL = [...Object.values(NEG_GROUPS_IMG).flat(), ...Object.values(NEG_GROUPS_VID).flat()];

  function parseRaw() {
    const raw = v("rawPrompt");
    if (!raw) return toast("请先在「提示词」框输入内容");
    const tokens = raw.split(/[,，、;；\n]+/).map((s) => s.trim()).filter(Boolean);
    const buckets = {};
    let negCount = 0;
    tokens.forEach((t) => {
      const l = t.toLowerCase();
      const bad = NEG_WORDS.find((w) => l.includes(w.toLowerCase()));
      if (bad) {
        const tag = NEG_TAG_ALL.find((tg) => t.includes(tg) || bad.includes(tg));
        if (tag) state.negSel.add(tag);
        else $("#negCustom").value = [v("negCustom"), t].filter(Boolean).join("、");
        negCount++;
        return;
      }
      for (const [field, kws] of Object.entries(POS_DICT)) {
        if (kws.some((w) => l.includes(w.toLowerCase()))) {
          buckets[field] = buckets[field] ? buckets[field] + "," + t : t;
          return;
        }
      }
      buckets["主体与细节"] = buckets["主体与细节"] ? buckets["主体与细节"] + "," + t : t;
    });
    const map = { 画面风格: "imgStyle", 场景与背景: "imgScene", 主体与细节: "imgSubject", 构图与机位: "imgCompose", 光线与配色: "imgLight" };
    Object.entries(map).forEach(([k, id]) => { if (buckets[k]) $("#" + id).value = buckets[k]; });
    refreshStructure();
    toast("已解析 " + tokens.length + " 个词语(含 " + negCount + " 个负面词)");
  }

  /* ---------- 下拉选项 ---------- */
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
    const val = inp.value.trim();
    if (!val) { toast("请输入自定义" + label + "名称"); inp.focus(); return null; }
    return val;
  }

  /* ---------- 提交 ---------- */
  function onSubmit(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    const tool = resolveCustom($("#toolSelect"), $("#toolCustom"), "工具");
    if (!tool) return;
    const model = resolveCustom($("#modelSelect"), $("#modelCustom"), "模型");
    if (!model) return;
    const fields = collectFields();
    const structList = fields.filter(([, val]) => val).map(([k, val]) => ({ part: k, text: val }));
    const neg = negList();
    if (neg.length) structList.push({ part: "负面提示词", text: neg.join("、") });
    const shots = [...document.querySelectorAll("#shotRows .shot-row")].map((row, i) => ({
      no: i + 1,
      dur: row.querySelector(".sh-dur").value.trim(),
      img: row.querySelector(".sh-img").value.trim(),
      vid: row.querySelector(".sh-vid").value.trim(),
      neg: row.querySelector(".sh-neg").value.trim(),
    })).filter((s) => s.dur || s.img || s.vid || s.neg);
    const ratioField = activeSet() === "graphic"
      ? [v("imgRatio"), v("imgPx")].filter(Boolean).join(" ")
      : v("vidDur");
    const item = {
      id: "u" + Date.now(),
      mine: true,
      board: f.get("board"),
      cat: f.get("cat"),
      title: f.get("title").trim(),
      desc: "站长提交的私藏提示词。",
      cover: state.upData || img((f.get("prompt") || "").trim().slice(0, 200) || "ai prompt cover art", "portrait_4_3"),
      tool,
      model,
      ratio: ratioField || "—",
      tags: (f.get("tags") || "").split(/[,，]/).map((s) => s.trim()).filter(Boolean),
      prompt: f.get("prompt").trim(),
      structure: structList.length ? structList : [{ part: "完整提示词", text: "见「完整提示词」页签,可直接复制使用。" }],
      shots,
      tips: ["由站长提交收录,欢迎反馈出图效果。"],
      featured: false,
      hot: 0,
    };
    state.mine.unshift(item);
    localStorage.setItem(LS_MINE, JSON.stringify(state.mine));
    e.target.reset();
    $("#refRows").innerHTML = ""; $("#segRows").innerHTML = ""; $("#shotRows").innerHTML = "";
    $("#negCustom").value = ""; $("#rawPrompt").value = "";
    state.negSel = new Set();
    resetUp();
    fillSelects();
    refreshStructure();
    $("#autoHint").textContent = "提示:填写上方结构字段后,此处自动汇总。";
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
        (x, i) => `<div class="var-row">
          <input data-vi="${i}" data-vk="k" value="${esc(x.k)}" placeholder="变量名,如:模型" />
          <input data-vi="${i}" data-vk="v" value="${esc(x.v)}" placeholder="取值/约束,如:固定 Seedream 5.0 不变" />
          <button type="button" class="var-del" data-vdel="${i}" title="删除">✕</button>
        </div>`
      )
      .join("");
  }

  function genReverse() {
    const f = new FormData($("#reverseForm"));
    const hint = (f.get("hint") || "").trim();
    const vars = state.vars
      .map((x) => (x.k.trim() || x.v.trim() ? `${x.k.trim()}:${x.v.trim()}` : ""))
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
  $("#copyBtn").addEventListener("click", () => state.current && copyText(state.current.prompt, "提示词已复制,去生成同款吧"));
  $("#dFavBtn").addEventListener("click", () => state.current && toggleFav(state.current.id));

  /* 提交弹窗 · 结构区 */
  $("#submitModal").addEventListener("input", (e) => {
    if (e.target.closest("#sPaneStruct")) {
      suggestNeg(collectFields().map(([, val]) => val).join(" "));
      assemble();
      if (e.target.closest(".shot-row")) updateShotCounts();
    }
  });
  $("#submitModal").addEventListener("change", (e) => {
    if (e.target.closest("#sPaneStruct")) {
      suggestNeg(collectFields().map(([, val]) => val).join(" "));
      renderNegChips();
      assemble();
    }
  });
  $('#submitForm [name="board"]').addEventListener("change", () => { fillSelects(); state.negSel = new Set(); refreshStructure(); });
  $("#imgTextMode").addEventListener("change", () => {
    $("#imgTextCopyWrap").hidden = $("#imgTextMode").value !== "添加指定文案";
  });
  $("#negChips").addEventListener("click", (e) => {
    const chip = e.target.closest("[data-neg]");
    if (!chip) return;
    const t = chip.dataset.neg;
    state.negSel.has(t) ? state.negSel.delete(t) : state.negSel.add(t);
    renderNegChips();
    assemble();
  });
  $("#addRefBtn").addEventListener("click", () => { addRefRow(); assemble(); });
  $("#addSegBtn").addEventListener("click", () => { addSegRow(); assemble(); });
  $("#addShotBtn").addEventListener("click", () => addShotRow());
  $("#shotLimit").addEventListener("change", updateShotCounts);
  $("#refRows, #segRows, #shotRows").addEventListener("click", (e) => {
    const del = e.target.closest(".var-del");
    if (!del) return;
    del.closest(".dyn-row").remove();
    if (e.target.closest("#refRows")) {
      [...document.querySelectorAll("#refRows .dyn-no")].forEach((s, i) => (s.textContent = "图" + (i + 1)));
    }
    assemble();
  });
  $("#shotRows").addEventListener("click", (e) => {
    const cp = e.target.closest(".sh-copy");
    if (!cp) return;
    const row = cp.closest(".shot-row");
    const no = row.querySelector(".dyn-no").textContent;
    const [dur, im, vd, ng] = ["sh-dur", "sh-img", "sh-vid", "sh-neg"].map((c) => row.querySelector("." + c).value.trim());
    copyText(`${no}｜时长:${dur}｜生图:${im}｜生视频:${vd}｜负面:${ng}`, "本镜头内容已复制");
  });

  $("#submitOpenBtn").addEventListener("click", () => { fillSelects(); resetUp(); refreshStructure(); show("submitModal"); });
  $("#submitForm").addEventListener("submit", onSubmit);
  $("#parseBtn").addEventListener("click", parseRaw);
  $("#exportBtn").addEventListener("click", exportMine);
  $("#toolSelect").addEventListener("change", () => toggleCustom($("#toolSelect"), $("#toolCustom")));
  $("#modelSelect").addEventListener("change", () => toggleCustom($("#modelSelect"), $("#modelCustom")));

  /* 封面上传 */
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

  /* 反推图区 */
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
  $("#copyReverseBtn").addEventListener("click", () => {
    const t = $("#reverseOut").value;
    if (!t) return toast("请先生成反推提示词");
    copyText(t, "反推提示词已复制");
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

  renderAll();
})();
