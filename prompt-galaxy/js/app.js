/* 提示词汇总 · 交互逻辑 */
(function () {
  const $ = (s) => document.querySelector(s);
  const LS_FAV = "pg_favs";
  const LS_MINE = "pg_mine";
  const LS_ARK = "pg_ark";
  const LS_QC = "pg_qc";
  const LS_OVR = "pg_ovr";
  const LS_RV = "pg_rv";
  const LS_MOVES = "pg_moves";
  const CHAR_LIMIT = 400;

  const state = {
    board: "graphic",
    cat: "全部",
    q: "",
    favs: new Set(JSON.parse(localStorage.getItem(LS_FAV) || "[]")),
    mine: (() => { try { const a = JSON.parse(localStorage.getItem(LS_MINE) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } })(),
    rv: (() => { try { const a = JSON.parse(localStorage.getItem(LS_RV) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } })(),
    rvFilter: "全部",
    upData: null,
    negSel: new Set(),
    current: null,
    editId: null,
    qcRunning: false,
  };

  /* localStorage 写入防护:配额满/隐私模式时不抛异常,保证 UI 先更新 */
  function safeSet(key, val) {
    try {
      localStorage.setItem(key, val);
      return true;
    } catch (e) {
      toast("浏览器存储空间不足,本次改动仅在当前页面生效");
      return false;
    }
  }

  /* 封面质检重生成记录与种子封面覆盖 */
  const qcRec = JSON.parse(localStorage.getItem(LS_QC) || "{}");
  const qcOvr = JSON.parse(localStorage.getItem(LS_OVR) || "{}");
  SEED_PROMPTS.forEach((p) => { if (qcOvr[p.id]) p.cover = qcOvr[p.id]; });

  const all = () => {
    const ids = new Set(state.mine.map((p) => p.id));
    return [...state.mine, ...SEED_PROMPTS.filter((p) => !ids.has(p.id))];
  };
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

  /* ---------- 封面自动重试 ---------- */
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

  /* ---------- 图片压缩 ---------- */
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
    $("#statCats").textContent = Object.values(BOARDS).reduce((n, b) => n + b.cats.length, 0);
    $("#countGraphic").textContent = "(" + all().filter((p) => p.board === "graphic").length + ")";
    $("#countVideo").textContent = "(" + all().filter((p) => p.board === "video").length + ")";
    $("#countText").textContent = "(" + all().filter((p) => p.board === "text").length + ")";
    $("#boardDesc").textContent = BOARDS[state.board].desc;

    const picks = [...all()].sort((a, b) => (b.hot || 0) - (a.hot || 0)).slice(0, 6);
    $("#pickList").innerHTML = picks
      .map(
        (p) => `<button class="pick" data-id="${p.id}">
          ${p.board === "text"
            ? `<span class="pick-text">✦</span>`
            : `<img src="${p.cover}" alt="${p.title}" loading="lazy" data-fb="${encodeURIComponent(p.prompt)}" onerror="PG_coverFallback(this)" onload="PG_imgRetry(this)" />`}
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

  /* AI 增色工具卡(文本板块顶部) */
  const BOOST_INSTR = {
    "生图": "你是资深 AI 绘画提示词增色大师。请把下面这段粗糙的生图提示词改写增强:补足风格调性、构图视角、场景细节、材质光影、色彩与质量词,保留原意不添加不存在的产品/主体,语言凝练专业,总字数 300 字以内。只输出最终提示词正文,不要任何解释。\n原提示词:",
    "生视频": "你是资深 AI 视频提示词增色大师。请把下面这段粗糙的生视频提示词改写增强:补足时长画幅、主体动作、运镜方式、光影氛围与连贯性约束,保留原意,总字数 300 字以内。只输出最终提示词正文,不要任何解释。\n原提示词:",
  };

  function boostCard() {
    return `<div class="card boost-card">
      <div class="boost-head">
        <h3>✨ 提示词增色</h3>
        <p>粘贴一段粗糙提示词,AI 自动补足风格、构图、光影、细节与质量词,变成可直接出片的高级提示词。</p>
      </div>
      <textarea id="boostInput" rows="3" placeholder="例:一个杯子放在桌上,好看一点"></textarea>
      <div class="boost-row">
        <select id="boostMode"><option>生图</option><option>生视频</option></select>
        <button type="button" class="btn btn-gold" id="boostBtn">⚡ AI 增色</button>
        <button type="button" class="btn btn-line" id="boostCopyBtn">⧉ 复制结果</button>
      </div>
      <p class="auto-hint" id="boostStatus"></p>
      <pre id="boostOut" hidden></pre>
    </div>`;
  }

  async function runBoost() {
    let cfg = {};
    try { cfg = JSON.parse(localStorage.getItem(LS_ARK) || "{}"); } catch (e) { /* ignore */ }
    const raw = v("boostInput");
    const status = $("#boostStatus");
    if (!cfg.key || !cfg.model) {
      status.textContent = "请先在「提交提示词 → ⚙ 设置」中配置 API Key 与模型 ID";
      return toast("请先配置接口密钥(提交弹窗 ⚙ 设置)");
    }
    if (!raw) { status.textContent = "请粘贴待增色提示词"; return; }
    status.textContent = "增色中…";
    $("#boostBtn").disabled = true;
    try {
      const out = await arkChat([{ role: "user", content: BOOST_INSTR[$("#boostMode").value] + raw }], cfg.model);
      $("#boostOut").textContent = out.trim();
      $("#boostOut").hidden = false;
      status.textContent = "增色完成,可复制使用";
    } catch (e) {
      status.textContent = "增色失败:" + (e.message || "网络异常");
    } finally {
      $("#boostBtn").disabled = false;
    }
  }

  function renderGrid() {
    const list = filtered();
    $("#emptyTip").hidden = list.length > 0;
    $("#grid").innerHTML = (state.board === "text" ? boostCard() : "")
      + list
      .map((p, i) => {
        const fav = state.favs.has(p.id);
        const mineCard = p.mine || p.edited;
        const foot = `<div class="card-foot">
              <button class="btn btn-line" data-id="${p.id}">查看提示词</button>
              ${mineCard ? `<button class="btn del-btn" data-del="${p.id}" aria-label="删除这条提示词">🗑 删除</button>` : ""}
              <button class="fav-btn${fav ? " on" : ""}" data-fav="${p.id}" title="收藏" aria-label="收藏">${fav ? "★" : "☆"}</button>
            </div>`;
        if (p.board === "text") {
          return `<article class="card card-text" style="animation-delay:${Math.min(i, 8) * 55}ms">
          <button class="edit-btn" data-edit="${p.id}" title="修改这条提示词">✎ 修改</button>
          <div class="card-text-body" data-id="${p.id}">
            <span class="card-cat">${p.cat}${mineCard ? ` · ${p.mine ? "我提交的" : "已修改"}` : ""}</span>
            <h3 class="card-title">${p.title}</h3>
            <p class="card-excerpt">${p.prompt.slice(0, 150)}${p.prompt.length > 150 ? "…" : ""}</p>
            <div class="card-tags">${p.tags.slice(0, 3).map((t) => `<span>#${t}</span>`).join("")}</div>
          </div>
          <div class="card-body card-text-foot">${foot}</div>
        </article>`;
        }
        return `<article class="card" style="animation-delay:${Math.min(i, 8) * 55}ms">
          <button class="edit-btn" data-edit="${p.id}" title="修改这条提示词">✎ 修改</button>
          <button class="card-cover" data-id="${p.id}" aria-label="查看 ${p.title}">
            <img src="${p.cover}" alt="${p.title}" loading="lazy" data-fb="${encodeURIComponent(p.prompt)}" onerror="PG_coverFallback(this)" onload="PG_imgRetry(this)" />
            <span class="badge-model-top">${p.model}</span>
            ${mineCard ? `<span class="badge-mine">${p.mine ? "我提交的" : "已修改"}</span>` : ""}
            <span class="badge-tool">${p.tool}</span>
          </button>
          <div class="card-body">
            <span class="card-cat">${p.cat}</span>
            <h3 class="card-title">${p.title}</h3>
            <p class="card-desc">${p.desc}</p>
            ${foot}
          </div>
        </article>`;
      })
      .join("");
  }

  const renderAll = () => { renderMeta(); renderPills(); renderGrid(); };

  /* ---------- 通用确认弹窗 ---------- */
  let confirmCb = null;
  function askConfirm(sub, cb) {
    $("#confirmSub").textContent = sub;
    confirmCb = cb;
    show("confirmModal");
    $("#confirmYesBtn").focus();
  }

  /* ---------- 删除提交的提示词(删种子副本即还原原版) ---------- */
  function askDelete(id) {
    const p = state.mine.find((x) => x.id === id);
    if (!p) return;
    askConfirm(
      p.mine ? "删除后将从本浏览器收录中移除,不可恢复。" : "删除后,这条提示词将恢复为原版内容。",
      () => removeItem(id)
    );
  }

  function removeItem(id) {
    const idx = state.mine.findIndex((p) => p.id === id);
    if (idx < 0) return;
    const item = state.mine[idx];
    state.mine.splice(idx, 1);
    safeSet(LS_MINE, JSON.stringify(state.mine));
    state.favs.delete(id);
    safeSet(LS_FAV, JSON.stringify([...state.favs]));
    if (qcRec[id] !== undefined) { delete qcRec[id]; safeSet(LS_QC, JSON.stringify(qcRec)); }
    if (!item.mine) {
      if (qcOvr[id] !== undefined) {
        delete qcOvr[id];
        safeSet(LS_OVR, JSON.stringify(qcOvr));
      }
      const seed = SEED_PROMPTS.find((x) => x.id === id);
      if (seed) seed.cover = img((seed.prompt || "").slice(0, 200), "portrait_4_3");
    }
    if (state.current && state.current.id === id) state.current = null;
    renderAll();
    toast(item.mine ? "已删除该提示词" : "已删除副本,原版提示词已恢复");
  }

  /* ---------- 详情弹窗 ---------- */
  function openDetail(id) {
    const p = all().find((x) => x.id === id);
    if (!p) return;
    state.current = p;
    $(".detail-box").classList.toggle("no-img", p.board === "text");
    $("#dCover").dataset.fb = encodeURIComponent(p.prompt);
    delete $("#dCover").dataset.fbDone;
    delete $("#dCover").dataset.retries;
    if (p.board !== "text") $("#dCover").src = p.cover;
    $("#dTool").textContent = "工具 " + p.tool;
    $("#dRatio").textContent = "画幅 " + p.ratio;
    $("#dModel").textContent = "模型 " + p.model;
    $("#dCat").textContent = BOARDS[p.board].name + " / " + p.cat;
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
    $("#movePicker").hidden = true;
    show("detailModal");
  }

  /* ---------- 移动到指定板块/分类(手动优先,自动规则跳过) ---------- */
  function fillMoveSelects(p) {
    $("#moveBoard").innerHTML = Object.keys(BOARDS)
      .map((k) => `<option value="${k}"${k === p.board ? " selected" : ""}>${BOARDS[k].name}</option>`)
      .join("");
    $("#moveCat").innerHTML = BOARDS[p.board].cats
      .map((c) => `<option${c === p.cat ? " selected" : ""}>${c}</option>`)
      .join("");
  }

  function getMoves() {
    try { const a = JSON.parse(localStorage.getItem(LS_MOVES) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }

  function renderMoves() {
    const moves = getMoves();
    $("#movesCount").textContent = moves.length + " 条";
    $("#movesList").innerHTML = moves.length
      ? moves.map((m) => `<p class="move-line"><b>${m.title}</b><span>${m.from} → ${m.to}</span></p>`).join("")
      : '<p class="var-empty">暂无移动记录。</p>';
  }

  function applyMove(p, nb, nc) {
    const from = BOARDS[p.board].name + " / " + p.cat;
    const to = BOARDS[nb].name + " / " + nc;
    if (p.board === nb && p.cat === nc) { toast("已在该位置"); return; }
    const idx = state.mine.findIndex((x) => x.id === p.id);
    let rec;
    if (idx >= 0) rec = state.mine[idx];
    else {
      const seed = SEED_PROMPTS.find((x) => x.id === p.id);
      if (!seed) return;
      rec = Object.assign({}, seed, { edited: true });
      state.mine.unshift(rec);
    }
    rec.movedFrom = rec.movedFrom || from;
    rec.board = nb;
    rec.cat = nc;
    rec.manual = true;
    if (nb === "text") delete rec.cover;
    else if (!rec.cover || !rec.cover.startsWith(IMG_BASE)) rec.cover = img((rec.prompt || "").slice(0, 200), "portrait_4_3");
    safeSet(LS_MINE, JSON.stringify(state.mine));
    const moves = getMoves();
    const mi = moves.findIndex((m) => m.id === p.id);
    const entry = { id: p.id, title: p.title, from: rec.movedFrom, to, at: Date.now() };
    mi >= 0 ? (moves[mi] = entry) : moves.push(entry);
    safeSet(LS_MOVES, JSON.stringify(moves));
    state.current = rec;
    renderAll();
    openDetail(p.id);
    toast("已移动到「" + to + "」,清单已记录");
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
    safeSet(LS_FAV, JSON.stringify([...state.favs]));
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
   * 提交弹窗 · 提示词结构(生图 / 生视频 双套;文本板块隐藏)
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
  const v = (id) => { const el = $("#" + id); return el ? el.value.trim() : ""; };

  function collectFields() {
    if (activeSet() === "text") return [];
    if (activeSet() === "graphic") {
      const ratio = [v("imgRatio"), v("imgPx")].filter(Boolean).join(" ");
      const textMode = v("imgTextMode");
      const text = textMode === "添加指定文案" ? textMode + ":" + v("imgTextCopy") : textMode;
      return [
        ["画幅与尺寸", ratio],
        ["画面风格", v("imgStyle")],
        ["场景与背景", v("imgScene")],
        ["主体与细节", v("imgSubject")],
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
      ["时长", v("vidDur")],
      ["分段动作", segs.join(";")],
      ["运镜与收尾", v("vidCam")],
      ["连贯性要求", v("vidConsist")],
      ["声音与字幕", sound],
    ];
  }

  function negList() {
    if (activeSet() === "text") return [];
    const groups = activeSet() === "graphic" ? NEG_GROUPS_IMG : NEG_GROUPS_VID;
    const allTags = Object.values(groups).flat();
    const custom = v("negCustom").split(/[、,，]/).map((s) => s.trim()).filter(Boolean);
    const sel = [...state.negSel].filter((t) => allTags.includes(t));
    return [...sel, ...custom];
  }

  function contentLen() {
    const pos = collectFields().map(([, val]) => val).filter(Boolean).join(",");
    const neg = negList().join("、");
    return pos.length + neg.length;
  }

  function updateCharCount() {
    const len = contentLen();
    const el = $("#charCount");
    if (!el) return;
    el.textContent = len ? `正文内容 ${len}/${CHAR_LIMIT} 字(不含标签)` : "";
    el.classList.toggle("over", len > CHAR_LIMIT);
    $("#autoPrompt").classList.toggle("over", len > CHAR_LIMIT);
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
    updateCharCount();
  }

  function refreshStructure() {
    const isText = activeSet() === "text";
    $(".upload-block").style.display = isText ? "none" : "";
    $("#sPaneStruct").style.display = isText ? "none" : "";
    if (isText) { updateCharCount(); return; }
    const isImg = activeSet() === "graphic";
    $("#stImg").hidden = !isImg;
    $("#stVid").hidden = isImg;
    suggestNeg(collectFields().map(([, val]) => val).join(" "));
    renderNegChips();
    assemble();
  }

  /* ---------- 动态行 ---------- */
  function addSegRow() {
    const div = document.createElement("div");
    div.className = "dyn-row seg-row";
    div.innerHTML = `<input class="seg-a" placeholder="起始秒" /><input class="seg-b" placeholder="结束秒" /><input class="seg-c" placeholder="动作,例:人物抬手拿起产品" /><button type="button" class="var-del" title="删除">✕</button>`;
    $("#segRows").appendChild(div);
  }
  function addShotRow() {
    const n = document.querySelectorAll("#shotRows .shot-row").length + 1;
    const div = document.createElement("div");
    div.className = "dyn-row shot-row";
    div.innerHTML = `<span class="dyn-no">镜头${n}</span>
      <input class="sh-dur" placeholder="时长" />
      <input class="sh-img" placeholder="生图提示词" />
      <input class="sh-vid" placeholder="生视频提示词" />
      <input class="sh-neg" placeholder="负面提示词" />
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

  /* ---------- AI 一键解析 ---------- */
  const ARK_URL = "https://ark.cn-beijing.volces.com/api/v3/chat/completions";

  function openSettings() {
    const d = document.querySelector(".ark-settings");
    if (d) d.open = true;
  }

  function buildInstr(raw) {
    const common = "拆解要求:1) 原文信息不得丢失,按语义归入最贴合字段;2) 比例、秒数、HEX、尺寸原样保留;3) 负面词只提取原文实际存在的问题,不得臆造;4) 最终正+反提示词总字数控制在 " + CHAR_LIMIT + " 字以内,过长时优先保留主体、场景、运镜等核心信息并压缩修饰词。\n原文:\n";
    if (activeSet() === "graphic") {
      return "你是提示词结构化引擎。请把下面这段生图提示词拆解为 JSON,只输出 JSON,不要任何解释或代码块标记:\n" +
        '{\n  "画幅与尺寸": "比例与像素,如 9:16、790×790 px,无则空字符串",\n' +
        '  "画面风格": "字符串",\n  "场景与背景": "字符串",\n  "主体与细节": "字符串",\n' +
        '  "构图与机位": "字符串",\n  "光线与配色": "字符串,保留HEX色值",\n' +
        '  "文字与留白": "只能是「全画面无字」「保留包装原字」「添加指定文案:内容」三者之一",\n' +
        '  "留白": "位置/比例/用途,字符串",\n' +
        '  "负面提示词": ["数组,优先从这些标签中选:' + Object.values(NEG_GROUPS_IMG).flat().join("/") + ';原文有额外问题则直接写该问题字符串"]\n}\n' +
        common + raw;
    }
    return "你是提示词结构化引擎。请把下面这段生视频提示词拆解为 JSON,只输出 JSON,不要任何解释或代码块标记:\n" +
      '{\n  "时长": "字符串,如 4秒",\n' +
      '  "分段动作": [{"起":0,"止":1,"动作":"字符串"}],\n' +
      '  "运镜与收尾": "字符串",\n  "连贯性要求": "字符串",\n' +
      '  "旁白": "字符串",\n  "环境声": "字符串",\n  "字幕": "字符串",\n' +
      '  "负面提示词": ["数组,优先从这些标签中选:' + Object.values(NEG_GROUPS_VID).flat().join("/") + ';原文有额外问题则直接写该问题字符串"]\n}\n' +
      common + raw;
  }

  function applyParsed(data) {
    let n = 0;
    const set = (id, val) => { const el = $("#" + id); if (el && val) { el.value = String(val).trim(); n++; } };
    if (activeSet() === "graphic") {
      const ratio = String(data["画幅与尺寸"] || "");
      if (ratio) {
        const rm = ratio.match(/\d+\s*[:：x×]\s*\d+/);
        if (rm) {
          const norm = rm[0].replace(/\s/g, "").replace(/[x×：]/g, ":");
          const opt = [...$("#imgRatio").options].find((o) => o.text === norm);
          if (opt) { $("#imgRatio").value = opt.value; n++; }
        }
        const px = ratio.match(/\d+\s*[×x]\s*\d+/i);
        if (px) set("imgPx", px[0] + " px");
      }
      set("imgStyle", data["画面风格"]);
      set("imgScene", data["场景与背景"]);
      set("imgSubject", data["主体与细节"]);
      set("imgCompose", data["构图与机位"]);
      set("imgLight", data["光线与配色"]);
      set("imgMargin", data["留白"]);
      const tv = String(data["文字与留白"] || "");
      if (tv) {
        const opt = [...$("#imgTextMode").options].find((o) => tv.startsWith(o.text));
        if (opt) $("#imgTextMode").value = opt.value;
        else { $("#imgTextMode").value = "添加指定文案"; $("#imgTextCopy").value = tv.replace(/^添加指定文案[:：]?/, ""); }
        $("#imgTextCopyWrap").hidden = $("#imgTextMode").value !== "添加指定文案";
        n++;
      }
    } else {
      set("vidDur", data["时长"]);
      set("vidCam", data["运镜与收尾"]);
      set("vidConsist", data["连贯性要求"]);
      set("vidVo", data["旁白"]);
      set("vidAmb", data["环境声"]);
      set("vidSub", data["字幕"]);
      if (Array.isArray(data["分段动作"])) {
        $("#segRows").innerHTML = "";
        data["分段动作"].forEach((sg) => {
          addSegRow();
          const row = $("#segRows").lastElementChild;
          row.querySelector(".seg-a").value = sg.起 ?? sg.start ?? "";
          row.querySelector(".seg-b").value = sg.止 ?? sg.end ?? "";
          row.querySelector(".seg-c").value = sg.动作 ?? sg.action ?? "";
          n++;
        });
      }
    }
    if (Array.isArray(data["负面提示词"])) {
      const tags = Object.values(activeSet() === "graphic" ? NEG_GROUPS_IMG : NEG_GROUPS_VID).flat();
      const custom = [];
      data["负面提示词"].forEach((t) => {
        const s = String(t).trim();
        if (!s) return;
        tags.includes(s) ? state.negSel.add(s) : custom.push(s);
      });
      if (custom.length) $("#negCustom").value = [v("negCustom"), ...custom].filter(Boolean).join("、");
      n += data["负面提示词"].filter(Boolean).length;
    }
    refreshStructure();
    return n;
  }

  async function arkChat(messages, model) {
    const res = await fetch(ARK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + v("arkKey") },
      body: JSON.stringify({ model, temperature: 0.1, messages }),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      throw new Error(res.status === 401 || res.status === 403 ? "API Key 无效或无权限" : "接口 " + res.status + (t ? ":" + t.slice(0, 60) : ""));
    }
    const j = await res.json();
    return (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "";
  }

  async function parseWithAI() {
    const key = v("arkKey"), model = v("arkModel"), raw = v("rawPrompt");
    const status = $("#parseStatus");
    if (!key || !model) {
      openSettings();
      $("#" + (key ? "arkModel" : "arkKey")).focus();
      status.textContent = "请先在「⚙ 设置」中填写 API Key 与模型 ID";
      return toast("请先在 ⚙ 设置 中配置接口密钥");
    }
    if (!raw) { status.textContent = "请粘贴待解析提示词"; return toast("请粘贴待解析提示词"); }
    safeSet(LS_ARK, JSON.stringify({ key, model, vision: v("arkVision") }));
    status.textContent = "解析中…";
    $("#parseBtn").disabled = true;
    try {
      const content = await arkChat([{ role: "user", content: buildInstr(raw) }], model);
      const m = content.match(/\{[\s\S]*\}/);
      if (!m) throw new Error("模型未返回 JSON");
      const n = applyParsed(JSON.parse(m[0]));
      status.textContent = "解析完成,已回填 " + n + " 项";
      toast(n ? "AI 已解析并回填 " + n + " 项" : "未识别到可回填字段");
    } catch (e) {
      status.textContent = "解析失败:" + (e.message || "网络异常");
      toast("解析失败,请检查 Key / 模型 ID / 网络");
    } finally {
      $("#parseBtn").disabled = false;
    }
  }

  function restoreArk() {
    try {
      const { key, model, vision } = JSON.parse(localStorage.getItem(LS_ARK) || "{}");
      if (key) $("#arkKey").value = key;
      if (model) $("#arkModel").value = model;
      if (vision) $("#arkVision").value = vision;
    } catch (e) { /* ignore */ }
  }

  /* ---------- 封面 AI 质检重生成 ---------- */
  function qcStatus(t) { const el = $("#qcStatus"); if (el) el.textContent = t; }

  function setCover(id, url) {
    const mine = state.mine.find((x) => x.id === id);
    if (mine) {
      mine.cover = url;
      safeSet(LS_MINE, JSON.stringify(state.mine));
    } else {
      qcOvr[id] = url;
      safeSet(LS_OVR, JSON.stringify(qcOvr));
      const seed = SEED_PROMPTS.find((x) => x.id === id);
      if (seed) seed.cover = url;
    }
  }

  async function qcAsk(p) {
    const content = await arkChat([{
      role: "user",
      content: [
        { type: "text", text: '你是封面质检员。这张图是按下面提示词生成的封面图。判断三点:1)是否空白、纯色或错误占位图 2)是否与提示词主题明显无关 3)是否有大面积乱码文字。只输出JSON,不要解释:{"pass":true或false,"reason":"简述","newPrompt":"不合格时给出一个更易出好图、贴合原主题的英文提示词(不超过150字符),合格时空字符串"}\n提示词:' + p.prompt.slice(0, 160) },
        { type: "image_url", image_url: { url: p.cover } },
      ],
    }], v("arkVision"));
    const m = content.match(/\{[\s\S]*\}/);
    if (!m) throw new Error("no json");
    return JSON.parse(m[0]);
  }

  async function runQC() {
    if (state.qcRunning) return;
    if (!v("arkKey") || !v("arkVision")) { qcStatus("未启用(在上方填写 API Key 与视觉模型 ID)"); return; }
    const todo = all().filter((p) => p.board !== "text" && qcRec[p.id] !== "pass" && (qcRec[p.id] || 0) < 2 && p.cover && p.cover.startsWith(IMG_BASE));
    if (!todo.length) { qcStatus("已完成:全部通过或已达重生成上限"); return; }
    state.qcRunning = true;
    safeSet(LS_ARK, JSON.stringify({ key: v("arkKey"), model: v("arkModel"), vision: v("arkVision") }));
    let fixed = 0;
    for (let i = 0; i < todo.length; i++) {
      const p = todo[i];
      qcStatus(`质检中 ${i + 1}/${todo.length}:${p.title.slice(0, 12)}`);
      try {
        const r = await qcAsk(p);
        if (r.pass) {
          qcRec[p.id] = "pass";
        } else {
          qcRec[p.id] = (qcRec[p.id] || 0) + 1;
          const np = (r.newPrompt || "").trim() || p.prompt.slice(0, 120) + ", high quality, clean, no text";
          setCover(p.id, img(np, "portrait_4_3"));
          fixed++;
          renderGrid(); renderMeta();
        }
        safeSet(LS_QC, JSON.stringify(qcRec));
      } catch (e) { /* 单条失败跳过 */ }
      await new Promise((r) => setTimeout(r, 800));
    }
    state.qcRunning = false;
    qcStatus(`本轮完成:${todo.length - fixed} 条通过,${fixed} 条已重生成`);
    toast("封面 AI 质检完成");
  }

  /* ---------- 卡片修改 ---------- */
  const PART_FIELD = {
    "画面风格": "imgStyle", "场景与背景": "imgScene", "主体与细节": "imgSubject",
    "构图与机位": "imgCompose", "光线与配色": "imgLight", "留白": "imgMargin",
    "时长": "vidDur", "运镜与收尾": "vidCam", "连贯性要求": "vidConsist",
    "旁白": "vidVo", "环境声": "vidAmb", "字幕": "vidSub",
  };

  function setSelCustom(sel, inp, val) {
    const opt = [...sel.options].find((o) => o.value === val || o.text === val);
    if (opt) { sel.value = opt.value; inp.hidden = true; inp.value = ""; }
    else { sel.value = "__custom__"; inp.hidden = false; inp.value = val; }
  }

  function clearStruct() {
    ["imgPx", "imgStyle", "imgScene", "imgSubject", "imgCompose", "imgLight", "imgTextCopy", "imgMargin",
      "vidDur", "vidCam", "vidConsist", "vidVo", "vidAmb", "vidSub", "negCustom"].forEach((id) => { $("#" + id).value = ""; });
    $("#imgRatio").value = "9:16";
    $("#imgTextMode").value = "全画面无字";
    $("#imgTextCopyWrap").hidden = true;
    $("#segRows").innerHTML = "";
    $("#shotRows").innerHTML = "";
    state.negSel = new Set();
  }

  function prefillStruct(p) {
    (p.structure || []).forEach(({ part, text }) => {
      if (!text) return;
      if (PART_FIELD[part]) { $("#" + PART_FIELD[part]).value = text; return; }
      if (part === "画幅与尺寸") {
        const rm = text.match(/\d+\s*[:：x×]\s*\d+/);
        if (rm) {
          const norm = rm[0].replace(/\s/g, "").replace(/[x×：]/g, ":");
          const opt = [...$("#imgRatio").options].find((o) => o.text === norm);
          if (opt) $("#imgRatio").value = opt.value;
        }
        const px = text.match(/\d+\s*[×x]\s*\d+\s*px/i);
        if (px) $("#imgPx").value = px[0];
      } else if (part === "文字与留白") {
        const opt = [...$("#imgTextMode").options].find((o) => text.startsWith(o.text));
        if (opt) $("#imgTextMode").value = opt.value;
        else { $("#imgTextMode").value = "添加指定文案"; $("#imgTextCopy").value = text.replace(/^添加指定文案[:：]?/, ""); }
        $("#imgTextCopyWrap").hidden = $("#imgTextMode").value !== "添加指定文案";
      } else if (part === "声音与字幕") {
        text.split(",").forEach((seg) => {
          const [k, val] = seg.split(":");
          const id = { 旁白: "vidVo", 环境声: "vidAmb", 字幕: "vidSub" }[k.trim()];
          if (id && val) $("#" + id).value = val.trim();
        });
      } else if (part === "分段动作") {
        text.split(";").forEach((seg) => {
          const m = seg.match(/^(?:(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)秒[:：]?)?(.*)$/);
          if (!m || (!m[3].trim() && !m[1])) return;
          addSegRow();
          const row = $("#segRows").lastElementChild;
          row.querySelector(".seg-a").value = m[1] || "";
          row.querySelector(".seg-b").value = m[2] || "";
          row.querySelector(".seg-c").value = (m[3] || "").trim();
        });
      } else if (part === "负面提示词") {
        const tags = Object.values(p.board === "graphic" ? NEG_GROUPS_IMG : NEG_GROUPS_VID).flat();
        const custom = [];
        text.split(/[、,，]/).map((s) => s.trim()).filter(Boolean).forEach((t) => {
          tags.includes(t) ? state.negSel.add(t) : custom.push(t);
        });
        if (custom.length) $("#negCustom").value = custom.join("、");
      }
    });
    if (p.shots && p.shots.length) {
      p.shots.forEach((s) => {
        addShotRow();
        const row = $("#shotRows").lastElementChild;
        row.querySelector(".sh-dur").value = s.dur || "";
        row.querySelector(".sh-img").value = s.img || "";
        row.querySelector(".sh-vid").value = s.vid || "";
        row.querySelector(".sh-neg").value = s.neg || "";
      });
      updateShotCounts();
    }
  }

  function openEdit(id) {
    const p = all().find((x) => x.id === id);
    if (!p) return;
    state.editId = id;
    $("#submitTitle").textContent = "修改提示词";
    $("#saveSubmitBtn").textContent = "完成修改";
    restoreArk();
    $('#submitForm [name="board"]').value = p.board;
    fillSelects();
    const f = $("#submitForm");
    f.title.value = p.title;
    f.cat.value = BOARDS[p.board].cats.includes(p.cat) ? p.cat : BOARDS[p.board].cats[0];
    setSelCustom($("#toolSelect"), $("#toolCustom"), p.tool);
    setSelCustom($("#modelSelect"), $("#modelCustom"), p.model);
    f.tags.value = p.tags.join(", ");
    clearStruct();
    prefillStruct(p);
    refreshStructure();
    renderNegChips();
    updateCharCount();
    f.prompt.value = p.prompt;
    $("#autoHint").textContent = "修改结构字段会重新汇总正文;也可直接编辑正文。";
    resetUp();
    if (p.cover && p.cover.startsWith("data:")) {
      state.upData = p.cover;
      $("#upPreview").src = p.cover;
      $("#upPreview").hidden = false;
      $("#upHint").hidden = true;
      $("#upClearBtn").hidden = false;
    }
    show("submitModal");
  }

  function exitEditMode() {
    state.editId = null;
    $("#submitTitle").textContent = "提交提示词";
    $("#saveSubmitBtn").textContent = "提交收录";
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

  /* ---------- 提交 / 修改保存 ---------- */
  function onSubmit(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    const tool = resolveCustom($("#toolSelect"), $("#toolCustom"), "工具");
    if (!tool) return;
    const model = resolveCustom($("#modelSelect"), $("#modelCustom"), "模型");
    if (!model) return;
    const len = contentLen();
    if (len > CHAR_LIMIT) {
      toast("提示词正文内容 " + len + " 字,超过 " + CHAR_LIMIT + " 字上限,请精简");
      $("#autoPrompt").focus();
      return;
    }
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
      : activeSet() === "video" ? v("vidDur") : "";
    const common = {
      board: f.get("board"),
      cat: f.get("cat"),
      title: f.get("title").trim(),
      tool,
      model,
      ratio: ratioField || "—",
      tags: (f.get("tags") || "").split(/[,，]/).map((s) => s.trim()).filter(Boolean),
      prompt: f.get("prompt").trim(),
      structure: structList.length ? structList : [{ part: "完整提示词", text: "见「完整提示词」页签,可直接复制使用。" }],
      shots,
    };

    if (state.editId) {
      const idx = state.mine.findIndex((p) => p.id === state.editId);
      const base = idx >= 0 ? state.mine[idx] : { ...SEED_PROMPTS.find((x) => x.id === state.editId) };
      if (!base) { exitEditMode(); return; }
      const merged = Object.assign({}, base, common);
      /* 文本板块/未填结构字段时保留原有结构拆解 */
      if (!structList.length && base.structure) merged.structure = base.structure;
      merged.cover = state.upData || base.cover;
      if (!base.mine) merged.edited = true;
      if (idx >= 0) state.mine[idx] = merged;
      else state.mine.unshift(merged);
      safeSet(LS_MINE, JSON.stringify(state.mine));
      if (state.upData) { qcRec[state.editId] = "pass"; safeSet(LS_QC, JSON.stringify(qcRec)); }
      e.target.reset();
      clearStruct();
      $("#rawPrompt").value = ""; $("#parseStatus").textContent = ""; $("#charCount").textContent = "";
      resetUp(); fillSelects(); exitEditMode();
      hide("submitModal");
      renderAll();
      toast("修改完成,卡片已原位更新");
      return;
    }

    const item = Object.assign({
      id: "u" + Date.now(),
      mine: true,
      desc: "站长提交的私藏提示词。",
      cover: state.upData || img((f.get("prompt") || "").trim().slice(0, 200) || "ai prompt cover art", "portrait_4_3"),
      tips: ["由站长提交收录,欢迎反馈出图效果。"],
      featured: false,
      hot: 0,
    }, common);
    state.mine.unshift(item);
    safeSet(LS_MINE, JSON.stringify(state.mine));
    e.target.reset();
    clearStruct();
    $("#rawPrompt").value = ""; $("#parseStatus").textContent = ""; $("#charCount").textContent = "";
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

  /* ---------- 反推提示词库 ---------- */
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

  function saveRv() {
    return safeSet(LS_RV, JSON.stringify(state.rv));
  }

  function rvAdd() {
    const title = v("rvTitle"), prompt = v("rvPrompt"), type = $("#rvType").value;
    if (!title) { toast("请填写标题"); $("#rvTitle").focus(); return; }
    if (!prompt) { toast("请填写提示词"); $("#rvPrompt").focus(); return; }
    state.rv.unshift({ id: "r" + Date.now(), title, type, prompt, created: Date.now() });
    $("#rvTitle").value = ""; $("#rvPrompt").value = ""; $("#rvType").value = "图片";
    renderRvLib();
    saveRv();
    toast("已保存到反推提示词库");
  }

  function renderRvLib() {
    const list = state.rv.filter((x) => state.rvFilter === "全部" || x.type === state.rvFilter);
    $("#rvCount").textContent = state.rv.length + " 条";
    $("#rvEmpty").hidden = list.length > 0;
    $("#rvLibList").innerHTML = list
      .map(
        (x) => `<div class="rv-item">
          <div class="rv-item-head">
            <b>${esc(x.title)}</b>
            <span class="rv-type-badge ${x.type === "图片" ? "rv-type-img" : "rv-type-vid"}">${x.type}</span>
            <span class="rv-item-date">${new Date(x.created).toLocaleDateString("zh-CN")}</span>
            <span class="rv-item-actions">
              <button type="button" class="btn btn-line rv-copy" data-rvcopy="${x.id}" title="复制提示词">⧉ 复制</button>
              <button type="button" class="btn del-btn" data-rvdel="${x.id}" aria-label="删除该条反推提示词">🗑</button>
            </span>
          </div>
          <p class="rv-item-body">${esc(x.prompt)}</p>
        </div>`
      )
      .join("");
  }

  function rvDelete(id) {
    askConfirm("删除后,该条目将从本浏览器的反推提示词库移除。", () => {
      const before = state.rv.length;
      state.rv = state.rv.filter((x) => String(x.id) !== String(id));
      if (state.rv.length === before) { toast("未找到该条目,列表已刷新"); }
      renderRvLib();
      saveRv();
      toast("已删除该条反推提示词");
    });
  }

  /* ---------- 弹窗 / Toast 工具 ---------- */
  function show(id) { $("#" + id).hidden = false; document.body.style.overflow = "hidden"; }
  function hide(id) { $("#" + id).hidden = true; if (!document.querySelector(".modal:not([hidden])")) document.body.style.overflow = ""; }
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
    if (e.target.closest("#boostBtn")) return runBoost();
    if (e.target.closest("#boostCopyBtn")) {
      const t = $("#boostOut");
      if (!t || t.hidden) return toast("请先增色");
      return copyText(t.textContent, "增色结果已复制");
    }
    const fav = e.target.closest("[data-fav]");
    if (fav) return toggleFav(fav.dataset.fav);
    const del = e.target.closest("[data-del]");
    if (del) return askDelete(del.dataset.del);
    const edit = e.target.closest("[data-edit]");
    if (edit) return openEdit(edit.dataset.edit);
    const open = e.target.closest("[data-id]");
    if (open) openDetail(open.dataset.id);
  });

  $("#confirmYesBtn").addEventListener("click", () => {
    const cb = confirmCb; confirmCb = null;
    hide("confirmModal");
    if (cb) cb();
  });
  $("#confirmNoBtn").addEventListener("click", () => { confirmCb = null; hide("confirmModal"); });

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

  /* 移动按钮 */
  $("#moveOpenBtn").addEventListener("click", () => {
    if (!state.current) return;
    fillMoveSelects(state.current);
    $("#movePicker").hidden = !$("#movePicker").hidden;
  });
  $("#moveBoard").addEventListener("change", () => {
    const nb = $("#moveBoard").value;
    $("#moveCat").innerHTML = BOARDS[nb].cats.map((c) => `<option>${c}</option>`).join("");
  });
  $("#moveConfirmBtn").addEventListener("click", () => {
    if (!state.current) return;
    applyMove(state.current, $("#moveBoard").value, $("#moveCat").value);
  });
  $("#moveCancelBtn").addEventListener("click", () => { $("#movePicker").hidden = true; });
  document.addEventListener("click", (e) => {
    const pop = $("#movePicker");
    if (!pop.hidden && !e.target.closest(".move-wrap")) pop.hidden = true;
  });
  $("#copyMovesBtn").addEventListener("click", () => {
    const moves = getMoves();
    if (!moves.length) return toast("暂无移动记录");
    copyText(moves.map((m) => `${m.title}:${m.from} → ${m.to}`).join("\n"), "移动清单已复制,发给站长即可固化");
  });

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
  $("#addSegBtn").addEventListener("click", () => { addSegRow(); assemble(); });
  $("#addShotBtn").addEventListener("click", () => addShotRow());
  $("#shotLimit").addEventListener("change", updateShotCounts);
  $("#segRows, #shotRows").addEventListener("click", (e) => {
    const del = e.target.closest(".var-del");
    if (!del) return;
    del.closest(".dyn-row").remove();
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

  $("#submitOpenBtn").addEventListener("click", () => {
    exitEditMode();
    fillSelects(); clearStruct(); resetUp(); restoreArk(); refreshStructure(); renderMoves();
    $("#autoHint").textContent = "提示:填写上方结构字段后,此处自动汇总。";
    show("submitModal");
  });
  $("#submitForm").addEventListener("submit", onSubmit);
  $("#parseBtn").addEventListener("click", parseWithAI);
  $("#exportBtn").addEventListener("click", exportMine);
  $("#toolSelect").addEventListener("change", () => toggleCustom($("#toolSelect"), $("#toolCustom")));
  $("#modelSelect").addEventListener("change", () => toggleCustom($("#modelSelect"), $("#modelCustom")));

  /* 封面上传:点击选择 + 拖拽上传 */
  function showUp(dataUrl) {
    state.upData = dataUrl;
    $("#upPreview").src = dataUrl;
    $("#upPreview").hidden = false;
    $("#upHint").hidden = true;
    $("#upClearBtn").hidden = false;
  }
  function resetUp() {
    state.upData = null;
    $("#upFile").value = "";
    $("#upPreview").hidden = true;
    $("#upHint").hidden = false;
    $("#upClearBtn").hidden = true;
  }
  const upDrop = $("#upDrop");
  upDrop.addEventListener("click", (e) => {
    if (!e.target.closest("#upClearBtn")) $("#upFile").click();
  });
  $("#upFile").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (file && file.type.startsWith("image/")) compressImage(file, showUp);
  });
  ["dragenter", "dragover"].forEach((ev) =>
    upDrop.addEventListener(ev, (e) => {
      e.preventDefault(); e.stopPropagation();
      upDrop.classList.add("drag-over");
    })
  );
  ["dragleave", "dragend"].forEach((ev) =>
    upDrop.addEventListener(ev, (e) => {
      e.preventDefault(); e.stopPropagation();
      upDrop.classList.remove("drag-over");
    })
  );
  upDrop.addEventListener("drop", (e) => {
    e.preventDefault(); e.stopPropagation();
    upDrop.classList.remove("drag-over");
    const file = e.dataTransfer && e.dataTransfer.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast("只能拖入图片文件");
    compressImage(file, showUp);
  });
  $("#upClearBtn").addEventListener("click", (e) => { e.stopPropagation(); resetUp(); });

  /* 反推提示词库 */
  $("#reverseOpenBtn").addEventListener("click", () => { renderRvLib(); show("reverseModal"); });
  $("#rvSaveBtn").addEventListener("click", rvAdd);
  $("#rvFilter").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-rfilter]");
    if (!btn) return;
    state.rvFilter = btn.dataset.rfilter;
    document.querySelectorAll(".rv-filter-btn").forEach((b) => b.classList.toggle("active", b === btn));
    renderRvLib();
  });
  $("#rvLibList").addEventListener("click", (e) => {
    const cp = e.target.closest("[data-rvcopy]");
    if (cp) {
      const x = state.rv.find((r) => r.id === cp.dataset.rvcopy);
      if (x) copyText(x.prompt, "反推提示词已复制");
      return;
    }
    const del = e.target.closest("[data-rvdel]");
    if (del) rvDelete(del.dataset.rvdel);
  });

  document.querySelectorAll("[data-close]").forEach((b) =>
    b.addEventListener("click", () => {
      if (b.dataset.close === "submitModal") exitEditMode();
      if (b.dataset.close === "confirmModal") confirmCb = null;
      hide(b.dataset.close);
    })
  );
  document.querySelectorAll(".modal").forEach((m) =>
    m.addEventListener("click", (e) => {
      if (e.target !== m) return;
      if (m.id === "submitModal") exitEditMode();
      if (m.id === "confirmModal") confirmCb = null;
      hide(m.id);
    })
  );
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") document.querySelectorAll(".modal:not([hidden])").forEach((m) => {
      if (m.id === "submitModal") exitEditMode();
      if (m.id === "confirmModal") confirmCb = null;
      hide(m.id);
    });
  });

  renderAll();
  /* 全站封面 AI 质检:配置齐全时启动后自动排队执行 */
  restoreArk();
  if (v("arkKey") && v("arkVision")) setTimeout(runQC, 3000);
  else qcStatus("未启用(在 ⚙ 设置 填写 Key 与视觉模型 ID 后自动运行)");
})();
