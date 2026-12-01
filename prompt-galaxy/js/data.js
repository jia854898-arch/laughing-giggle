/* 提示词汇总 · 种子数据
 * 站长维护:直接编辑 SEED_PROMPTS 数组即可增删提示词,重新部署后生效。
 * board: graphic(平面设计) | video(视频创作)
 * tool: 生成工具(平台)  model: 生成模型
 */
const IMG_BASE = "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image";
const img = (prompt, size) =>
  `${IMG_BASE}?prompt=${encodeURIComponent(prompt)}&image_size=${size}`;

const BOARDS = {
  graphic: {
    name: "平面设计提示词",
    short: "平面",
    desc: "海报 / 插画 / 包装 / 字体 / Logo / UI / Banner",
    cats: ["海报设计", "插画设计", "包装设计", "字体设计", "Logo设计", "UI设计", "Banner设计"],
  },
  video: {
    name: "视频创作提示词",
    short: "视频",
    desc: "文生视频 / 图生视频 / 运镜 / 转场特效 / 分镜 / 数字人口播 / 广告 / 动画",
    cats: ["文生视频", "图生视频", "运镜镜头", "转场特效", "分镜脚本", "数字人口播", "产品广告", "动画风格"],
  },
};

/* 热门生成工具(固定列表,按库内使用次数排序展示) */
const TOOLS = [
  { name: "ChatGPT", type: "生图", note: "语义理解强,长提示词友好" },
  { name: "即梦 AI", type: "生图/视频", note: "中文提示词直出,海报神器" },
  { name: "Midjourney", type: "生图", note: "审美上限高,风格化强" },
  { name: "Nano Banana Pro", type: "生图", note: "文字排版与图文混排领先" },
  { name: "可灵 AI", type: "生视频", note: "运镜稳定,时长可选" },
  { name: "Sora 2", type: "生视频", note: "物理真实感与叙事连贯" },
  { name: "Runway", type: "生视频", note: "转场与运动笔刷丰富" },
  { name: "Vidu", type: "生视频", note: "主体一致性表现好" },
];

/* 热门生成模型(提交表单模型下拉同此清单) */
const MODELS = [
  "Seedream 4.6",
  "Seedream 5.0",
  "Seedream 4.7",
  "Qwen image 3.0",
  "Wan 3.0 Prime",
  "Seedance 2.0 Fast VIP",
  "Seedance 2.0 Fast",
  "Seedance 2.5",
];

/* 提示词结构八要素 */
const STRUCT_KEYS = ["风格", "构图", "主体", "动作", "场景", "光影", "细节", "质量词"];
/* 反面提示词要素(不含 构图/场景/光影) */
const NEG_KEYS = ["风格", "主体", "动作", "细节", "质量词"];

