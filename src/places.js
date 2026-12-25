// 地標座標、在地介紹、任務設定（座標 = 真實公尺 × 0.5）
import { FREEWAY, ICS, IRON, bridgePoint, fwPos } from './geo.js';

// 延平路東段走向（東北東），南側法線
const N = [0.518, 0.855];
const off = (x, z, d) => [x + N[0] * d, z + N[1] * d];

export function buildPlaces() {
  const view = bridgePoint(112), gate = bridgePoint(-6);
  const ironView = bridgePoint(60, 0, IRON), { n, s } = FREEWAY.plaza, [A, B] = ICS, ringN = fwPos(n.s - 14, 40), ringS = fwPos(s.s + 14, -40), [sx, sz, sh] = fwPos(s.s - 20, -30);
  if (SHOPS.length < 3) SHOPS.push({ id: 'sv_s', city: 1, bare: true, name: '西螺服務區 南下補給站', addr: '國道一號 229K 南下', pos: [ringS[0], ringS[1]], ring: [ringS[0], ringS[1]] }, { id: 'sv_n', city: 1, bare: true, name: '西螺服務區 北上補給站', addr: '國道一號 229K 北上', pos: [ringN[0], ringN[1]], ring: [ringN[0], ringN[1]] });
  const soyRoad = [46.5, -32.4], mkRoad = [16.1, -14.0];
  const face = (x, z) => Math.atan2(x, z); // 模型正面 +Z 轉向
  return [
    { id: 'bridge', no: 1, icon: '🌉', color: '#d93025', name: '西螺大橋', addr: '大橋路／建興路北端', pos: view, trigger: view, radius: 13,
      spawn: gate, heading: Math.atan2(view[0] - gate[0], view[1] - gate[1]),
      desc: '1953 年通車的紅色鋼桁架大橋，橫跨濁水溪、連接雲林西螺與彰化溪州。通車時曾有「遠東第一大橋」之稱，是西螺最具代表性的地標。' },
    { id: 'butterfly', no: 2, icon: '🦋', color: '#188038', name: '西螺蝴蝶公園', addr: '西螺大橋南端東側河濱', pos: [-132, -182], rot: 0, trigger: [-132, -169], radius: 11,
      model: 'butterfly_pavilion.glb', spawn: [-132, -152], heading: Math.PI,
      desc: '西螺大橋旁的河濱綠地，以蝴蝶地景為主題。秋冬時節，濁水溪灘地的甜根子草一片銀白，是散步、放風箏與看夕陽的好地方。' },
    { id: 'soy', no: 3, icon: '🏺', color: '#8d5524', name: '丸莊醬油觀光工廠', addr: '延平路 25 號', pos: off(...soyRoad, 15), rot: face(-N[0], -N[1]), trigger: off(...soyRoad, 2.5), radius: 10,
      model: 'soy_sauce_factory.glb', spawn: [59.5, -40.4], heading: Math.atan2(-33, 20),
      desc: '創立於 1909 年的老字號醬油廠。西螺水質與日照適合釀造，黑豆在大陶甕中經長時間日曬發酵，釀出甘醇的壺底蔭油。' },
    { id: 'market', no: 4, icon: '🏮', color: '#e8710a', name: '西螺東市場', addr: '延平路 47 號', pos: off(...mkRoad, 14), rot: face(-N[0], -N[1]), trigger: off(...mkRoad, 2.5), radius: 10,
      model: 'east_market.glb', spawn: [29, -21.8], heading: Math.atan2(-33, 20),
      desc: '延平老街旁的老市場，保留木構屋架與紅磚攤屋，整修後進駐文創小店，是逛老街時歇腳、挑伴手禮的好去處。' },
    { id: 'oldstreet', no: 5, icon: '🏛️', color: '#9334e6', name: '延平老街文化館', addr: '延平路中段', pos: [-24.6, 3.6], trigger: [-20.8, 9.6], radius: 9,
      spawn: [-6, 0], heading: Math.atan2(-17, 11),
      desc: '延平老街留有大量 1930 年代的街屋，洗石子立面、圓拱窗與裝飾藝術風格山牆連成一氣。文化館由老屋整修而成，介紹西螺的歷史與街屋故事。' },
    { id: 'fuxing', no: 6, icon: '🛕', color: '#c5221f', name: '西螺福興宮', addr: '延平路 180 號', pos: [-124, 16.7], rot: 0, trigger: [-124, 35.5], radius: 11,
      model: 'fuxing_temple.glb', spawn: [-100, 41], heading: Math.atan2(-1, 0.05),
      desc: '主祀媽祖，信眾稱「太平媽」，是西螺在地的信仰中心。大甲媽祖遶境進香時常在此駐駕，廟埕人潮與陣頭熱鬧非凡。' },
    { id: 'station', icon: '🚌', color: '#1a73e8', name: '西螺轉運站', addr: '中山路與公正路口', pos: [-48.5, 94], rot: -Math.PI / 2, trigger: [-58.5, 92], radius: 10,
      spawn: [-59, 84], heading: 0, desc: '往來雲林與各大城市的客運在此停靠，是搭車來西螺旅行的門戶。' },
    { id: 'guangfu', icon: '⛩️', color: '#c5221f', name: '西螺廣福宮', addr: '新街路 32 號', pos: [101.5, 277], rot: -Math.PI / 2, trigger: [86, 277], radius: 11,
      model: 'fuxing_temple.glb', scale: 0.78, spawn: [80.5, 262], heading: 0.2, desc: '位在新街路的媽祖廟，當地人稱「新街媽」，是鎮南側的信仰中心。' },
    // ---- 虎尾 ----
    { id: 'circle', city: 1, icon: '⛲', color: '#0b8fa3', name: '虎尾圓環', addr: '光復路／民生路口', pos: [144.3, 660], trigger: [144.3, 660], radius: 19,
      spawn: [108, 651.6], heading: 1.48, desc: '虎尾市區的門面圓環，中央噴泉立著布袋戲人物素還真的造型地標。繞一圈，就能通往鎮上每一條大路。' },
    { id: 'puppet', city: 1, icon: '🎭', color: '#a3341f', name: '雲林布袋戲館', addr: '林森路一段', pos: [-55.7, 685.8], rot: 0.443, trigger: [-50.1, 697.5], radius: 10,
      model: 'huwei_puppet_museum.glb', spawn: [-36.2, 694.2], heading: -1.127, desc: '日治時期的郡役所改建而成，紅磚與黑瓦的老官廳裡，現在住著一尊尊掌中戲偶。虎尾是布袋戲的重鎮，這裡就是它的客廳。' },
    { id: 'office', city: 1, icon: '🏢', color: '#5f6b7a', name: '虎尾合同廳舍', addr: '林森路與公安路口', pos: [-61, 731], rot: -1.119, trigger: [-71.8, 736.2], radius: 10,
      model: 'huwei_joint_office.glb', spawn: [-79.7, 724.5], heading: 0.451, desc: '日治時期幾個機關共用的聯合辦公廳，轉角的高塔曾是鎮上的瞭望制高點。老建築整修後，變成了看書喝咖啡的地方。' },
    { id: 'sugar', city: 1, icon: '🏭', color: '#7a4a1e', name: '虎尾糖廠', addr: '中山路南端', pos: [110.1, 1008.6], rot: -1.094, trigger: [95.9, 1015.9], radius: 12,
      model: 'huwei_sugar_factory.glb', spawn: [77.9, 996.4], heading: 0.468, desc: '虎尾因糖興起，高聳的煙囪和五分車鐵道就是證據。製糖季節一到，整個鎮南都聞得到甜味，廠邊的冰品部也很有人氣。' },
    { id: 'iron', city: 1, icon: '🌁', color: '#46606e', name: '虎尾鐵橋', addr: '中山路底・跨虎尾溪', pos: ironView, trigger: ironView, radius: 13,
      spawn: [115.7, 1085], heading: 0.139, desc: '當年載運甘蔗的五分車就從這座鋼桁架鐵橋跨過虎尾溪。鐵道功成身退後，老橋留了下來，成為鎮南最有味道的風景。' },
    { id: 'hsr', city: 1, icon: '🚄', color: '#e0701c', name: '高鐵雲林站', addr: '高鐵大道', pos: [-338.5, 470.4], rot: 1.631, trigger: [-321.5, 469.4], radius: 11,
      model: 'huwei_hsr_station.glb', spawn: [-316.4, 444], heading: 0.07, desc: '2015 年 12 月啟用的高鐵車站，讓雲林到台北、高雄的距離一下子縮短了。跳上末班車，今晚就能離開雲林。' },
    { id: 'service', city: 2, icon: '🍱', color: '#0c8a5a', name: '西螺服務區 229K', addr: '國道一號 229K', pos: [(ringS[0] + ringN[0]) / 2, (ringS[1] + ringN[1]) / 2], trigger: [sx, sz], alt: fwPos(n.s + 20, 30).slice(0, 2), radius: 11,
      spawn: fwPos(s.s - 62, -30).slice(0, 2), heading: sh, desc: '國道一號上的雙廣場服務區，南下、北上各有一座。停車場邊賣的是在地蔬菜、醬油和麻糬，跑長途的司機都習慣在這裡喘口氣。' },
    { id: 'ic230', city: 2, icon: '🛣️', color: '#1f8f4f', name: '西螺交流道 230K', addr: '興農東路・台 1 線聯絡道', pos: [525, 243], trigger: [522, 239.6], radius: 9,
      spawn: [500, 236.8], heading: 1.4, desc: '從西螺市區沿興農東路往東，就會接上國道一號。蔬菜一車一車從這裡上高速公路，天亮前送到全台灣的市場。' },
    { id: 'ic235', city: 2, icon: '🛣️', color: '#1f8f4f', name: '虎尾交流道 235K', addr: '縣道 145 乙線（斗六聯絡道）', pos: [B.w[0] - 26, B.w[1] - 4], trigger: [B.w[0] - 26, B.w[1] - 1.6], radius: 9,
      spawn: [B.w[0] - 50, B.w[1] - 4], heading: 1.45, desc: '和高鐵雲林站在同一條緯線上，沿縣道 145 乙線往西就是高鐵特定區，往西南則接到虎尾市區的圓環。' },
  ];
}

