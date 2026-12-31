/*
============================================================================================================================================
🧩 SurfaceShaderLibrary.js — Custom GLSL Shaders: Amber Fire, Periodic Metals (incl. 3K Carbon), Refractive Emerald, Jade, Smooth Opal & Coins/Bars
============================================================================================================================================
*/

import * as THREE from 'three';

const SHARED_VERTEX_SHADER = /* glsl */ `
    varying vec2 vUv;
    varying vec3 vWorldNormal;
    varying vec3 vWorldPos;
    varying vec3 vLocalView;

    void main()
    {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);

        // GLSL ES 1.00 safe local-space view direction for accurate parallax crystal refraction
        vec3 viewWorld = cameraPosition - worldPos.xyz;
        vec3 axisX = normalize(modelMatrix[0].xyz);
        vec3 axisY = normalize(modelMatrix[1].xyz);
        vec3 axisZ = normalize(modelMatrix[2].xyz);
        vLocalView = normalize(vec3(
            dot(viewWorld, axisX),
            dot(viewWorld, axisY),
            dot(viewWorld, axisZ)
        ));

        gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
`;

const NOISE_GLSL = /* glsl */ `
    float Hash21(vec2 p)
    {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
    }

    float ValueNoise(vec2 p)
    {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = Hash21(i);
        float b = Hash21(i + vec2(1.0, 0.0));
        float c = Hash21(i + vec2(0.0, 1.0));
        float d = Hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    float Fbm(vec2 p)
    {
        float value = 0.0;
        float amp = 0.5;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 5; i++)
        {
            value += amp * ValueNoise(p);
            p = rot * p * 2.04 + vec2(13.7, 9.2);
            amp *= 0.5;
        }
        return value;
    }

    vec3 ThinFilmSpectrum(float phase)
    {
        return 0.5 + 0.5 * cos(6.28318 * (phase + vec3(0.00, 0.33, 0.67)));
    }
`;

export function CreateAmberFireMaterial(overlayTexture)
{
    return new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0.0 },
            uFlameIntensity: { value: 1.05 },
            uOverlay: { value: overlayTexture },
            uOverlayStrength: { value: 1.0 },
            uBurst: { value: 0.0 }
        },
        vertexShader: SHARED_VERTEX_SHADER,
        fragmentShader: /* glsl */ `
            uniform float uTime;
            uniform float uFlameIntensity;
            uniform sampler2D uOverlay;
            uniform float uOverlayStrength;
            uniform float uBurst;

            varying vec2 vUv;
            varying vec3 vWorldNormal;
            varying vec3 vWorldPos;

            ${NOISE_GLSL}

            void main()
            {
                vec3 N = normalize(vWorldNormal);
                vec3 V = normalize(cameraPosition - vWorldPos);
                float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
                float fresnel = pow(1.0 - ndotv, 2.6);

                vec2 uv = vUv;
                float t = uTime * (0.85 + 0.45 * uFlameIntensity);

                vec2 q = vec2(
                    Fbm(uv * vec2(3.6, 2.6) + vec2(0.0, -t * 0.72)),
                    Fbm(uv * vec2(3.6, 2.6) + vec2(4.2, -t * 1.08))
                );
                float flameNoise = Fbm(uv * vec2(4.2, 3.2) + q * 1.85 + vec2(0.0, -t * 1.35));
                float fineTongues = Fbm(uv * vec2(9.0, 6.0) + q * 2.2 + vec2(1.4, -t * 2.1));

                float cornerTL = smoothstep(0.95, 0.05, length((uv - vec2(0.06, 0.94)) * vec2(1.15, 1.35)));
                float cornerBR = smoothstep(1.02, 0.05, length((uv - vec2(0.96, 0.04)) * vec2(1.15, 1.35)));
                float rimDist = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
                float hotRim = smoothstep(0.14, 0.0, rimDist);

                float heatField = (cornerTL * 0.95 + cornerBR * 1.08 + hotRim * 0.42);
                heatField = heatField * (0.62 + 0.75 * flameNoise + 0.28 * fineTongues) * uFlameIntensity;
                heatField += uBurst * 0.65;

                vec3 obsidian = vec3(0.025, 0.015, 0.013);
                vec3 deepCrimson = vec3(0.46, 0.055, 0.008);
                vec3 moltenAmber = vec3(0.98, 0.30, 0.025);
                vec3 incandescentGold = vec3(1.0, 0.74, 0.22);
                vec3 whiteCore = vec3(1.0, 0.96, 0.84);

                vec3 col = obsidian;
                col = mix(col, deepCrimson, smoothstep(0.14, 0.44, heatField));
                col = mix(col, moltenAmber, smoothstep(0.36, 0.76, heatField));
                col = mix(col, incandescentGold, smoothstep(0.72, 1.15, heatField));
                col = mix(col, whiteCore, smoothstep(1.12, 1.55, heatField));

                float embers = 0.0;
                for (int i = 0; i < 3; i++)
                {
                    float fi = float(i);
                    float scale = 14.0 + fi * 11.0;
                    vec2 sparkUv = uv * vec2(scale, scale * 0.62);
                    sparkUv.y -= t * (1.25 + fi * 0.55);
                    sparkUv.x += sin(sparkUv.y * 0.65 + t + fi * 2.1) * 0.42;
                    vec2 cell = floor(sparkUv);
                    vec2 local = fract(sparkUv) - 0.5;
                    float rnd = Hash21(cell + fi * 31.7);
                    vec2 jitter = (vec2(Hash21(cell * 1.7 + fi), Hash21(cell * 2.9 + fi)) - 0.5) * 0.55;
                    float d = length(local - jitter);
                    float sparkMask = step(0.84, rnd);
                    float flicker = 0.55 + 0.45 * sin(t * 9.0 + rnd * 40.0);
                    embers += sparkMask * smoothstep(0.16, 0.015, d) * flicker;
                }
                col += vec3(1.0, 0.62, 0.16) * embers * (0.45 + 0.55 * heatField) * uFlameIntensity;

                vec3 L1 = normalize(vec3(2.2, 3.0, 4.0));
                vec3 H1 = normalize(L1 + V);
                float spec = pow(max(dot(N, H1), 0.0), 42.0);
                col += vec3(1.0, 0.64, 0.36) * spec * 0.24;
                col += vec3(1.0, 0.42, 0.08) * fresnel * (0.38 + 0.45 * uFlameIntensity);

                vec4 ov = texture2D(uOverlay, uv);
                vec3 ovLit = ov.rgb * (0.92 + 0.32 * spec);
                col = mix(col, ovLit, ov.a * uOverlayStrength);

                gl_FragColor = vec4(col, 1.0);
            }
        `
    });
}

