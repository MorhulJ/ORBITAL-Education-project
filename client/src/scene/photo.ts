import * as T from 'three'

// Use an explicit color attachment for exposure. Some WebGL implementations
// cannot resolve multisampled, opaque default framebuffers into RGBA textures.
// An sRGB attachment keeps shadow detail and decodes to linear on sampling.
export class PhotoPass {
  private screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private target?: T.WebGLRenderTarget
  private quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { image: { value: null }, gain: { value: 1 } },
      vertexShader: `
      varying vec2 texcoord;
      void main(){ texcoord=uv; gl_Position=vec4(position.xy,0.,1.); }
    `,
      fragmentShader: `
      varying vec2 texcoord;
      uniform sampler2D image;
      uniform float gain;
      void main(){
        vec3 linear=texture2D(image,texcoord).rgb;
        vec3 exposed=linear*gain;
        exposed/=1.+linear*max(0.,gain-1.);
        gl_FragColor=vec4(exposed,1.);
        #include <colorspace_fragment>
      }
    `,
      depthTest: false,
      depthWrite: false,
    }),
  )
  render(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.Camera, ev: number) {
    const { width, height } = renderer.domElement
    if (!this.target || this.target.width !== width || this.target.height !== height) {
      this.release()
      this.target = new T.WebGLRenderTarget(width, height, {
        colorSpace: T.SRGBColorSpace,
        samples: width * height < 2400000 ? 4 : 0,
      })
      this.quad.material.uniforms.image.value = this.target.texture
      this.quad.frustumCulled = false
    }
    renderer.setRenderTarget(this.target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    this.quad.material.uniforms.gain.value = 2 ** ev
    renderer.render(this.quad, this.screen)
  }
  release() {
    if (!this.target) return
    this.target.dispose()
    this.target = undefined
    this.quad.material.uniforms.image.value = null
  }
  dispose() {
    this.release()
    this.quad.geometry.dispose()
    this.quad.material.dispose()
  }
}
export function exportFrame(canvas: HTMLCanvasElement, name: string) {
  const filename =
    'ORBITAL-' +
    name.replace(/[^\w-]/g, '-') +
    '-' +
    new Date().toISOString().replaceAll(':', '-').slice(0, 19) +
    '.png'
  // Capture before the compositor invalidates the WebGL drawing buffer.
  return new Promise<string>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('PNG creation failed. Try a lower graphics preset.'))
        return
      }
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 30_000)
      resolve(filename)
    }, 'image/png')
  })
}
