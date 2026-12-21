// The solar activity is a time-varying illustration. Neither the plasma
// structures nor the prominence timing are observations or space weather.
const turbulence = /* glsl */ `
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973));
    q += dot(q,q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
               mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
  }
`

export const solarFragment = /* glsl */ `
  #include <logdepthbuf_pars_fragment>
  varying vec2 vUV;
  varying vec3 vLocal;
  varying vec3 vEye;
  uniform sampler2D albedo;
  uniform float seconds;
  uniform float detail;
  uniform float effects;
  ${turbulence}

  void main(){
    #include <logdepthbuf_fragment>
    float t = seconds * effects;
    vec3 n = normalize(vLocal);
    float facing = clamp(dot(n,normalize(vEye)),0.,1.);
    // Use Cartesian noise for broad flows to avoid a pole or UV seam.
    vec2 p = n.xz * 6. + n.y * vec2(5.,-7.);
    vec2 drift = vec2(noise2(p + t*.076), noise2(p.yx - t*.108)) - .5;
    float curls = noise2(4.3*p + 3.2*drift - t*.125);
    vec2 uv = vUV + vec2(.0038, .006) * (drift * 1.65 + curls - .5);
    vec3 plasma = texture2D(albedo, uv).rgb;
    vec3 cells = texture2D(albedo, uv * vec2(4.,2.) + vec2(.003,-.002)*t).rgb;
    float textureHeat = cells.g - .31;
    if (detail > 0.) {
      vec2 granules = vUV * vec2(12.,6.) + drift * .03 + vec2(-.011,.005)*t;
      textureHeat += (texture2D(albedo, granules).g - .31) * .54;
    }
    float energy = clamp(.09 + .92 * plasma.g + .29 * plasma.b
                       + .47 * textureHeat + .12 * (curls - .5), 0., 1.5);
    vec3 color = vec3(.87 + .68 * energy,
                      .105 + .72 * energy,
                      .008 + .29 * energy * energy);
    // Wavelength-dependent limb darkening with a hot, narrow chromosphere.
    color *= mix(vec3(.58,.28,.14), vec3(1.), pow(facing,.64));
    color += vec3(.43,.20,.045) * pow(1.-facing,12.) * effects;
    gl_FragColor = vec4(color,1.);
    #include <colorspace_fragment>
  }
`

export const coronaVertex = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec2 vDisk;
  varying vec3 vAxis;

  void main() {
    vDisk = position.xy;
    vec3 center = modelViewMatrix[3].xyz;
    vec3 toEye = normalize(-center);
    vec3 up = abs(toEye.y) > .999 ? vec3(1.,0.,0.) : vec3(0.,1.,0.);
    vec3 horizontal = normalize(cross(up, toEye));
    vec3 vertical = cross(toEye,horizontal);
    float radius = length(modelViewMatrix[0].xyz);
    // Match the tangent cone when inspecting the limb from near the Sun.
    float ratio = radius / length(center);
    float extent = radius / sqrt(max(.001, 1. - ratio*ratio));
    vec3 plane = horizontal*vDisk.x + vertical*vDisk.y;
    vAxis = plane * mat3(modelViewMatrix) / radius;
    gl_Position = projectionMatrix * vec4(center + plane * extent,1.);
    #include <logdepthbuf_vertex>
  }
`

export const coronaFragment = /* glsl */ `
  #include <logdepthbuf_pars_fragment>
  varying vec2 vDisk;
  varying vec3 vAxis;
  uniform float seconds;
  uniform float detail;
  ${turbulence}

  // A pair of broken, nested loops with variable footpoint separation.
  // Distances are in projected solar radii and fwidth softens narrow arcs.
  float prominence(vec2 p, float radius, float height, float noise, float aa) {
    vec2 v = vec2((p.x + .36 * p.y) / radius, (p.y + .012) / height);
    float d = length(v) + .13 * noise;
    float width = max(.055, aa / radius);
    float arc = exp(-abs(d - 1.) / width) + .6 * exp(-abs(d - .76) / width);
    return arc * (.055 / width) * clamp(1.3 + noise, 0., 1.7);
  }

  void main() {
    #include <logdepthbuf_fragment>
    float r = length(vDisk);
    if (r > 5.5) discard;
    float h = max(0.,r-1.);
    float t = seconds * .28;
    float aa = max(.0001,fwidth(r));
    vec3 color = vec3(1.,.45,.12) * (.168 * exp(-1.5*h) + .053 * exp(-.58*h));
    if (h < 1.9) {
      vec3 radial = vAxis / max(.001, r);
      vec2 pole = radial.xz + radial.y * vec2(.61,1.3);
      float plume = noise2(6. * pole + .16*t);
      float filament = noise2(64. * pole + 1.45*plume + vec2(h*.74,-t*.58));
      float rays = .14 * plume + .18 * filament;
      if (detail > 0.) {
        float fine = noise2(227. * pole + vec2(t*.3,3.*h) + filament);
        rays += .12 * (fine-.5) * (1.-smoothstep(.004,.012,aa));
      }
      color += vec3(1.,.55,.14) * exp(-h*14.) * (.36+rays);
      color += vec3(1.,.29,.048) * exp(-h*4.65) * (.107+rays);
      color += vec3(1.,.35,.05) * exp(-h*66.) * (.16 + .14 * filament);
      if (h < .38 && detail > 0.) {
        float angle = atan(vDisk.y,vDisk.x) + .03 * sin(t*.17);
        float ripples = noise2(vec2(78.*angle, h*116. - t*1.1)) - .5;
        float activity = .5 + .5 * sin(t * .93 + .65);
        float arcs = prominence(vec2(angle-.53,h), .088,.084 + .081*activity, ripples, aa) * activity;
        arcs += prominence(vec2(angle+1.91,h), .057,.082-.024*activity, -ripples, aa) * (.85-.55*activity);
        arcs += prominence(vec2(angle-2.67,h), .045,.076, ripples, aa) * (.42+.33*cos(t));
        // Brief, irregular brightening of one active region.
        float burst = pow(max(0.,sin(t*1.07-.7)),26.);
        float jet = exp(-abs(angle+.67+.24*h+.023*ripples)*20.-h*10.);
        color += vec3(1.,.33,.047) * (.64*arcs + 1.75*burst*jet) * (1.-smoothstep(.25,.38,h));
      }
    }
    // A very faint streak and bounded broad falloff replace full-scene bloom.
    color += vec3(.055,.027,.009)*exp(-abs(vDisk.y)*24.-h*.95);
    gl_FragColor = vec4(color,1.-smoothstep(3.,5.5,r));
    gl_FragColor = linearToOutputTexel(sRGBTransferEOTF(gl_FragColor));
  }
`