export function CreatePeriodicMetalMaterial(variantIndex, overlayTexture)
{
    return new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0.0 },
            uVariant: { value: variantIndex },
            uOverlay: { value: overlayTexture },
            uOverlayStrength: { value: 1.0 },
            uBurst: { value: 0.0 }
        },
        vertexShader: SHARED_VERTEX_SHADER,
        fragmentShader: /* glsl */ `
            uniform float uTime;
            uniform int uVariant;
            uniform sampler2D uOverlay;
            uniform float uOverlayStrength;
            uniform float uBurst;

            varying vec2 vUv;
            varying vec3 vWorldNormal;
            varying vec3 vWorldPos;
            varying vec3 vLocalView;

            ${NOISE_GLSL}

            void main()
            {
                vec3 N = normalize(vWorldNormal);
                vec3 V = normalize(cameraPosition - vWorldPos);
                vec3 L1 = normalize(vec3(2.8, 3.2, 4.2));
                vec3 L2 = normalize(vec3(-3.2, -1.6, 2.8));
                vec3 H1 = normalize(L1 + V);
                vec3 H2 = normalize(L2 + V);

                float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
                float fresnel = pow(1.0 - ndotv, 3.0);
                float spec1 = pow(max(dot(N, H1), 0.0), 48.0);
                float spec2 = pow(max(dot(N, H2), 0.0), 22.0);

                vec2 uv = vUv;
                vec2 centered = (uv - 0.5) * vec2(1.586, 1.0);
                float angle = atan(centered.y, centered.x);
                float radius = length(centered);

                float viewAngle = atan(V.y, V.x) + uTime * 0.14;
                float radialLobe = pow(abs(cos((angle - viewAngle) * 2.0)), 3.2);
                float radialFine = 0.5 + 0.5 * sin(angle * 220.0 + Hash21(vec2(floor(angle * 90.0), 1.0)) * 6.0);
                float concentricMicro = 0.5 + 0.5 * sin(radius * 260.0);

                vec3 col = vec3(0.08);
                float edgeDist = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
                float bevelGlint = smoothstep(0.022, 0.0, edgeDist);

                if (uVariant == 0)
                {
                    // 22 Ti Titanium — Bead-blasted matte dark-slate anodized
                    float bead = (Hash21(floor(uv * 640.0)) - 0.5) * 0.045;
                    vec3 slateDark = vec3(0.105, 0.125, 0.160);
                    vec3 slateLight = vec3(0.245, 0.285, 0.350);
                    float diagSweep = smoothstep(-0.3, 0.9, dot(uv - 0.5, normalize(vec2(0.7, 0.6))) + V.x * 0.35);
                    col = mix(slateDark, slateLight, diagSweep * 0.65 + radialLobe * 0.18);
                    col += vec3(0.55, 0.64, 0.76) * (spec1 * 0.28 + spec2 * 0.12);
                    col += vec3(0.72, 0.80, 0.90) * bevelGlint * 0.28;
                    col += bead;
                }
                else if (uVariant == 1)
                {
                    // 27 Co Cobalt — Conical radial anisotropic sunburst
                    vec3 cobaltDeep = vec3(0.022, 0.085, 0.260);
                    vec3 cobaltMid = vec3(0.075, 0.290, 0.720);
                    vec3 cobaltPeak = vec3(0.420, 0.780, 1.000);

                    float spun = radialLobe * (0.78 + 0.22 * radialFine) * (0.85 + 0.15 * concentricMicro);
                    col = mix(cobaltDeep, cobaltMid, 0.35 + 0.65 * spun);
                    col = mix(col, cobaltPeak, pow(spun, 2.6) * 0.85);
                    col += vec3(0.55, 0.84, 1.0) * (spec1 * 0.48 + fresnel * 0.35);
                    col += vec3(0.75, 0.92, 1.0) * bevelGlint * 0.40;
                }
                else if (uVariant == 2)
                {
                    // 74 W Tungsten Carbide — Animated Noise-Shaped Black Geometric Relief Lattice
                    // Crisp staggered chamfered diamonds whose size & 3D dent depth breathe organically with flowing noise
                    vec2 aspectUv = uv * vec2(17.5, 11.0);
                    float rowIdx = floor(aspectUv.y);
                    // Half-cell brick stagger creates a sleek interlocking diamond/hex geometric grid
                    vec2 gridPos = vec2(aspectUv.x + mod(rowIdx, 2.0) * 0.5, aspectUv.y);
                    vec2 cellId = floor(gridPos);
                    vec2 local = fract(gridPos) - 0.5;

                    // Flowing organic 2D FBM noise wave shaping each geometric facet's size over time
                    float t = uTime * 0.36;
                    vec2 noiseCoord = cellId * 0.19;
                    float wave1 = Fbm(noiseCoord + vec2(t * 0.75, -t * 0.45));
                    float wave2 = Fbm(noiseCoord * 1.45 - vec2(t * 0.42, t * 0.62) + vec2(4.2, 1.7));
                    float sizeField = clamp(wave1 * 0.68 + wave2 * 0.42, 0.0, 1.0);

                    // Dynamic geometric radius swells smoothly from crisp micro-points to bold interlocking diamonds
                    float shapeRadius = mix(0.09, 0.45, smoothstep(0.18, 0.88, sizeField));

                    // Crisp geometric chamfered diamond / octagon SDF inside each cell
                    vec2 a = abs(local);
                    float diamondD = (a.x + a.y) * 0.78;
                    float boxD = max(a.x, a.y) * 0.96;
                    float geoDist = max(diamondD, boxD * 0.86) - shapeRadius;

                    // Smooth 3D CNC-dented bevel profile & analytical bevel slope normal
                    float insideMask = smoothstep(0.035, -0.028, geoDist);
                    float bevelBand = smoothstep(0.055, 0.0, abs(geoDist));
                    vec2 gradDir = normalize(sign(local) * mix(vec2(0.707), step(a.yx, a.xy), 0.35) + vec2(1e-4));
                    float dentSlope = bevelBand * (0.48 + 0.32 * sizeField);
                    vec3 geoN = normalize(N + vec3(gradDir.x * dentSlope, gradDir.y * dentSlope, 0.0));

                    // Lighting on recessed black geometric facets vs matte sintered obsidian substrate
                    float gDiff = max(dot(geoN, L1), 0.0);
                    float gSpec1 = pow(max(dot(geoN, H1), 0.0), 38.0);
                    float gSpec2 = pow(max(dot(geoN, H2), 0.0), 20.0);

                    vec3 obsidianBase = vec3(0.014, 0.016, 0.020);
                    vec3 dentedCore = vec3(0.045, 0.051, 0.062) * (0.65 + 0.70 * sizeField);
                    vec3 bevelMetal = vec3(0.54, 0.60, 0.70);

                    col = mix(obsidianBase, dentedCore, insideMask);
                    col *= (0.72 + 0.45 * gDiff);
                    // Razor-sharp machined bevel highlight ringing every animated geometric facet
                    col += bevelMetal * (bevelBand * (0.14 + 0.48 * gSpec1) + gSpec1 * 0.42 + gSpec2 * 0.20);

                    // Subtle recessed dark trench immediately around each geometric shape
                    float trench = smoothstep(0.08, 0.01, geoDist) * (1.0 - insideMask);
                    col *= (1.0 - trench * 0.55);

                    float fineMatte = (Hash21(floor(uv * 720.0)) - 0.5) * 0.022;
                    col += fineMatte + vec3(0.62, 0.70, 0.80) * (fresnel * 0.24 + bevelGlint * 0.38);
                }
                else if (uVariant == 3)
                {
                    // 83 Bi Bismuth — Stepped hopper crystal + thin-film oxide iridescence
                    vec2 stepped = floor(uv * vec2(22.0, 14.0)) / vec2(22.0, 14.0);
                    float hopperRing = abs(sin((max(abs(stepped.x - 0.5) * 1.4, abs(stepped.y - 0.5))) * 34.0));
                    float microStep = Hash21(floor(uv * vec2(32.0, 20.0)));
                    float thickness = 0.65 + 0.55 * ndotv + 0.38 * radialLobe + 0.22 * hopperRing + 0.15 * microStep + uTime * 0.05;
                    vec3 oxide = ThinFilmSpectrum(thickness);

                    vec3 metallicBase = vec3(0.11, 0.10, 0.16);
                    col = mix(metallicBase, oxide * 0.92, 0.62 + 0.28 * radialLobe);
                    col += oxide * spec1 * 0.68;
                    col += vec3(0.90, 0.85, 1.0) * fresnel * 0.34;
                    col += oxide * bevelGlint * 0.45;
                }
                else
                {
                    // 6 C CARBON — Autoclave 3K 2x2 Twill Carbon Fiber Weave + Satin Clearcoat
                    vec2 weaveUv = uv * vec2(74.0, 46.0);
                    vec2 cell = floor(weaveUv);
                    vec2 f = fract(weaveUv);

                    // 2x2 diagonal twill pattern: alternates warp (horizontal) and weft (vertical) tows
                    float twillIdx = mod(cell.x + cell.y, 4.0);
                    float isWarp = step(2.0, twillIdx);

                    // Curved cylindrical fiber bundle profile across each tow
                    float profile = isWarp > 0.5 ? sin(f.y * 3.14159) : sin(f.x * 3.14159);
                    float strandLines = isWarp > 0.5
                        ? (0.86 + 0.14 * sin(f.y * 28.0))
                        : (0.86 + 0.14 * sin(f.x * 28.0));
                    float towShadow = smoothstep(0.0, 0.18, isWarp > 0.5 ? f.x : f.y)
                                    * smoothstep(1.0, 0.82, isWarp > 0.5 ? f.x : f.y);

                    // Anisotropic view-dependent reflection shifts between warp & weft bundles
                    vec2 tangent = isWarp > 0.5 ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
                    vec3 fiberNormal = normalize(N + vec3((isWarp > 0.5 ? 0.0 : (f.x - 0.5) * 0.45), (isWarp > 0.5 ? (f.y - 0.5) * 0.45 : 0.0), 0.0));
                    float anisoHighlight = pow(max(dot(fiberNormal, H1), 0.0), 22.0);
                    float warpWeftContrast = mix(
                        0.32 + 0.68 * clamp(dot(normalize(vLocalView.xy + vec2(0.2, 0.3)), tangent) * 0.5 + 0.5, 0.0, 1.0),
                        0.85,
                        0.25
                    );

                    vec3 carbonDark = vec3(0.022, 0.026, 0.032);
                    vec3 carbonSheen = vec3(0.21, 0.23, 0.27);

                    float weaveLight = profile * strandLines * (0.45 + 0.55 * towShadow) * warpWeftContrast;
                    col = mix(carbonDark, carbonSheen, weaveLight * (0.55 + 0.65 * anisoHighlight));

                    // Satin autoclave clearcoat layer gliding over the woven carbon
                    float clearcoat = pow(max(dot(N, H1), 0.0), 96.0);
                    col += vec3(0.84, 0.90, 0.98) * clearcoat * 0.58;
                    col += vec3(0.55, 0.64, 0.76) * spec2 * 0.14;
                    col += vec3(0.75, 0.82, 0.92) * (fresnel * 0.28 + bevelGlint * 0.42);
                }

                col += vec3(0.65, 0.80, 1.0) * uBurst * 0.35;

                vec4 ov = texture2D(uOverlay, uv);
                vec3 ovLit = ov.rgb * (0.94 + 0.30 * spec1);
                col = mix(col, ovLit, ov.a * uOverlayStrength);

                gl_FragColor = vec4(col, 1.0);
            }
        `
    });
}

