// Geometry uses indexed triangles in BodyParts3D coordinates (Z up, anterior toward -Y).
export function createAtlasRenderer(canvas, meta, vertices) {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: false })
  if (!gl) throw new Error('3D graphics are unavailable in this browser.')
  const program = gl.createProgram()
  const shaders = []
  const buffers = []
  function dispose() {
    buffers.forEach(buffer => gl.deleteBuffer(buffer))
    shaders.forEach(shader => gl.deleteShader(shader))
    gl.deleteProgram(program)
  }
  function shader(type, code) {
    const item = gl.createShader(type)
    shaders.push(item)
    gl.shaderSource(item, code)
    gl.compileShader(item)
    if (!gl.getShaderParameter(item, gl.COMPILE_STATUS)) console.error('3D shader failed to compile:', gl.getShaderInfoLog(item))
    gl.attachShader(program, item)
  }
  // Lighting: a key light, a soft fill, a sky/ground tint, a rim light and a little sheen on muscle.
  // Bones are pushed slightly inward (inset) so they do not poke through the muscle surface as dark specks.
  shader(gl.VERTEX_SHADER, `
    attribute vec3 point, normal;
    uniform vec2 angles, scale;
    uniform vec3 center;
    uniform float inset;
    varying vec3 vn;
    varying float depth;
    vec3 rotate(vec3 p) {
      float c=cos(angles.x), s=sin(angles.x);
      vec3 q=vec3(c*p.x-s*p.y,p.z,s*p.x+c*p.y);
      return vec3(q.x,q.y*cos(angles.y)-q.z*sin(angles.y),q.z*cos(angles.y)+q.y*sin(angles.y));
    }
    void main() {
      vec3 p=rotate(point-normal*inset-center);
      gl_Position=vec4(p.xy*scale,p.z/2500.,1.);
      vn=rotate(normal);
      depth=p.z/2500.;
    }`)
  shader(gl.FRAGMENT_SHADER, `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec3 vn;
    varying float depth;
    uniform vec3 color;
    uniform bool picking;
    uniform float shine;
    void main(){
      if(picking){gl_FragColor=vec4(color,1.);return;}
      vec3 n=normalize(vn);
      vec3 keyDir=normalize(vec3(-.4,.6,-1.));
      vec3 fillDir=normalize(vec3(.7,-.3,-.7));
      float key=max(0.,dot(n,keyDir));
      float fill=max(0.,dot(n,fillDir));
      float sky=.5+.5*n.y;
      float rim=pow(1.-clamp(-n.z,0.,1.),3.);
      vec3 mid=normalize(keyDir+vec3(0.,0.,-1.));
      float spec=pow(max(0.,dot(n,mid)),28.)*shine;
      float lit=.26+.28*sky+.52*key+.16*fill;
      vec3 c=color*lit+vec3(.55,.62,.72)*rim*.20+vec3(1.)*spec*.30;
      c*=1.-.10*smoothstep(-.3,.3,depth);
      gl_FragColor=vec4(c,1.);
    }`)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    dispose()
    throw new Error('The 3D model could not be displayed.')
  }
  gl.useProgram(program)
  const vertexBytes = meta.vertexCounts.reduce((sum,n)=>sum+n,0)*12
  const buffer = gl.createBuffer()
  const indices = gl.createBuffer()
  buffers.push(buffer, indices)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(vertices.buffer,0,vertexBytes), gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(vertices.buffer,vertexBytes), gl.STATIC_DRAW)
  const position = gl.getAttribLocation(program,'point')
  const direction = gl.getAttribLocation(program,'normal')
  gl.enableVertexAttribArray(position)
  gl.enableVertexAttribArray(direction)
  const loc=Object.fromEntries(['angles','scale','center','color','picking','inset','shine'].map(name=>[name,gl.getUniformLocation(program,name)]))
  const [low,high]=meta.bounds
  const center = low.map((n,i)=>(n+high[i])/2)
  const extents = new Map()
  function framing(group) {
    if (!group) return [center, high[2]-low[2]]
    if (!extents.has(group)) {
      const groupIndex = meta.groups.indexOf(group)
      const offset = meta.vertexCounts.slice(0, groupIndex).reduce((sum,n)=>sum+n,0)*6
      const end = offset + meta.vertexCounts[groupIndex]*6
      const min = [Infinity,Infinity,Infinity], max = [-Infinity,-Infinity,-Infinity]
      for (let i = offset; i < end; i += 6) {
        for (let axis = 0; axis < 3; axis++) {
          min[axis] = Math.min(min[axis], vertices[i+axis])
          max[axis] = Math.max(max[axis], vertices[i+axis])
        }
      }
      extents.set(group, [min.map((n,i)=>(n+max[i])/2), Math.max(...max.map((n,i)=>n-min[i]))])
    }
    return extents.get(group)
  }
  gl.enable(gl.DEPTH_TEST)
  gl.disable(gl.DITHER)
  function draw(view, { skeleton, primary, secondary, focused, isolated }, picking=false) {
    const rect=canvas.getBoundingClientRect()
    const ratio=Math.min(devicePixelRatio,2)
    const w=Math.max(1,Math.round(rect.width*ratio)), h=Math.max(1,Math.round(rect.height*ratio))
    if(canvas.width!==w || canvas.height!==h){ canvas.width=w; canvas.height=h }
    gl.viewport(0,0,w,h)
    gl.clearColor(...(picking?[0,0,0,1]:[.047,.063,.063,1]))
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.uniform2f(loc.angles,view.yaw,view.pitch)
    const [target, extent] = framing(isolated)
    gl.uniform3fv(loc.center, target)
    const scale=1.86*view.zoom/extent
    gl.uniform2f(loc.scale,scale*h/w,scale)
    gl.uniform1i(loc.picking,picking)
    let start=0, base=0
    meta.groups.forEach((group,i)=>{
      const bone = group === 'bones' || group === 'axial'
      if ((isolated ? group === isolated : !skeleton || bone)) {
        let color = [.75,.77,.77]
        if (picking) color = [(i+1)/255,0,0]
        else if (bone) color = skeleton ? [.86,.84,.77] : [.72,.73,.73]
        else if (primary.includes(group)) color = focused && focused !== group ? [.82,.40,.35] : [1,.38,.33]
        else if (secondary.includes(group)) color = focused === group ? [1,.74,.32] : [.93,.55,.24]
        gl.uniform3fv(loc.color,color)
        gl.uniform1f(loc.inset, bone && !skeleton && !isolated ? 3.5 : 0)
        gl.uniform1f(loc.shine, bone ? 0 : 1)
        gl.vertexAttribPointer(position,3,gl.SHORT,false,12,base)
        gl.vertexAttribPointer(direction,3,gl.SHORT,true,12,base+6)
        gl.drawElements(gl.TRIANGLES,meta.counts[i],gl.UNSIGNED_SHORT,start*2)
      }
      base+=meta.vertexCounts[i]*12
      start+=meta.counts[i]
    })
  }
  function pick(x,y,view,selected) {
    draw(view,selected,true)
    const rect=canvas.getBoundingClientRect(), pixel=new Uint8Array(4)
    gl.readPixels(Math.floor((x-rect.left)*canvas.width/rect.width),canvas.height-1-Math.floor((y-rect.top)*canvas.height/rect.height),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
    draw(view,selected)
    return meta.groups[pixel[0]-1]
  }
  return {draw,pick,dispose}
}
