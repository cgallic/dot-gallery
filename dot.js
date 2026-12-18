// Orthographic software renderer. Morph squared surface heights so the rim
// remains round even as holes open and drops separate.
(() => {
  const canvas = document.getElementById('dot')
  const ctx = canvas.getContext('2d')
  const n = 288
  canvas.width = canvas.height = n
  const image = ctx.createImageData(n, n)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const field = new Float32Array(n * n)
  const clamp = v => Math.min(1, Math.max(0, v))

  function drawField(points) {
    const mask = document.createElement('canvas')
    mask.width = mask.height = n
    const pen = mask.getContext('2d')
    pen.lineWidth = n * .09
    pen.lineCap = pen.lineJoin = 'round'
    for (const [x, y] of points) {
      pen.lineTo(n * (.1 + .8 * clamp(x)), n * (.1 + .8 * clamp(y)))
    }
    pen.stroke()
    pen.fill('evenodd')
    // Blend narrow and broad bevels so both thin strokes and filled
    // silhouettes reflect light along the contours of the drawing.
    const layer = mask.cloneNode()
    const blur = layer.getContext('2d', {willReadFrequently: true})
    const out = new Float32Array(n * n)
    for (const radius of [6, 17, 38]) {
      blur.clearRect(0, 0, n, n)
      blur.filter = 'blur(' + radius + 'px)'
      blur.drawImage(mask, 0, 0)
      const alpha = blur.getImageData(0, 0, n, n).data
      for (let i = 0; i < out.length; i++) out[i] += (alpha[4*i+3]/255 - .39) * .055
    }
    // Suppress 8-bit steps in the blurred alpha before differentiating.
    const scratch = out.slice()
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 2; i < out.length-2; i++) {
        scratch[i] = (out[i-2]+out[i-1]+out[i]+out[i+1]+out[i+2])/5
      }
      for (let i = 2*n; i < out.length-2*n; i++) {
        out[i] = (scratch[i-2*n]+scratch[i-n]+scratch[i]+scratch[i+n]+scratch[i+2*n])/5
      }
    }
    return out
  }

  function shape(name) {
    if (Array.isArray(name) && name.length >= 2) return drawField(name)
    return field.map((_, i) => {
      const x = (i % n + .5) * 2/n - 1
      const y = (Math.floor(i/n) + .5) * 2/n - 1
      if (name === 'ring') return .25**2 - (Math.hypot(x,y) - .57)**2
      if (name === 'split') return .39**2 - (Math.abs(x) - .45)**2 - y*y
      return .79**2 - x*x - y*y
    })
  }

  let target = shape('sphere')
  let source = target
  let start = -Infinity
  let last = -Infinity
  let frame
  function render(now) {
    frame = 0
    if (!reduced.matches) frame = requestAnimationFrame(render)
    if (!reduced.matches && now - last < (now - start < 700 ? 16 : 48)) return
    last = now
    const t = reduced.matches ? 1 : clamp((now - start)/640)
    const mix = t*t*(3 - 2*t)
    const time = reduced.matches ? 0 : now/1000
    const tilt = .23 + .10*Math.sin(time*.87)
    const drift = .09*Math.cos(time*1.23)
    for (let i = 0; i < field.length; i++) {
      field[i] = source[i]*(1-mix) + target[i]*mix
    }
    const pixels = image.data
    for (let i = n; i < field.length - n; i++) {
      const p = i*4
      const h = field[i]
      if (h <= 0) { pixels[p+3] = 0; continue }
      const a = (field[i-1] - field[i+1])*n/8
      const b = (field[i-n] - field[i+n])*n/8
      const inv = 1/Math.sqrt(a*a + b*b + h)
      const z = Math.sqrt(h)*inv
      // Reflect the camera ray in the surface normal, sampling a studio
      // of soft boxes, dark flags, a cool skylight and a warm floor strip.
      const x = 2*z*a*inv
      const y = 2*z*b*inv
      const depth = 2*z*z - 1
      const v = y + tilt*x + drift*depth
      const sky = clamp(-v*1.5)
      const floor = clamp(v*1.3)
      const key = clamp(1 - Math.abs(v+.49)*5) * clamp((.38-x)*12)
      const strip = clamp(1 - Math.abs(x + .54*depth - .47)*12) * clamp((.51-y)*9)
      const amber = clamp(1 - Math.abs(v-.67)*4) * clamp(.65+x)
      const edge = (1-z)**4
      const light = 11 + 162*sky + 90*floor + 155*key + 222*strip + edge*220
      pixels[p] = light + 154*amber
      pixels[p+1] = light*1.045 + 75*amber + 6
      pixels[p+2] = light*1.14 + 22*amber + 14
      pixels[p+3] = 255*clamp(h*n/(4*Math.sqrt(a*a+b*b) + .01))
    }
    ctx.putImageData(image, 0, 0)
  }
  window.morphDot = name => {
    source = field.slice()
    target = shape(name)
    start = performance.now()
    if (!frame) render(start)
  }
  reduced.addEventListener('change', () => {
    cancelAnimationFrame(frame)
    render(performance.now())
  })
  render(performance.now())
})()