export function CreateGemstoneMaterial(variantIndex, overlayTexture)
{
    return new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0.0 },
            uVariant: { value: variantIndex },
            uSpendDepth: { value: 0.52 },
            uUsageFrequency: { value: 0.68 },
            uOverlay: { value: overlayTexture },
            uOverlayStrength: { value: 1.0 },
            uBurst: { value: 0.0 }
        },
        vertexShader: SHARED_VERTEX_SHADER,
        fragmentShader: /* glsl */ `
            uniform float uTime;
            uniform int uVariant;
            uniform float uSpendDepth;
            uniform float uUsageFrequency;
            uniform sampler2D uOverlay;
            uniform float uOverlayStrength;
            uniform float uBurst;

            varying vec2 vUv;
            varying vec3 vWorldNormal;
            varying vec3 vWorldPos;
            varying vec3 vLocalView;

            ${NOISE_GLSL}

            // Analytical emerald step-cut internal facet height & slope field
            vec3 EmeraldStepCutSample(vec2 p)
            {
                // Concentric chamfered emerald-cut octagon rings + angled pavilion facets
                vec2 q = abs(p);
                float octDist = max(max(q.x * 1.05, q.y * 1.38), (q.x * 0.78 + q.y * 0.98));
                float stepTier = fract(octDist * 4.2);
                float facetBand = smoothstep(0.0, 0.12, stepTier) * smoothstep(1.0, 0.86, stepTier);

                // Angled pavilion facet reflection sectors (4 diagonal & 4 cardinal bevels)
                float sector = floor((atan(p.y, p.x) + 3.14159) / 0.785398);
                float sectorTilt = sin(sector * 2.1 + octDist * 5.0);

                // Subtle natural emerald "jardin" internal crystal feathering
                float jardin = Fbm(p * 7.5 + vec2(2.3, -1.7));

                return vec3(octDist, facetBand * (0.5 + 0.5 * sectorTilt), jardin);
            }

            void main()
            {
                vec3 N = normalize(vWorldNormal);
                vec3 V = normalize(cameraPosition - vWorldPos);
                vec3 L1 = normalize(vec3(2.6, 3.6, 4.4));
                vec3 L2 = normalize(vec3(-3.0, -1.8, 3.2));
                vec3 H1 = normalize(L1 + V);
                vec3 H2 = normalize(L2 + V);

                float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
                float fresnel = pow(1.0 - ndotv, 3.2);
                float spec = pow(max(dot(N, H1), 0.0), 110.0);
                float specBroad = pow(max(dot(N, H2), 0.0), 28.0);

                vec2 uv = vUv;
                vec2 centered = (uv - 0.5) * vec2(1.586, 1.0);
                vec3 col = vec3(0.0);

                if (uVariant == 0)
                {
                    // PROPER REFRACTIVE EMERALD CRYSTAL (Beryl IOR = 1.58)
                    vec3 localV = normalize(vLocalView);
                    // Snell refraction ray inside Beryl crystal (RGB slight dispersion)
                    vec3 refrR = refract(-localV, vec3(0.0, 0.0, 1.0), 1.0 / 1.572);
                    vec3 refrG = refract(-localV, vec3(0.0, 0.0, 1.0), 1.0 / 1.580);
                    vec3 refrB = refract(-localV, vec3(0.0, 0.0, 1.0), 1.0 / 1.592);

                    vec2 shiftR = refrR.xy * 0.14;
                    vec2 shiftG = refrG.xy * 0.14;
                    vec2 shiftB = refrB.xy * 0.14;

                    // Multi-depth internal crystal pavilion parallax layers
                    vec3 layer1G = EmeraldStepCutSample(centered + shiftG * 0.65);
                    vec3 layer2G = EmeraldStepCutSample(centered * 1.18 + shiftG * 1.45);
                    vec3 layer3G = EmeraldStepCutSample(centered * 0.85 + shiftG * 2.25);

                    float facetR = EmeraldStepCutSample(centered * 1.18 + shiftR * 1.45).y;
                    float facetB = EmeraldStepCutSample(centered * 1.18 + shiftB * 1.45).y;

                    // Beer-Lambert Colombian Muzo Emerald optical absorption (deep rich bluish-emerald, zero muddy olive)
                    float opticalDepth = (0.36 + 0.56 * layer1G.x + 0.38 * uSpendDepth) / max(ndotv, 0.32);
                    vec3 absorption = exp(-opticalDepth * vec3(4.8, 0.22, 0.92));

                    // Internal refracted studio light bounce off deep step-cut crystal pavilion
                    float t = uTime * (0.28 + 0.45 * uUsageFrequency);
                    vec2 causticUv = centered * 3.0 + shiftG * 2.6 + vec2(sin(t * 0.4) * 0.16, cos(t * 0.35) * 0.16);
                    float internalCaustic = pow(Fbm(causticUv), 1.35) * (0.88 + 0.58 * uUsageFrequency);

                    // Sharp crisp internal step-cut reflection flashes
                    float pavilionFlash = pow(clamp(layer1G.y * 0.58 + layer2G.y * 0.78 + layer3G.y * 0.42, 0.0, 1.0), 1.35);
                    vec3 dispersedFlash = vec3(
                        pow(clamp(facetR, 0.0, 1.0), 1.9) * 0.12,
                        pavilionFlash * 1.28,
                        pow(clamp(facetB, 0.0, 1.0), 1.4) * 0.82
                    );

                    // Subtle natural emerald jardin silk inside the crystal
                    float jardinMask = smoothstep(0.42, 0.78, layer2G.z) * 0.24;

                    // Luminous Colombian Muzo emerald core + vivid blue-green crystal fire
                    vec3 deepMuzoCore = vec3(0.004, 0.18, 0.115) * (1.25 - 0.35 * uSpendDepth);
                    vec3 muzoMid = vec3(0.00, 0.78, 0.48);
                    vec3 refractedLight = (muzoMid * internalCaustic + dispersedFlash * 0.96) * absorption;

                    col = deepMuzoCore + refractedLight + vec3(0.08, 0.96, 0.68) * jardinMask * absorption;

                    // Crisp step-cut outer crystal chamfer highlight
                    float outerStep = smoothstep(0.065, 0.0, min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y)));
                    col += vec3(0.18, 1.0, 0.74) * outerStep * (0.38 + 0.48 * fresnel);

                    // High-IOR glassy vitreous mirror clearcoat + cool emerald Fresnel rim
                    col += vec3(0.84, 1.0, 0.95) * spec * 0.92;
                    col += vec3(0.12, 0.96, 0.68) * (specBroad * 0.24 + fresnel * 0.50);
                }
                else if (uVariant == 1)
                {
                    // IMPERIAL JADE (Translucent Nephrite / Jadeite Subsurface Scattering)
                    vec3 localV = normalize(vLocalView);
                    vec2 sssShift = localV.xy * 0.055;

                    // Creamy organic celadon-to-deep-emerald mineral clouds & delicate veins
                    float cloud1 = Fbm(uv * vec2(3.2, 2.2) + vec2(1.1, 0.4));
                    float cloud2 = Fbm(uv * vec2(6.4, 4.4) + sssShift + cloud1 * 1.15);
                    float fineVein = smoothstep(0.46, 0.52, abs(Fbm(uv * vec2(5.0, 3.8) + cloud1 * 1.6) - 0.5));

                    vec3 deepJade = vec3(0.032, 0.19, 0.115);
                    vec3 midImperial = vec3(0.11, 0.46, 0.285);
                    vec3 milkyCeladon = vec3(0.44, 0.78, 0.58);

                    col = mix(deepJade, midImperial, smoothstep(0.22, 0.78, cloud1));
                    col = mix(col, milkyCeladon, smoothstep(0.48, 0.86, cloud2) * 0.55);
                    col = mix(col, vec3(0.66, 0.88, 0.72), (1.0 - fineVein) * 0.28);

                    // Warm backlit waxy subsurface translucency (stronger near thinner card edges & grazing angles)
                    float edgeThinness = smoothstep(0.42, 0.0, min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y)));
                    float wrapLight = clamp((dot(N, L1) + 0.55) / 1.55, 0.0, 1.0);
                    float backlit = pow(clamp(dot(-L1, V) * 0.5 + 0.5, 0.0, 1.0), 2.0);
                    vec3 sssGlow = vec3(0.22, 0.86, 0.52) * (0.26 * wrapLight + 0.34 * edgeThinness * (0.5 + 0.5 * backlit));
                    col += sssGlow;

                    // Waxy vitreous polish + fine 24K gold inlay hairline near perimeter
                    float edgeDist = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
                    float goldInlay = smoothstep(0.008, 0.002, abs(edgeDist - 0.032));
                    col = mix(col, vec3(0.92, 0.78, 0.42) * (0.85 + 0.5 * specBroad), goldInlay * 0.82);

                    col += vec3(0.88, 1.0, 0.92) * pow(max(dot(N, H1), 0.0), 54.0) * 0.42;
                    col += vec3(0.55, 0.95, 0.74) * fresnel * 0.34;
                }
                else
                {
                    // SMOOTH SILKY BLACK OPAL (Zero Voronoi / Zero Cells — Pure Continuous Spectral Clouds)
                    vec3 localV = normalize(vLocalView);
                    float t = uTime * 0.22;

                    // Deep translucent obsidian silica matrix
                    vec3 colBase = vec3(0.012, 0.018, 0.026);

                    // 3 parallax-separated continuous domain-warped spectral wisps
                    vec2 p1 = uv * vec2(2.6, 1.9) + localV.xy * 0.08;
                    vec2 warp1 = vec2(
                        Fbm(p1 + vec2(t * 0.45, -t * 0.32)),
                        Fbm(p1 + vec2(-t * 0.36, t * 0.41) + vec2(3.7, 1.9))
                    );
                    float cloudA = Fbm(p1 + warp1 * 1.45);

                    vec2 p2 = uv * vec2(3.8, 2.8) + localV.xy * 0.16 + vec2(5.2, 2.4);
                    float cloudB = Fbm(p2 + warp1 * 1.15 - vec2(t * 0.3, -t * 0.22));

                    // Smooth directional sheen modulating spectral phase with view angle
                    float phaseA = cloudA * 1.45 + dot(V.xy, vec2(0.75, 0.55)) + ndotv * 0.85 + t * 0.18;
                    float phaseB = cloudB * 1.85 - dot(V.xy, vec2(0.55, 0.80)) + ndotv * 0.65 - t * 0.14;

                    vec3 spectrumA = ThinFilmSpectrum(phaseA);
                    vec3 spectrumB = ThinFilmSpectrum(phaseB + 0.35);

                    // Keep palette rich opalescent aqua / emerald / violet / soft gold flashes
                    vec3 silkGlowA = mix(spectrumA, vec3(0.08, 0.96, 0.78), 0.28);
                    vec3 silkGlowB = mix(spectrumB, vec3(0.58, 0.26, 0.98), 0.26);

                    float veilA = smoothstep(0.36, 0.76, cloudA);
                    float veilB = smoothstep(0.42, 0.82, cloudB);

                    col = colBase;
                    col += silkGlowA * veilA * 0.62;
                    col += silkGlowB * veilB * 0.46;

                    // Soft internal silky highlight ribbons (smooth, zero hard cell boundaries)
                    float ribbon = pow(smoothstep(0.45, 0.92, sin((cloudA + cloudB) * 5.2 + dot(V.xy, vec2(2.4, 1.8))) * 0.5 + 0.5), 2.5);
                    col += mix(silkGlowA, vec3(0.95, 0.98, 1.0), 0.28) * ribbon * 0.28;

                    // Deep glossy cabochon silica clearcoat
                    col += vec3(0.86, 0.98, 1.0) * spec * 0.78;
                    col += vec3(0.28, 0.92, 0.86) * (specBroad * 0.18 + fresnel * 0.46);
                }

                col += vec3(0.35, 1.0, 0.72) * uBurst * 0.35;

                vec4 ov = texture2D(uOverlay, uv);
                if (uVariant == 2)
                {
                    // Black Opal: emissive flowing luminous white shimmer + soft white glow halo across lettering
                    float flowWave = 0.5 + 0.5 * sin(uv.x * 6.5 - uTime * 2.2 + uv.y * 2.6 + Fbm(uv * 3.4 + uTime * 0.25) * 2.2);
                    float brightSweep = pow(flowWave, 2.0);
                    float whiteTextMask = smoothstep(0.60, 0.92, min(ov.r, min(ov.g, ov.b)));

                    vec3 emissiveFlow = mix(vec3(0.95, 0.98, 1.0), vec3(1.52, 1.58, 1.66), brightSweep);
                    vec3 ovLit = mix(ov.rgb * (0.94 + 0.26 * spec), emissiveFlow, whiteTextMask);

                    vec2 px = vec2(0.0024, 0.0036);
                    float haloAlpha = (
                        texture2D(uOverlay, uv + vec2(px.x, 0.0)).a +
                        texture2D(uOverlay, uv - vec2(px.x, 0.0)).a +
                        texture2D(uOverlay, uv + vec2(0.0, px.y)).a +
                        texture2D(uOverlay, uv - vec2(0.0, px.y)).a
                    ) * 0.25;
                    col += vec3(0.78, 0.94, 1.0) * haloAlpha * (0.14 + 0.30 * brightSweep) * uOverlayStrength;
                    col = mix(col, ovLit, ov.a * uOverlayStrength);
                }
                else
                {
                    // Rich foil glint on Jade 24K Gold & Emerald Champagne-Gold text
                    vec3 ovLit = ov.rgb * (0.98 + 0.34 * spec);
                    col = mix(col, ovLit, ov.a * uOverlayStrength);
                }

                gl_FragColor = vec4(col, 1.0);
            }
        `
    });
}

