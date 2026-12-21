// All lighting directions are in local space. The surface and the rings can
// therefore cast shadows onto one another without an extra shadow render.
export const planetVertex = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec2 vUV;
  varying vec3 vLocal;
  varying vec3 vLight;
  varying vec3 vEye;
  varying float vFill;

  void main() {
    vUV = uv;
    vLocal = position;
    // A row vector times a uniformly scaled model matrix applies its
    // inverse rotation after normalization, even in astronomical units.
    vLight = normalize(-(modelMatrix[3].xyz + vec3(1.e-12)) * mat3(modelMatrix));
    vec4 p = modelViewMatrix * vec4(position, 1.);
    vEye = -p.xyz * mat3(modelViewMatrix);
    vFill = 1. - smoothstep(.015, .110, length(modelMatrix[0].xyz) / length(p.xyz));
    gl_Position = projectionMatrix * p;
    #include <logdepthbuf_vertex>
  }
`

const fragmentHeader = /* glsl */ `
  #include <logdepthbuf_pars_fragment>
  varying vec2 vUV;
  varying vec3 vLocal;
  varying vec3 vLight;
  varying vec3 vEye;
  varying float vFill;
  uniform vec3 haze;
  uniform float effects;
  uniform float detail;
  uniform sampler2D ringMap;
  vec4 ringSample(float dist) {
    return texture2D(ringMap, vec2((dist - 1.17) / 1.15, .5));
  }
