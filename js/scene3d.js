/**
 * 桃園市立楊梅高級中等學校 — 擬真 3D 校園與最新消息空間化引擎
 * 技術棧：Three.js (WebGLRenderer, OrbitControls, Raycaster, CanvasTexture, 頂點波浪動畫) + GSAP 運鏡與角色互動動畫
 */

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CAMPUS_ZONES } from "./news-service.js";

// 校園可互動師生角色設定
export const CAMPUS_CHARACTERS = [
  {
    id: "char_principal",
    name: "林校長",
    role: "校長室・全校總覽導覽員",
    zoneId: "admin_center",
    position: [-5.5, 0, 15.5],
    facing: 0.25,
    shirtColor: "#1e3a8a",
    pantsColor: "#1e293b",
    hairColor: "#27272a",
    accessory: "tie",
    greeting: "歡迎蒞臨桃園市立楊梅高中 3D 梅岡校園！最近 30 天全校共有超過三百則最新校務、教學與活動訊息，點擊任一建築或公告即可飛往檢視細節。",
  },
  {
    id: "char_academic",
    name: "陳教務主任",
    role: "教務處・試務與教學組",
    zoneId: "admin_center",
    position: [7.8, 0, 16.2],
    facing: -0.35,
    shirtColor: "#0284c7",
    pantsColor: "#334155",
    hairColor: "#1f2937",
    accessory: "glasses",
    greeting: "期末考程表、命題範圍與 115 學年度第 2 學期高三多元選修編班一覽表都已公告囉！請留意試務組與教學組最新通知。",
  },
  {
    id: "char_driver",
    name: "張司機大哥",
    role: "學生專車專區・校門交通導護",
    zoneId: "gate_transport",
    position: [9.5, 0, 36.2],
    facing: -0.5,
    shirtColor: "#f59e0b",
    pantsColor: "#1e293b",
    hairColor: "#3f3f46",
    accessory: "cap",
    greeting: "同學早安！高獅路 5 號校門口的智慧候車亭正在輪播新學期預估專車路線票價公告，需要我現在示範專車進站停靠嗎？",
  },
  {
    id: "char_club",
    name: "社長小梅同學",
    role: "學務處活動組・社團聯合會代表",
    zoneId: "student_health",
    position: [-23.5, 0, 16.5],
    facing: 0.4,
    shirtColor: "#10b981",
    pantsColor: "#1e3a5f",
    hairColor: "#292524",
    accessory: "badge",
    greeting: "最近活動組轉知超多精彩的大學寒假營隊，而且「梅高日常」校園生活資訊整合平台也正式上線了，快來學務與健康館看看！",
  },
  {
    id: "char_counselor",
    name: "張輔導老師",
    role: "輔導室・圖書與生涯規劃導航",
    zoneId: "library_counseling",
    position: [23.0, 0, 16.5],
    facing: -0.45,
    shirtColor: "#a855f7",
    pantsColor: "#312e81",
    hairColor: "#451a03",
    accessory: "book",
    greeting: "想了解理想大學科系嗎？輔導室近期舉辦「走進理想科系：學長姐經驗導航」講座，圖書館也有豐富的線上電子書資源喔！",
  },
  {
    id: "char_maker",
    name: "創客阿哲同學",
    role: "實習處・實驗研究與設備創客代表",
    zoneId: "tech_workshop",
    position: [-19.5, 0, -14.0],
    facing: 0.35,
    shirtColor: "#f43f5e",
    pantsColor: "#1e293b",
    hairColor: "#18181b",
    accessory: "goggles",
    greeting: "你看這台多關節工業機械手臂正自動運轉中！設備組、實驗研究組與實習處最近發佈了許多 AI 空間設計工作坊與科學競賽資訊！",
  },
  {
    id: "char_runner",
    name: "田徑隊長阿翔",
    role: "體育組・梅高運動代表隊與榮譽榜",
    zoneId: "sports_honor",
    position: [20.0, 0, -15.0],
    facing: 0,
    shirtColor: "#eab308",
    pantsColor: "#0f172a",
    hairColor: "#1c1917",
    accessory: "headband",
    isRunner: true,
    greeting: "梅高體育班與各代表隊每天都在紅藍 PU 跑道揮灑汗水！點擊榮譽廣場可以查看體育組最新賽事與全校榮譽榜捷報！",
  },
];

// 四時段環境光照預設值
const LIGHTING_PRESETS = {
  day: {
    label: "晴朗白晝",
    skyBg: 0xdbeafe,
    fogColor: 0xdbeafe,
    fogDensity: 0.0042,
    hemiSky: 0xf0f9ff,
    hemiGround: 0x5c7cfa,
    hemiIntensity: 1.05,
    sunColor: 0xfffbeb,
    sunIntensity: 2.1,
    sunPos: [48, 68, 42],
    windowEmissive: 0.08,
    lampIntensity: 0,
    starsOpacity: 0,
  },
  morning: {
    label: "梅岡晨曦",
    skyBg: 0xffedd5,
    fogColor: 0xfde68a,
    fogDensity: 0.0052,
    hemiSky: 0xfef3c7,
    hemiGround: 0x64748b,
    hemiIntensity: 0.95,
    sunColor: 0xfdba74,
    sunIntensity: 1.85,
    sunPos: [72, 34, 24],
    windowEmissive: 0.25,
    lampIntensity: 0.3,
    starsOpacity: 0,
  },
  sunset: {
    label: "黃金夕照",
    skyBg: 0x4c1d95,
    fogColor: 0x7c2d12,
    fogDensity: 0.0055,
    hemiSky: 0xfb923c,
    hemiGround: 0x312e81,
    hemiIntensity: 0.85,
    sunColor: 0xf97316,
    sunIntensity: 1.95,
    sunPos: [-68, 26, 35],
    windowEmissive: 0.72,
    lampIntensity: 1.2,
    starsOpacity: 0.35,
  },
  night: {
    label: "璀璨星夜",
    skyBg: 0x070d1f,
    fogColor: 0x09132c,
    fogDensity: 0.0058,
    hemiSky: 0x38bdf8,
    hemiGround: 0x0f172a,
    hemiIntensity: 0.42,
    sunColor: 0x93c5fd,
    sunIntensity: 0.55,
    sunPos: [-40, 55, -35],
    windowEmissive: 1.15,
    lampIntensity: 2.4,
    starsOpacity: 0.95,
  },
};

export class CampusScene3D {
  constructor({ container, labelsContainer, onSelectZone, onSelectCharacter, onSelectBillboardNews, onUserCameraInteract }) {
    this.container = container;
    this.labelsContainer = labelsContainer;
    this.onSelectZone = onSelectZone;
    this.onSelectCharacter = onSelectCharacter;
    this.onSelectBillboardNews = onSelectBillboardNews;
    this.onUserCameraInteract = onUserCameraInteract;

    this.gsap = window.gsap;
    this.clock = new THREE.Clock();
    this.simSpeed = 1.0;
    this.lightingMode = "day";
    this.activeZoneId = null;

    this.newsItems = [];
    this.zoneCounts = {};
    this.billboardIndex = 0;
    this.billboardTimer = 0;

    // 動態運轉物件參照
    this.clickableMeshes = [];
    this.zoneGroups = new Map();
    this.zoneBeacons = new Map();
    this.zoneLabels = new Map();
    this.characterMap = new Map();
    this.characterLabels = new Map();
    this.windowMaterials = [];
    this.streetLampLights = [];
    this.streetLampBulbs = [];
    this.acFans = [];

    // 特殊動態設施
    this.schoolBus = null;
    this.busProgress = 0.12;
    this.busStopHold = 0;
    this.retractableGate = null;
    this.gateOpenRatio = 0.3;
    this.trafficLights = [];
    this.drone = null;
    this.robotArm = null;
    this.radarDish = null;
    this.windTurbineBlades = null;
    this.anemometer = null;
    this.flagGeometry = null;
    this.flagOriginalPos = null;
    this.fountainDrops = [];
    this.plumPetals = null;
    this.clockHands = [];
    this.schoolBellMesh = null;
    this.bellSwingTime = 0;
    this.trophyGroup = null;
    this.basketball = null;
    this.starsPoints = null;

    // LED 3D 顯示器 Canvas
    this.ledCanvas = null;
    this.ledCtx = null;
    this.ledTexture = null;
    this.busTickerCanvas = null;
    this.busTickerCtx = null;
    this.busTickerTexture = null;
    this.busTickerOffset = 0;

    // 效能監控
    this.fps = 60;
    this._frameCount = 0;
    this._fpsAccum = 0;
    this.triangleCount = 0;

    // 滑鼠射線互動
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this._pointerDownPos = { x: 0, y: 0 };
    this._hoveredTarget = null;

    this._initEngine();
    this._buildEnvironment();
    this._buildAllZones();
    this._buildDynamicVehiclesAndProps();
    this._buildCharacters();
    this._createDomLabels();
    this._bindEvents();
    this.setLightingMode("day", true);
    this._animate();
  }

