import{D as e,G as t,Gt as n,W as r,Wt as i,c as a,r as o}from"./three-core-_Vg_B-Jc.js";import{t as s}from"./three-renderer-Dp_Zs2Mx.js";var c=`
  varying vec2 vUv;
  varying vec3 face;
  varying vec3 tint;
  void main() {
    vUv = uv;
    face = normal;
    tint = instanceColor;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`,l=`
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
`;function u(u,d){let f=new s({canvas:u,context:d,alpha:!0,antialias:!0});f.setClearColor(0,0);let p=new i,m=new t(-1,1,1,-1,1,5e3),h=new n({vertexShader:c,fragmentShader:l}),g=new o(1,1,1),_=new r,v=new a,y;return{draw:function(t,n,r){let{width:i,height:a,baseline:o,pitch:s,yaw:c,thickness:l,depth:d}=t;(u.width!==Math.floor(i*r)||u.height!==Math.floor(a*r))&&(f.setPixelRatio(r),f.setSize(i,a,!1)),Object.assign(m,{left:-i/2,right:i/2,top:o,bottom:o-a}),m.position.set(0,1500*Math.sin(s),1500*Math.cos(s)),m.lookAt(0,0,0),m.updateProjectionMatrix(),y&&y.count===n.length||(y&&(p.remove(y),y.dispose()),y=new e(g,h,n.length),y.frustumCulled=!1,p.add(y));for(let[e,t]of n.entries()){let n=t.height/Math.cos(s);_.position.set(t.x-i/2,n/2+t.lift/Math.cos(s),t.z),_.rotation.y=c,_.scale.set(l,n,Math.max(d,.01)),_.updateMatrix(),y.setMatrixAt(e,_.matrix),y.setColorAt(e,v.setRGB(t.color[0]/255,t.color[1]/255,t.color[2]/255))}y.instanceMatrix.needsUpdate=!0,y.instanceColor&&(y.instanceColor.needsUpdate=!0),f.render(p,m)},dispose(){y?.dispose(),h.dispose(),g.dispose(),f.dispose()}}}export{u as createScene};