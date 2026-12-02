/* EternalHouse — Ultra-HD 360° Real Anatomical 3D Sneaker Showcase
 * Extracts native full-res 2048x2048 studio textures directly from source photos (zero downscale blur),
 * adapts anatomical 3D last geometry per sneaker silhouette (Court / Sleek Terrace / Sculpted Runner),
 * seals both toe & heel caps watertight, carves a recessed ankle collar cavity & herringbone outsole ("feet"),
 * and adds 2-tap texture micro-bump lighting so even Triple Black suede & mesh textures stay razor crisp 360°.
 */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };

  function getOptimalDpr() {
    var dpr = window.devicePixelRatio || 1;
    var w = window.innerWidth || 1280;
    if (w >= 2200) return Math.min(dpr, 2.0);
    if (w <= 640) return Math.min(dpr, 2.25);
    return Math.min(dpr, 2.5);
  }

  function detectLastProfile(label, aspect) {
    var s = String(label || '').toLowerCase();
    if (/gazelle|samba|spezial|terrace|indoor/.test(s) || aspect < 0.385) {
      return { kind: 'terrace', heelW: 0.188, waistW: 0.164, ballW: 0.232, toeEnd: 0.21, heelEnd: 0.12, archScoop: 0.0, asym: 0.022 };
    }
    if (/2002|530|990|9060|runner|abzorb|salomon|xt-?6/.test(s) || aspect > 0.435) {
      return { kind: 'runner', heelW: 0.222, waistW: 0.184, ballW: 0.268, toeEnd: 0.23, heelEnd: 0.14, archScoop: 0.032, asym: 0.028 };
    }
    return { kind: 'court', heelW: 0.214, waistW: 0.194, ballW: 0.260, toeEnd: 0.22, heelEnd: 0.13, archScoop: 0.0, asym: 0.025 };
  }

  function buildShoeWebGL(canvas) {
    if (!canvas || !window.THREE) return null;
    var T = window.THREE;
    var renderer;
    try {
      renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (_) {
      return null;
    }

    renderer.setPixelRatio(getOptimalDpr());
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.NoToneMapping;

    var maxAniso = 1;
    try { maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy() || 1); } catch (_) {}

    var scene = new T.Scene();
    var camera = new T.PerspectiveCamera(27, 1.45, 0.1, 20);
    camera.position.set(0, 0.04, 3.62);
    camera.lookAt(0, 0, 0);

    var shoePivot = new T.Group();
    scene.add(shoePivot);

    var emptyCvs = document.createElement('canvas');
    emptyCvs.width = 4; emptyCvs.height = 4;
    var emptyTex = new T.CanvasTexture(emptyCvs);

    var uniforms = {
      uSideMap: { value: emptyTex },
      uEdgeMap: { value: emptyTex },
      uFade: { value: 0.0 },
      uLightDir: { value: new T.Vector3(0.38, 0.76, 0.56).normalize() },
      uFillDir: { value: new T.Vector3(-0.52, -0.32, 0.48).normalize() },
    };

    var shoeMat = new T.ShaderMaterial({
      uniforms: uniforms,
      transparent: true,
      depthWrite: true,
      side: T.FrontSide,
      vertexShader: [
        'attribute float aSideWeight;',
        'attribute float aSoleZone;',
        'attribute float aCollarWell;',
        'attribute float aHeelToe;',
        'varying vec2 vUv;',
        'varying float vSideWeight;',
        'varying float vSoleZone;',
        'varying float vCollarWell;',
        'varying float vHeelToe;',
        'varying vec3 vNormalView;',
        'varying vec3 vObjPos;',
        'varying vec3 vViewPos;',
        'void main() {',
        '  vUv = uv;',
        '  vSideWeight = aSideWeight;',
        '  vSoleZone = aSoleZone;',
        '  vCollarWell = aCollarWell;',
        '  vHeelToe = aHeelToe;',
        '  vObjPos = position;',
        '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
        '  vViewPos = -mv.xyz;',
        '  vNormalView = normalize(normalMatrix * normal);',
        '  gl_Position = projectionMatrix * mv;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform sampler2D uSideMap;',
        'uniform sampler2D uEdgeMap;',
        'uniform float uFade;',
        'uniform vec3 uLightDir;',
        'uniform vec3 uFillDir;',
        'varying vec2 vUv;',
        'varying float vSideWeight;',
        'varying float vSoleZone;',
        'varying float vCollarWell;',
        'varying float vHeelToe;',
        'varying vec3 vNormalView;',
        'varying vec3 vObjPos;',
        'varying vec3 vViewPos;',
        'float getLum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }',
        'void main() {',
        '  vec2 uvClamped = clamp(vUv, vec2(0.002), vec2(0.998));',
        '  vec3 sideRgb = texture2D(uSideMap, uvClamped).rgb;',
        '  vec3 edgeRgb = texture2D(uEdgeMap, uvClamped).rgb;',
        '  float sideBlend = smoothstep(0.02, 0.34, vSideWeight);',
        '  vec3 baseRgb = mix(edgeRgb, sideRgb, sideBlend);',
        '  // Micro-relief bump from native 2048px surface details (suede grain, stitch lines, mesh, logos)',
        '  float texPx = 1.0 / 1024.0;',
        '  float lR = getLum(texture2D(uSideMap, clamp(uvClamped + vec2(texPx, 0.0), vec2(0.002), vec2(0.998))).rgb);',
        '  float lL = getLum(texture2D(uSideMap, clamp(uvClamped - vec2(texPx, 0.0), vec2(0.002), vec2(0.998))).rgb);',
        '  float lU = getLum(texture2D(uSideMap, clamp(uvClamped + vec2(0.0, texPx), vec2(0.002), vec2(0.998))).rgb);',
        '  float lD = getLum(texture2D(uSideMap, clamp(uvClamped - vec2(0.0, texPx), vec2(0.002), vec2(0.998))).rgb);',
        '  float bumpScale = sideBlend * (1.0 - vSoleZone) * 0.65;',
        '  vec3 N = normalize(vNormalView + vec3((lL - lR) * bumpScale, (lD - lU) * bumpScale, 0.0));',
        '  // Real sculpted sneaker rubber outsole tread strictly on underside ("feet"), zero sidewall bleed',
        '  float treadBump = 0.0;',
        '  float underSole = smoothstep(0.62, 0.92, vSoleZone);',
        '  if (underSole > 0.01) {',
        '    vec3 soleBase = texture2D(uEdgeMap, vec2(uvClamped.x, 0.032)).rgb;',
        '    float waveA = sin(vObjPos.x * 54.0 + abs(vObjPos.z) * 28.0);',
        '    float waveB = sin(vObjPos.x * 54.0 - abs(vObjPos.z) * 28.0);',
        '    float flexCut = smoothstep(0.84, 0.96, abs(sin(vObjPos.x * 16.0)));',
        '    float treadGroove = smoothstep(-0.32, 0.32, (waveA * 0.52 + waveB * 0.48) - flexCut * 0.35);',
        '    float rimLip = smoothstep(0.16, 0.28, abs(vObjPos.z));',
        '    treadBump = treadGroove * underSole;',
        '    vec3 soleTint = mix(max(soleBase, vec3(0.08)) * 0.72, max(soleBase, vec3(0.11)) * 0.98, treadGroove);',
        '    soleTint = mix(soleTint, max(soleBase, vec3(0.10)) * 0.90, rimLip);',
        '    baseRgb = mix(baseRgb, soleTint, underSole);',
        '  }',
        '  // Recessed padded inner ankle sockliner well darkening inside collar opening',
        '  if (vCollarWell > 0.05) {',
        '    vec3 linerCol = min(baseRgb * 0.30 + vec3(0.035), vec3(0.15));',
        '    baseRgb = mix(baseRgb, linerCol, clamp(vCollarWell * 0.92, 0.0, 0.95));',
        '  }',
        '  // Subtle studio shadow recovery on very dark shoes (black suede/mesh) so stitches stay visible',
        '  float lum = getLum(baseRgb);',
        '  float darkMask = 1.0 - smoothstep(0.04, 0.24, lum);',
        '  baseRgb = mix(baseRgb, baseRgb * 1.18 + vec3(0.022), darkMask * 0.75);',
        '  vec3 V = normalize(vViewPos);',
        '  float ndotl = dot(N, uLightDir);',
        '  float wrapKey = clamp(ndotl * 0.34 + 0.74, 0.58, 1.06);',
        '  float fillLight = clamp(dot(N, uFillDir) * 0.24 + 0.18, 0.04, 0.28);',
        '  vec3 H = normalize(uLightDir + V);',
        '  float spec = pow(max(0.0, dot(N, H)), 26.0) * mix(0.11, 0.035, lum) * (1.0 - vCollarWell * 0.75);',
        '  float rim = pow(1.0 - max(0.0, dot(N, V)), 3.2) * mix(0.10, 0.04, lum);',
        '  vec3 col = baseRgb * (wrapKey + fillLight * 0.34) + vec3(spec + rim + treadBump * 0.014);',
        '  gl_FragColor = vec4(clamp(col, 0.0, 1.0), clamp(uFade, 0.0, 1.0));',
        '}'
      ].join('\n'),
    });

    var shoeMesh = new T.Mesh(new T.BufferGeometry(), shoeMat);
    shoeMesh.visible = false;
    shoePivot.add(shoeMesh);

    var meshCache = Object.create(null);

    function extractCutoutAndBuildMesh(im, shoeLabel) {
      // Step 1: Work on M=768 square aspect-preserving mask canvas ONLY for clean background removal & silhouette extraction
      var M = 768;
      var mCvs = document.createElement('canvas');
      mCvs.width = M; mCvs.height = M;
      var mctx = mCvs.getContext('2d');
      var imW = Math.max(1, im.naturalWidth || im.width);
      var imH = Math.max(1, im.naturalHeight || im.height);
      var scM = Math.min(M / imW, M / imH);
      var dwM = Math.max(8, Math.round(imW * scM));
      var dhM = Math.max(8, Math.round(imH * scM));
      var oxM = Math.floor((M - dwM) / 2);
      var oyM = Math.floor((M - dhM) / 2);
      mctx.fillStyle = '#ffffff';
      mctx.fillRect(0, 0, M, M);
      mctx.imageSmoothingEnabled = true;
      mctx.imageSmoothingQuality = 'high';
      mctx.drawImage(im, oxM, oyM, dwM, dhM);

      var mImg = mctx.getImageData(0, 0, M, M);
      var d = mImg.data;

      var cornerPts = [
        [2, 2], [M - 3, 2], [2, M - 3], [M - 3, M - 3],
        [M >> 1, 2], [M >> 1, M - 3]
      ];
      var bgR = 0, bgG = 0, bgB = 0;
      for (var ci = 0; ci < cornerPts.length; ci++) {
        var c4 = (cornerPts[ci][1] * M + cornerPts[ci][0]) * 4;
        bgR += d[c4]; bgG += d[c4 + 1]; bgB += d[c4 + 2];
      }
      bgR = (bgR / cornerPts.length) | 0;
      bgG = (bgG / cornerPts.length) | 0;
      bgB = (bgB / cornerPts.length) | 0;

      // Probe studio panel color (handles 2-tone square studios like Adidas Gazelle Triple Black!)
      var probeCoords = [
        [Math.min(M - 1, oxM + Math.round(dwM * 0.5)), Math.min(M - 1, oyM + Math.round(dhM * 0.14))],
        [Math.min(M - 1, oxM + Math.round(dwM * 0.15)), Math.min(M - 1, oyM + Math.round(dhM * 0.16))],
        [Math.min(M - 1, oxM + Math.round(dwM * 0.85)), Math.min(M - 1, oyM + Math.round(dhM * 0.16))],
        [Math.min(M - 1, oxM + 6), Math.min(M - 1, oyM + Math.round(dhM * 0.25))],
        [Math.max(0, oxM + dwM - 7), Math.min(M - 1, oyM + Math.round(dhM * 0.25))],
      ];
      var pSumR = 0, pSumG = 0, pSumB = 0, pCnt = 0;
      for (var pi = 0; pi < probeCoords.length; pi++) {
        var p4 = (probeCoords[pi][1] * M + probeCoords[pi][0]) * 4;
        var pr = d[p4], pg = d[p4 + 1], pb = d[p4 + 2];
        if ((Math.max(pr, pg, pb) - Math.min(pr, pg, pb)) <= 16 && Math.min(pr, pg, pb) >= 190) {
          pSumR += pr; pSumG += pg; pSumB += pb; pCnt++;
        }
      }
      var panelR = pCnt ? ((pSumR / pCnt) | 0) : bgR;
      var panelG = pCnt ? ((pSumG / pCnt) | 0) : bgG;
      var panelB = pCnt ? ((pSumB / pCnt) | 0) : bgB;
      var hasPanel = pCnt >= 2 && (Math.abs(panelR - bgR) + Math.abs(panelG - bgG) + Math.abs(panelB - bgB)) >= 10;

      function distBg(r, g, b) {
        var d0 = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
        if (!hasPanel) return d0;
        var d1 = Math.abs(r - panelR) + Math.abs(g - panelG) + Math.abs(b - panelB);
        return d0 < d1 ? d0 : d1;
      }

      var luma = new Uint8Array(M * M);
      var sat = new Uint8Array(M * M);
      for (var li = 0; li < M * M; li++) {
        var l4 = li * 4;
        var r0 = d[l4], g0 = d[l4 + 1], b0 = d[l4 + 2];
        luma[li] = ((r0 * 77 + g0 * 150 + b0 * 29) >> 8);
        sat[li] = Math.max(r0, g0, b0) - Math.min(r0, g0, b0);
      }

      var grad = new Uint8Array(M * M);
      for (var gy0 = 1; gy0 < M - 1; gy0++) {
        for (var gx0 = 1; gx0 < M - 1; gx0++) {
          var gp = gy0 * M + gx0;
          var gVal = Math.abs(luma[gp + 1] - luma[gp - 1]) + Math.abs(luma[gp + M] - luma[gp - M]);
          grad[gp] = gVal > 255 ? 255 : gVal;
        }
      }

      var isBg = new Uint8Array(M * M);
      var q = new Int32Array(M * M);
      var head = 0, tail = 0;

      var pushIfBg = function (p) {
        if (isBg[p]) return;
        var p4b = p * 4;
        var pr0 = d[p4b], pg0 = d[p4b + 1], pb0 = d[p4b + 2];
        if (distBg(pr0, pg0, pb0) < 28 && sat[p] < 16) {
          isBg[p] = 1; q[tail++] = p;
        }
      };

      for (var bx = 0; bx < M; bx++) { pushIfBg(bx); pushIfBg((M - 1) * M + bx); }
      for (var by = 0; by < M; by++) { pushIfBg(by * M); pushIfBg(by * M + (M - 1)); }
      if (hasPanel) {
        // Seed well inside panel boundaries (avoid getting trapped by crisp #FFFFFF -> #E8ECEE vertical border line!)
        var seedYStart = Math.min(M - 1, oyM + Math.round(dhM * 0.06));
        var seedYEnd = Math.min(M - 1, oyM + Math.round(dhM * 0.74));
        var inLeft = Math.min(M - 1, oxM + Math.max(12, Math.round(dwM * 0.04)));
        var inRight = Math.max(0, oxM + dwM - Math.max(12, Math.round(dwM * 0.04)));
        for (var sy = seedYStart; sy <= seedYEnd; sy++) {
          pushIfBg(sy * M + oxM + 3);
          pushIfBg(sy * M + inLeft);
          pushIfBg(sy * M + Math.max(0, oxM + dwM - 4));
          pushIfBg(sy * M + inRight);
        }
        var topSeamY = Math.min(M - 1, oyM + Math.round(dhM * 0.14));
        var topSeam2 = Math.min(M - 1, oyM + Math.round(dhM * 0.24));
        for (var sx = oxM; sx < oxM + dwM; sx++) { pushIfBg(topSeamY * M + sx); pushIfBg(topSeam2 * M + sx); }
      }

      var curR = 0, curG = 0, curB = 0, curDist = 0;
      var visitNb = function (np) {
        if (np < 0 || isBg[np]) return;
        var n4 = np * 4;
        var nr = d[n4], ng = d[n4 + 1], nbCol = d[n4 + 2];
        var ndist = distBg(nr, ng, nbCol);
        var nsat = sat[np];
        var nLuma = luma[np];
        var nGrad = grad[np];
        var stepDiff = Math.abs(nr - curR) + Math.abs(ng - curG) + Math.abs(nbCol - curB);

        var isNearBackdrop = ndist < 34 && nsat < 17 && (nGrad <= 19 || (nLuma >= 195 && nsat <= 12));
        var isCastShadow = hasPanel
          ? (nsat <= 11 && nLuma >= 166 && ndist < 60 && nGrad <= 18 && stepDiff < 18 && curDist < 55)
          : (nsat <= 8 && nLuma >= 200 && ndist < 52 && nGrad <= 13 && stepDiff < 15 && curDist < 48);

        if ((isNearBackdrop && curDist < 38) || isCastShadow) {
          isBg[np] = 1; q[tail++] = np;
        }
      };

      while (head < tail) {
        var p = q[head++], i4 = p * 4;
        curR = d[i4]; curG = d[i4 + 1]; curB = d[i4 + 2];
        curDist = distBg(curR, curG, curB);
        var px = p % M, py = (p / M) | 0;
        if (px > 0) visitNb(p - 1);
        if (px + 1 < M) visitNb(p + 1);
        if (py > 0) visitNb(p - M);
        if (py + 1 < M) visitNb(p + M);
      }

      // Clean speckles + keep ONLY the largest connected sneaker body (deletes any thin studio border frame lines!)
      var cleanBg = new Uint8Array(isBg);
      for (var my0 = 1; my0 < M - 1; my0++) {
        for (var mx0 = 1; mx0 < M - 1; mx0++) {
          var mp0 = my0 * M + mx0;
          var bgNbrs = (isBg[mp0 - 1] ? 1 : 0) + (isBg[mp0 + 1] ? 1 : 0) + (isBg[mp0 - M] ? 1 : 0) + (isBg[mp0 + M] ? 1 : 0);
          if (!isBg[mp0] && bgNbrs >= 3) cleanBg[mp0] = 1;
          else if (isBg[mp0] && bgNbrs <= 1) cleanBg[mp0] = 0;
        }
      }
      var compId = new Int32Array(M * M);
      var compCount = [];
      var curComp = 0;
      for (var cyc = 2; cyc < M - 2; cyc++) {
        for (var cxc = 2; cxc < M - 2; cxc++) {
          var cp0 = cyc * M + cxc;
          if (cleanBg[cp0] || compId[cp0]) continue;
          curComp++;
          var cHead = 0, cTail = 0;
          compId[cp0] = curComp; q[cTail++] = cp0;
          while (cHead < cTail) {
            var u = q[cHead++];
            var ux = u % M, uy = (u / M) | 0;
            if (ux > 1 && !cleanBg[u - 1] && !compId[u - 1]) { compId[u - 1] = curComp; q[cTail++] = u - 1; }
            if (ux + 2 < M && !cleanBg[u + 1] && !compId[u + 1]) { compId[u + 1] = curComp; q[cTail++] = u + 1; }
            if (uy > 1 && !cleanBg[u - M] && !compId[u - M]) { compId[u - M] = curComp; q[cTail++] = u - M; }
            if (uy + 2 < M && !cleanBg[u + M] && !compId[u + M]) { compId[u + M] = curComp; q[cTail++] = u + M; }
          }
          compCount[curComp] = cTail;
        }
      }
      var bestComp = 1, bestArea = 0;
      for (var kc = 1; kc <= curComp; kc++) {
        if ((compCount[kc] || 0) > bestArea) { bestArea = compCount[kc]; bestComp = kc; }
      }
      if (bestArea > 100) {
        for (var zi = 0; zi < M * M; zi++) {
          if (!cleanBg[zi] && compId[zi] !== bestComp && (compCount[compId[zi]] || 0) < bestArea * 0.20) {
            cleanBg[zi] = 1;
          }
        }
      }
      for (var xTrim = 4; xTrim < M - 4; xTrim++) {
        var botRow = -1;
        for (var yScan = M - 4; yScan >= 4; yScan--) {
          if (!cleanBg[yScan * M + xTrim]) { botRow = yScan; break; }
        }
        if (botRow > 24) {
          for (var yt = botRow; yt > botRow - 20 && yt > 4; yt--) {
            var pT = yt * M + xTrim;
            if (luma[pT] >= 202 && sat[pT] <= 10 && grad[pT] <= 12) cleanBg[pT] = 1;
            else break;
          }
        }
      }
      isBg = cleanBg;

      var minX = M, maxX = -1, minY = M, maxY = -1;
      for (var my = 2; my < M - 2; my++) {
        for (var mx = 2; mx < M - 2; mx++) {
          var mp = my * M + mx;
          if (!isBg[mp]) {
            var cntN = (!isBg[mp - 1] ? 1 : 0) + (!isBg[mp + 1] ? 1 : 0) + (!isBg[mp - M] ? 1 : 0) + (!isBg[mp + M] ? 1 : 0);
            if (cntN >= 2) {
              if (mx < minX) minX = mx; if (mx > maxX) maxX = mx;
              if (my < minY) minY = my; if (my > maxY) maxY = my;
            }
          }
        }
      }
      if (maxX <= minX || maxY <= minY) { minX = oxM + 12; maxX = oxM + dwM - 12; minY = oyM + 20; maxY = oyM + dhM - 20; }

      // Step 2: Crop directly from NATIVE FULL-RES source `im` into sharp S = 2048 x 2048 canvas (zero downscale blur!)
      var S = 2048;
      var padM = Math.round(Math.max(maxX - minX, maxY - minY) * 0.032);
      var cmx0 = Math.max(oxM, minX - padM), cmx1 = Math.min(oxM + dwM - 1, maxX + padM);
      var cmy0 = Math.max(oyM, minY - padM), cmy1 = Math.min(oyM + dhM - 1, maxY + padM);
      if (cmx1 <= cmx0 + 8) { cmx0 = oxM; cmx1 = oxM + dwM - 1; }
      if (cmy1 <= cmy0 + 8) { cmy0 = oyM; cmy1 = oyM + dhM - 1; }

      var ix0 = Math.max(0, ((cmx0 - oxM) / dwM) * imW);
      var iy0 = Math.max(0, ((cmy0 - oyM) / dhM) * imH);
      var iwCrop = Math.max(16, Math.min(imW - ix0, ((cmx1 - cmx0) / dwM) * imW));
      var ihCrop = Math.max(16, Math.min(imH - iy0, ((cmy1 - cmy0) / dhM) * imH));

      var finalTexCvs = document.createElement('canvas');
      finalTexCvs.width = S; finalTexCvs.height = S;
      var fctx = finalTexCvs.getContext('2d');
      var fitScale = Math.min((S * 0.88) / iwCrop, (S * 0.86) / ihCrop);
      var fw = Math.round(iwCrop * fitScale), fh = Math.round(ihCrop * fitScale);
      var fx = Math.floor((S - fw) / 2);
      var fy = Math.floor((S - fh) / 2);
      fctx.fillStyle = '#ffffff';
      fctx.fillRect(0, 0, S, S);
      fctx.imageSmoothingEnabled = true;
      fctx.imageSmoothingQuality = 'high';
      fctx.drawImage(im, ix0, iy0, iwCrop, ihCrop, fx, fy, fw, fh);

      // High-res E = 1024 edge/sole texture canvas (keeps full textile/suede clarity on toe/heel/outsole!)
      var E = 1024;
      var edgeCvs = document.createElement('canvas');
      edgeCvs.width = E; edgeCvs.height = E;
      var ectx = edgeCvs.getContext('2d');
      ectx.drawImage(finalTexCvs, 0, 0, E, E);

      try {
        var fImg = fctx.getImageData(0, 0, S, S);
        var fd = fImg.data;
        var fMask = new Uint8Array(S * S);
        for (var sy2 = 0; sy2 < S; sy2++) {
          var mY = Math.min(M - 1, Math.max(0, Math.round(((sy2 - fy) / Math.max(1, fh)) * (cmy1 - cmy0) + cmy0)));
          for (var sx2 = 0; sx2 < S; sx2++) {
            if (sx2 < fx || sx2 >= fx + fw || sy2 < fy || sy2 >= fy + fh) continue;
            var mX = Math.min(M - 1, Math.max(0, Math.round(((sx2 - fx) / Math.max(1, fw)) * (cmx1 - cmx0) + cmx0)));
            if (!isBg[mY * M + mX]) fMask[sy2 * S + sx2] = 1;
          }
        }
        // Minimal 1px inward trim preserves thin outsole rims & white stripes while removing studio halo fringe
        var erodedMask = new Uint8Array(S * S);
        for (var ey = 2; ey < S - 2; ey++) {
          for (var ex = 2; ex < S - 2; ex++) {
            var eId = ey * S + ex;
            if (fMask[eId] && fMask[eId - 2] && fMask[eId + 2] && fMask[eId - S * 2] && fMask[eId + S * 2]) {
              erodedMask[eId] = 1;
            }
          }
        }
        var dMask = erodedMask;
        for (var dPass = 0; dPass < 14; dPass++) {
          var nextMask = new Uint8Array(dMask);
          for (var py2 = 1; py2 < S - 1; py2++) {
            for (var px2 = 1; px2 < S - 1; px2++) {
              var idx = py2 * S + px2;
              if (dMask[idx]) continue;
              var srcIdx = dMask[idx - 1] ? idx - 1 : dMask[idx + 1] ? idx + 1 : dMask[idx - S] ? idx - S : dMask[idx + S] ? idx + S : -1;
              if (srcIdx >= 0) {
                var o4 = idx * 4, s4 = srcIdx * 4;
                fd[o4] = fd[s4]; fd[o4 + 1] = fd[s4 + 1]; fd[o4 + 2] = fd[s4 + 2];
                nextMask[idx] = 1;
              }
            }
          }
          dMask = nextMask;
        }
        for (var fa = 0; fa < S * S; fa++) fd[fa * 4 + 3] = 255;
        fctx.putImageData(fImg, 0, 0);

        // Paint high-res E=1024 edgeCvs: height-matched horizontal leather/suede smooth + dedicated clean outsole rubber strip (ey >= 948)
        var eImg = ectx.createImageData(E, E);
        var ed = eImg.data;
        var colBotY = new Int32Array(E);
        var prevBot = Math.round(S * 0.72);
        for (var cx2 = 0; cx2 < E; cx2++) {
          var sxCol = Math.min(S - 1, Math.round((cx2 / (E - 1)) * (S - 1)));
          var foundB = -1;
          for (var syB = S - 1; syB >= 0; syB--) {
            if (erodedMask[syB * S + sxCol]) { foundB = Math.max(0, syB - 5); break; }
          }
          if (foundB >= 0) prevBot = foundB;
          colBotY[cx2] = prevBot;
        }
        // Smoothly sample rubber outsole base across a wide +/-28px window so bottom outsole never shows vertical barcode stripes
        var stripStart = Math.round(E * 0.925);
        for (var ey2 = 0; ey2 < E; ey2++) {
          var syE = Math.min(S - 1, Math.round((ey2 / (E - 1)) * (S - 1)));
          for (var ex2 = 0; ex2 < E; ex2++) {
            var sxE = Math.min(S - 1, Math.round((ex2 / (E - 1)) * (S - 1)));
            var srcX = sxE, srcY = syE;
            if (ey2 >= stripStart) {
              var br = 0, bgS = 0, bbS = 0, bcnt = 0;
              for (var bxS = -18; bxS <= 18; bxS += 6) {
                var cxS = Math.max(0, Math.min(E - 1, ex2 + bxS));
                var syB2 = colBotY[cxS];
                var sxB2 = Math.min(S - 1, Math.round((cxS / (E - 1)) * (S - 1)));
                var q4B = (syB2 * S + sxB2) * 4;
                br += fd[q4B]; bgS += fd[q4B + 1]; bbS += fd[q4B + 2]; bcnt++;
              }
              var d4Sole = (ey2 * E + ex2) * 4;
              ed[d4Sole] = (br / bcnt) | 0; ed[d4Sole + 1] = (bgS / bcnt) | 0; ed[d4Sole + 2] = (bbS / bcnt) | 0; ed[d4Sole + 3] = 255;
              continue;
            } else {
              var sr = 0, sg = 0, sb = 0, scnt = 0;
              for (var dx = -12; dx <= 12; dx += 6) {
                var tx = Math.max(0, Math.min(S - 1, srcX + dx));
                if (erodedMask[syE * S + tx] || dMask[syE * S + tx]) {
                  var q4 = (syE * S + tx) * 4;
                  sr += fd[q4]; sg += fd[q4 + 1]; sb += fd[q4 + 2]; scnt++;
                }
              }
              if (scnt > 0) {
                var d4Avg = (ey2 * E + ex2) * 4;
                ed[d4Avg] = (sr / scnt) | 0; ed[d4Avg + 1] = (sg / scnt) | 0; ed[d4Avg + 2] = (sb / scnt) | 0; ed[d4Avg + 3] = 255;
                continue;
              }
            }
            var s4E = (srcY * S + srcX) * 4;
            var d4E = (ey2 * E + ex2) * 4;
            ed[d4E] = fd[s4E]; ed[d4E + 1] = fd[s4E + 1]; ed[d4E + 2] = fd[s4E + 2]; ed[d4E + 3] = 255;
          }
        }
        ectx.putImageData(eImg, 0, 0);
      } catch (_) {}

      var sideTex = new T.CanvasTexture(finalTexCvs);
      sideTex.encoding = T.sRGBEncoding;
      sideTex.minFilter = T.LinearMipmapLinearFilter;
      sideTex.magFilter = T.LinearFilter;
      sideTex.anisotropy = maxAniso;
      sideTex.generateMipmaps = true;
      sideTex.needsUpdate = true;

      var edgeTex = new T.CanvasTexture(edgeCvs);
      edgeTex.encoding = T.sRGBEncoding;
      edgeTex.minFilter = T.LinearMipmapLinearFilter;
      edgeTex.magFilter = T.LinearFilter;
      edgeTex.anisotropy = maxAniso;
      edgeTex.generateMipmaps = true;
      edgeTex.needsUpdate = true;

      // Extract clean silhouette columns from isBg
      var rawCols = [];
      for (var gx = minX; gx <= maxX; gx++) {
        var colBot = -1, colTop = M;
        for (var gy = minY; gy <= maxY; gy++) {
          if (!isBg[gy * M + gx]) {
            if (gy < colTop) colTop = gy;
            if (gy > colBot) colBot = gy;
          }
        }
        if (colBot > colTop + 3) {
          rawCols.push({ gx: gx, topImgY: colTop, botImgY: colBot });
        }
      }
      if (rawCols.length < 16) {
        rawCols = [];
        for (var fxk = 0; fxk < 40; fxk++) {
          rawCols.push({ gx: minX + Math.round((fxk / 39) * Math.max(4, maxX - minX)), topImgY: minY + 10, botImgY: maxY - 10 });
        }
      }

      var NU = 128;
      var colU = new Float32Array(NU);
      var colTopV = new Float32Array(NU);
      var colBotV = new Float32Array(NU);
      var firstGx = rawCols[0].gx, lastGx = rawCols[rawCols.length - 1].gx;
      var spanGx = Math.max(4, lastGx - firstGx);

      function toTexU(mxPos) {
        var canvasX = fx + ((mxPos - cmx0) / Math.max(1, cmx1 - cmx0)) * fw;
        return Math.max(0.01, Math.min(0.99, canvasX / S));
      }
      function toTexV(myPos) {
        var canvasY = fy + ((myPos - cmy0) / Math.max(1, cmy1 - cmy0)) * fh;
        return Math.max(0.01, Math.min(0.99, 1.0 - (canvasY / S)));
      }

      var rIdx = 0;
      for (var ui = 0; ui < NU; ui++) {
        var targetGx = firstGx + (ui / (NU - 1)) * spanGx;
        while (rIdx + 1 < rawCols.length && rawCols[rIdx + 1].gx < targetGx) rIdx++;
        var rA = rawCols[rIdx];
        var rB = rawCols[Math.min(rawCols.length - 1, rIdx + 1)];
        var frac = (rB.gx > rA.gx) ? Math.max(0, Math.min(1, (targetGx - rA.gx) / (rB.gx - rA.gx))) : 0;
        colU[ui] = toTexU(targetGx);
        colTopV[ui] = toTexV(rA.topImgY + (rB.topImgY - rA.topImgY) * frac);
        colBotV[ui] = toTexV(rA.botImgY + (rB.botImgY - rA.botImgY) * frac);
      }

      for (var sm = 0; sm < 6; sm++) {
        var nt = new Float32Array(colTopV), nb = new Float32Array(colBotV);
        for (var si = 1; si < NU - 1; si++) {
          nt[si] = colTopV[si - 1] * 0.25 + colTopV[si] * 0.5 + colTopV[si + 1] * 0.25;
          nb[si] = colBotV[si - 1] * 0.25 + colBotV[si] * 0.5 + colBotV[si + 1] * 0.25;
        }
        colTopV = nt; colBotV = nb;
      }

      var leftH = 0, rightH = 0, maxSpanV = 0;
      for (var ci2 = 0; ci2 < NU; ci2++) {
        var ch2 = Math.max(0, colTopV[ci2] - colBotV[ci2]);
        if (ch2 > maxSpanV) maxSpanV = ch2;
        if (ci2 < NU * 0.42) leftH += ch2;
        if (ci2 > NU * 0.58) rightH += ch2;
      }
      var toeIsRight = leftH >= rightH;
      var uSpanTotal = Math.max(0.2, Math.abs(colU[NU - 1] - colU[0]));
      var shoeAspect = maxSpanV / uSpanTotal;
      var prof = detectLastProfile(shoeLabel, shoeAspect);

      var NV = 56;
      var W = 2.04, H = 2.04;
      var pos = [], uvs = [], indices = [];
      var aSideWeight = [], aSoleZone = [], aCollarWell = [], aHeelToe = [];

      var ringLz = new Float32Array(NV);
      var ringLy = new Float32Array(NV);
      var ringSideW = new Float32Array(NV);
      var ringSole = new Float32Array(NV);
      var ringTopW = new Float32Array(NV);

      for (var vi = 0; vi < NV; vi++) {
        var th = (vi / NV) * Math.PI * 2;
        var sinT = Math.sin(th);
        var cosT = Math.cos(th);
        var ly, lz, soleW = 0.0, sideW = 0.0, topW = 0.0;

        if (cosT < -0.74) {
          var fSpan = sinT / 0.6725;
          lz = Math.max(-0.92, Math.min(0.92, fSpan * 0.92));
          ly = 0.0 + 0.022 * (1.0 - Math.sqrt(Math.max(0, 1.0 - lz * lz)));
          soleW = 1.0;
        } else if (cosT < -0.40) {
          var bf = (cosT - (-0.74)) / 0.34;
          lz = Math.sign(sinT) * (0.92 + 0.08 * Math.sin(bf * Math.PI * 0.5));
          ly = 0.022 + bf * 0.138;
          soleW = 1.0 - bf * 0.78;
          sideW = bf * 0.70;
        } else if (cosT < 0.76) {
          var uf = (cosT - (-0.40)) / 1.16;
          ly = 0.16 + uf * 0.75;
          var widthTaper = 1.0 - 0.58 * Math.pow(uf, 1.45);
          lz = Math.sign(sinT) * widthTaper;
          sideW = Math.min(1.0, 0.70 + uf * 0.50) * (uf > 0.86 ? (1.0 - (uf - 0.86) / 0.14 * 0.62) : 1.0);
        } else {
          var tf = (1.0 - cosT) / 0.24;
          ly = 1.0 - tf * 0.09;
          lz = Math.sign(sinT) * (tf * 0.42);
          sideW = tf * 0.38;
          topW = 1.0 - tf * 0.72;
        }
        ringLz[vi] = lz;
        ringLy[vi] = ly;
        ringSideW[vi] = sideW;
        ringSole[vi] = soleW;
        ringTopW[vi] = topW;
      }

      for (var ui2 = 0; ui2 < NU; ui2++) {
        var uTex = colU[ui2];
        var vBot = colBotV[ui2];
        var vTop = colTopV[ui2];
        var wx = (uTex - 0.5) * W;

        var along = ui2 / (NU - 1);
        var s = toeIsRight ? along : (1.0 - along);

        // True ergonomic footwear width curve per sneaker category (Court / Terrace / Tech Runner)
        var hw;
        if (s < prof.heelEnd) {
          var ht = s / prof.heelEnd;
          hw = prof.heelW * Math.sqrt(Math.max(0.002, 1.0 - (1.0 - ht) * (1.0 - ht)));
        } else if (s < 0.54) {
          var mt = (s - prof.heelEnd) / (0.54 - prof.heelEnd);
          var baseHW = prof.heelW + (prof.ballW - prof.heelW) * mt * 0.35;
          hw = baseHW - (prof.heelW - prof.waistW) * Math.sin(mt * Math.PI);
        } else if (s < 1.0 - prof.toeEnd) {
          var ft = (s - 0.54) / ((1.0 - prof.toeEnd) - 0.54);
          var midEndHW = prof.heelW + (prof.ballW - prof.heelW) * 0.35;
          hw = midEndHW + (prof.ballW - midEndHW) * Math.sin(ft * Math.PI * 0.5);
        } else {
          var tt = (s - (1.0 - prof.toeEnd)) / prof.toeEnd;
          hw = prof.ballW * Math.sqrt(Math.max(0.002, 1.0 - tt * tt));
        }

        var asymZ = prof.asym * Math.sin(s * Math.PI * 1.12);

        // Sculpted bottom midfoot outsole arch for runners (NB 2002R / 530)
        var archLift = 0.0;
        if (prof.archScoop > 0 && s > 0.34 && s < 0.56) {
          archLift = prof.archScoop * Math.sin(((s - 0.34) / 0.22) * Math.PI);
        }

        // Concave ankle collar opening cavity (dips cleanly at heel collar s in [0.08..0.38])
        var collarWellFactor = 0.0;
        if (s > 0.08 && s < 0.39) {
          var cf = (s - 0.08) / 0.31;
          collarWellFactor = Math.pow(Math.sin(cf * Math.PI), 1.35);
        }

        // Keep full sharp 2048px side texture all way to 6% from heel & 8% from toe tip!
        var capMask = 1.0;
        if (s < 0.075) capMask = Math.max(0.0, (s - 0.01) / 0.065);
        else if (s > 0.90) capMask = Math.max(0.0, (0.98 - s) / 0.08);

        for (var vi2 = 0; vi2 < NV; vi2++) {
          var lyFrac = ringLy[vi2];
          var lzFrac = ringLz[vi2];
          var collarDip = ringTopW[vi2] * collarWellFactor * 0.35;
          var vyTex = vBot + Math.max(0.02 * (vTop - vBot), (vTop - vBot) * (lyFrac - collarDip));
          var wy = (vyTex - 0.5) * H + ringSole[vi2] * archLift * (1.0 - Math.min(1.0, Math.abs(lzFrac)));
          var wz = lzFrac * hw + asymZ * (0.4 + 0.6 * lyFrac);

          pos.push(wx, wy, wz);
          uvs.push(uTex, vyTex);
          aSideWeight.push(ringSideW[vi2] * capMask);
          aSoleZone.push(ringSole[vi2]);
          aCollarWell.push(ringTopW[vi2] * collarWellFactor);
          aHeelToe.push(s);
        }
      }

      for (var qi = 0; qi < NU - 1; qi++) {
        var r0 = qi * NV;
        var r1 = (qi + 1) * NV;
        for (var qv = 0; qv < NV; qv++) {
          var qvNext = (qv + 1) % NV;
          var a0 = r0 + qv, a1 = r0 + qvNext;
          var b0 = r1 + qv, b1 = r1 + qvNext;
          indices.push(a0, a1, b0);
          indices.push(a1, b1, b0);
        }
      }

      // Watertight cap fans with outward winding so toe & heel ends never show pinholes
      function pushTipCap(ringIdx, xBias, outSign) {
        var base = ringIdx * NV;
        var cx = 0, cy = 0, cz = 0, cu = colU[ringIdx], cv = (colTopV[ringIdx] + colBotV[ringIdx]) * 0.5;
        for (var k = 0; k < NV; k++) {
          cx += pos[(base + k) * 3];
          cy += pos[(base + k) * 3 + 1];
          cz += pos[(base + k) * 3 + 2];
        }
        var centerIdx = pos.length / 3;
        pos.push(cx / NV + xBias, cy / NV, cz / NV);
        uvs.push(cu, cv);
        aSideWeight.push(0.0);
        aSoleZone.push(0.0);
        aCollarWell.push(0.0);
        aHeelToe.push(ringIdx === 0 ? (toeIsRight ? 0.0 : 1.0) : (toeIsRight ? 1.0 : 0.0));
        for (var k2 = 0; k2 < NV; k2++) {
          var kNext = (k2 + 1) % NV;
          if (outSign < 0) indices.push(centerIdx, base + kNext, base + k2);
          else indices.push(centerIdx, base + k2, base + kNext);
        }
      }
      pushTipCap(0, -0.022, -1);
      pushTipCap(NU - 1, 0.022, 1);

      var geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
      geo.setAttribute('aSideWeight', new T.Float32BufferAttribute(aSideWeight, 1));
      geo.setAttribute('aSoleZone', new T.Float32BufferAttribute(aSoleZone, 1));
      geo.setAttribute('aCollarWell', new T.Float32BufferAttribute(aCollarWell, 1));
      geo.setAttribute('aHeelToe', new T.Float32BufferAttribute(aHeelToe, 1));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return { sideTex: sideTex, edgeTex: edgeTex, geo: geo, toeIsRight: toeIsRight };
    }

    var activeUrl = '', activeToeRight = true;
    function preloadMesh(url, shoeLabel) {
      if (!url || meshCache[url]) return;
      var im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = function () {
        if (!meshCache[url]) meshCache[url] = extractCutoutAndBuildMesh(im, shoeLabel);
      };
      im.src = url;
    }

    function loadShoeModel(url, shoeLabel, onDone) {
      if (!url) return;
      activeUrl = url;
      if (meshCache[url]) {
        var cached = meshCache[url];
        uniforms.uSideMap.value = cached.sideTex;
        uniforms.uEdgeMap.value = cached.edgeTex;
        shoeMesh.geometry = cached.geo;
        activeToeRight = cached.toeIsRight !== false;
        shoeMesh.visible = true;
        uniforms.uFade.value = 0.25;
        if (onDone) onDone();
        return;
      }
      var im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = function () {
        var built = meshCache[url] || extractCutoutAndBuildMesh(im, shoeLabel);
        meshCache[url] = built;
        if (activeUrl === url) {
          uniforms.uSideMap.value = built.sideTex;
          uniforms.uEdgeMap.value = built.edgeTex;
          shoeMesh.geometry = built.geo;
          activeToeRight = built.toeIsRight !== false;
          shoeMesh.visible = true;
          uniforms.uFade.value = 0.05;
          if (onDone) onDone();
        }
      };
      im.src = url;
    }

    var rotY = 0.28, rotX = 0.08, velY = 0, velX = 0;
    var hoverOffsetY = 0, hoverOffsetX = 0, curHoverY = 0, curHoverX = 0, curCant = 0.14;
    var springScale = 0.94, targetScale = 1.0, fadeVal = 0.0, resetToHero = false;

    function setSize() {
      var p = canvas.parentElement;
      if (!p) return;
      var w = Math.max(260, p.clientWidth), h = Math.max(240, p.clientHeight);
      renderer.setPixelRatio(getOptimalDpr());
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    setSize();

    return {
      preload: preloadMesh,
      setPhotos: function (urls, shoeLabel) {
        var heroUrl = (urls && urls[0]) ? urls[0] : '';
        if (heroUrl) loadShoeModel(heroUrl, shoeLabel, function () { renderer.render(scene, camera); });
        springScale = 0.94;
      },
      spinBy: function (dx, dy) {
        resetToHero = false;
        rotY += dx * 0.012;
        rotX = Math.max(-0.98, Math.min(0.98, rotX + dy * 0.0085));
        velY = dx * 0.0042;
        velX = dy * 0.0022;
      },
      setCrosshairAim: function (nx, ny, active) {
        if (active) {
          hoverOffsetY = nx * 0.85;
          hoverOffsetX = -ny * 0.48;
          targetScale = 1.05;
        } else {
          hoverOffsetY = 0;
          hoverOffsetX = 0;
          targetScale = 1.0;
        }
      },
      nudgeSpin: function () {
        resetToHero = true;
        velY = 0; velX = 0;
        springScale = 0.93;
      },
      resize: setSize,
      render: function (t, dt, dragging, reduceMotion) {
        var kFast = 1 - Math.exp(-dt * 8.0);
        var kSoft = 1 - Math.exp(-dt * 5.2);
        fadeVal += (1.0 - fadeVal) * kFast;
        uniforms.uFade.value = shoeMesh.visible ? Math.max(uniforms.uFade.value, fadeVal) : 0.0;
        springScale += (targetScale - springScale) * kSoft;
        shoePivot.scale.setScalar(springScale);

        curHoverY += (hoverOffsetY - curHoverY) * kSoft;
        curHoverX += (hoverOffsetX - curHoverX) * kSoft;

        if (!dragging) {
          if (resetToHero) {
            var heroAngle = activeToeRight ? -0.34 : 0.34;
            rotY += (heroAngle - rotY) * kSoft;
            if (Math.abs(rotY - heroAngle) < 0.01) resetToHero = false;
          } else {
            rotY += velY;
          }
          rotX = rotX * Math.exp(-dt * 1.8) + 0.08 * (1 - Math.exp(-dt * 1.8)) + velX;
          var damp = Math.exp(-dt * 4.2);
          velY *= damp;
          velX *= damp;
        }

        var targetCant = activeToeRight ? 0.14 : -0.15;
        curCant += (targetCant - curCant) * kSoft;
        var floatY = (reduceMotion ? 0.0 : (Math.sin(t * 1.12) * 0.062 + Math.sin(t * 0.56 + 0.85) * 0.012)) + 0.06;
        var floatX = reduceMotion ? 0.0 : (Math.cos(t * 0.62) * 0.014);
        var floatCant = reduceMotion ? curCant : (curCant + Math.sin(t * 0.82) * 0.018);
        var organicYaw = (reduceMotion || dragging) ? 0 : (Math.sin(t * 0.64) * 0.20);
        var organicPitch = (reduceMotion || dragging) ? 0 : (Math.cos(t * 0.52) * 0.055);

        var finalY = rotY + curHoverY + organicYaw;
        var finalX = rotX + curHoverX + organicPitch;
        shoePivot.rotation.set(finalX, finalY, floatCant);
        shoePivot.position.set(floatX, floatY, 0);
        renderer.render(scene, camera);
        return { rotY: finalY, floatY: floatY - 0.06 };
      },
    };
  }

  function initShoeFloatShowcase() {
    var root = $('[data-shoe-showcase]');
    if (!root) return;
    var stage = $('.sh-stage', root);
    var mediaZone = $('[data-sh-media]', root);
    var webglCanvas = $('#sh-webgl-canvas', root);
    var shadowEl = $('[data-sh-shadow]', root);
    var bgText = $('[data-sh-bgtext]', root);
    var copyBox = $('[data-sh-copy]', root);
    var brandEl = $('[data-sh-brand]', root);
    var nameEl = $('[data-sh-name]', root);
    var subEl = $('[data-sh-sub]', root);
    var clabelEl = $('[data-sh-clabel]', root);
    var swWrap = $('[data-sh-swatches]', root);
    var linkEl = $('[data-sh-link]', root);
    var cards = $$('[data-sh-pick]', root);
    var dots = $$('[data-sh-dot]', root);
    if (!mediaZone || !cards.length) return;

    var glShoe = buildShoeWebGL(webglCanvas);
    if (!glShoe) return;
    mediaZone.classList.add('is-3d-ready');

    setTimeout(function () {
      cards.forEach(function (c, idx) {
        var lbl = ((c.dataset.brand || '') + ' ' + (c.dataset.name || '')).trim();
        try {
          JSON.parse(c.dataset.variants || '[]').forEach(function (v, vi) {
            if (v.imgs && v.imgs[0]) setTimeout(function () { glShoe.preload(v.imgs[0], lbl); }, (idx * 3 + vi) * 65);
          });
        } catch (_) {}
      });
    }, 120);

    var curIdx = 0, curVars = [], curSku = null;
    var dragging = false, lastX = 0, lastY = 0;
    var inView = true, docUp = !document.hidden, rafId = 0, lastNow = 0;
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function tick(now) {
      rafId = 0;
      if (!inView || !docUp) return;
      var dt = lastNow ? Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001)) : 0.016;
      lastNow = now;
      var st = glShoe.render(now * 0.001, dt, dragging, reduceMotion);
      if (shadowEl && st) {
        var heightNorm = Math.max(-1, Math.min(1, st.floatY / 0.074));
        var sx = (1 + heightNorm * 0.08) * (1 - Math.min(0.28, Math.abs(Math.sin(st.rotY)) * 0.22));
        var sy = 1 + heightNorm * 0.06;
        shadowEl.style.transform = 'translate3d(' + (-Math.sin(st.rotY) * 10).toFixed(1) + 'px,0,0) scale(' + sx.toFixed(3) + ',' + sy.toFixed(3) + ')';
        shadowEl.style.opacity = (0.76 - heightNorm * 0.20).toFixed(3);
      }
      rafId = requestAnimationFrame(tick);
    }

    function ensureTick() {
      if (!rafId && inView && docUp) { lastNow = 0; rafId = requestAnimationFrame(tick); }
    }

    function applyColor(colorName) {
      var k = String(colorName || '').trim().toLowerCase();
      var matched = null;
      for (var i = 0; i < curVars.length; i++) {
        if (String(curVars[i].color || '').trim().toLowerCase() === k) { matched = curVars[i]; break; }
      }
      var c = cards[curIdx];
      var src = matched || curSku || {
        slug: c.dataset.slug, color: c.dataset.color, hex: c.dataset.hex,
        price: c.dataset.price, usd: c.dataset.usd, imgs: [],
      };
      curSku = src;
      $$('[data-sh-sw]', root).forEach(function (b) {
        var on = String(b.dataset.shSw || '').trim().toLowerCase() === k;
        b.classList.toggle('on', on);
        b.setAttribute('aria-checked', on ? 'true' : 'false');
      });
      if (clabelEl) clabelEl.textContent = src.color || colorName || 'Classic';
      if (subEl) subEl.textContent = 'Feel the future. Move with Air. · ' + (src.color || colorName || 'Classic') + ' · ' + (src.price || c.dataset.price) + ' (' + (src.usd || c.dataset.usd) + ')';
      if (linkEl) linkEl.href = '/product/' + (src.slug || c.dataset.slug || '');
      var shoeLabel = ((c.dataset.brand || '') + ' ' + (c.dataset.name || '')).trim();
      if (src.imgs && src.imgs.length) glShoe.setPhotos(src.imgs, shoeLabel);
      if (matched && c) {
        var cImg = $('img', c); if (cImg && matched.imgs && matched.imgs[0]) cImg.src = matched.imgs[0];
        var ccEl = $('[data-sh-card-color]', c); if (ccEl) ccEl.textContent = matched.color;
        var cpEl = $('[data-sh-card-price]', c); if (cpEl) cpEl.textContent = matched.price;
        var cdEl = $('.sh-cdot', c); if (cdEl) cdEl.setAttribute('data-ckey', matched.ckey || '');
      }
      ensureTick();
    }

    function selectShoe(nextIdx) {
      var len = cards.length;
      if (!len) return;
      curIdx = ((nextIdx % len) + len) % len;
      var c = cards[curIdx];
      cards.forEach(function (el, i) { el.classList.toggle('on', i === curIdx); });
      dots.forEach(function (d, i) {
        var on = i === curIdx;
        d.classList.toggle('on', on);
        d.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      try { curVars = JSON.parse(c.dataset.variants || '[]'); } catch (_) { curVars = []; }
      curSku = null;
      if (copyBox) {
        copyBox.classList.add('is-switching');
        setTimeout(function () { copyBox.classList.remove('is-switching'); }, 180);
      }
      if (bgText) {
        bgText.classList.add('is-shifting');
        setTimeout(function () {
          bgText.textContent = (c.dataset.watermark || c.dataset.brand || 'SNEAKERS').toUpperCase();
          bgText.classList.remove('is-shifting');
        }, 110);
      }
      if (brandEl) brandEl.textContent = c.dataset.brand || '';
      if (nameEl) nameEl.textContent = c.dataset.name || '';
      if (mediaZone) mediaZone.setAttribute('aria-label', ((c.dataset.brand || '') + ' ' + (c.dataset.name || '')).trim() + ' 3D floating model');
      glShoe.nudgeSpin();

      if (swWrap) {
        swWrap.textContent = '';
        curVars.forEach(function (v, vi) {
          var swBtn = document.createElement('button');
          swBtn.type = 'button';
          swBtn.className = 'sh-sw' + (vi === 0 ? ' on' : '');
          swBtn.setAttribute('data-sh-sw', v.color);
          swBtn.setAttribute('data-ckey', v.ckey || '');
          swBtn.setAttribute('data-hex', v.hex || '');
          swBtn.setAttribute('role', 'radio');
          swBtn.setAttribute('aria-checked', vi === 0 ? 'true' : 'false');
          swBtn.setAttribute('aria-label', 'Color: ' + v.color);
          swBtn.title = v.color;
          swBtn.addEventListener('click', function () { applyColor(v.color); });
          swWrap.appendChild(swBtn);
        });
      }
      applyColor(c.dataset.color || (curVars[0] && curVars[0].color) || 'Classic');
    }

    mediaZone.addEventListener('pointerdown', function (e) {
      if (e.target && e.target.closest && e.target.closest('.sh-dots')) return;
      dragging = true;
      lastX = e.clientX; lastY = e.clientY;
      mediaZone.setPointerCapture && mediaZone.setPointerCapture(e.pointerId);
      mediaZone.classList.add('grabbing');
      ensureTick();
    });
    mediaZone.addEventListener('pointermove', function (e) {
      if (dragging) {
        var dx = e.clientX - lastX, dy = e.clientY - lastY;
        lastX = e.clientX; lastY = e.clientY;
        glShoe.spinBy(dx, dy);
        return;
      }
      if (e.pointerType !== 'touch') {
        var rect = mediaZone.getBoundingClientRect();
        var nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
        var ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
        glShoe.setCrosshairAim(nx, ny, true);
        ensureTick();
      }
    });
    var endDrag = function () {
      dragging = false;
      mediaZone.classList.remove('grabbing');
    };
    mediaZone.addEventListener('pointerup', endDrag);
    mediaZone.addEventListener('pointercancel', endDrag);
    mediaZone.addEventListener('pointerleave', function () {
      if (!dragging) glShoe.setCrosshairAim(0, 0, false);
    });

    cards.forEach(function (btn, i) { btn.addEventListener('click', function () { selectShoe(i); }); });
    dots.forEach(function (dot, i) { dot.addEventListener('click', function () { selectShoe(i); }); });
    $$('[data-sh-step]', root).forEach(function (b) {
      b.addEventListener('click', function () { selectShoe(curIdx + (+b.dataset.shStep || 1)); });
    });
    if (stage) {
      stage.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') selectShoe(curIdx + 1);
        else if (e.key === 'ArrowLeft') selectShoe(curIdx - 1);
      });
    }

    if (window.IntersectionObserver) {
      new IntersectionObserver(function (entries) {
        inView = !!entries[0].isIntersecting;
        if (inView) ensureTick();
      }, { threshold: 0.04 }).observe(root);
    }
    document.addEventListener('visibilitychange', function () {
      docUp = !document.hidden;
      if (docUp) ensureTick();
    });
    window.addEventListener('resize', function () { glShoe.resize(); ensureTick(); });

    selectShoe(0);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initShoeFloatShowcase);
  else initShoeFloatShowcase();
})();