`

export const planetFragment = /* glsl */ `
  ${fragmentHeader}
  uniform sampler2D albedo;
  uniform sampler2D clouds;
  uniform sampler2D night;
  uniform sampler2D normals;
  uniform float weather;
  uniform float seconds;
  uniform float roughness;
  uniform float contrast;
  uniform vec3 tint;

  #ifdef EARTH
    // Intersect either an eye ray or a sunlight ray with a cloud layer at
    // approximately 10 km. Project the short offset onto the surface basis.
    vec2 weatherUV(vec3 ray, float mu, vec3 east, vec3 north, float cosLat) {
      float t = sqrt(mu * mu + .00315) - mu;
      vec2 dp = vec2(dot(ray, east) / max(cosLat, .08), 2. * dot(ray, north));
      return vUV + vec2(weather, 0.) + dp * (.15915494 * t);
    }
  #endif

  #ifdef WEATHER
    // Time-varying zonal flow, bounded so it cannot wind a storm into a
    // streak on long simulations. Great Red Spot mask follows the source map.
    vec2 winds(vec2 uv, float latitude) {
      float t = seconds * .065;
      float longitude = uv.x * 6.2831853;
      float strength = effects * (1. - latitude * latitude);
      float jet = sin(29. * latitude + 1.6 * sin(13. * latitude));
      float eddy = sin(longitude * 8. + latitude * 49. + t) *
                   cos(longitude * 15. - latitude * 69. - t * 1.4);
      #ifdef JUPITER
        float eye = length((uv - vec2(.366, .39)) * vec2(30., 22.));
        strength *= mix(.12, 1., smoothstep(.7, 1.6, eye));
      #elif defined(VENUS)
        uv.x += weather;
        strength *= 1.5;
      #endif
      uv.x += strength * (.005 * jet * sin(t) + .0013 * eddy);
      uv.y += strength * .00068 * eddy;
      return uv;
    }
  #endif

  void main() {
    #include <logdepthbuf_fragment>
    vec3 n = normalize(vLocal);
    vec3 eye = normalize(vEye);
    float incidence = dot(n, vLight);
    float facing = clamp(dot(n, eye), 0., 1.);
    float limb = 1. - facing;
    float day = smoothstep(-.10, .20, incidence);
    vec2 uv = vUV;
    #ifdef WEATHER
      uv = winds(uv, n.y);
    #endif
    vec3 base = texture2D(albedo, uv).rgb;
    base = .4 * pow(base * 2.5, vec3(contrast)) * tint;
    #ifdef JUPITER
      // Slightly restore the warm tones of the storm in this muted mosaic.
      float spot = 1. - smoothstep(.42, 1., length((uv - vec2(.366, .39)) * vec2(40., 32.)));
      base *= mix(vec3(1.), vec3(1.09, .66, .55), spot);
    #endif
    #if defined(URANUS) || defined(NEPTUNE) || defined(SATURN)
      float strata = sin(uv.y * 178. + 2. * sin(uv.y * 62.)) + .45 * sin(uv.y * 503.);
      base *= 1. + .018 * strata * (1. - n.y * n.y) * effects;
    #endif

    vec3 normal = n;
    #ifndef WEATHER
      float cosLat = length(n.xz);
      vec3 east = vec3(n.z, 0., -n.x) / max(.0001, cosLat);
      vec3 north = cross(n, east);
      #if defined(EARTH) || defined(MOON) || defined(MARS)
        vec3 terrain = texture2D(normals, vUV).rgb;
        vec2 slope = 2. * (terrain.rg - vec2(128. / 255.));
        #ifdef EARTH
          float water = terrain.b;
          slope *= 5.2 * (1. - water);
        #elif defined(MARS)
          slope *= 3.1;
        #else
          slope *= 2.25;
        #endif
      #else
        // Mercury lacks an elevation channel here. Use the local
        // luminance gradient as a conservative bump cue, not real heights.
        vec2 texel = 1. / vec2(textureSize(albedo, 0));
        vec3 luma = vec3(.24, .65, .11);
        vec2 slope = vec2(
          dot(texture2D(albedo, uv - vec2(texel.x, 0.)).rgb -
              texture2D(albedo, uv + vec2(texel.x, 0.)).rgb, luma),
          dot(texture2D(albedo, uv - vec2(0., texel.y)).rgb -
              texture2D(albedo, uv + vec2(0., texel.y)).rgb, luma));
        slope *= 2.15 * detail;
      #endif
      normal = normalize(n + east * slope.x + north * slope.y);
    #endif

    float cosLight = max(0., dot(normal, vLight));
    float diffuse = pow(cosLight, roughness) * smoothstep(-.025, .04, incidence);
    float transmission = 1.;
    #ifdef SATURN
      // Convert face-on opacity to slant optical depth. Sample both sides
      // of the ray for a soft penumbra, including at the Cassini division.
      float t = -n.y / (vLight.y + .000001);
      float dist = length(n.xz + t * vLight.xz);
      float penumbra = min(.005, .00065 * abs(t) / max(.12, abs(vLight.y)));
      float alpha = .5 * ringSample(dist).a +
                     .25 * (ringSample(dist - penumbra).a + ringSample(dist + penumbra).a);
      if (t > 0. && dist > 1.17 && dist < 2.32)
        transmission = .08 + .92 * pow(1. - alpha, 1. / max(.12, abs(vLight.y)));
    #endif

    // In the overview only, preserve silhouettes against the dark sky.
    vec3 ambient = vec3(.006,.008,.013) + vFill * vec3(.175,.18,.19);
    vec3 sunlight = vec3(1.19,1.16,1.13) * transmission;
    vec3 color = base * (ambient + diffuse * sunlight);

    #ifdef EARTH
      vec2 cloudUV = weatherUV(eye, facing, east, north, cosLat);
      vec2 shadowUV = weatherUV(vLight, max(0., incidence), east, north, cosLat);
      float cover = smoothstep(.028, .925, texture2D(clouds, cloudUV).r);
      float shadow = texture2D(clouds, shadowUV).r;
      // Oceans reflect a sharp solar disc with a wider lobe from wavelets.
      vec3 halfVector = normalize(vLight + eye + vec3(1.e-7));
      float nh = max(0., dot(n, halfVector));
      float fresnel = .021 + .979 * pow(1. - max(0.,dot(eye,halfVector)), 5.);
      float reflection = (12. * pow(nh, 300.) + 2.3 * pow(nh, 44.)) * fresnel;
      color *= mix(vec3(1.), vec3(.50, .72, .87), water);
      color += sunlight * reflection * water * smoothstep(.0, .13, incidence);
      color *= 1. - .55 * shadow * day;
      color += vFill * base * vec3(.13,.21,.30);
      // Twilight extinction warms sunlight before it reaches the surface.
      float dusk = exp(-10. * max(0., incidence));
      color *= mix(vec3(1.), vec3(1.15,.54,.24), dusk * day);
      vec3 cloudLight = vec3(.005,.010,.023) + vFill * .32 +
        vec3(1.08,1.06,1.04) * pow(max(0., incidence + .045), .75) *
        mix(vec3(1.), vec3(1.,.51,.24), dusk);
      color = mix(color, cloudLight, cover);
      vec3 cities = texture2D(night, vUV).rgb;
      float darkness = 1. - smoothstep(-.20, -.035, incidence);
      color += cities * vec3(2.2,1.52,1.04) * darkness * (1. - .68 * cover);

      // Optical path length through a thin atmosphere on a sphere. Use a
      // single Rayleigh phase term and a forward Mie-like solar glow.
      float path = inversesqrt(facing * facing + .0045);
      float cosTheta = clamp(dot(-eye, vLight), -1., 1.);
      float rayleigh = .75 * (1. + cosTheta * cosTheta);
      float mie = .39 / pow(1.61 - 1.56 * cosTheta, 1.5);
      float litAir = smoothstep(-.18, .28, incidence);
      vec3 scatter = 1. - exp(-vec3(.010,.026,.067) * path);
      scatter *= rayleigh * (.022 + .68 * litAir);
      scatter += vec3(.011,.013,.017) * mie * litAir * path;
      scatter += vec3(.77,.22,.047) * exp(-abs(incidence + .025) * 18.) *
                 (.045 + .27 * pow(limb, 3.));
      color += scatter * effects;
    #else
      float scatter = .21 * pow(limb, 2.6) + .32 * pow(limb, 8.);
      color += haze * (scatter + .009) * (.022 + .94 * day) * effects * transmission;
    #endif

    color *= .81 + .19 * sqrt(facing);
    // A soft shoulder preserves cloud and ice texture in bright highlights.
    vec3 highlights = max(color - .75, 0.);
    color = min(color, .75) + highlights / (1. + 4. * highlights);
    gl_FragColor = vec4(color,1.);
    #include <colorspace_fragment>
  }
