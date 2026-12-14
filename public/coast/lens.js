import * as T from './vendor/three.module.min.js'

// Let the same canopy that shades the trail break up sunlight on the
// rider's clothes. Keep the cool sky and warm ground bounce in the shade.
function canopyLighting(shadow, contact) {
  return (shader) => {
    shader.uniforms.canopy = { value: shadow.surroundings.depthTexture }
    shader.uniforms.canopyCamera = { value: shadow.surroundingsMatrix }
    shader.uniforms.contact = { value: contact }
    shader.vertexShader = `
      uniform mat4 canopyCamera;
      varying vec3 sunCoord;
      ${shader.vertexShader}
    `.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
       sunCoord=(canopyCamera*modelMatrix*vec4(transformed,1.)).xyz*.5+.5;`,
    )
    shader.fragmentShader = `
      uniform highp sampler2DShadow canopy;
      uniform mat4 canopyCamera;
      uniform vec3 contact;
      varying vec3 sunCoord;
      ${shader.fragmentShader}
    `.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
       float sunlight=0.;
       for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
         vec2 offset=vec2(float(x),float(y))*1.65/vec2(textureSize(canopy,0));
         sunlight+=texture(canopy,sunCoord+vec3(offset,-.00035))/9.;
       }
       vec3 transmission=mix(vec3(.16,.22,.36),vec3(1.),sunlight);
       reflectedLight.directDiffuse*=transmission;
       reflectedLight.directSpecular*=transmission;
       // The centre of this light camera tracks the tyre contacts.
       // Lose warm bounce as the wheels pass through a pool of shade.
       float bounce=0.;
       vec3 ground=(canopyCamera*vec4(contact,1.)).xyz*.5+.5;
       for(int i=0;i<8;i++){
         float angle=float(i)*2.4;
         vec2 offset=vec2(cos(angle),sin(angle))*.0014*(1.+float(i));
         bounce+=texture(canopy,ground+vec3(offset,-.001))*.125;
       }
       reflectedLight.indirectDiffuse*=mix(vec3(.52,.69,.9),vec3(1.),bounce);`,
    )
  }
}

