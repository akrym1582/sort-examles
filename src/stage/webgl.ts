import {
  BoxGeometry,
  Color,
  InstancedMesh,
  Object3D,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
} from 'three'
import type { Bar, Layout } from './layout'

/**
 * 1 本ごとに材質を作らず、全要素を1回のインスタンス描画で送る。
 * 面の法線はローカル座標のまま渡し、正面・側面・天面に別々の照明を与える。
 */
const vertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 face;
  varying vec3 tint;
  void main() {
    vUv = uv;
    face = normal;
    tint = instanceColor;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`

// 色は UI と共通の sRGB パレット。画面上の微分を使い縁の太さをピクセル単位に保つ。
const fragmentShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 face;
  varying vec3 tint;
  void main() {
    vec2 uv = vUv;
    vec2 scale = max(fwidth(uv), vec2(0.00001));
    vec2 edges = min(uv, 1.0 - uv) / scale;
    float d = min(edges.x, edges.y);
    float rim = (1.0 - smoothstep(0.15, 1.45, d)) * smoothstep(0.06, 0.29, 1.0-scale.x);
    float bevel = exp(-min(d, 20.0) * 0.68);
    vec3 white = vec3(1.0);
    vec3 lit = mix(tint, white, 0.38);
    vec3 cold = tint * tint * 0.74 + vec3(0.005, 0.014, 0.065);
    vec3 col;
    if (face.y > 0.5) {
      col = mix(lit, white, 0.14 + 0.30 * (1.0-uv.y) + 0.09 * uv.x);
      col = mix(col, white, rim * 0.53);
    } else {
      float body = smoothstep(-0.22, 1.15, uv.y);
      float light = 0.13*pow(uv.y, 7.0) + 0.13*exp(-uv.y*10.0);
      col = mix(cold * 0.92, tint, 0.14 + body*0.98);
      col += tint * light;
      if (abs(face.x) > 0.5) {
        col = col * (0.42 + uv.x*0.18) + tint*tint * 0.13;
        col += lit * (0.2 * pow(1.0-uv.x, 12.0));
      } else {
        float sheen = pow(1.0-uv.x, 3.0)*0.17 + pow(uv.x, 7.0)*0.14;
        col += lit * sheen;
        col += white * (0.14*pow(uv.y, 3.0) + 0.035*(1.0-uv.x));
        col += tint * 0.09 * (1.0-smoothstep(0.0, 0.03, abs(uv.x - 0.105)));
      }
      col += lit * 0.13 * bevel;
      col = mix(col, lit + vec3(0.10), rim * 0.65);
      col += white * 0.14 * exp(-edges.y*0.4);
    }
    gl_FragColor = vec4(col, 1.0);
  }
`

export function createScene(canvas: HTMLCanvasElement, context: WebGL2RenderingContext) {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  renderer.setClearColor(0, 0)
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 5000)
  const material = new ShaderMaterial({ vertexShader, fragmentShader })
  const box = new BoxGeometry(1, 1, 1)
  const matrix = new Object3D()
  const tint = new Color()
  let mesh: InstancedMesh | undefined

  function draw(view: Layout, bars: Bar[], ratio: number) {
    const { width, height, baseline, pitch, yaw, thickness, depth } = view
    if (
      canvas.width !== Math.floor(width * ratio) ||
      canvas.height !== Math.floor(height * ratio)
    ) {
      renderer.setPixelRatio(ratio)
      renderer.setSize(width, height, false)
    }
    // 正投影でパースによる高さの誤差をなくす。画面上の1px = ワールド座標1単位。
    Object.assign(camera, {
      left: -width / 2,
      right: width / 2,
      top: baseline,
      bottom: baseline - height,
    })
    camera.position.set(0, 1500 * Math.sin(pitch), 1500 * Math.cos(pitch))
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
    if (!mesh || mesh.count !== bars.length) {
      if (mesh) {
        scene.remove(mesh)
        mesh.dispose()
      }
      mesh = new InstancedMesh(box, material, bars.length)
      mesh.frustumCulled = false
      scene.add(mesh)
    }
    for (const [i, bar] of bars.entries()) {
      const h = bar.height / Math.cos(pitch)
      matrix.position.set(bar.x - width / 2, h / 2 + bar.lift / Math.cos(pitch), bar.z)
      matrix.rotation.y = yaw
      matrix.scale.set(thickness, h, Math.max(depth, 0.01))
      matrix.updateMatrix()
      mesh.setMatrixAt(i, matrix.matrix)
      mesh.setColorAt(i, tint.setRGB(bar.color[0] / 255, bar.color[1] / 255, bar.color[2] / 255))
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    renderer.render(scene, camera)
  }

  return {
    draw,
    dispose() {
      mesh?.dispose()
      material.dispose()
      box.dispose()
      renderer.dispose()
    },
  }
}