  _initEngine() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(LIGHTING_PRESETS.day.skyBg);
    this.scene.fog = new THREE.FogExp2(LIGHTING_PRESETS.day.fogColor, LIGHTING_PRESETS.day.fogDensity);

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.5, 420);
    this.panoramaPos = new THREE.Vector3(0, 52, 84);
    this.panoramaTarget = new THREE.Vector3(0, 2, 4);
    this.camera.position.copy(this.panoramaPos);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(this.panoramaTarget);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.rotateSpeed = 0.78;
    this.controls.zoomSpeed = 0.95;
    this.controls.panSpeed = 0.8;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 155;
    this.controls.maxPolarAngle = Math.PI * 0.475; // 防止穿入地面以下
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };

    // 光源系統
    this.hemiLight = new THREE.HemisphereLight(0xf0f9ff, 0x475569, 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfffbeb, 2.1);
    this.sunLight.position.set(48, 68, 42);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 210;
    const d = 72;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
  }

  /**
   * 建立建築窗戶共用發光材質（隨晨昏日夜自動調整室內溫暖燈光）
   */
  _createWindowTexture(cols = 6, rows = 3, baseHex = "#1e3a5f", litHex = "#fde68a") {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(0, 0, 256, 128);

    const padX = 8;
    const padY = 8;
    const cellW = (256 - padX * (cols + 1)) / cols;
    const cellH = (128 - padY * (rows + 1)) / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const isLit = (r * 7 + c * 13) % 3 !== 0;
        ctx.fillStyle = isLit ? litHex : baseHex;
        ctx.fillRect(padX + c * (cellW + padX), padY + r * (cellH + padY), cellW, cellH);
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 2;
        ctx.strokeRect(padX + c * (cellW + padX), padY + r * (cellH + padY), cellW, cellH);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color(0xffedd5),
      emissiveIntensity: 0.1,
      roughness: 0.25,
      metalness: 0.2,
    });
    this.windowMaterials.push(mat);
    return mat;
  }

  _registerClickable(mesh, payload) {
    mesh.userData.interact = payload;
    this.clickableMeshes.push(mesh);
  }

  /**
   * 建置梅岡台地沙盤底座、周邊山林、高獅路道路、校園步道與星空路燈
   */
  _buildEnvironment() {
    const envGroup = new THREE.Group();

    // 1. 精緻微縮沙盤立體底座（致敬小鳥視角微縮城市質感）
    const plinthOuter = new THREE.Mesh(
      new THREE.BoxGeometry(118, 4.2, 108),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7, metalness: 0.15 })
    );
    plinthOuter.position.set(0, -2.3, 4);
    plinthOuter.receiveShadow = true;
    envGroup.add(plinthOuter);

    const plinthTrim = new THREE.Mesh(
      new THREE.BoxGeometry(120, 0.7, 110),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.45, metalness: 0.35 })
    );
    plinthTrim.position.set(0, -4.1, 4);
    envGroup.add(plinthTrim);

    // 底座正面立體銘牌：「桃園市立楊梅高級中等學校・梅岡 3D 校園」
    const plaqueCanvas = document.createElement("canvas");
    plaqueCanvas.width = 1024;
    plaqueCanvas.height = 128;
    const pCtx = plaqueCanvas.getContext("2d");
    pCtx.fillStyle = "#0f172a";
    pCtx.fillRect(0, 0, 1024, 128);
    pCtx.strokeStyle = "#f59e0b";
    pCtx.lineWidth = 6;
    pCtx.strokeRect(8, 8, 1008, 112);
    pCtx.fillStyle = "#fef3c7";
    pCtx.font = "bold 44px 'Microsoft JhengHei', 'Noto Sans TC', sans-serif";
    pCtx.textAlign = "center";
    pCtx.textBaseline = "middle";
    pCtx.fillText("桃園市立楊梅高級中等學校 ｜ 高獅路 5 號 3D 智慧校園", 512, 64);
    const plaqueTex = new THREE.CanvasTexture(plaqueCanvas);
    plaqueTex.colorSpace = THREE.SRGBColorSpace;
    const plaqueMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 3.4),
      new THREE.MeshBasicMaterial({ map: plaqueTex })
    );
    plaqueMesh.position.set(0, -2.1, 58.15);
    envGroup.add(plaqueMesh);

    // 2. 校園綠地草坪主地面
    const grassGround = new THREE.Mesh(
      new THREE.BoxGeometry(114, 0.5, 104),
      new THREE.MeshStandardMaterial({ color: 0x4d7c43, roughness: 0.92 })
    );
    grassGround.position.set(0, -0.25, 4);
    grassGround.receiveShadow = true;
    envGroup.add(grassGround);

    // 3. 校門外「高獅路」雙向柏油道路 + 斑馬線
    const roadCanvas = document.createElement("canvas");
    roadCanvas.width = 1024;
    roadCanvas.height = 256;
    const rCtx = roadCanvas.getContext("2d");
    rCtx.fillStyle = "#334155";
    rCtx.fillRect(0, 0, 1024, 256);
    // 雙黃線
    rCtx.fillStyle = "#facc15";
    rCtx.fillRect(0, 121, 1024, 5);
    rCtx.fillRect(0, 130, 1024, 5);
    // 車道白虛線與人行道邊線
    rCtx.fillStyle = "#e2e8f0";
    rCtx.fillRect(0, 14, 1024, 4);
    rCtx.fillRect(0, 238, 1024, 4);
    // 校門前斑馬線
    for (let y = 26; y < 230; y += 22) {
      rCtx.fillRect(465, y, 56, 12);
    }
    // 專車停靠格標線
    rCtx.strokeStyle = "#fbbf24";
    rCtx.lineWidth = 5;
    rCtx.strokeRect(545, 22, 170, 56);
    rCtx.fillStyle = "#fde68a";
    rCtx.font = "bold 26px 'Microsoft JhengHei', sans-serif";
    rCtx.fillText("梅高學生專車專用停靠區", 560, 58);

    const roadTex = new THREE.CanvasTexture(roadCanvas);
    roadTex.colorSpace = THREE.SRGBColorSpace;
    const roadMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(114, 13),
      new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.85 })
    );
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(0, 0.03, 47.5);
    roadMesh.receiveShadow = true;
    envGroup.add(roadMesh);

    // 4. 校園內部花崗岩主軸大道與十字步道網
    const plazaMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.78 });
    const mainAvenue = new THREE.Mesh(new THREE.BoxGeometry(14, 0.08, 30), plazaMat);
    mainAvenue.position.set(0, 0.04, 24);
    mainAvenue.receiveShadow = true;
    envGroup.add(mainAvenue);

    const crossWalk1 = new THREE.Mesh(new THREE.BoxGeometry(74, 0.08, 7.5), plazaMat);
    crossWalk1.position.set(0, 0.04, 16);
    crossWalk1.receiveShadow = true;
    envGroup.add(crossWalk1);

    const crossWalk2 = new THREE.Mesh(new THREE.BoxGeometry(72, 0.08, 6), plazaMat);
    crossWalk2.position.set(0, 0.04, -9);
    crossWalk2.receiveShadow = true;
    envGroup.add(crossWalk2);

    const leftPath = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.08, 32), plazaMat);
    leftPath.position.set(-22, 0.04, 2);
    leftPath.receiveShadow = true;
    envGroup.add(leftPath);

    const rightPath = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.08, 32), plazaMat);
    rightPath.position.set(22, 0.04, 2);
    rightPath.receiveShadow = true;
    envGroup.add(rightPath);

    // 5. 校園圍牆（高獅路正面圍牆與兩側綠籬）
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });
    const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.9 });
    for (const side of [-1, 1]) {
      const frontWall = new THREE.Mesh(new THREE.BoxGeometry(44, 1.8, 0.7), wallMat);
      frontWall.position.set(side * 31, 0.9, 39.2);
      frontWall.castShadow = true;
      frontWall.receiveShadow = true;
      envGroup.add(frontWall);

      const sideHedge = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.0, 82), hedgeMat);
      sideHedge.position.set(side * 54, 1.0, -2);
      sideHedge.castShadow = true;
      envGroup.add(sideHedge);
    }
    const backHedge = new THREE.Mesh(new THREE.BoxGeometry(108, 2.4, 1.6), hedgeMat);
    backHedge.position.set(0, 1.2, -43);
    backHedge.castShadow = true;
    envGroup.add(backHedge);

    // 6. 梅岡台地背景緩坡丘陵與校內外景觀樹木群
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x2f5e35, roughness: 0.95 });
    const hillPositions = [
      [-38, -40, 16, 7],
      [-10, -41, 20, 8.5],
      [25, -40, 18, 7.2],
      [44, -38, 14, 6.5],
    ];
    for (const [hx, hz, hr, hh] of hillPositions) {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(hr, hh, 9), hillMat);
      hill.position.set(hx, hh * 0.42, hz);
      envGroup.add(hill);
    }

    // 種植一般翠綠樟樹/榕樹與粉白梅花樹
    const greenTreeCoords = [
      [-46, 36], [-36, 36], [-24, 36], [24, 36], [36, 36], [46, 36],
      [-48, 22], [-48, 4], [-48, -16], [-48, -32],
      [48, 22], [48, 4], [48, -16], [48, -32],
      [-13, 28], [13, 28], [-14, -7], [10, -7],
    ];
    for (const [tx, tz] of greenTreeCoords) {
      envGroup.add(this._createTree(tx, tz, false));
    }

    // 梅岡特色粉白梅花樹林（集中於圖書鐘樓梅園與行政廣場兩側）
    const plumTreeCoords = [
      [35, 19], [41, 16], [38, 23], [21, 21], [-19, 21], [15, 20], [-15, 20],
    ];
    for (const [px, pz] of plumTreeCoords) {
      envGroup.add(this._createTree(px, pz, true));
    }

    // 7. 校園智慧路燈（夕照與星夜自動點亮光球與點光源）
    const lampCoords = [
      [-8, 32], [8, 32], [-8, 20], [8, 20],
      [-18, 13], [18, 13], [-18, -6], [18, -6],
    ];
    lampCoords.forEach(([lx, lz], idx) => {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.16, 4.6, 8),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 })
      );
      pole.position.set(lx, 2.3, lz);
      pole.castShadow = true;
      envGroup.add(pole);

      const bulbMat = new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xfbbf24,
        emissiveIntensity: 0,
      });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 12), bulbMat);
      bulb.position.set(lx, 4.7, lz);
      envGroup.add(bulb);
      this.streetLampBulbs.push(bulbMat);

      // 隔盞配置真實 PointLight 兼顧光影美感與高幀率
      if (idx % 2 === 0) {
        const pt = new THREE.PointLight(0xfbbf24, 0, 22, 1.6);
        pt.position.set(lx, 4.5, lz);
        envGroup.add(pt);
        this.streetLampLights.push(pt);
      }
    });

    // 8. 星夜粒子穹頂
    const starCount = 420;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.42;
      const r = 165 + Math.random() * 30;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi) + 15;
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xf8fafc,
      size: 1.15,
      transparent: true,
      opacity: 0,
    });
    this.starsPoints = new THREE.Points(starGeo, starMat);
    this.scene.add(this.starsPoints);

    this.scene.add(envGroup);
  }

  _createTree(x, z, isPlum = false) {
    const g = new THREE.Group();
    const scale = 0.85 + ((Math.abs(x * 13 + z * 7) % 5) * 0.08);
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24 * scale, 0.36 * scale, 2.2 * scale, 7),
      new THREE.MeshStandardMaterial({ color: isPlum ? 0x4a2c2a : 0x5c4033, roughness: 0.9 })
    );
    trunk.position.y = 1.1 * scale;
    trunk.castShadow = true;
    g.add(trunk);

    const foliageColor = isPlum ? 0xf9a8d4 : 0x2d6a4f;
    const subColor = isPlum ? 0xfce7f3 : 0x40916c;

    const c1 = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.55 * scale, 1),
      new THREE.MeshStandardMaterial({ color: foliageColor, roughness: 0.8 })
    );
    c1.position.set(0, 2.8 * scale, 0);
    c1.castShadow = true;
    g.add(c1);

    const c2 = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.1 * scale, 1),
      new THREE.MeshStandardMaterial({ color: subColor, roughness: 0.8 })
    );
    c2.position.set(0.65 * scale, 3.3 * scale, 0.4 * scale);
    c2.castShadow = true;
    g.add(c2);

    g.position.set(x, 0, z);
    return g;
  }

  /**
   * 建置校園六大主題館舍與其專屬動態設施
   */
  _buildAllZones() {
    this._buildZoneGateTransport();
    this._buildZoneAdminCenter();
    this._buildZoneStudentHealth();
    this._buildZoneLibraryCounseling();
    this._buildZoneTechWorkshop();
    this._buildZoneSportsHonor();

    // 為每個館舍建立 3D 懸浮菱形訊息信標（News Beacon）
    for (const zone of CAMPUS_ZONES) {
      const beaconGroup = new THREE.Group();
      const color = new THREE.Color(zone.color);
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.95, 0),
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.55,
          roughness: 0.2,
          metalness: 0.4,
        })
      );
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.35, 0.08, 8, 28),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75 })
      );
      ring.rotation.x = Math.PI / 2;
      beaconGroup.add(crystal, ring);

      const baseH = zone.id === "gate_transport" ? 8.5 : zone.id === "library_counseling" ? 18.2 : 13.8;
      beaconGroup.position.set(zone.position[0], baseH, zone.position[2]);
      this._registerClickable(crystal, { type: "zone", zoneId: zone.id });
      this.scene.add(beaconGroup);
      this.zoneBeacons.set(zone.id, { group: beaconGroup, crystal, ring, baseY: baseH });
    }
  }

  // ① 校門警衛室與高獅路專車候車區
  _buildZoneGateTransport() {
    const zoneId = "gate_transport";
    const group = new THREE.Group();

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.45 });

    // 校門雙主柱與拱樑
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 5.6, 1.8), pillarMat);
      pillar.position.set(side * 7.8, 2.8, 39.2);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      this._registerClickable(pillar, { type: "zone", zoneId });
      group.add(pillar);
    }

    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(18.5, 1.25, 2.1), accentMat);
    topBeam.position.set(0, 5.9, 39.2);
    topBeam.castShadow = true;
    this._registerClickable(topBeam, { type: "zone", zoneId });
    group.add(topBeam);

    // 校門橫匾文字貼圖
    const signCanvas = document.createElement("canvas");
    signCanvas.width = 512;
    signCanvas.height = 64;
    const sCtx = signCanvas.getContext("2d");
    sCtx.fillStyle = "#78350f";
    sCtx.fillRect(0, 0, 512, 64);
    sCtx.fillStyle = "#fef3c7";
    sCtx.font = "bold 32px 'Microsoft JhengHei', sans-serif";
    sCtx.textAlign = "center";
    sCtx.textBaseline = "middle";
    sCtx.fillText("桃園市立楊梅高級中等學校", 256, 33);
    const signTex = new THREE.CanvasTexture(signCanvas);
    signTex.colorSpace = THREE.SRGBColorSpace;
    const gateSign = new THREE.Mesh(
      new THREE.PlaneGeometry(13.5, 1.05),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    gateSign.position.set(0, 5.9, 40.28);
    group.add(gateSign);

    // 警衛室玻璃亭
    const guardHouse = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 3.4, 3.4),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 })
    );
    guardHouse.position.set(-10.8, 1.7, 37.2);
    guardHouse.castShadow = true;
    this._registerClickable(guardHouse, { type: "zone", zoneId });
    group.add(guardHouse);

    const guardGlass = new THREE.Mesh(
      new THREE.BoxGeometry(3.95, 1.3, 2.8),
      this._createWindowTexture(3, 1, "#0f172a", "#bae6fd")
    );
    guardGlass.position.set(-10.8, 2.1, 37.2);
    group.add(guardGlass);

    // 電動伸縮金屬校門（動態滑動縮放！）
    const gateBarsGroup = new THREE.Group();
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.75, roughness: 0.25 });
    const barFrame = new THREE.Mesh(new THREE.BoxGeometry(13.2, 1.45, 0.22), metalMat);
    barFrame.position.set(6.6, 0.85, 0);
    barFrame.castShadow = true;
    gateBarsGroup.add(barFrame);
    gateBarsGroup.position.set(-6.8, 0, 39.2);
    this.retractableGate = gateBarsGroup;
    group.add(gateBarsGroup);

    // 高獅路學生專車智慧候車亭 + 3D LED 跑馬燈顯示器
    const shelterGroup = new THREE.Group();
    const shelterRoof = new THREE.Mesh(
      new THREE.BoxGeometry(9.5, 0.28, 3.0),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5, roughness: 0.4 })
    );
    shelterRoof.position.set(0, 3.35, 0);
    shelterRoof.castShadow = true;
    this._registerClickable(shelterRoof, { type: "zone", zoneId });
    shelterGroup.add(shelterRoof);

    for (const sx of [-4.2, 4.2]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.35, 10), metalMat);
      post.position.set(sx, 1.67, -1.1);
      shelterGroup.add(post);
    }
    const bench = new THREE.Mesh(
      new THREE.BoxGeometry(6.5, 0.2, 0.7),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 })
    );
    bench.position.set(0, 0.65, -0.7);
    shelterGroup.add(bench);

    // 候車亭 LED 跑馬燈動態畫布
    this.busTickerCanvas = document.createElement("canvas");
    this.busTickerCanvas.width = 512;
    this.busTickerCanvas.height = 64;
    this.busTickerCtx = this.busTickerCanvas.getContext("2d");
    this.busTickerTexture = new THREE.CanvasTexture(this.busTickerCanvas);
    this.busTickerTexture.colorSpace = THREE.SRGBColorSpace;

    const tickerBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(8.2, 0.85),
      new THREE.MeshBasicMaterial({ map: this.busTickerTexture })
    );
    tickerBoard.position.set(0, 2.75, 0.45);
    this._registerClickable(tickerBoard, { type: "zone", zoneId });
    shelterGroup.add(tickerBoard);

    shelterGroup.position.set(16.5, 0, 40.8);
    group.add(shelterGroup);

    // 校門路口紅綠燈號誌（三色動態切換）
    const tlPole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 5.2, 10), metalMat);
    tlPole.position.set(-9.5, 2.6, 41.2);
    group.add(tlPole);
    const tlBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 1.75, 0.55),
      new THREE.MeshStandardMaterial({ color: 0x1e293b })
    );
    tlBox.position.set(-9.5, 4.7, 41.2);
    group.add(tlBox);

    const tlColors = [0xef4444, 0xfacc15, 0x22c55e];
    tlColors.forEach((hex, idx) => {
      const m = new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: idx === 2 ? 1.4 : 0.1 });
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), m);
      lamp.position.set(-9.5, 5.18 - idx * 0.48, 41.5);
      group.add(lamp);
      this.trafficLights.push(m);
    });

    this.zoneGroups.set(zoneId, group);
    this.scene.add(group);
  }

  // ② 梅岡行政大樓、中央噴水池、升旗台飄揚校旗與巨型 3D LED 最新消息電視牆
  _buildZoneAdminCenter() {
    const zoneId = "admin_center";
    const group = new THREE.Group();

    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.62 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.5 });
    const winMat = this._createWindowTexture(9, 4, "#1e3a8a", "#fef08a");

    // 行政大樓四層主體
    const mainBody = new THREE.Mesh(new THREE.BoxGeometry(24, 10.6, 9.5), wallMat);
    mainBody.position.set(0, 5.3, 4.5);
    mainBody.castShadow = true;
    mainBody.receiveShadow = true;
    this._registerClickable(mainBody, { type: "zone", zoneId });
    group.add(mainBody);

    // 前後玻璃窗面
    const frontWindows = new THREE.Mesh(new THREE.PlaneGeometry(21.6, 7.6), winMat);
    frontWindows.position.set(0, 5.8, 9.28);
    group.add(frontWindows);
    const backWindows = new THREE.Mesh(new THREE.PlaneGeometry(21.6, 7.6), winMat);
    backWindows.rotation.y = Math.PI;
    backWindows.position.set(0, 5.8, -0.28);
    group.add(backWindows);

    // 挑高入口門廳雨庇與四根古典現代圓柱
    const porticoRoof = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.6, 3.6), trimMat);
    porticoRoof.position.set(0, 4.2, 10.6);
    porticoRoof.castShadow = true;
    group.add(porticoRoof);

    for (const cx of [-3.4, -1.2, 1.2, 3.4]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 4.2, 12), wallMat);
      col.position.set(cx, 2.1, 12.0);
      col.castShadow = true;
      group.add(col);
    }

    // 屋頂女兒牆與太陽能光電板陣列 + 旋轉風速計
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(24.6, 0.7, 10.1), trimMat);
    roofTrim.position.set(0, 10.9, 4.5);
    group.add(roofTrim);

    const solarMat = new THREE.MeshStandardMaterial({ color: 0x172554, metalness: 0.7, roughness: 0.2 });
    for (let sx = -8; sx <= 8; sx += 4) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.12, 2.2), solarMat);
      panel.position.set(sx, 11.6, 4.5);
      panel.rotation.x = 0.35;
      group.add(panel);
    }

    // 屋頂風杯風速計（持續旋轉）
    const anemoGroup = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.8, 8), trimMat);
    pole.position.y = 0.9;
    anemoGroup.add(pole);
    const crossArm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.08), wallMat);
    crossArm.position.y = 1.75;
    const crossArm2 = crossArm.clone();
    crossArm2.rotation.y = Math.PI / 2;
    const rotor = new THREE.Group();
    rotor.add(crossArm, crossArm2);
    anemoGroup.add(rotor);
    anemoGroup.position.set(10.5, 11.2, 7.5);
    this.anemometer = rotor;
    group.add(anemoGroup);

    // 側牆冷氣室外機與旋轉風扇葉片
    for (let floor = 0; floor < 3; floor++) {
      const acBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.9, 1.2),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0 })
      );
      acBox.position.set(12.35, 2.6 + floor * 2.7, 5.5);
      group.add(acBox);

      const fan = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.65, 0.16),
        new THREE.MeshStandardMaterial({ color: 0x334155 })
      );
      const fan2 = fan.clone();
      fan2.rotation.x = Math.PI / 2;
      const fanGroup = new THREE.Group();
      fanGroup.add(fan, fan2);
      fanGroup.position.set(12.71, 2.6 + floor * 2.7, 5.5);
      group.add(fanGroup);
      this.acFans.push(fanGroup);
    }

    // 中央圓環多層噴水池 + 動態水滴粒子
    const fountainBase = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.5, 0.75, 28),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 })
    );
    fountainBase.position.set(0, 0.38, 22.5);
    fountainBase.receiveShadow = true;
    group.add(fountainBase);

    const waterPool = new THREE.Mesh(
      new THREE.CylinderGeometry(3.85, 3.85, 0.62, 28),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        roughness: 0.12,
        metalness: 0.3,
        transparent: true,
        opacity: 0.85,
      })
    );
    waterPool.position.set(0, 0.52, 22.5);
    group.add(waterPool);

    const fountainCenter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.85, 2.1, 16),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc })
    );
    fountainCenter.position.set(0, 1.1, 22.5);
    group.add(fountainCenter);

    // 建立 36 顆動態噴泉水珠
    const dropGeo = new THREE.SphereGeometry(0.13, 6, 6);
    const dropMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.88 });
    for (let i = 0; i < 36; i++) {
      const drop = new THREE.Mesh(dropGeo, dropMat);
      const angle = (i / 36) * Math.PI * 2;
      group.add(drop);
      this.fountainDrops.push({
        mesh: drop,
        angle,
        phase: Math.random(),
        speed: 0.65 + Math.random() * 0.35,
        radius: 2.3 + (i % 3) * 0.45,
      });
    }

    // 升旗台與頂點正弦波飄揚校旗
    const flagPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.16, 10.5, 10),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.8, roughness: 0.2 })
    );
    flagPole.position.set(-8.2, 5.25, 21.0);
    flagPole.castShadow = true;
    group.add(flagPole);

    const flagGeo = new THREE.PlaneGeometry(3.2, 2.0, 16, 8);
    this.flagGeometry = flagGeo;
    this.flagOriginalPos = Float32Array.from(flagGeo.attributes.position.array);

    const flagCanvas = document.createElement("canvas");
    flagCanvas.width = 256;
    flagCanvas.height = 160;
    const fCtx = flagCanvas.getContext("2d");
    fCtx.fillStyle = "#1d4ed8";
    fCtx.fillRect(0, 0, 256, 160);
    fCtx.fillStyle = "#f472b6";
    for (let a = 0; a < 5; a++) {
      const ang = (a / 5) * Math.PI * 2 - Math.PI / 2;
      fCtx.beginPath();
      fCtx.arc(128 + Math.cos(ang) * 26, 72 + Math.sin(ang) * 26, 18, 0, Math.PI * 2);
      fCtx.fill();
    }
    fCtx.fillStyle = "#fef08a";
    fCtx.beginPath();
    fCtx.arc(128, 72, 11, 0, Math.PI * 2);
    fCtx.fill();
    fCtx.fillStyle = "#ffffff";
    fCtx.font = "bold 22px 'Microsoft JhengHei', sans-serif";
    fCtx.textAlign = "center";
    fCtx.fillText("楊 梅 高 中", 128, 138);
    const flagTex = new THREE.CanvasTexture(flagCanvas);
    flagTex.colorSpace = THREE.SRGBColorSpace;

    const flagMesh = new THREE.Mesh(
      flagGeo,
      new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.6 })
    );
    flagMesh.position.set(-6.55, 9.3, 21.0);
    flagMesh.castShadow = true;
    group.add(flagMesh);

    // 巨型 3D 戶外全彩 LED 最新消息電視牆（即時輪播最近 30 天真實公告！）
    const boardGroup = new THREE.Group();
    const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 });
    for (const lx of [-3.4, 3.4]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.2, 10), legMat);
      leg.position.set(lx, 1.6, 0);
      leg.castShadow = true;
      boardGroup.add(leg);
    }
    const frame = new THREE.Mesh(new THREE.BoxGeometry(9.6, 5.4, 0.55), legMat);
    frame.position.set(0, 5.5, 0);
    frame.castShadow = true;
    boardGroup.add(frame);

    this.ledCanvas = document.createElement("canvas");
    this.ledCanvas.width = 768;
    this.ledCanvas.height = 432;
    this.ledCtx = this.ledCanvas.getContext("2d");
    this.ledTexture = new THREE.CanvasTexture(this.ledCanvas);
    this.ledTexture.colorSpace = THREE.SRGBColorSpace;

    const ledScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(8.95, 4.85),
      new THREE.MeshBasicMaterial({ map: this.ledTexture })
    );
    ledScreen.position.set(0, 5.5, 0.3);
    this._registerClickable(ledScreen, { type: "billboard" });
    boardGroup.add(ledScreen);

    boardGroup.position.set(11.8, 0, 20.5);
    boardGroup.rotation.y = -0.32;
    group.add(boardGroup);
    this._drawLedBillboard();

    this.zoneGroups.set(zoneId, group);
    this.scene.add(group);
  }

  // ③ 學務活動館、健康中心呼吸十字燈與社團戶外展演舞台
  _buildZoneStudentHealth() {
    const zoneId = "student_health";
    const group = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf0fdf4, roughness: 0.65 });
    const greenAccent = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.5 });
    const winMat = this._createWindowTexture(6, 3, "#064e3b", "#bbf7d0");

    const building = new THREE.Mesh(new THREE.BoxGeometry(16.5, 8.8, 9.0), bodyMat);
    building.position.set(-28, 4.4, 7.5);
    building.castShadow = true;
    building.receiveShadow = true;
    this._registerClickable(building, { type: "zone", zoneId });
    group.add(building);

    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.65, 9.6), greenAccent);
    roofCap.position.set(-28, 9.05, 7.5);
    group.add(roofCap);

    const windows = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 6.2), winMat);
    windows.position.set(-28, 4.9, 12.05);
    group.add(windows);

    // 健康中心醫療綠十字發光立體標誌
    const crossMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x34d399,
      emissiveIntensity: 0.9,
    });
    this.healthCrossMat = crossMat;
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.0, 0.35), crossMat);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.6, 0.35), crossMat);
    const crossGroup = new THREE.Group();
    crossGroup.add(crossV, crossH);
    crossGroup.position.set(-21.2, 7.2, 12.25);
    group.add(crossGroup);

    // 社團戶外展演舞台
    const stageDeck = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 0.65, 5.2),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.7 })
    );
    stageDeck.position.set(-30, 0.33, 17.5);
    stageDeck.receiveShadow = true;
    this._registerClickable(stageDeck, { type: "zone", zoneId });
    group.add(stageDeck);

    const stageBackdrop = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 3.6, 0.35),
      new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.5 })
    );
    stageBackdrop.position.set(-30, 2.4, 15.1);
    stageBackdrop.castShadow = true;
    group.add(stageBackdrop);

    this.zoneGroups.set(zoneId, group);
    this.scene.add(group);
  }

  // ④ 圖書資訊玻璃鐘樓（3D 即時時鐘 + 可敲響銅鐘）與生涯輔導梅花園
  _buildZoneLibraryCounseling() {
    const zoneId = "library_counseling";
    const group = new THREE.Group();

    const baseWall = new THREE.MeshStandardMaterial({ color: 0xfaf5ff, roughness: 0.6 });
    const glassCurtain = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0xbae6fd,
      emissiveIntensity: 0.22,
      roughness: 0.12,
      metalness: 0.5,
      transparent: true,
      opacity: 0.78,
    });
    this.windowMaterials.push(glassCurtain);

    // 圖書館圓弧玻璃閱覽主體
    const libMain = new THREE.Mesh(new THREE.BoxGeometry(15.5, 9.2, 9.5), baseWall);
    libMain.position.set(27, 4.6, 7.5);
    libMain.castShadow = true;
    libMain.receiveShadow = true;
    this._registerClickable(libMain, { type: "zone", zoneId });
    group.add(libMain);

    const glassRotunda = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 8.8, 20), glassCurtain);
    glassRotunda.position.set(22.2, 4.4, 11.2);
    glassRotunda.castShadow = true;
    this._registerClickable(glassRotunda, { type: "zone", zoneId });
    group.add(glassRotunda);

    // 梅高報時鐘樓（可點擊敲響西敏寺校園鐘聲！）
    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 15.2, 3.8),
      new THREE.MeshStandardMaterial({ color: 0xe9d5ff, roughness: 0.55 })
    );
    tower.position.set(34.5, 7.6, 10.5);
    tower.castShadow = true;
    this._registerClickable(tower, { type: "bell_tower", zoneId });
    group.add(tower);

    // 鐘樓頂部敞開式鐘亭與立體擺動金鐘
    const spire = new THREE.Mesh(
      new THREE.ConeGeometry(3.0, 2.8, 4),
      new THREE.MeshStandardMaterial({ color: 0x6b21a8, roughness: 0.45 })
    );
    spire.position.set(34.5, 18.2, 10.5);
    spire.rotation.y = Math.PI / 4;
    this._registerClickable(spire, { type: "bell_tower", zoneId });
    group.add(spire);

    for (const px of [-1.4, 1.4]) {
      for (const pz of [-1.4, 1.4]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.2, 8), baseWall);
        p.position.set(34.5 + px, 15.8, 10.5 + pz);
        group.add(p);
      }
    }

    const bellPivot = new THREE.Group();
    const bellBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.78, 1.15, 16),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 })
    );
    bellBody.position.y = -0.65;
    bellPivot.add(bellBody);
    bellPivot.position.set(34.5, 16.7, 10.5);
    this.schoolBellMesh = bellPivot;
    group.add(bellPivot);

    // 3D 實體時鐘錶盤與即時同步時針、分針、秒針
    const clockFace = new THREE.Mesh(
      new THREE.CylinderGeometry(1.25, 1.25, 0.14, 24),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef9c3, emissiveIntensity: 0.35 })
    );
    clockFace.rotation.x = Math.PI / 2;
    clockFace.position.set(34.5, 12.6, 12.45);
    this._registerClickable(clockFace, { type: "bell_tower", zoneId });
    group.add(clockFace);

    const makeHand = (len, width, hex, zOffset) => {
      const pivot = new THREE.Group();
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(width, len, 0.06),
        new THREE.MeshBasicMaterial({ color: hex })
      );
      bar.position.y = len * 0.42;
      pivot.add(bar);
      pivot.position.set(34.5, 12.6, 12.56 + zOffset);
      group.add(pivot);
      return pivot;
    };
    const hourHand = makeHand(0.68, 0.11, 0x1e1b4b, 0);
    const minHand = makeHand(0.95, 0.08, 0x312e81, 0.03);
    const secHand = makeHand(1.05, 0.04, 0xef4444, 0.06);
    this.clockHands.push({ hourHand, minHand, secHand });

    // 梅花園飄落粉紅花瓣粒子系統
    const petalCount = 85;
    const petalPos = new Float32Array(petalCount * 3);
    for (let i = 0; i < petalCount; i++) {
      petalPos[i * 3] = 20 + Math.random() * 22;
      petalPos[i * 3 + 1] = 0.5 + Math.random() * 9;
      petalPos[i * 3 + 2] = 14 + Math.random() * 13;
    }
    const petalGeo = new THREE.BufferGeometry();
    petalGeo.setAttribute("position", new THREE.BufferAttribute(petalPos, 3));
    const petalMat = new THREE.PointsMaterial({
      color: 0xfbcfe8,
      size: 0.36,
      transparent: true,
      opacity: 0.9,
    });
    this.plumPetals = new THREE.Points(petalGeo, petalMat);
    group.add(this.plumPetals);

    this.zoneGroups.set(zoneId, group);
    this.scene.add(group);
  }

  // ⑤ 科技實習工場與實驗設備研發大樓（含多關節工業機械手臂、屋頂雷達與風力發電機）
  _buildZoneTechWorkshop() {
    const zoneId = "tech_workshop";
    const group = new THREE.Group();

    const techWall = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55, metalness: 0.15 });
    const coralAccent = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.45 });
    const winMat = this._createWindowTexture(7, 3, "#0f172a", "#38bdf8");

    const mainHall = new THREE.Mesh(new THREE.BoxGeometry(19.5, 9.2, 11.0), techWall);
    mainHall.position.set(-26, 4.6, -22);
    mainHall.castShadow = true;
    mainHall.receiveShadow = true;
    this._registerClickable(mainHall, { type: "zone", zoneId });
    group.add(mainHall);

    // 工業鋸齒採光斜屋頂
    for (let i = 0; i < 3; i++) {
      const saw = new THREE.Mesh(new THREE.PrismGeometry ? new THREE.BoxGeometry(5.8, 1.5, 10.6) : new THREE.BoxGeometry(5.8, 1.5, 10.6), coralAccent);
      saw.position.set(-32 + i * 6, 9.7, -22);
      saw.rotation.z = 0.18;
      group.add(saw);
    }

    const frontWin = new THREE.Mesh(new THREE.PlaneGeometry(17.2, 6.4), winMat);
    frontWin.position.set(-26, 4.8, -16.45);
    group.add(frontWin);

    // 屋頂 360 度旋轉通訊雷達天線
    const radarGroup = new THREE.Group();
    const radarBase = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 1.6, 12), techWall);
    radarBase.position.y = 0.8;
    radarGroup.add(radarBase);

    const dishPivot = new THREE.Group();
    const dish = new THREE.Mesh(
      new THREE.CylinderGeometry(1.6, 0.35, 0.7, 18),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.6, roughness: 0.25 })
    );
    dish.rotation.z = -0.65;
    dish.position.y = 1.9;
    dishPivot.add(dish);
    radarGroup.add(dishPivot);
    radarGroup.position.set(-32.5, 10.2, -20.5);
    this.radarDish = dishPivot;
    group.add(radarGroup);

    // 屋頂三葉片綠能風力發電機
    const turbineTower = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 5.2, 10), techWall);
    turbineTower.position.set(-18.5, 12.2, -24.5);
    group.add(turbineTower);

    const bladesGroup = new THREE.Group();
    for (let b = 0; b < 3; b++) {
      const bladePivot = new THREE.Group();
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 2.5, 0.06),
        new THREE.MeshStandardMaterial({ color: 0xffffff })
      );
      blade.position.y = 1.25;
      bladePivot.add(blade);
      bladePivot.rotation.z = (b * Math.PI * 2) / 3;
      bladesGroup.add(bladePivot);
    }
    bladesGroup.position.set(-18.5, 14.8, -23.9);
    this.windTurbineBlades = bladesGroup;
    group.add(bladesGroup);

    // 戶外創客展示台：自動運轉多關節工業機械手臂！
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 2.8, 0.5, 24),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.35 })
    );
    pad.position.set(-22.5, 0.25, -13.2);
    pad.receiveShadow = true;
    group.add(pad);

    const armRoot = new THREE.Group();
    armRoot.position.set(-22.5, 0.5, -13.2);
    const armOrange = new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.5, roughness: 0.3 });
    const armDark = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 });

    const turret = new THREE.Group();
    const turretMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.85, 0.7, 16), armDark);
    turretMesh.position.y = 0.35;
    turret.add(turretMesh);

    const lowerArmPivot = new THREE.Group();
    lowerArmPivot.position.y = 0.7;
    const lowerArm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.2, 0.42), armOrange);
    lowerArm.position.y = 1.1;
    lowerArm.castShadow = true;
    lowerArmPivot.add(lowerArm);

    const upperArmPivot = new THREE.Group();
    upperArmPivot.position.y = 2.15;
    const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.8, 0.34), armOrange);
    upperArm.position.y = 0.9;
    upperArm.castShadow = true;
    upperArmPivot.add(upperArm);

    // 機械夾爪與發光 AI 晶圓方塊
    const clawLeft = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.14), armDark);
    clawLeft.position.set(-0.22, 1.95, 0);
    const clawRight = clawLeft.clone();
    clawRight.position.x = 0.22;
    const waferCube = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.32, 0.32),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.95 })
    );
    waferCube.position.set(0, 2.0, 0);
    upperArmPivot.add(clawLeft, clawRight, waferCube);

    lowerArmPivot.add(upperArmPivot);
    turret.add(lowerArmPivot);
    armRoot.add(turret);
    this._registerClickable(lowerArm, { type: "zone", zoneId });
    this.robotArm = { turret, lowerArmPivot, upperArmPivot, clawLeft, clawRight, waferCube };
    group.add(armRoot);

    this.zoneGroups.set(zoneId, group);
    this.scene.add(group);
  }

  // ⑥ 綜合體育館、紅藍 PU 田徑跑道、動態投籃籃球場與旋轉金色榮譽獎盃紀念碑
  _buildZoneSportsHonor() {
    const zoneId = "sports_honor";
    const group = new THREE.Group();

    // 1. 圓拱頂綜合體育館（位於跑道西側）
    const gymWall = new THREE.Mesh(
      new THREE.BoxGeometry(11.5, 6.6, 14.0),
      new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.65 })
    );
    gymWall.position.set(4.2, 3.3, -24);
    gymWall.castShadow = true;
    gymWall.receiveShadow = true;
    this._registerClickable(gymWall, { type: "zone", zoneId });
    group.add(gymWall);

    const domeRoof = new THREE.Mesh(
      new THREE.CylinderGeometry(6.0, 6.0, 14.4, 20, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.45, roughness: 0.35 })
    );
    domeRoof.rotation.z = Math.PI / 2;
    domeRoof.rotation.y = Math.PI / 2;
    domeRoof.position.set(4.2, 6.6, -24);
    domeRoof.castShadow = true;
    this._registerClickable(domeRoof, { type: "zone", zoneId });
    group.add(domeRoof);

    // 2. 標準紅藍 PU 田徑跑道與中央茵綠足球草皮（使用高解析 CanvasTexture）
    const trackCanvas = document.createElement("canvas");
    trackCanvas.width = 1024;
    trackCanvas.height = 768;
    const tCtx = trackCanvas.getContext("2d");
    tCtx.fillStyle = "#4d7c43";
    tCtx.fillRect(0, 0, 1024, 768);

    // 繪製跑道外圈（紅磚色 PU）與分道白線
    const drawRoundedTrack = (inset, fill) => {
      const x = 70 + inset;
      const y = 70 + inset;
      const w = 884 - inset * 2;
      const h = 628 - inset * 2;
      const r = h / 2;
      tCtx.beginPath();
      tCtx.moveTo(x + r, y);
      tCtx.lineTo(x + w - r, y);
      tCtx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
      tCtx.lineTo(x + r, y + h);
      tCtx.arc(x + r, y + r, r, Math.PI / 2, -Math.PI / 2);
      tCtx.closePath();
      if (fill) {
        tCtx.fillStyle = fill;
        tCtx.fill();
      } else {
        tCtx.stroke();
      }
    };
    drawRoundedTrack(0, "#c2410c");
    tCtx.strokeStyle = "#ffffff";
    tCtx.lineWidth = 3;
    for (let lane = 1; lane <= 4; lane++) {
      drawRoundedTrack(lane * 22, null);
    }
    drawRoundedTrack(105, "#15803d");

    // 內場球門線與中圈
    tCtx.strokeStyle = "rgba(255,255,255,0.75)";
    tCtx.lineWidth = 4;
    tCtx.beginPath();
    tCtx.arc(512, 384, 72, 0, Math.PI * 2);
    tCtx.stroke();

    const trackTex = new THREE.CanvasTexture(trackCanvas);
    trackTex.colorSpace = THREE.SRGBColorSpace;
    const trackMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(31, 22),
      new THREE.MeshStandardMaterial({ map: trackTex, roughness: 0.85 })
    );
    trackMesh.rotation.x = -Math.PI / 2;
    trackMesh.position.set(28.5, 0.05, -25.5);
    trackMesh.receiveShadow = true;
    this._registerClickable(trackMesh, { type: "zone", zoneId });
    group.add(trackMesh);

    // 3. 戶外藍色壓克力籃球場 + 動態拋物線投籃籃球
    const courtMesh = new THREE.Mesh(
      new THREE.BoxGeometry(9.5, 0.09, 6.2),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.75 })
    );
    courtMesh.position.set(28.5, 0.05, -11.2);
    courtMesh.receiveShadow = true;
    group.add(courtMesh);

    const hoopPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.12, 3.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x334155 })
    );
    hoopPole.position.set(32.8, 1.6, -11.2);
    group.add(hoopPole);

    const backboard = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 1.1, 1.6),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc })
    );
    backboard.position.set(32.4, 2.95, -11.2);
    group.add(backboard);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.04, 8, 18),
      new THREE.MeshStandardMaterial({ color: 0xea580c })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(32.05, 2.65, -11.2);
    group.add(rim);

    this.basketball = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 14, 14),
      new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.6 })
    );
    this.basketball.castShadow = true;
    group.add(this.basketball);

    // 4. 梅高榮譽榜紀念碑與懸浮自轉金色獎盃雕塑
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.7, 2.1, 1.6, 8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.3 })
    );
    pedestal.position.set(13.5, 0.8, -12.5);
    pedestal.castShadow = true;
    this._registerClickable(pedestal, { type: "zone", zoneId });
    group.add(pedestal);

    const trophyGroup = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.35,
      metalness: 0.9,
      roughness: 0.15,
    });
    const cupStem = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.55, 0.9, 14), goldMat);
    const cupBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.38, 1.25, 18), goldMat);
    cupBowl.position.y = 0.95;
    const starTop = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), goldMat);
    starTop.position.y = 1.95;
    trophyGroup.add(cupStem, cupBowl, starTop);
    trophyGroup.position.set(13.5, 2.1, -12.5);
    this._registerClickable(cupBowl, { type: "zone", zoneId });
    this.trophyGroup = trophyGroup;
    group.add(trophyGroup);

    this.zoneGroups.set(zoneId, group);
    this.scene.add(group);
  }

  /**
   * 建置行駛中的「梅高學生專車」與空中巡航「四軸校園空拍無人機」
   */
  _buildDynamicVehiclesAndProps() {
    // 1. 梅高學生專車（立體巴士模型：車體、擋風玻璃、車門、四顆旋轉輪胎、車頭光束與方向燈）
    const busGroup = new THREE.Group();
    const bodyYellow = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.35, metalness: 0.2 });
    const stripeBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 });
    const glassDark = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.7 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(8.6, 2.75, 2.65), bodyYellow);
    chassis.position.y = 1.82;
    chassis.castShadow = true;
    this._registerClickable(chassis, { type: "zone", zoneId: "gate_transport" });
    busGroup.add(chassis);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(8.66, 0.42, 2.7), stripeBlue);
    stripe.position.y = 1.45;
    busGroup.add(stripe);

    const windows = new THREE.Mesh(new THREE.BoxGeometry(7.6, 1.0, 2.72), glassDark);
    windows.position.set(0.1, 2.28, 0);
    busGroup.add(windows);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 2.35), glassDark);
    windshield.position.set(4.31, 2.2, 0);
    busGroup.add(windshield);

    // 車頭大燈與方向燈
    const headLightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfef08a,
      emissiveIntensity: 1.5,
    });
    for (const hz of [-0.95, 0.95]) {
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), headLightMat);
      hl.position.set(4.32, 1.05, hz);
      busGroup.add(hl);
    }

    const blinkerMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xf97316,
      emissiveIntensity: 0.2,
    });
    const blinker = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), blinkerMat);
    blinker.position.set(4.28, 1.05, -1.32);
    busGroup.add(blinker);

    // 四顆車輪
    const wheelGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.36, 16);
    wheelGeo.rotateX(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
    const wheels = [];
    for (const wx of [-2.55, 2.55]) {
      for (const wz of [-1.28, 1.28]) {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.position.set(wx, 0.52, wz);
        busGroup.add(w);
        wheels.push(w);
      }
    }

    busGroup.position.set(-40, 0.04, 44.5);
    this.schoolBus = { group: busGroup, wheels, blinkerMat };
    this.scene.add(busGroup);

    // 2. 四軸校園空拍巡邏無人機（Drone）
    const droneGroup = new THREE.Group();
    const droneBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.32, 0.8),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.5, roughness: 0.3 })
    );
    droneGroup.add(droneBody);

    const rotors = [];
    const armOffsets = [
      [-0.85, -0.85],
      [0.85, -0.85],
      [-0.85, 0.85],
      [0.85, 0.85],
    ];
    armOffsets.forEach(([ax, az], idx) => {
      const strut = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 1.25, 6),
        new THREE.MeshStandardMaterial({ color: 0x334155 })
      );
      strut.rotation.z = Math.PI / 2;
      strut.rotation.y = Math.atan2(az, ax);
      strut.position.set(ax * 0.5, 0, az * 0.5);
      droneGroup.add(strut);

      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.03, 0.12),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      blade.position.set(ax, 0.18, az);
      droneGroup.add(blade);
      rotors.push(blade);

      const navColor = idx < 2 ? 0xef4444 : 0x22c55e;
      const led = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 6, 6),
        new THREE.MeshBasicMaterial({ color: navColor })
      );
      led.position.set(ax, -0.1, az);
      droneGroup.add(led);
    });

    droneGroup.position.set(0, 17, 12);
    this.drone = { group: droneGroup, rotors };
    this.scene.add(droneGroup);
  }

  /**
   * 建置 7 位可互動立體師生人物
   */
  _buildCharacters() {
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xfed7aa, roughness: 0.65 });

    for (const cfg of CAMPUS_CHARACTERS) {
      const root = new THREE.Group();
      const shirtMat = new THREE.MeshStandardMaterial({ color: cfg.shirtColor, roughness: 0.6 });
      const pantsMat = new THREE.MeshStandardMaterial({ color: cfg.pantsColor, roughness: 0.75 });
      const hairMat = new THREE.MeshStandardMaterial({ color: cfg.hairColor, roughness: 0.85 });

      // 腳下互動高亮光圈
      const aura = new THREE.Mesh(
        new THREE.RingGeometry(0.62, 0.82, 24),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
      );
      aura.rotation.x = -Math.PI / 2;
      aura.position.y = 0.06;
      root.add(aura);

      const bodyPivot = new THREE.Group();

      // 軀幹
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.58, 6, 12), shirtMat);
      torso.position.y = 1.38;
      torso.castShadow = true;
      this._registerClickable(torso, { type: "character", characterId: cfg.id });
      bodyPivot.add(torso);

      // 頭部與頭髮/帽子
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.33, 14, 14), skinMat);
      head.position.y = 2.15;
      head.castShadow = true;
      this._registerClickable(head, { type: "character", characterId: cfg.id });
      bodyPivot.add(head);

      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.35, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
        cfg.accessory === "cap" ? new THREE.MeshStandardMaterial({ color: 0xd97706 }) : hairMat
      );
      hair.position.y = 2.18;
      bodyPivot.add(hair);

      // 雙眼
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
      for (const ex of [-0.11, 0.11]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), eyeMat);
        eye.position.set(ex, 2.15, 0.29);
        bodyPivot.add(eye);
      }

      // 左右手臂關節（方便揮手與跑步擺臂！）
      const makeLimb = (mat, len, rad) => {
        const pivot = new THREE.Group();
        const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(rad, len, 4, 8), mat);
        mesh.position.y = -len * 0.5 - rad;
        mesh.castShadow = true;
        pivot.add(mesh);
        return pivot;
      };

      const leftArm = makeLimb(shirtMat, 0.45, 0.11);
      leftArm.position.set(-0.48, 1.72, 0);
      const rightArm = makeLimb(shirtMat, 0.45, 0.11);
      rightArm.position.set(0.48, 1.72, 0);

      const leftLeg = makeLimb(pantsMat, 0.52, 0.13);
      leftLeg.position.set(-0.18, 0.92, 0);
      const rightLeg = makeLimb(pantsMat, 0.52, 0.13);
      rightLeg.position.set(0.18, 0.92, 0);

      bodyPivot.add(leftArm, rightArm, leftLeg, rightLeg);
      root.add(bodyPivot);

      root.position.set(cfg.position[0], cfg.position[1], cfg.position[2]);
      root.rotation.y = cfg.facing;
      this.scene.add(root);

      this.characterMap.set(cfg.id, {
        config: cfg,
        root,
        bodyPivot,
        leftArm,
        rightArm,
        leftLeg,
        rightLeg,
        aura,
        isWaving: false,
        runAngle: 0,
      });
    }
  }

  /**
   * 建立建築與人物上方的 HTML 投影浮動標籤
   */
  _createDomLabels() {
    this.labelsContainer.innerHTML = "";

    for (const zone of CAMPUS_ZONES) {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "scene-label zone-label";
      el.style.setProperty("--zone-color", zone.color);
      el.innerHTML = `
        <span class="zl-icon">${zone.badgeIcon}</span>
        <span class="zl-name">${zone.shortName}</span>
        <span class="zl-count" data-zone-count="${zone.id}">0 則</span>
      `;
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        this.focusZone(zone.id);
        this.onSelectZone?.(zone.id);
      });
      this.labelsContainer.appendChild(el);
      this.zoneLabels.set(zone.id, el);
    }

    for (const cfg of CAMPUS_CHARACTERS) {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "scene-label char-label";
      el.innerHTML = `<span class="cl-dot"></span><span>${cfg.name}</span>`;
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        this.interactWithCharacter(cfg.id, true);
      });
      this.labelsContainer.appendChild(el);
      this.characterLabels.set(cfg.id, el);
    }
  }

  /**
   * 將最新 30 天消息注入 3D 場景：更新各館舍信標計數、巨型 3D LED 電視牆與候車亭跑馬燈
   */
  updateNewsData(items = [], zoneBreakdown = {}) {
    this.newsItems = items;
    this.zoneCounts = zoneBreakdown;
    this.billboardIndex = 0;

    for (const zone of CAMPUS_ZONES) {
      const count = zoneBreakdown[zone.id] ?? 0;
      const labelEl = this.zoneLabels.get(zone.id);
      if (labelEl) {
        const badge = labelEl.querySelector("[data-zone-count]");
        if (badge) badge.textContent = `${count} 則`;
      }
    }
    this._drawLedBillboard();
  }

  /**
   * 繪製行政廣場巨型 3D 戶外 LED 最新消息電視牆
   */
  _drawLedBillboard() {
    if (!this.ledCtx || !this.ledTexture) return;
    const ctx = this.ledCtx;
    const W = this.ledCanvas.width;
    const H = this.ledCanvas.height;

    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, "#09152b");
    grad.addColorStop(1, "#172554");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 頂部標題列
    ctx.fillStyle = "#0284c7";
    ctx.fillRect(0, 0, W, 66);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 28px 'Microsoft JhengHei', sans-serif";
    ctx.fillText("📢 楊梅高中・最近 30 天最新消息即時看板", 24, 43);

    const total = this.newsItems.length;
    if (total === 0) {
      ctx.fillStyle = "#bae6fd";
      ctx.font = "28px 'Microsoft JhengHei', sans-serif";
      ctx.fillText("正在載入最近 30 天校園最新消息…", 40, 220);
      this.ledTexture.needsUpdate = true;
      return;
    }

    const current = this.newsItems[this.billboardIndex % total];
    ctx.fillStyle = "#fde047";
    ctx.font = "bold 22px 'Microsoft JhengHei', sans-serif";
    ctx.fillText(`第 ${(this.billboardIndex % total) + 1} / ${total} 則`, W - 175, 43);

    // 發佈處室與日期徽章
    ctx.fillStyle = current.isPinned ? "#e11d48" : "#0ea5e9";
    ctx.fillRect(28, 92, 160, 40);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 22px 'Microsoft JhengHei', sans-serif";
    ctx.fillText(current.isPinned ? "📌 置頂公告" : `🏷️ ${current.category}`, 42, 120);

    ctx.fillStyle = "#7dd3fc";
    ctx.font = "bold 24px 'Microsoft JhengHei', sans-serif";
    ctx.fillText(`${current.unit} ｜ 發佈日期：${current.date} ｜ 點閱：${current.clicks}`, 206, 121);

    // 公告主標題自動斷行繪製
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 33px 'Microsoft JhengHei', sans-serif";
    const chars = [...current.title];
    let line = "";
    let y = 188;
    let linesDrawn = 0;
    for (const ch of chars) {
      if (ctx.measureText(line + ch).width > W - 64) {
        ctx.fillText(line, 32, y);
        line = ch;
        y += 46;
        linesDrawn++;
        if (linesDrawn >= 3) break;
      } else {
        line += ch;
      }
    }
    if (line && linesDrawn < 3) {
      ctx.fillText(line, 32, y);
    }

    // 底部互動提示列
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(0, H - 56, W, 56);
    ctx.fillStyle = "#38bdf8";
    ctx.font = "22px 'Microsoft JhengHei', sans-serif";
    ctx.fillText("👆 點擊此 3D 電視牆可直接開啟本則公告詳細內容與附件", 28, H - 20);

    this.ledTexture.needsUpdate = true;
  }

  /**
   * 繪製高獅路專車候車亭 LED 跑馬燈
   */
  _updateBusTicker(dt) {
    if (!this.busTickerCtx || !this.busTickerTexture) return;
    const ctx = this.busTickerCtx;
    const W = this.busTickerCanvas.width;
    const H = this.busTickerCanvas.height;

    ctx.fillStyle = "#090d16";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, W - 4, H - 4);

    const busNews =
      this.newsItems.find((n) => n.zoneId === "gate_transport") ||
      this.newsItems[0];
    const msg = busNews
      ? `🚌 【專車即時資訊】${busNews.title}（${busNews.date}・${busNews.unit}） — 桃園市楊梅區高獅路 5 號 歡迎搭乘梅高學生專車！`
      : "🚌 桃園市立楊梅高中智慧候車亭 — 學生專車準點運行中，請同學留意交通安全！";

    ctx.font = "bold 28px 'Microsoft JhengHei', monospace";
    const textWidth = ctx.measureText(msg).width;
    this.busTickerOffset -= dt * 95;
    if (this.busTickerOffset < -textWidth) {
      this.busTickerOffset = W;
    }

    ctx.fillStyle = "#fbbf24";
    ctx.fillText(msg, this.busTickerOffset, 42);
    this.busTickerTexture.needsUpdate = true;
  }

  /**
   * 切換四時段真實光照（晨曦／晴晝／夕照／星夜）
   */
  setLightingMode(modeKey, immediate = false) {
    const preset = LIGHTING_PRESETS[modeKey] || LIGHTING_PRESETS.day;
    this.lightingMode = modeKey;

    const bg = new THREE.Color(preset.skyBg);
    const fogCol = new THREE.Color(preset.fogColor);

    if (immediate || !this.gsap) {
      this.scene.background.copy(bg);
      this.scene.fog.color.copy(fogCol);
      this.scene.fog.density = preset.fogDensity;
      this.hemiLight.color.setHex(preset.hemiSky);
      this.hemiLight.groundColor.setHex(preset.hemiGround);
      this.hemiLight.intensity = preset.hemiIntensity;
      this.sunLight.color.setHex(preset.sunColor);
      this.sunLight.intensity = preset.sunIntensity;
      this.sunLight.position.set(...preset.sunPos);
    } else {
      this.gsap.to(this.scene.background, { r: bg.r, g: bg.g, b: bg.b, duration: 1.1 });
      this.gsap.to(this.scene.fog.color, { r: fogCol.r, g: fogCol.g, b: fogCol.b, duration: 1.1 });
      this.gsap.to(this.sunLight.position, {
        x: preset.sunPos[0],
        y: preset.sunPos[1],
        z: preset.sunPos[2],
        duration: 1.2,
      });
      this.gsap.to(this.sunLight, { intensity: preset.sunIntensity, duration: 1.1 });
      this.gsap.to(this.hemiLight, { intensity: preset.hemiIntensity, duration: 1.1 });
      this.sunLight.color.setHex(preset.sunColor);
      this.hemiLight.color.setHex(preset.hemiSky);
      this.hemiLight.groundColor.setHex(preset.hemiGround);
    }

    for (const mat of this.windowMaterials) {
      mat.emissiveIntensity = preset.windowEmissive;
    }
    for (const pt of this.streetLampLights) {
      pt.intensity = preset.lampIntensity;
    }
    for (const bm of this.streetLampBulbs) {
      bm.emissiveIntensity = preset.lampIntensity > 0 ? 1.3 : 0.05;
    }
    if (this.starsPoints) {
      this.starsPoints.material.opacity = preset.starsOpacity;
    }
  }

  /**
   * 鏡頭平滑飛回全校鳥瞰全景
   */
  resetToPanorama(duration = 1.35) {
    this.activeZoneId = null;
    this._highlightZoneLabel(null);
    this._flyCameraTo(this.panoramaPos, this.panoramaTarget, duration);
  }

  /**
   * 鏡頭平滑飛往指定校園館舍區域
   */
  focusZone(zoneId, duration = 1.25) {
    const zone = CAMPUS_ZONES.find((z) => z.id === zoneId);
    if (!zone) return;
    this.activeZoneId = zoneId;
    this._highlightZoneLabel(zoneId);
    this._flyCameraTo(
      new THREE.Vector3(...zone.cameraPos),
      new THREE.Vector3(...zone.lookAt),
      duration
    );
  }

  _highlightZoneLabel(activeId) {
    for (const [zid, el] of this.zoneLabels.entries()) {
      el.classList.toggle("is-active", zid === activeId);
    }
  }

  _flyCameraTo(targetCamPos, targetLookAt, duration = 1.2) {
    if (!this.gsap) {
      this.camera.position.copy(targetCamPos);
      this.controls.target.copy(targetLookAt);
      this.controls.update();
      return;
    }
    this.gsap.killTweensOf(this.camera.position);
    this.gsap.killTweensOf(this.controls.target);

    this.gsap.to(this.camera.position, {
      x: targetCamPos.x,
      y: targetCamPos.y,
      z: targetCamPos.z,
      duration,
      ease: "power3.inOut",
    });
    this.gsap.to(this.controls.target, {
      x: targetLookAt.x,
      y: targetLookAt.y,
      z: targetLookAt.z,
      duration,
      ease: "power3.inOut",
    });
  }

  /**
   * 與 3D 師生角色互動：轉向鏡頭、揮手歡呼跳躍，並觸發 UI 角色對話卡
   */
  interactWithCharacter(characterId, flyCamera = true) {
    const entry = this.characterMap.get(characterId);
    if (!entry) return;

    const pos = entry.root.position;
    // 角色轉向目前鏡頭方向
    const dx = this.camera.position.x - pos.x;
    const dz = this.camera.position.z - pos.z;
    const faceAngle = Math.atan2(dx, dz);

    if (this.gsap) {
      this.gsap.to(entry.root.rotation, { y: faceAngle, duration: 0.45, ease: "power2.out" });
      // 開心輕跳與舉起右手揮動
      entry.isWaving = true;
      this.gsap.fromTo(
        entry.bodyPivot.position,
        { y: 0 },
        {
          y: 0.45,
          duration: 0.22,
          yoyo: true,
          repeat: 3,
          ease: "power1.out",
        }
      );
      this.gsap.to(entry.rightArm.rotation, {
        x: -2.65,
        z: -0.45,
        duration: 0.25,
        onComplete: () => {
          this.gsap.to(entry.rightArm.rotation, {
            z: 0.25,
            duration: 0.2,
            yoyo: true,
            repeat: 5,
            onComplete: () => {
              this.gsap.to(entry.rightArm.rotation, { x: 0, z: 0, duration: 0.3 });
              entry.isWaving = false;
            },
          });
        },
      });
    }

    if (flyCamera) {
      const camOffset = new THREE.Vector3(pos.x + 5.5, pos.y + 5.2, pos.z + 9.5);
      const lookTarget = new THREE.Vector3(pos.x, pos.y + 1.6, pos.z);
      this._flyCameraTo(camOffset, lookTarget, 1.05);
    }

    this.onSelectCharacter?.(entry.config);
  }

  /**
   * 觸發敲響圖書鐘樓立體銅鐘搖擺動畫
   */
  ringSchoolBell() {
    this.bellSwingTime = 4.5;
  }

  /**
   * 召喚學生專車立即進站停靠並開啟電動伸縮校門
   */
  summonSchoolBus() {
    this.busProgress = 0.47;
    this.busStopHold = 4.5;
  }

  /**
   * 提供給右側 2D 校園動態雷達小地圖即時繪製的方位資料
   */
  getRadarSnapshot() {
    const cam = this.camera.position;
    const tgt = this.controls.target;
    const yaw = Math.atan2(tgt.x - cam.x, tgt.z - cam.z);
    const runner = this.characterMap.get("char_runner");
    return {
      cameraX: cam.x,
      cameraZ: cam.z,
      targetX: tgt.x,
      targetZ: tgt.z,
      yaw,
      busX: this.schoolBus ? this.schoolBus.group.position.x : 0,
      busZ: this.schoolBus ? this.schoolBus.group.position.z : 44.5,
      droneX: this.drone ? this.drone.group.position.x : 0,
      droneZ: this.drone ? this.drone.group.position.z : 0,
      runnerX: runner ? runner.root.position.x : 28,
      runnerZ: runner ? runner.root.position.z : -25,
      activeZoneId: this.activeZoneId,
    };
  }

  _bindEvents() {
    const dom = this.renderer.domElement;

    this.controls.addEventListener("start", () => {
      // 使用者開始手動拖曳或縮放時通知上層（若正在自動導覽可智慧暫停）
    });

    dom.addEventListener("pointerdown", (e) => {
      this._pointerDownPos = { x: e.clientX, y: e.clientY };
      if (e.isPrimary) {
        this.onUserCameraInteract?.();
      }
    });

    dom.addEventListener("pointermove", (e) => {
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.clickableMeshes, false);
      dom.style.cursor = hits.length > 0 ? "pointer" : "grab";
    });

    dom.addEventListener("pointerup", (e) => {
      const dist = Math.hypot(e.clientX - this._pointerDownPos.x, e.clientY - this._pointerDownPos.y);
      if (dist > 6) return; // 區分拖曳旋轉與點擊

      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.clickableMeshes, false);
      if (!hits.length) return;

      const info = hits[0].object.userData.interact;
      if (!info) return;

      if (info.type === "character") {
        this.interactWithCharacter(info.characterId, true);
      } else if (info.type === "billboard") {
        const total = this.newsItems.length;
        if (total > 0) {
          const item = this.newsItems[this.billboardIndex % total];
          this.onSelectBillboardNews?.(item);
        }
      } else if (info.type === "bell_tower") {
        this.ringSchoolBell();
        this.focusZone(info.zoneId);
        this.onSelectZone?.(info.zoneId, { triggerBell: true });
      } else if (info.type === "zone") {
        this.focusZone(info.zoneId);
        this.onSelectZone?.(info.zoneId);
      }
    });

    window.addEventListener("resize", () => this.resize());
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  /**
   * 更新所有 HTML 空間錨點標籤在螢幕上的投影座標
   */
  _updateProjectedLabels() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const tempV = new THREE.Vector3();

    for (const zone of CAMPUS_ZONES) {
      const el = this.zoneLabels.get(zone.id);
      const beacon = this.zoneBeacons.get(zone.id);
      if (!el || !beacon) continue;

      tempV.copy(beacon.group.position);
      tempV.y += 1.9;
      tempV.project(this.camera);

      if (tempV.z > 1) {
        el.style.display = "none";
        continue;
      }
      const x = (tempV.x * 0.5 + 0.5) * w;
      const y = (-tempV.y * 0.5 + 0.5) * h;
      el.style.display = "inline-flex";
      el.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }

    for (const [cid, entry] of this.characterMap.entries()) {
      const el = this.characterLabels.get(cid);
      if (!el) continue;

      tempV.copy(entry.root.position);
      tempV.y += 2.95;
      const dist = this.camera.position.distanceTo(tempV);
      tempV.project(this.camera);

      if (tempV.z > 1 || dist > 98) {
        el.style.display = "none";
        continue;
      }
      const x = (tempV.x * 0.5 + 0.5) * w;
      const y = (-tempV.y * 0.5 + 0.5) * h;
      el.style.display = "inline-flex";
      el.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  }

  /**
   * 核心逐幀動畫迴圈：驅動所有建築設施、車輛、無人機、機械手臂、粒子與師生人物
   */
  _animate() {
    requestAnimationFrame(() => this._animate());

    const rawDt = Math.min(this.clock.getDelta(), 0.05);
    const dt = rawDt * this.simSpeed;
    const elapsed = this.clock.elapsedTime * this.simSpeed;

    // FPS 與面數統計
    this._frameCount++;
    this._fpsAccum += rawDt;
    if (this._fpsAccum >= 0.5) {
      this.fps = Math.round(this._frameCount / this._fpsAccum);
      this._frameCount = 0;
      this._fpsAccum = 0;
      this.triangleCount = this.renderer.info.render.triangles;
    }

    // 1. 各館舍菱形訊息信標懸浮自轉
    let bIdx = 0;
    for (const [zid, beacon] of this.zoneBeacons.entries()) {
      const isSelected = zid === this.activeZoneId;
      beacon.crystal.rotation.y += rawDt * (isSelected ? 2.6 : 1.1);
      beacon.ring.rotation.z -= rawDt * 0.9;
      beacon.group.position.y = beacon.baseY + Math.sin(this.clock.elapsedTime * 2.1 + bIdx) * 0.42;
      const s = isSelected ? 1.28 : 1.0;
      beacon.group.scale.setScalar(s);
      bIdx++;
    }

    // 2. 行政廣場巨型 LED 電視牆每 5.5 秒自動翻頁播報下一則最新消息
    if (this.newsItems.length > 0) {
      this.billboardTimer += rawDt;
      if (this.billboardTimer >= 5.5) {
        this.billboardTimer = 0;
        this.billboardIndex = (this.billboardIndex + 1) % this.newsItems.length;
        this._drawLedBillboard();
      }
    }

    // 3. 高獅路候車亭 LED 跑馬燈捲動
    this._updateBusTicker(dt);

    // 4. 梅高學生專車行駛、靠站停頓、方向燈閃爍與電動伸縮校門連動
    if (this.schoolBus) {
      let moving = true;
      if (this.busStopHold > 0) {
        this.busStopHold -= dt;
        moving = false;
      } else {
        const prev = this.busProgress;
        this.busProgress = (this.busProgress + dt * 0.045) % 1;
        // 抵達候車亭位置 (progress 約 0.56) 自動停靠 3.2 秒
        if (prev < 0.56 && this.busProgress >= 0.56) {
          this.busStopHold = 3.2;
          moving = false;
        }
      }
      const bx = -58 + this.busProgress * 116;
      this.schoolBus.group.position.x = bx;
      if (moving) {
        for (const w of this.schoolBus.wheels) {
          w.rotation.z -= dt * 5.2;
        }
        this.schoolBus.blinkerMat.emissiveIntensity = 0.15;
      } else {
        this.schoolBus.blinkerMat.emissiveIntensity = Math.sin(elapsed * 10) > 0 ? 1.8 : 0.1;
      }

      // 當專車接近校門口時，電動伸縮校門平滑敞開
      if (this.retractableGate) {
        const nearGate = Math.abs(bx) < 22 || !moving;
        const targetScaleX = nearGate ? 0.24 : 0.96;
        this.gateOpenRatio += (targetScaleX - this.gateOpenRatio) * Math.min(1, rawDt * 3.5);
        this.retractableGate.scale.x = this.gateOpenRatio;
      }
    }

    // 5. 路口三色紅綠燈循環
    if (this.trafficLights.length === 3) {
      const cycle = Math.floor(this.clock.elapsedTime / 4) % 3;
      const activeIdx = cycle === 0 ? 2 : cycle === 1 ? 1 : 0;
      this.trafficLights.forEach((m, idx) => {
        m.emissiveIntensity = idx === activeIdx ? 1.6 : 0.08;
      });
    }

    // 6. 升旗台校旗頂點正弦波隨風飄揚
    if (this.flagGeometry && this.flagOriginalPos) {
      const posAttr = this.flagGeometry.attributes.position;
      const orig = this.flagOriginalPos;
      for (let i = 0; i < posAttr.count; i++) {
        const ox = orig[i * 3];
        const oy = orig[i * 3 + 1];
        // 左側固定於旗桿 (ox = -1.6)，越往右側振幅越大
        const distFromPole = (ox + 1.6) / 3.2;
        posAttr.array[i * 3 + 2] =
          Math.sin(ox * 2.4 - elapsed * 4.6 + oy * 0.8) * 0.28 * distFromPole;
      }
      posAttr.needsUpdate = true;
      this.flagGeometry.computeVertexNormals();
    }

    // 7. 中央圓環噴水池動態水柱粒子
    for (const drop of this.fountainDrops) {
      drop.phase = (drop.phase + dt * drop.speed) % 1;
      const t = drop.phase;
      const r = t * drop.radius;
      const y = 1.6 + 4.4 * t * (1 - t) * 1.4 - t * 0.9;
      drop.mesh.position.set(Math.cos(drop.angle) * r, Math.max(0.55, y), 22.5 + Math.sin(drop.angle) * r);
    }

    // 8. 四軸校園空拍無人機八字形飛行
    if (this.drone) {
      const t = elapsed * 0.35;
      const dx = Math.sin(t) * 24;
      const dz = 6 + Math.sin(t * 2) * 14;
      const nextX = Math.sin(t + 0.05) * 24;
      const nextZ = 6 + Math.sin((t + 0.05) * 2) * 14;
      this.drone.group.position.set(dx, 16.5 + Math.sin(elapsed * 2) * 0.6, dz);
      this.drone.group.rotation.y = Math.atan2(nextX - dx, nextZ - dz);
      for (const r of this.drone.rotors) {
        r.rotation.y += rawDt * 28;
      }
    }

    // 9. 科技實習大樓：多關節工業機械手臂、屋頂雷達、風力發電機與冷氣風扇
    if (this.robotArm) {
      this.robotArm.turret.rotation.y = Math.sin(elapsed * 0.85) * 1.25;
      this.robotArm.lowerArmPivot.rotation.z = 0.28 + Math.sin(elapsed * 1.7) * 0.32;
      this.robotArm.upperArmPivot.rotation.z = 0.85 + Math.cos(elapsed * 1.7) * 0.42;
      const pinch = 0.16 + Math.abs(Math.sin(elapsed * 1.7)) * 0.1;
      this.robotArm.clawLeft.position.x = -pinch;
      this.robotArm.clawRight.position.x = pinch;
    }
    if (this.radarDish) this.radarDish.rotation.y += dt * 1.3;
    if (this.windTurbineBlades) this.windTurbineBlades.rotation.z -= dt * 2.6;
    if (this.anemometer) this.anemometer.rotation.y += dt * 4.5;
    for (const fan of this.acFans) fan.rotation.x += dt * 9.0;
    if (this.healthCrossMat) {
      this.healthCrossMat.emissiveIntensity = 0.65 + Math.sin(elapsed * 3.0) * 0.35;
    }

    // 10. 圖書鐘樓：3D 時鐘即時對應系統時間 + 銅鐘敲響擺動 + 梅花花瓣飄落
    if (this.clockHands.length > 0) {
      const now = new Date();
      const sec = now.getSeconds() + now.getMilliseconds() / 1000;
      const min = now.getMinutes() + sec / 60;
      const hr = (now.getHours() % 12) + min / 60;
      for (const ch of this.clockHands) {
        ch.secHand.rotation.z = -(sec / 60) * Math.PI * 2;
        ch.minHand.rotation.z = -(min / 60) * Math.PI * 2;
        ch.hourHand.rotation.z = -(hr / 12) * Math.PI * 2;
      }
    }
    if (this.schoolBellMesh) {
      if (this.bellSwingTime > 0) {
        this.bellSwingTime = Math.max(0, this.bellSwingTime - rawDt);
        const amp = Math.min(1, this.bellSwingTime * 0.5) * 0.55;
        this.schoolBellMesh.rotation.z = Math.sin(this.clock.elapsedTime * 7.5) * amp;
      } else {
        this.schoolBellMesh.rotation.z *= 0.92;
      }
    }
    if (this.plumPetals) {
      const arr = this.plumPetals.geometry.attributes.position.array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += Math.sin(elapsed + i) * dt * 0.35;
        arr[i + 1] -= dt * 0.75;
        if (arr[i + 1] < 0.2) arr[i + 1] = 8.8;
      }
      this.plumPetals.geometry.attributes.position.needsUpdate = true;
    }

    // 11. 體育館與榮譽廣場：榮譽金盃自轉懸浮 + 籃球場自動拋物線空心投籃
    if (this.trophyGroup) {
      this.trophyGroup.rotation.y += dt * 1.2;
      this.trophyGroup.position.y = 2.1 + Math.sin(elapsed * 2.4) * 0.16;
    }
    if (this.basketball) {
      const bt = (elapsed * 0.55) % 1;
      if (bt < 0.72) {
        // 投籃拋物線飛向籃框 (x: 26.5 -> 32.05, y: 1.5 -> 2.75)
        const p = bt / 0.72;
        const bx = 26.5 + p * (32.05 - 26.5);
        const by = 1.5 + p * (2.65 - 1.5) + Math.sin(p * Math.PI) * 2.3;
        this.basketball.position.set(bx, by, -11.2);
      } else {
        // 進框後垂直落地彈跳
        const p = (bt - 0.72) / 0.28;
        const by = Math.max(0.28, 2.65 * (1 - p) + Math.abs(Math.sin(p * Math.PI * 2)) * 0.75 * (1 - p));
        this.basketball.position.set(32.05 - p * 1.2, by, -11.2);
      }
    }

    // 12. 師生人物呼吸擺動與田徑隊長 PU 跑道繞圈奔跑
    let cIdx = 0;
    for (const entry of this.characterMap.values()) {
      entry.aura.rotation.z += rawDt * 0.8;
      if (entry.config.isRunner) {
        entry.runAngle = (entry.runAngle + dt * 0.65) % (Math.PI * 2);
        const rx = 28.5 + Math.cos(entry.runAngle) * 11.8;
        const rz = -25.5 + Math.sin(entry.runAngle) * 7.8;
        const nextRx = 28.5 + Math.cos(entry.runAngle + 0.05) * 11.8;
        const nextRz = -25.5 + Math.sin(entry.runAngle + 0.05) * 7.8;
        entry.root.position.set(rx, 0, rz);
        entry.root.rotation.y = Math.atan2(nextRx - rx, nextRz - rz);

        const stride = Math.sin(elapsed * 9.5) * 0.75;
        entry.leftLeg.rotation.x = stride;
        entry.rightLeg.rotation.x = -stride;
        entry.leftArm.rotation.x = -stride * 0.85;
        if (!entry.isWaving) entry.rightArm.rotation.x = stride * 0.85;
        entry.bodyPivot.position.y = Math.abs(Math.cos(elapsed * 9.5)) * 0.14;
      } else if (!entry.isWaving) {
        entry.bodyPivot.position.y = Math.sin(this.clock.elapsedTime * 2.2 + cIdx) * 0.04;
        entry.leftArm.rotation.x = Math.sin(this.clock.elapsedTime * 1.6 + cIdx) * 0.12;
        entry.rightArm.rotation.x = -Math.sin(this.clock.elapsedTime * 1.6 + cIdx) * 0.12;
      }
      cIdx++;
    }

    this.controls.update();
    this._updateProjectedLabels();
    this.renderer.render(this.scene, this.camera);
  }
}