export function CreateCurrencyFaceMaterial(modeIndex, overlayTexture)
{
    return new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0.0 },
            uMode: { value: modeIndex },
            uOverlay: { value: overlayTexture },
            uBurst: { value: 0.0 }
        },
        vertexShader: SHARED_VERTEX_SHADER,
        fragmentShader: /* glsl */ `
            uniform float uTime;
            uniform int uMode;
            uniform sampler2D uOverlay;
            uniform float uBurst;

            varying vec2 vUv;
            varying vec3 vWorldNormal;
            varying vec3 vWorldPos;
            varying vec3 vLocalView;

            ${NOISE_GLSL}

            void main()
            {
                vec3 N = normalize(vWorldNormal);
                vec3 V = normalize(cameraPosition - vWorldPos);
                vec3 L1 = normalize(vec3(2.4, 3.4, 4.2));
                vec3 L2 = normalize(vec3(-2.8, -1.8, 3.0));
                vec3 H1 = normalize(L1 + V);
                vec3 H2 = normalize(L2 + V);

                float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
                float fresnel = pow(1.0 - ndotv, 2.8);
                float spec1 = pow(max(dot(N, H1), 0.0), 58.0);
                float spec2 = pow(max(dot(N, H2), 0.0), 22.0);

                vec2 centered = (vUv - 0.5) * 2.0;
                float r = length(centered);
                float angle = atan(centered.y, centered.x);
                float viewAngle = atan(V.y, V.x) + uTime * 0.22;

                float sunburst = pow(abs(cos((angle - viewAngle) * 2.0)), 2.5);
                float latheLines = 0.5 + 0.5 * sin(r * 340.0);

                vec3 col = vec3(0.15);

                if (uMode == 0)
                {
                    // Iridescent Mint Pixel Coin (1,000 PX)
                    float innerMask = smoothstep(0.71, 0.675, r);
                    float stepGroove = exp(-pow((r - 0.695) * 48.0, 2.0));

                    vec3 rimCol = mix(vec3(0.56, 0.50, 0.43), vec3(0.95, 0.90, 0.83), 0.35 + 0.55 * sunburst);
                    float holoPhase = centered.y * 0.82 - centered.x * 0.45 + dot(V.xy, vec2(0.85, 0.55)) + uTime * 0.08;
                    vec3 rainbow = ThinFilmSpectrum(holoPhase);
                    vec3 mirrorBase = mix(vec3(0.08, 0.10, 0.14), vec3(0.88, 0.92, 0.98), 0.32 + 0.48 * spec1);
                    vec3 holoWell = mix(mirrorBase, rainbow, 0.54 + 0.26 * (1.0 - ndotv));
                    holoWell += vec3(0.95, 0.98, 1.0) * spec1 * 0.55;

                    col = mix(rimCol, holoWell, innerMask) * (1.0 - 0.38 * stepGroove);
                    col += vec3(0.96, 0.98, 1.0) * fresnel * 0.28;
                }
                else if (uMode == 1)
                {
                    // Fine Bullion Pixel Coin (500 PX)
                    float innerMask = smoothstep(0.68, 0.65, r);
                    float stepGroove = exp(-pow((r - 0.668) * 52.0, 2.0));

                    vec3 shadow = vec3(0.42, 0.30, 0.11);
                    vec3 mid = vec3(0.76, 0.59, 0.25);
                    vec3 hi = vec3(0.99, 0.89, 0.58);
                    float radialShine = sunburst * (0.86 + 0.14 * latheLines);

                    vec3 rimMetal = mix(shadow, hi, 0.34 + 0.60 * radialShine);
                    vec3 innerMetal = mix(mix(shadow, mid, 0.38 + 0.52 * radialShine), hi, pow(radialShine, 2.2) * 0.72);

                    col = mix(rimMetal, innerMetal, innerMask) * (1.0 - 0.44 * stepGroove);
                    col += vec3(1.0, 0.93, 0.72) * (spec1 * 0.48 + spec2 * 0.18 + fresnel * 0.24);
                }
                else if (uMode == 2)
                {
                    // Dynasty Square-Hole Coin (100 PX — New Ref #3)
                    float outerRim = smoothstep(0.74, 0.79, r);
                    float sqBox = max(abs(centered.x), abs(centered.y));
                    float innerRim = smoothstep(0.36, 0.30, sqBox);
                    float rimMask = clamp(outerRim + innerRim, 0.0, 1.0);

                    // Stippled antique brass recessed field
                    float stipple = Hash21(floor(vUv * 185.0));
                    float patina = Fbm(vUv * 12.0);
                    vec3 fieldDark = vec3(0.28, 0.21, 0.07);
                    vec3 fieldGold = vec3(0.66, 0.53, 0.21);
                    vec3 fieldCol = mix(fieldDark, fieldGold, 0.40 + 0.35 * patina + 0.25 * stipple);

                    vec3 rimBright = mix(vec3(0.62, 0.49, 0.18), vec3(0.98, 0.89, 0.56), 0.38 + 0.55 * sunburst);
                    col = mix(fieldCol, rimBright, rimMask);
                    col += vec3(1.0, 0.94, 0.72) * (spec1 * (0.28 + 0.42 * rimMask) + fresnel * 0.22);
                }
                else if (uMode == 3)
                {
                    // Imperial Jade Coin (250 PX)
                    float goldRim = smoothstep(0.84, 0.89, r);
                    float cloud = Fbm(vUv * 4.5 + vLocalView.xy * 0.06);
                    float cloud2 = Fbm(vUv * 9.0 + cloud * 1.2);

                    vec3 jadeCol = mix(vec3(0.05, 0.28, 0.17), vec3(0.18, 0.62, 0.39), cloud);
                    jadeCol = mix(jadeCol, vec3(0.55, 0.88, 0.68), smoothstep(0.52, 0.86, cloud2) * 0.52);
                    jadeCol += vec3(0.25, 0.90, 0.56) * (0.22 + 0.35 * (1.0 - r * 0.5)) * (0.4 + 0.6 * ndotv);

                    vec3 goldBezel = mix(vec3(0.54, 0.40, 0.14), vec3(0.98, 0.87, 0.52), 0.40 + 0.55 * sunburst);
                    col = mix(jadeCol, goldBezel, goldRim);
                    col += vec3(0.90, 1.0, 0.93) * (spec1 * 0.55 + fresnel * 0.34);
                }
                else if (uMode == 4)
                {
                    // Hex Credit Chip (50 PX — New Ref #2 brushed copper-bronze alloy)
                    float brushed = (Hash21(vec2(floor(vUv.y * 420.0), floor(vUv.x * 16.0))) - 0.5) * 0.08;
                    float diag = smoothstep(-0.6, 0.9, dot(vUv - 0.5, normalize(vec2(0.8, 0.6))) + V.x * 0.35);
                    vec3 copperDark = vec3(0.32, 0.18, 0.14);
                    vec3 copperMid = vec3(0.68, 0.43, 0.35);
                    vec3 copperPeak = vec3(0.96, 0.78, 0.70);

                    col = mix(copperDark, copperMid, 0.35 + 0.65 * diag);
                    col = mix(col, copperPeak, pow(spec1, 0.8) * 0.65);
                    col += brushed + vec3(1.0, 0.82, 0.74) * (spec2 * 0.20 + fresnel * 0.26);
                }
                else
                {
                    // Gold Minted Bar (5,000 PX MetalMark & 25,000 PX 1kg Sovereign)
                    float microGrain = (Hash21(vec2(floor(vUv.x * 520.0), floor(vUv.y * 18.0))) - 0.5) * 0.035;
                    float diagLight = smoothstep(-0.5, 0.95, dot(vUv - 0.5, normalize(vec2(0.65, 0.75))) + V.x * 0.42);
                    float rayGlint = pow(abs(cos((angle - viewAngle) * 3.0)), 3.0) * smoothstep(1.1, 0.0, r);

                    vec3 goldDeep = vec3(0.48, 0.33, 0.08);
                    vec3 goldRich = vec3(0.88, 0.68, 0.22);
                    vec3 goldSpecular = vec3(1.0, 0.93, 0.62);

                    col = mix(goldDeep, goldRich, 0.38 + 0.62 * diagLight);
                    col = mix(col, goldSpecular, clamp(rayGlint * 0.55 + spec1 * 0.72, 0.0, 0.92));
                    col += vec3(1.0, 0.94, 0.70) * (spec2 * 0.22 + fresnel * 0.30) + microGrain;
                }

                col += vec3(0.85, 0.98, 0.85) * uBurst * 0.35;

                vec4 ov = texture2D(uOverlay, vUv);
                vec3 ovLit = ov.rgb * (0.94 + 0.25 * spec1);
                col = mix(col, ovLit, ov.a);

                gl_FragColor = vec4(col, 1.0);
            }
        `
    });
}