// Keep highlights above display white until the last pass. Mobile GPUs without
// float attachments still get the same depth and colour treatment.
export function lens(renderer, scene, camera, rider, water, shadow) {
  const hdr = renderer.extensions.has('EXT_color_buffer_float')
  // A complete framebuffer needs the same sample count on both attachments.
  const gl = renderer.getContext()
  const supported = (format) => gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES)
  const colorCounts = supported(hdr ? gl.RGBA16F : gl.RGBA8)
  const depthCounts = supported(gl.DEPTH_COMPONENT24)
  const samples = colorCounts.find((n) => n <= 4 && depthCounts.includes(n)) ?? 0
  const film = new T.WebGLRenderTarget(1, 1, {
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    depthTexture: new T.DepthTexture(1, 1),
    samples,
  })
  const reflector = new T.PerspectiveCamera()
  const forward = new T.Vector3()
  const matte = new T.MeshBasicMaterial({ color: 0x000000, side: T.DoubleSide })
  const light = new T.OrthographicCamera(-4, 4, 4, -4, 0.1, 35)
  light.layers.set(1)
  const canopy = new T.OrthographicCamera(-24, 24, 24, -24, 0.1, 106)
  canopy.layers.set(3)
  const shade = canopyLighting(shadow, rider.position)
  rider.traverse((object) => {
    object.layers.enable(1)
    if (object.material?.isMeshStandardMaterial) object.material.onBeforeCompile = shade
  })
  const pass = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      frame: { value: film.texture },
      depth: { value: film.depthTexture },
      texel: { value: new T.Vector2() },
      focus: { value: 6 },
    },
    vertexShader: `
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      uniform sampler2D frame,depth;
      uniform vec2 texel;
      uniform float focus;
      void main(){
        vec2 p = st-.5;
        float z = texture2D(depth,st).r;
        float distanceToLens = .075 / (1.-z*(1.-.075/850.));
        float blur = clamp(abs(1.-focus/distanceToLens)*.75-.31,0.,4.);
        vec3 col = texture2D(frame,st).rgb;
        vec3 glow = vec3(0.);
        vec2 ray=vec2(.92,.39);
        for(int i=0;i<8;i++){
          col += texture2D(frame, st+texel*ray*blur).rgb;
          vec3 tap = texture2D(frame, st+texel*ray*(4.+float(i)*2.)).rgb;
          glow+=max(tap-.76,0.);
          ray=mat2(-.73737,.67549,-.67549,-.73737)*ray;
        }
        // A fine ink edge along silhouettes near the focal plane.
        float edge=0.;
        vec3 ring=vec3(0.);
        for(int i=0;i<4;i++){
          vec2 stepUV=vec2(i<2?1.:-1.,mod(float(i),2.)*2.-1.)*texel*.84;
          ring+=texture2D(frame,st+stepUV*.92).rgb;
          float other=texture2D(depth,st+stepUV).r;
          edge=max(edge,smoothstep(.00065,.0026,other-z));
        }
        float ink=edge*(1.-smoothstep(10.,22.,distanceToLens));
        // Subpixel glints on individual spokes and flyaway hair otherwise
        // turn into single-pixel specks when the bike crosses the bright sea.
        vec3 centre=col/9.;
        float contrast=length(centre-ring*.25);
        float filterWeight=smoothstep(.045,.27,contrast)*(1.-smoothstep(9.,18.,distanceToLens));
        float detail=smoothstep(.01,.085,dot(p,p));
        col=mix(centre,ring*.25,filterWeight*(.28+.3*detail))*(1.-ink*.19)+glow*.024;
        col*=1.06-.57*dot(p,p);
        // Gentle highlight shoulder keeps detail in the sky and water.
        vec3 highlights=max(col-.62,0.);
        col=min(col,vec3(.62))+highlights/(1.+highlights*2.35);
        col=pow(max(col,vec3(0.)),vec3(1.04,1.02,1.01));
        gl_FragColor = vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  })
  const screen = new T.Mesh(new T.PlaneGeometry(2, 2), pass)
  screen.frustumCulled = false
  const flat = new T.Camera()
  return function expose(pixelBudget = 1650000) {
    const { width, height } = renderer.domElement
    // Keep the focal plane smooth on smaller displays within the GPU budget.
    const scale = Math.min(1.45, Math.max(1, Math.sqrt(pixelBudget / (width * height))))
    film.setSize(Math.round(width * scale), Math.round(height * scale))
    pass.uniforms.texel.value.set(1 / width, 1 / height)
    pass.uniforms.focus.value = camera.position.distanceTo(rider.position)

    // The rider casts onto the curved trail. A tight light frustum keeps even
    // the moving spokes and scarf visible in the projected silhouette.
    light.position.copy(rider.position).addScaledVector(water.sun, 14)
    light.lookAt(rider.position)
    renderer.setRenderTarget(shadow.target)
    renderer.setClearColor(0xffffff)
    scene.overrideMaterial = matte
    renderer.render(scene, light)
    scene.overrideMaterial = null
    shadow.matrix.multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse)

    // A second, wider depth map catches the wind-swept foliage and railing
    // shadows without sacrificing the fine silhouette of the wheels.
    canopy.position.copy(rider.position).addScaledVector(water.sun, 68)
    canopy.lookAt(rider.position)
    renderer.setRenderTarget(shadow.surroundings)
    renderer.render(scene, canopy)
    shadow.surroundingsMatrix.multiplyMatrices(canopy.projectionMatrix, canopy.matrixWorldInverse)

    // A reflected camera shares the real lens, including the cyclist's bank.
    // Only the architecture, birds and sky occupy layer two.
    reflector.copy(camera)
    reflector.layers.set(2)
    reflector.position.y *= -1
    camera.getWorldDirection(forward)
    forward.y *= -1
    reflector.up.set(0, 1, 0).applyQuaternion(camera.quaternion)
    reflector.up.y *= -1
    reflector.lookAt(forward.add(reflector.position))
    water.mirror.setSize(Math.ceil(width * 0.36), Math.ceil(height * 0.36))
    renderer.setRenderTarget(water.mirror)
    renderer.render(scene, reflector)
    renderer.setRenderTarget(film)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(screen, flat)
  }
}
