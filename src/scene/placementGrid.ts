import * as T from 'three'

// Billboard with screen-space strokes, even when the draft fills the view.
export function placementReticle() {
  const marker = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: { sizeMm: { value: 1 } },
      vertexShader: /* glsl */ `
      uniform float sizeMm;
      varying vec2 point;
      void main(){
        point=position.xy;
        vec4 view=modelViewMatrix*vec4(0.,0.,0.,1.);
        view.xy+=point*sizeMm;
        gl_Position=projectionMatrix*view;
      }
    `,
      fragmentShader: /* glsl */ `
      varying vec2 point;
      void main(){
        float pixel=max(fwidth(point.x),.000001);
        float radial=(length(point)-.3125)/pixel;
        float edge=1.-smoothstep(.3,1.3,abs(radial));
        float ticks=(1.-smoothstep(.45,1.3,min(abs(point.x),abs(point.y))/pixel))
          *(1.-smoothstep(7.,8.,abs(radial-2.)));
        gl_FragColor=vec4(.80,.92,1.,max(edge*.85,ticks));
      }
    `,
    }),
  )
  marker.frustumCulled = false
  marker.renderOrder = 13
  return marker
}

// Render the placement plane beneath the entire view. Its geometry travels
// with the eye, while its coordinates stay anchored to world X and Z.
export function placementGrid() {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { level: { value: 0 } },
      vertexShader: /* glsl */ `
      varying vec2 worldXZ;
      void main(){
        float y = modelMatrix[3].y;
        float size = max(256., abs(cameraPosition.y - y) * 32.);
        worldXZ = cameraPosition.xz + position.xy * size;
        gl_Position = projectionMatrix * viewMatrix * vec4(worldXZ.x,y,worldXZ.y,1.);
      }
    `,
      fragmentShader: /* glsl */ `
      uniform float level;
      varying vec2 worldXZ;
      float lines(vec2 coord){
        vec2 pixel=max(fwidth(coord),vec2(0.000001));
        vec2 d=abs(fract(coord+0.5)-0.5)/pixel;
        vec2 mask=(1.-smoothstep(vec2(.05),vec2(.95),d))*(1.-smoothstep(.18,.5,pixel));
        return max(mask.x,mask.y);
      }
      void main(){
        vec2 cell=worldXZ/(10.*exp2(floor(level)));
        float alpha=mix(lines(cell),lines(cell*.5),smoothstep(.15,.85,fract(level)));
        vec2 axes=abs(worldXZ)/max(fwidth(worldXZ),vec2(0.000001));
        float axis=1.-smoothstep(.1,1.2,min(axes.x,axes.y));
        gl_FragColor=vec4(.40,.51,.65, max(alpha*.32,axis*.45));
      }
    `,
    }),
  )
  mesh.material.forceSinglePass = true
  mesh.frustumCulled = false
  return mesh
}