export function CreateGemstoneHexChipMaterial(gemVariant, overlayTexture)
{
    return new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0.0 },
            uGemVariant: { value: gemVariant },
            uOverlay: { value: overlayTexture },
            uBurst: { value: 0.0 }
        },
        vertexShader: SHARED_VERTEX_SHADER,
        fragmentShader: /* glsl */ `
            uniform float uTime;
            uniform int uGemVariant;
            uniform sampler2D uOverlay;
            uniform float uBurst;

            varying vec2 vUv;
            varying vec3 vWorldNormal;
            varying vec3 vWorldPos;
            varying vec3 vLocalView;

            ${NOISE_GLSL}

            vec3 HexPavilionSample(vec2 p)
            {
                vec2 q = abs(p);
                float hexDist = max(q.x * 1.18, q.x * 0.58 + q.y * 0.88);
                float stepTier = fract(hexDist * 4.4);
                float facetBand = smoothstep(0.0, 0.14, stepTier) * smoothstep(1.0, 0.84, stepTier);
                float sector = floor((atan(p.y, p.x) + 3.14159) / 0.523599);
                float sectorTilt = sin(sector * 2.3 + hexDist * 5.2);
                float inclusion = Fbm(p * 7.2 + vec2(1.9, -2.1));
                return vec3(hexDist, facetBand * (0.5 + 0.5 * sectorTilt), inclusion);
            }

            void main()
            {
                vec3 N = normalize(vWorldNormal);
                vec3 V = normalize(cameraPosition - vWorldPos);
                vec3 L1 = normalize(vec3(2.6, 3.6, 4.4));
                vec3 L2 = normalize(vec3(-3.0, -1.8, 3.2));
                vec3 H1 = normalize(L1 + V);
                vec3 H2 = normalize(L2 + V);

                float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
                float fresnel = pow(1.0 - ndotv, 3.0);
                float spec = pow(max(dot(N, H1), 0.0), 115.0);
                float specBroad = pow(max(dot(N, H2), 0.0), 26.0);

                vec2 uv = vUv;
                vec2 centered = (uv - 0.5) * vec2(1.0, 1.40);
                vec3 localV = normalize(vLocalView);
                vec3 col = vec3(0.0);

                if (uGemVariant == 0)
                {
                    // IMPERIAL JADE HEX CHIP (Translucent Nephrite + Celadon Veining + Subsurface Glow)
                    vec2 sssShift = localV.xy * 0.055;
                    float cloud1 = Fbm(uv * vec2(3.0, 4.2) + vec2(0.8, 0.5));
                    float cloud2 = Fbm(uv * vec2(6.0, 8.2) + sssShift + cloud1 * 1.15);
                    float fineVein = smoothstep(0.46, 0.52, abs(Fbm(uv * vec2(4.6, 6.4) + cloud1 * 1.6) - 0.5));

                    vec3 deepJade = vec3(0.032, 0.20, 0.12);
                    vec3 midImperial = vec3(0.12, 0.49, 0.30);
                    vec3 milkyCeladon = vec3(0.46, 0.80, 0.60);

                    col = mix(deepJade, midImperial, smoothstep(0.22, 0.78, cloud1));
                    col = mix(col, milkyCeladon, smoothstep(0.48, 0.86, cloud2) * 0.55);
                    col = mix(col, vec3(0.70, 0.90, 0.76), (1.0 - fineVein) * 0.30);

                    float hexEdge = max(abs(centered.x) * 1.18, abs(centered.x) * 0.58 + abs(centered.y) * 0.88);
                    float edgeThin = smoothstep(0.32, 0.64, hexEdge);
                    float wrapLight = clamp((dot(N, L1) + 0.55) / 1.55, 0.0, 1.0);
                    col += vec3(0.24, 0.88, 0.54) * (0.26 * wrapLight + 0.36 * edgeThin);
                    col += vec3(0.92, 1.0, 0.94) * pow(max(dot(N, H1), 0.0), 58.0) * 0.48;
                    col += vec3(0.58, 0.96, 0.76) * fresnel * 0.36;
                }
                else if (uGemVariant == 1 || uGemVariant == 2 || uGemVariant == 3)
                {
                    // REFRACTIVE CRYSTAL HEX CHIPS: 1 = Emerald (IOR 1.58), 2 = Ruby (IOR 1.77), 3 = Sapphire (IOR 1.77)
                    float baseIor = (uGemVariant == 1) ? 1.58 : 1.77;
                    vec3 refrR = refract(-localV, vec3(0.0, 0.0, 1.0), 1.0 / (baseIor - 0.010));
                    vec3 refrG = refract(-localV, vec3(0.0, 0.0, 1.0), 1.0 / baseIor);
                    vec3 refrB = refract(-localV, vec3(0.0, 0.0, 1.0), 1.0 / (baseIor + 0.014));

                    vec2 shiftR = refrR.xy * 0.14;
                    vec2 shiftG = refrG.xy * 0.14;
                    vec2 shiftB = refrB.xy * 0.14;

                    vec3 l1 = HexPavilionSample(centered + shiftG * 0.65);
                    vec3 l2 = HexPavilionSample(centered * 1.18 + shiftG * 1.45);
                    vec3 l3 = HexPavilionSample(centered * 0.85 + shiftG * 2.25);

                    float fR = HexPavilionSample(centered * 1.18 + shiftR * 1.45).y;
                    float fB = HexPavilionSample(centered * 1.18 + shiftB * 1.45).y;

                    float opticalDepth = (0.36 + 0.58 * l1.x) / max(ndotv, 0.32);
                    vec3 absorbCoeff = (uGemVariant == 1)
                        ? vec3(4.8, 0.22, 0.92)
                        : (uGemVariant == 2)
                            ? vec3(0.32, 4.4, 3.3)
                            : vec3(3.8, 1.75, 0.28);

                    vec3 absorption = exp(-opticalDepth * absorbCoeff);

                    float t = uTime * 0.35;
                    float caustic = pow(Fbm(centered * 3.2 + shiftG * 2.6 + vec2(sin(t * 0.4) * 0.16, cos(t * 0.35) * 0.16)), 1.4);
                    float pavFlash = pow(clamp(l1.y * 0.58 + l2.y * 0.76 + l3.y * 0.40, 0.0, 1.0), 1.35);

                    vec3 gemCore = (uGemVariant == 1)
                        ? vec3(0.004, 0.17, 0.11)
                        : (uGemVariant == 2)
                            ? vec3(0.14, 0.006, 0.024)
                            : vec3(0.008, 0.032, 0.15);

                    vec3 gemCausticCol = (uGemVariant == 1)
                        ? vec3(0.02, 0.88, 0.56)
                        : (uGemVariant == 2)
                            ? vec3(1.0, 0.14, 0.28)
                            : vec3(0.20, 0.56, 1.0);

                    vec3 dispersed = vec3(
                        pow(clamp(fR, 0.0, 1.0), 1.7) * (uGemVariant == 2 ? 1.25 : 0.16),
                        pavFlash * (uGemVariant == 1 ? 1.28 : 0.55),
                        pow(clamp(fB, 0.0, 1.0), 1.4) * (uGemVariant == 3 ? 1.30 : 0.78)
                    );

                    col = gemCore + (gemCausticCol * caustic + dispersed * 0.90) * absorption;
                    col += gemCausticCol * smoothstep(0.45, 0.80, l2.z) * 0.20 * absorption;

                    col += vec3(0.95, 0.98, 1.0) * spec * 0.92;
                    col += gemCausticCol * (specBroad * 0.25 + fresnel * 0.52);
                }
                else
                {
                    // SMOOTH SILKY BLACK OPAL HEX CHIP (Zero Voronoi / Continuous Iridescent Clouds)
                    float t = uTime * 0.24;
                    vec3 colBase = vec3(0.012, 0.018, 0.026);
                    vec2 p1 = uv * vec2(2.4, 3.2) + localV.xy * 0.08;
                    vec2 warp = vec2(
                        Fbm(p1 + vec2(t * 0.45, -t * 0.32)),
                        Fbm(p1 + vec2(-t * 0.36, t * 0.41) + vec2(3.7, 1.9))
                    );
                    float cA = Fbm(p1 + warp * 1.45);
                    float cB = Fbm(uv * vec2(3.4, 4.6) + localV.xy * 0.15 + warp * 1.1 - vec2(t * 0.28, -t * 0.22));

                    vec3 specA = mix(ThinFilmSpectrum(cA * 1.45 + dot(V.xy, vec2(0.75, 0.55)) + ndotv * 0.85 + t * 0.18), vec3(0.08, 0.96, 0.78), 0.28);
                    vec3 specB = mix(ThinFilmSpectrum(cB * 1.85 - dot(V.xy, vec2(0.55, 0.80)) + ndotv * 0.65 - t * 0.14 + 0.35), vec3(0.58, 0.26, 0.98), 0.26);

                    col = colBase + specA * smoothstep(0.36, 0.76, cA) * 0.65 + specB * smoothstep(0.42, 0.82, cB) * 0.48;
                    col += vec3(0.90, 0.98, 1.0) * spec * 0.85;
                    col += vec3(0.28, 0.94, 0.88) * (specBroad * 0.20 + fresnel * 0.48);
                }

                col += vec3(0.9, 1.0, 0.95) * uBurst * 0.35;

                vec4 ov = texture2D(uOverlay, uv);
                if (uGemVariant == 4)
                {
                    float flowWave = 0.5 + 0.5 * sin(uv.y * 6.8 - uTime * 2.3 + uv.x * 3.0 + Fbm(uv * 3.6 + uTime * 0.25) * 2.0);
                    float brightSweep = pow(flowWave, 2.0);
                    vec3 emissiveFlow = mix(vec3(0.95, 0.99, 1.0), vec3(1.52, 1.58, 1.66), brightSweep);
                    col = mix(col, emissiveFlow, ov.a);
                }
                else
                {
                    vec3 ovLit = ov.rgb * (0.98 + 0.30 * spec);
                    col = mix(col, ovLit, ov.a);
                }

                gl_FragColor = vec4(col, 1.0);
            }
        `
    });
}
