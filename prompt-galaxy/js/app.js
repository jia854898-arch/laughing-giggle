/* 提示词星链 · 交互逻辑 */
(function () {
  const $ = (s) => document.querySelector(s);
  const LS_FAV = "pg_favs";
  const LS_MINE = "pg_mine";

  const state = {
    board: "graphic",
    cat: "全部",
    q: "",
    favOnly: false,
    favs: new Set(JSON.parse(localStorage.getItem(LS_FAV) || "[]")),
    mine: JSON.parse(localStorage.getItem(LS_MINE) || "[]"),
    current: null,
  };

  const all = () => [...state.mine, ...SEED_PROMPTS];
  const byBoard = () => all().filter((p) => p.board === state.board);

  /* ---------- 渲染:统计 / 精选 / 工具 ---------- */
  function renderMeta() {
    $("#statTotal").textContent = all().length;
    $("#statCats").textContent = BOARDS.graphic.cats.length + BOARDS.video.cats.length;
    $("#countGraphic").textContent = "(" + all().filter((p) => p.board === "graphic").length + ")";
    $("#countVideo").textContent = "(" + all().filter((p) => p.board === "video").length + ")";
    $("#boardDesc").textContent = BOARDS[state.board].desc;
    $("#favCount").textContent = state.favs.size;
    $("#heroBanner").style.setProperty("--hero-img", `url("${HERO_IMG}")`);

    const picks = all().filter((p) => p.featured).slice(0, 3);
    $("#pickList").innerHTML = picks
      .map(
        (p) => `<button class="pick" data-id="${p.id}">
          <img src="${p.cover}" alt="${p.title}" loading="lazy" />
          <span><b>${p.title}</b><span>${p.cat} · ${p.level}</span></span>
        </button>`
      )
      .join("");

    $("#toolList").innerHTML = TOOLS.map(
      (t, i) => `<li><span class="rank">${i + 1}</span>
        <span><span class="t-name">${t.name}</span><span class="t-type">${t.type} · ${t.rank}级</span>
        <span class="t-note">${t.note}</span></span></li>`
    ).join("");
  }

  /* ---------- 渲染:分类 pills + 卡片流 ---------- */
  function filtered() {
    return byBoard().filter((p) => {
      if (state.favOnly && !state.favs.has(p.id)) return false;
      if (state.cat !== "全部" && p.cat !== state.cat) return false;
      if (state.q) {
        const hay = (p.title + p.desc + p.prompt + p.tags.join("") + p.model).toLowerCase();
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
            <img src="${p.cover}" alt="${p.title}" loading="lazy" />
            <span class="badge-level lv-${p.level}">${p.level}</span>
            ${p.mine ? '<span class="badge-mine">我提交的</span>' : ""}
            <span class="badge-model">${p.model}</span>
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
    $("#dCover").src = p.cover;
    $("#dModel").textContent = "模型 " + p.model;
    $("#dRatio").textContent = "画幅 " + p.ratio;
    const lv = $("#dLevel");
    lv.textContent = p.level;
    lv.className = "chip level lv-" + p.level;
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

  /* ---------- 提交 ---------- */
  function fillCats() {
    const board = $('#submitForm [name="board"]').value;
    $("#catSelect").innerHTML = BOARDS[board].cats.map((c) => `<option>${c}</option>`).join("");
  }

  function onSubmit(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    const item = {
      id: "u" + Date.now(),
      mine: true,
      board: f.get("board"),
      cat: f.get("cat"),
      title: f.get("title").trim(),
      desc: (f.get("desc") || "").trim() || "站长提交的私藏提示词。",
      cover: img("elegant abstract cover art for ai prompt card, " + f.get("cat") + " theme, dark navy and gold luxury aesthetic", "portrait_4_3"),
      model: f.get("model"),
      ratio: f.get("ratio"),
      level: f.get("level"),
      tags: (f.get("tags") || "").split(/[,，]/).map((s) => s.trim()).filter(Boolean),
      prompt: f.get("prompt").trim(),
      structure: [{ part: "完整提示词", text: "见「完整提示词」页签,可直接复制使用。" }],
      tips: ["由站长提交收录,欢迎在评论区反馈出图效果。"],
      featured: false,
      hot: 0,
    };
    state.mine.unshift(item);
    localStorage.setItem(LS_MINE, JSON.stringify(state.mine));
    e.target.reset();
    fillCats();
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

  $("#favFilterBtn").addEventListener("click", () => {
    state.favOnly = !state.favOnly;
    $("#favFilterBtn").classList.toggle("on", state.favOnly);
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

  ["submitOpenBtn", "submitOpenBtn2"].forEach((id) =>
    $("#" + id).addEventListener("click", () => { fillCats(); show("submitModal"); })
  );
  $('#submitForm [name="board"]').addEventListener("change", fillCats);
  $("#submitForm").addEventListener("submit", onSubmit);
  $("#exportBtn").addEventListener("click", exportMine);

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