/** 到地標打卡點的距離；服務區南下、北上兩側都算 */
export const placeDist = (p, pos) => Math.min(Math.hypot(p.trigger[0] - pos.x, p.trigger[1] - pos.z), p.alt ? Math.hypot(p.alt[0] - pos.x, p.alt[1] - pos.z) : 1e9);

/** 🔧 雲林保修改裝廠：開進青藍光圈 → 修滿、換漆、消星 */
export const SHOPS = [
  { id: 'fix0', city: 0, name: '雲林保修改裝廠 西螺店', addr: '中山路', pos: [-148.9, 98.9], rot: 0.008 },
  { id: 'fix1', city: 1, name: '雲林保修改裝廠 虎尾店', addr: '林森路一段', pos: [23.7, 596.9], rot: 0.878 },
].map((s) => ({ ...s, ring: [s.pos[0] + Math.sin(s.rot) * 8.4, s.pos[1] + Math.cos(s.rot) * 8.4] }));

export const MISSIONS = [
  { place: 'bridge', title: '遠東第一紅橋', goal: '騎上西螺大橋觀景段打卡', reward: '紅橋打卡章', stamp: '🌉', story: '風從濁水溪面吹來，紅色桁架一格一格往後退。橋下的甜根子草正開得一片銀白，你在橋上按下快門，西螺巡禮正式開始！' },
  { place: 'butterfly', title: '河濱花海尋寶', goal: '前往蝴蝶公園領取風箏紀念章', reward: '西螺風箏紀念章', stamp: '🪁', story: '大蝴蝶展翅停在草坪上，孩子們拉著風箏奔跑。志工笑著遞給你一枚風箏紀念章：「風很好，等等記得回來放！」' },
  { place: 'soy', title: '百年黑豆醇香', goal: '到丸莊醬油曬甕場取貨', reward: '手工壺底蔭油禮盒', stamp: '🏺', story: '曬甕場上一排排陶甕在太陽下靜靜發酵，空氣裡都是豆香。禮盒放進後車箱，今天的伴手禮任務完成一半了。' },
  { place: 'market', title: '木構文創市集', goal: '逛逛西螺東市場', reward: '西螺麻糬與手作明信片', stamp: '🍡', story: '木屋架下的燈串亮著暖光，攤位飄來麻糬香。你挑了一張手作明信片，把今天的紅橋畫面寫了進去。' },
  { place: 'oldstreet', title: '巴洛克洋樓巡禮', goal: '抵達延平老街文化館蓋章', reward: '老街街屋紀念章', stamp: '🏛️', story: '抬頭是一整排洗石子山牆，低頭是磚紅鋪面。吃一碗在地碗粿，再到文化館蓋下街屋紀念章。' },
  { place: 'fuxing', title: '太平媽祖祈福', goal: '把伴手禮與香火送到福興宮廟埕', reward: '「西螺在地通」稱號', stamp: '🧧', story: '伴手禮擺上供桌，香煙裊裊升起。廟埕的紅燈籠一盞盞點亮，煙火在燕尾脊上空綻放。媽祖保佑，平安順遂！' },
  { place: 'guangfu', title: '老大媽請安', goal: '到西螺廣福宮走走，向老大媽請安', reward: '老大媽平安符', stamp: '🏮', story: '新街路的老廟安安靜靜，香火卻從沒斷過。廟埕的阿公朝你點點頭：「有來就好，平安就是福氣。」' },
  { place: 'station', title: '西螺出發章', goal: '回到西螺轉運站蓋出發章', reward: '出發紀念章', stamp: '🚌', story: '客運一班一班開出去，往台北、往台中，也往虎尾。你把油箱加滿，下一站是南邊的糖都。' },
  { place: 'circle', title: '素還真守圓環', goal: '沿縣道 145 線南下，到虎尾圓環看布袋戲噴泉', reward: '圓環紀念章', stamp: '⛲', story: '水柱在燈光裡開成一朵花，素還真手持拂塵站在正中央。車流繞著圓環轉，虎尾的夜就從這裡開始。' },
  { place: 'puppet', title: '掌中乾坤', goal: '參觀雲林布袋戲館', reward: '布袋戲偶名片', stamp: '🎭', story: '紅磚洋樓以前是郡役所，現在滿屋子都是尪仔。老師傅把手一翻，木偶在你眼前轉了三圈，穩穩落地。' },
  { place: 'office', title: '登上火警瞭望樓', goal: '到虎尾合同廳舍打卡', reward: '合同廳舍書籤', stamp: '🗼', story: '高高的瞭望樓曾經看顧全鎮的火警。現在樓下飄著書香和咖啡香，你買了一張書籤，夾進地圖裡。' },
  { place: 'sugar', title: '糖都的甜味', goal: '到虎尾糖廠吃一枝冰', reward: '糖廠枝仔冰', stamp: '🍧', story: '煙囪、鐵軌、五分車，還有一枝化得很快的紅豆冰。平交道的鐘聲噹噹響起，你退後一步，讓小火車先走。' },
  { place: 'iron', title: '鐵橋夕照', goal: '開上虎尾鐵橋看溪景', reward: '鐵橋寫真', stamp: '🌁', story: '鋼桁架的影子一格一格落在橋面上。虎尾溪在腳下慢慢流，當年載甘蔗的五分車，就是從這裡過河的。' },
  { place: 'hsr', title: '下一站，雲林', goal: '到高鐵雲林站，完成雙城巡禮', reward: '「雲林通」稱號', stamp: '🚄', story: '白色列車滑進月台，風把一路的塵土都吹散。從西螺大橋到高鐵站，兩座小鎮的地標你都走過了。雲林，隨時歡迎你回來。' },
  { place: 'ic230', title: '上國道囉', goal: '沿興農東路往東，到西螺交流道', reward: '國道里程牌鑰匙圈', stamp: '🛣️', story: '綠底白字的指標從頭頂掠過，匝道繞上高架，六線道在眼前打開。握好方向盤，接下來只有風聲。' },
  { place: 'service', title: '服務區喘口氣', goal: '開進西螺服務區 229K', reward: '服務區限定蔬菜餅乾', stamp: '🍱', story: '大貨車一排一排停得整整齊齊，司機捧著熱湯麵坐在遮雨棚下。你買了一包蔬菜餅乾，順手把油箱補滿。' },
  { place: 'ic235', title: '南下虎尾', goal: '從國道一號到虎尾交流道', reward: '國道通行紀念章', stamp: '🚦', story: '下了匝道就是縣道 145 乙線，往西一路直直通到高鐵站。國道、縣道、省道，雲林的路你已經都認得了。' },
];