`

export const atmosphereFragment = /* glsl */ `
  ${fragmentHeader}
  uniform float horizon;
  void main() {
    #include <logdepthbuf_fragment>
    vec3 n = normalize(vLocal);
    vec3 eye = normalize(vEye);
    // Only the annulus beyond the solid surface contributes. The chord
    // length goes to zero at the outer edge, avoiding a hard shell outline.
    float mu = clamp(-dot(n,eye) / horizon, 0., 1.);
    vec3 tangent = normalize(n - eye * dot(n, eye));
    float incidence = dot(tangent,vLight);
    float lit = smoothstep(-.22,.42,incidence);
    float density = mu * exp(-3.2 * (1. - mu*mu)) * (.043 + .79 * lit);
    vec3 sky = mix(haze,vec3(1.,.44,.15),.40 * exp(-abs(incidence) * 14.));
    gl_FragColor = vec4(sky,density);
    #include <colorspace_fragment>
  }
`

export const ringFragment = /* glsl */ `
  ${fragmentHeader}
  #ifndef SATURN
    // Narrow strands are analytically widened and faded as they become
    // sub-pixel. Radii are representative fractions of the planet's radius.
    float strand(float r, float center, float width) {
      float size = max(width, fwidth(r));
      return (1. - smoothstep(0., size, abs(r - center))) * width / size;
    }
  #endif

  void main() {
    #include <logdepthbuf_fragment>
    float r = length(vLocal);
    float t = max(0., -dot(vLight, vLocal));
    float dist = length(vLocal + vLight * t);
    float penumbra = .002 + .002 * t + .5 * fwidth(dist);
    float shadow = smoothstep(1.-penumbra,1.+penumbra,dist);
    float elevation = abs(vLight.z);
    #ifdef SATURN
      vec4 dust = ringSample(r);
      float backlit = step(0., -vLight.z * vEye.z);
      float viewCos = abs(normalize(vEye).z);
      float optical = 1. - pow(1. - dust.a, 1. / max(.15, viewCos));
      float opacity = mix(dust.a, optical, .63);
      float sunlight = (.63 + .83 * sqrt(elevation)) *
        mix(1., .88 - .49 * dust.a, backlit);
      vec3 ice = 2.12 * dust.rgb * vec3(1.13,1.09,1.) + vec3(.092,.077,.055);
      vec3 color = ice * (sunlight * shadow + .037);
      gl_FragColor = vec4(color,opacity);
    #else
      #ifdef URANUS
        float density = .5 * strand(r,1.64,.008) + .7 * strand(r,1.76,.009) +
          .67 * strand(r,1.88,.01) + strand(r,2.01,.016);
      #else
        float density = .26 * strand(r,1.72,.05) + .77 * strand(r,2.16,.009)
          + .34 * strand(r,2.25,.04) + strand(r,2.55,.012);
      #endif
      gl_FragColor = vec4(vec3(.29,.26,.23) * (.07 + shadow), density * .34 * (1. - vFill));
    #endif
    #include <colorspace_fragment>
  }
`