const SEED_PROMPTS = [
  /* ---------------- 平面设计 ---------------- */
  {
    id: "g1",
    board: "graphic",
    cat: "海报设计",
    title: "瑞士国际主义字体海报|网格与负空间",
    desc: "以 Helvetica 网格系统为核心的展览海报,大字号标题切割版面,留白克制,适合艺术展与品牌发布。",
    cover: img("swiss international style typography poster, bold black helvetica headline on cream grid layout, generous negative space, minimal red accent block, museum exhibition poster", "portrait_4_3"),
    tool: "即梦 AI",
    model: "Seedream 5.0",
    ratio: "3:4",
    tags: ["瑞士风格", "网格系统", "展览海报", "极简"],
    featured: true,
    hot: 98,
    prompt:
      "一张瑞士国际主义风格展览海报,竖版 3:4。米白色纸张底,黑色 Helvetica 大字号标题左对齐排布,标题文字占据版面上半部分并被严格网格切割;右下角一块正红色矩形色块作为唯一强调色;版面中穿插细线网格与小编号注释文字;大量留白,信息层级清晰;纸张有轻微印刷颗粒质感;无多余装饰,无渐变,无立体效果。",
    structure: [
      { part: "载体与版式", text: "竖版 3:4 展览海报,瑞士国际主义网格系统" },
      { part: "主体元素", text: "Helvetica 大字号左对齐标题 + 细线网格 + 编号注释" },
      { part: "色彩", text: "米白底 / 黑字 / 单一正红强调色块" },
      { part: "质感与约束", text: "印刷颗粒感;禁渐变、禁立体、禁多余装饰" },
    ],
    tips: [
      "标题文字建议控制在 8 个字以内,避免 AI 排字出错。",
      "红色色块位置可改为「左上 / 居中」测试不同张力。",
      "出图后用 Figma 替换真实文字,保证可读性。",
    ],
  },
  {
    id: "g2",
    board: "graphic",
    cat: "海报设计",
    title: "国潮节气海报|水墨与烫金碰撞",
    desc: "二十四节气主题商业海报,水墨山峦叠加烫金线条,适配茶饮、文创品牌的节点营销。",
    cover: img("chinese guochao style solar term poster, ink wash mountains layered with gold foil line art, deep indigo background, elegant cranes flying, luxury oriental aesthetic", "portrait_4_3"),
    tool: "即梦 AI",
    model: "Seedream 4.7",
    ratio: "3:4",
    tags: ["国潮", "水墨", "烫金", "节气营销"],
    featured: false,
    hot: 91,
    prompt:
      "国潮风格节气商业海报,竖版。深靛蓝夜空背景,层叠水墨山峦由近及远渐隐,山脊以烫金细线勾勒;三只白鹤掠过山间,羽翼带金边;画面顶部留白处竖排书法字体标题;底部一枚朱红印章;整体氛围静谧高级,金与墨对比强烈,适合茶饮品牌节气营销。",
    structure: [
      { part: "风格定调", text: "国潮 + 水墨 + 烫金,静谧高级" },
      { part: "画面主体", text: "层叠水墨山峦、烫金山脊线、白鹤、书法标题、朱红印章" },
      { part: "色彩", text: "深靛蓝 / 墨黑 / 烫金 / 朱红点缀" },
      { part: "用途", text: "茶饮品牌节气营销竖版海报" },
    ],
    tips: [
      "书法字易出错,可只生成背景,文字后期叠加。",
      "把「白鹤」替换为品牌 IP 形象可做系列延展。",
    ],
  },
  {
    id: "g3",
    board: "graphic",
    cat: "插画设计",
    title: "霓虹都市少女|赛博插画壁纸",
    desc: "高饱和霓虹色赛博都市夜景插画,人物剪影与光斑层次丰富,适合壁纸与潮玩包装主视觉。",
    cover: img("vibrant cyberpunk city night illustration, anime girl silhouette under neon signs, rain reflections, magenta and cyan glow, detailed digital painting", "portrait_4_3"),
    tool: "Midjourney",
    model: "Seedream 4.6",
    ratio: "3:4",
    tags: ["赛博朋克", "霓虹", "插画壁纸"],
    featured: true,
    hot: 95,
    prompt:
      "数字插画,赛博朋克都市雨夜。少女侧身站在天桥上,身后是密集的霓虹招牌与全息广告,品红与青色光晕交织;雨滴在镜头前形成光斑,地面积水倒映霓虹;人物为半剪影处理,发丝边缘带轮廓光;笔触细腻,色彩高饱和但暗部统一压暗,适合做手机壁纸。",
    structure: [
      { part: "题材", text: "赛博朋克都市雨夜 + 少女半剪影" },
      { part: "光色", text: "品红/青色霓虹、轮廓光、积水倒影、镜头光斑" },
      { part: "笔触", text: "细腻数字绘画,暗部统一压暗" },
      { part: "用途", text: "手机壁纸 / 潮玩包装主视觉" },
    ],
    tips: ["想更二次元可加「flat anime style, cel shading」。", "暗部压暗是高级感关键,勿删该约束。"],
  },
  {
    id: "g4",
    board: "graphic",
    cat: "包装设计",
    title: "气泡水瓶身包装|清爽渐变标签",
    desc: "无糖气泡水整套包装视觉,波浪图形标签 + 透明瓶身渲染,含正背标与礼盒延展。",
    cover: img("sparkling water bottle packaging design, transparent bottle with wave gradient label in mint green and white, studio product rendering, fresh summer vibe", "portrait_4_3"),
    tool: "Nano Banana Pro",
    model: "Seedream 4.7",
    ratio: "3:4",
    tags: ["包装设计", "饮品", "渐变标签"],
    featured: false,
    hot: 88,
    prompt:
      "无糖气泡水包装设计效果图。透明 PET 瓶身,标签为薄荷绿到白色的波浪渐变图形,主视觉是一枚抽象气泡符号;正面大字品名竖排,背面为营养成分表网格;瓶盖哑光白;画面为影棚渲染,背景浅灰带柔和投影,旁边平铺展开的标签刀版图;整体清爽、年轻、夏季感。",
    structure: [
      { part: "对象", text: "透明 PET 气泡水瓶 + 展开刀版图" },
      { part: "标签视觉", text: "薄荷绿波浪渐变 + 抽象气泡符号 + 竖排品名" },
      { part: "渲染", text: "影棚光、浅灰背景、柔和投影" },
      { part: "气质", text: "清爽 / 年轻 / 夏季" },
    ],
    tips: ["成分表等小字必糊,仅看版式节奏,交付前重排。", "换色系即可派生整条产品线的口味视觉。"],
  },
  {
    id: "g5",
    board: "graphic",
    cat: "字体设计",
    title: "汉字实验字形|笔画解构重组",
    desc: "以「山」「川」为原型的实验字体设计,笔画拆解为几何模块再重组,附字格规范页。",
    cover: img("experimental chinese typography design, deconstructed character strokes as geometric modules, black ink on beige paper with grid guides, type specimen sheet", "portrait_4_3"),
    tool: "ChatGPT",
    model: "Seedream 5.0",
    ratio: "3:4",
    tags: ["字体设计", "实验字形", "字格规范"],
    featured: false,
    hot: 84,
    prompt:
      "实验汉字字体设计样张。以「山」「川」二字为原型,将笔画解构为三角与长条几何模块后重新组装,保留识别度;米色纸面背景,叠加淡灰字格辅助线与角度标注;主字形巨大居中,四周环绕小字号的字重推演与结构注释;黑色油墨质感,局部一枚橙色手写圈注;整体像一页严谨又叛逆的字体档案。",
    structure: [
      { part: "原型字", text: "山、川,笔画解构为几何模块重组" },
      { part: "版式", text: "字格辅助线 + 角度标注 + 字重推演注释" },
      { part: "质感", text: "米色纸面、黑色油墨、橙色手写圈注" },
      { part: "气质", text: "严谨又叛逆的字体档案页" },
    ],
    tips: ["指定具体汉字比「任意汉字」成功率高得多。", "生成后矢量化重绘,才能进入真实字库流程。"],
  },
  {
    id: "g6",
    board: "graphic",
    cat: "Logo设计",
    title: "咖啡品牌 Logo|单线几何徽章",
    desc: "精品咖啡品牌标志,单线几何咖啡杯与山形负空间组合,附深色底烫金应用稿。",
    cover: img("minimal geometric coffee brand logo, single line cup with mountain negative space, gold foil emblem on dark charcoal background, logo presentation board", "portrait_4_3"),
    tool: "即梦 AI",
    model: "Seedream 4.6",
    ratio: "1:1",
    tags: ["Logo", "单线", "徽章", "烫金"],
    featured: false,
    hot: 82,
    prompt:
      "精品咖啡品牌 Logo 提案板。主标志为单线几何图形:一只极简咖啡杯,杯内负空间构成连绵山形,象征高海拔豆源;线条等粗、端点圆角;下方无衬线小字品牌名;提案板为深炭灰底,主标志以烫金呈现,旁边附黑白单色稿与圆形徽章变体;构图居中,留白充分。",
    structure: [
      { part: "标志概念", text: "单线咖啡杯 + 山形负空间(高海拔豆源)" },
      { part: "线条规范", text: "等粗线条、圆角端点" },
      { part: "提案板", text: "深炭灰底烫金主稿 + 单色稿 + 徽章变体" },
    ],
    tips: ["负空间概念越单一越容易出好稿。", "让 AI 一次给三变体,挑结构最稳的深化。"],
  },
  {
    id: "g7",
    board: "graphic",
    cat: "UI设计",
    title: "冥想 App 首页 UI|柔雾渐变卡片",
    desc: "冥想应用首页界面设计,柔雾紫渐变 + 大圆角卡片 + 呼吸感动效占位,含组件规范。",
    cover: img("meditation mobile app ui design, soft lavender fog gradient background, large rounded cards, breathing circle widget, clean component library panel", "portrait_4_3"),
    tool: "Nano Banana Pro",
    model: "Qwen image 3.0",
    ratio: "9:16",
    tags: ["UI设计", "冥想", "渐变卡片"],
    featured: true,
    hot: 93,
    prompt:
      "冥想 App 首页 UI 设计稿,竖屏。背景为柔雾紫到浅粉的弥散渐变;顶部问候语与头像;中部一枚「呼吸」圆形组件,同心圆环带柔光;下方三张大圆角卡片:睡眠故事、白噪音、每日练习,卡片内为微缩插画与进度条;底部标签栏五枚线性图标;右侧附一列组件规范:色板、圆角、字号;整体安静、透气、无强对比。",
    structure: [
      { part: "界面框架", text: "竖屏首页:问候区 / 呼吸组件 / 卡片流 / 标签栏" },
      { part: "视觉语言", text: "柔雾弥散渐变、大圆角、线性图标、低对比" },
      { part: "附加内容", text: "右侧组件规范列(色板/圆角/字号)" },
    ],
    tips: ["UI 稿文字必糊,看布局与色彩即可。", "指定「右侧组件规范列」能一次拿到设计系统雏形。"],
  },
  {
    id: "g8",
    board: "graphic",
    cat: "Banner设计",
    title: "电商大促 Banner|美漫爆炸贴",
    desc: "双十一主会场 Banner,美漫风爆炸贴纸 + 立体字效 + 商品簇拥构图,点击率导向。",
    cover: img("ecommerce promotion banner design, american comic style explosion stickers, bold 3d chinese headline, floating products cluster, vibrant pink and yellow", "landscape_4_3"),
    tool: "即梦 AI",
    model: "Seedream 5.0",
    ratio: "16:9",
    tags: ["电商", "大促", "美漫风"],
    featured: false,
    hot: 90,
    prompt:
      "电商大促主会场 Banner,横版 16:9。美漫风格:背景为放射状速度线与爆炸贴纸边框;中央立体字主标题带厚描边与高光;标题周围簇拥漂浮的商品(耳机、球鞋、礼盒),带运动模糊拖影;四角散布折扣标签贴纸;主色为亮粉与柠檬黄撞色,黑色粗描边统一元素;氛围喧闹、紧迫、点击欲强。",
    structure: [
      { part: "风格", text: "美漫:速度线、爆炸贴纸、粗黑描边" },
      { part: "主体", text: "立体字主标题 + 漂浮商品簇 + 折扣贴纸" },
      { part: "色彩", text: "亮粉 × 柠檬黄撞色" },
      { part: "目标", text: "喧闹紧迫,点击率导向" },
    ],
    tips: ["主标题文字后期替换为真实字效更稳。", "商品图建议抠图后合成,AI 商品仅作占位。"],
  },

  /* ---------------- 视频创作 ---------------- */
  {
    id: "v1",
    board: "video",
    cat: "文生视频",
    title: "雨夜赛博街道|一镜到底穿行",
    desc: "纯文字生成 8 秒电影感镜头:低机位穿行雨夜霓虹街道,水面反射与蒸汽层次拉满。",
    cover: img("cinematic film still of rainy cyberpunk street at night, low angle camera, neon reflections on wet asphalt, steam rising, anamorphic lens flare", "portrait_4_3"),
    tool: "可灵 AI",
    model: "Wan 3.0 Prime",
    ratio: "16:9",
    tags: ["文生视频", "一镜到底", "电影感"],
    featured: true,
    hot: 97,
    prompt:
      "8 秒电影感镜头,一镜到底。低机位贴地向前匀速穿行于雨夜赛博街道:两侧霓虹招牌倒映在湿沥青路面,行人撑伞侧身让过镜头,路边摊蒸汽缓缓升腾被霓虹染成品红;镜头轻微手持晃动,末端缓慢上摇露出纵深楼群;变形宽银幕镜头光晕,24fps 胶片颗粒,暗部青、亮部品红的调色。",
    structure: [
      { part: "时长与形式", text: "8 秒、一镜到底、电影感" },
      { part: "机位运动", text: "低机位贴地前穿 → 末端缓慢上摇" },
      { part: "场景细节", text: "霓虹倒影、撑伞行人、蒸汽染品红" },
      { part: "影像规格", text: "宽银幕光晕、24fps 胶片颗粒、青/品红调色" },
    ],
    tips: ["一条提示词只写一个主运动,避免镜头打架。", "「手持轻微晃动」能显著降低 AI 视频的塑料感。"],
  },
  {
    id: "v2",
    board: "video",
    cat: "图生视频",
    title: "香水广告|静图液化旋转",
    desc: "以一张香水静物图为起点,生成液体环绕瓶身旋转上升的高级广告镜头。",
    cover: img("luxury perfume bottle commercial still, golden liquid swirl spiraling around glass bottle, black background, dramatic rim light, macro detail", "portrait_4_3"),
    tool: "即梦 AI",
    model: "Seedance 2.5",
    ratio: "9:16",
    tags: ["图生视频", "香水", "液体特效"],
    featured: false,
    hot: 92,
    prompt:
      "以参考图为起始帧的 6 秒产品广告镜头:琥珀色液体从瓶底螺旋环绕上升,液面带高光与细小气泡;瓶身保持绝对静止,仅液体与光在动;背景纯黑,一束轮廓光从右后勾勒瓶肩;末秒液体收拢回瓶口,画面渐暗只留 Logo 位置留白;微距质感,120fps 慢动作速率呈现。",
    structure: [
      { part: "起始约束", text: "参考图为首帧,瓶身绝对静止" },
      { part: "唯一动势", text: "琥珀液体螺旋上升 → 末秒收拢" },
      { part: "布光", text: "纯黑背景 + 右后轮廓光" },
      { part: "速率", text: "120fps 慢动作质感" },
    ],
    tips: ["图生视频务必声明「主体静止」,否则瓶身会漂移。", "留白结尾方便后期叠 Logo 与字幕。"],
  },
  {
    id: "v3",
    board: "video",
    cat: "运镜镜头",
    title: "日出山路航拍|俯冲接横移",
    desc: "无人机运镜模板:高空俯冲切入盘山公路,再接低空横移掠过树梢,适合旅拍开场。",
    cover: img("drone aerial view of winding mountain road at sunrise, golden mist in valley, camera diving then lateral move over treetops, cinematic travel film", "portrait_4_3"),
    tool: "可灵 AI",
    model: "Wan 3.0 Prime",
    ratio: "16:9",
    tags: ["航拍", "运镜模板", "旅拍"],
    featured: false,
    hot: 86,
    prompt:
      "10 秒航拍运镜镜头。开场高空俯瞰云海中的盘山公路,日出金光穿透谷地薄雾;第 3 秒镜头加速俯冲,贴近路面沿公路曲线滑行;第 6 秒顺势拉起并转为低空横移,掠过树梢,叶片在前景虚化扫过;全程运动丝滑无跳切,暖金色调,逆光镜头带轻微眩光。",
    structure: [
      { part: "运镜时间轴", text: "0-3s 高空俯瞰 / 3-6s 俯冲贴地 / 6-10s 低空横移" },
      { part: "前景层次", text: "树梢叶片前景虚化扫过" },
      { part: "光色", text: "日出暖金、逆光眩光、谷地薄雾" },
    ],
    tips: ["用秒数切分运镜阶段,模型执行度最高。", "前景虚化扫过是「电影感」的廉价高效手段。"],
  },
  {
    id: "v4",
    board: "video",
    cat: "转场特效",
    title: "金色粒子转场|场景无缝morph",
    desc: "通用转场模板:前一场景崩解为金色粒子,粒子流重组为下一场景,适配任意两段素材。",
    cover: img("abstract golden particle transition effect, scene dissolving into flowing gold particles morphing into next scene, dark background, luxury vfx", "portrait_4_3"),
    tool: "即梦 AI",
    model: "Seedance 2.0 Fast VIP",
    ratio: "16:9",
    tags: ["转场", "粒子特效", "VFX"],
    featured: false,
    hot: 89,
    prompt:
      "3 秒转场镜头:画面 A 从中心开始崩解为数百万枚金色微粒,粒子受风力牵引向右拉出流线;流线扫过之处画面 B 自粒子中重组显现;粒子带拖尾与景深虚化,过场瞬间整体亮度微升再回落;无硬切、无黑场,全程单一连续镜头;质感参考高端发布会开场 VFX。",
    structure: [
      { part: "转场逻辑", text: "A 崩解为粒子 → 粒子流线扫过 → B 重组" },
      { part: "粒子属性", text: "金色、拖尾、景深虚化、风力方向向右" },
      { part: "节奏", text: "亮度微升再回落,无硬切无黑场" },
    ],
    tips: ["A/B 两帧可用首尾帧功能分别指定。", "粒子方向统一,转场才显贵。"],
  },
  {
    id: "v5",
    board: "video",
    cat: "分镜脚本",
    title: "30s 品牌片分镜|六镜脚本表",
    desc: "让模型直接产出含镜号、景别、运镜、时长、画面描述的分镜脚本表,可直接进拍摄会。",
    cover: img("film storyboard sketches on paper with camera angle notes and shot numbers, director desk with pencil and coffee, warm desk lamp light", "portrait_4_3"),
    tool: "ChatGPT",
    model: "Seedance 2.0 Fast",
    ratio: "3:4",
    tags: ["分镜", "脚本表", "前期"],
    featured: false,
    hot: 80,
    prompt:
      "你是一位资深广告导演。为「城市骑行」主题 30 秒品牌片撰写分镜脚本,输出六行表格,列包含:镜号、景别、运镜、时长(秒)、画面描述、声音设计。要求:开场 3 秒内出现品牌记忆点;至少一次速度对比剪辑;结尾镜头留 2 秒静帧给 Logo;画面描述需具体到光线与色温,禁止抽象形容词。",
    structure: [
      { part: "角色设定", text: "资深广告导演" },
      { part: "输出格式", text: "六行表格:镜号/景别/运镜/时长/画面/声音" },
      { part: "硬性约束", text: "3s 记忆点、速度对比剪辑、2s Logo 静帧" },
      { part: "文风约束", text: "光线色温具体化,禁抽象形容词" },
    ],
    tips: ["表格列名写得越死,输出越稳定。", "拿到脚本后可逐镜喂给文生视频模型执行。"],
  },
  {
    id: "v6",
    board: "video",
    cat: "数字人口播",
    title: "知识口播数字人|演播室微动作",
    desc: "数字主播口播模板:固定中景机位,含眨眼、点头、手势节奏的微动作描述,降低恐怖谷。",
    cover: img("professional asian female digital avatar presenter in modern studio, medium shot, soft key light, teleprompter reflection in eyes, broadcast quality", "portrait_4_3"),
    tool: "即梦 AI",
    model: "Seedance 2.0 Fast",
    ratio: "9:16",
    tags: ["数字人", "口播", "微动作"],
    featured: false,
    hot: 85,
    prompt:
      "15 秒数字人口播镜头,竖屏。现代演播室背景虚化,女性主播固定中景机位直视镜头;微动作节奏:每 4 秒自然眨眼一次,句读处轻微点头,说到重点时右手抬起做一枚开放式手势后收回;口型与语速匹配中文播报;主光为左前 45 度柔光,发丝带轮廓光;肤色真实有毛孔质感,禁磨皮塑料感。",
    structure: [
      { part: "机位", text: "固定中景、直视镜头、背景虚化" },
      { part: "微动作脚本", text: "4s 眨眼 / 句读点头 / 重点开放式手势" },
      { part: "布光", text: "左前 45° 柔光 + 发丝轮廓光" },
      { part: "质感红线", text: "真实毛孔,禁磨皮塑料感" },
    ],
    tips: ["微动作按秒写死,是去恐怖谷的关键。", "口播文案单独配音,视频模型只负责表演。"],
  },
  {
    id: "v7",
    board: "video",
    cat: "产品广告",
    title: "腕表微距广告|光刃扫过表盘",
    desc: "奢侈品腕表 5 秒广告:微距环绕 + 一道光刃扫过表盘点燃金属拉丝纹理。",
    cover: img("luxury watch macro commercial shot, light blade sweeping across dial revealing brushed metal texture, black velvet background, dramatic chiaroscuro", "portrait_4_3"),
    tool: "Vidu",
    model: "Seedance 2.5",
    ratio: "1:1",
    tags: ["产品广告", "微距", "奢侈品"],
    featured: false,
    hot: 87,
    prompt:
      "5 秒奢侈品腕表广告镜头,方形画幅。微距机位绕表盘缓慢环绕 15 度;第 2 秒一道窄光刃自左向右扫过表盘,扫过之处金属拉丝纹理与刻度高光依次被点燃;秒针持续走动,蓝宝石表镜带一层极淡反射;背景黑色丝绒,明暗对比强烈;结尾光刃出画,表盘归于一点冷光。",
    structure: [
      { part: "机位", text: "微距环绕 15°,缓慢" },
      { part: "核心动势", text: "第 2s 光刃扫过,纹理依次点燃" },
      { part: "细节真实", text: "秒针走动、表镜淡反射" },
      { part: "收尾", text: "光刃出画,留一点冷光" },
    ],
    tips: ["单一光事件 + 单一机位运动 = 高级感公式。", "方形画幅适配朋友圈与商城主图视频位。"],
  },
  {
    id: "v8",
    board: "video",
    cat: "动画风格",
    title: "皮克斯风短片镜头|暖光情绪戏",
    desc: "3D 动画短片镜头:小机器人第一次看见雨,暖光情绪表演,含表情节拍描述。",
    cover: img("pixar style 3d animated short film still, cute little robot seeing rain for the first time, warm rim light, emotional expression, cozy suburban street", "portrait_4_3"),
    tool: "Vidu",
    model: "Seedance 2.0 Fast VIP",
    ratio: "16:9",
    tags: ["3D动画", "皮克斯风", "情绪表演"],
    featured: false,
    hot: 83,
    prompt:
      "7 秒 3D 动画短片镜头,皮克斯风格。郊区屋檐下,小机器人第一次遇见雨:起初光学眼缩小、身体后仰(0-2s);伸出一根手指接雨滴,雨滴在指尖溅开(2-4s);光学眼放大成圆形、胸口指示灯由蓝转暖橙,原地转了一圈(4-7s);毛发级金属磨损细节,暖色轮廓光,背景雨幕虚化成光点;表演节奏先抑后扬。",
    structure: [
      { part: "风格", text: "皮克斯级 3D,金属磨损细节" },
      { part: "表演节拍", text: "0-2s 后仰 / 2-4s 接雨 / 4-7s 转圈,灯色蓝转橙" },
      { part: "光与景深", text: "暖轮廓光,雨幕虚化光点" },
    ],
    tips: ["把表演拆成秒级节拍,角色才「会演戏」。", "指示灯颜色变化是低成本的情绪符号。"],
  },
];

/* 封面按各卡自身提示词正文生成(截取前 200 字) */
SEED_PROMPTS.forEach((p) => {
  p.cover = img((p.prompt || "").slice(0, 200), "portrait_4_3");
});
