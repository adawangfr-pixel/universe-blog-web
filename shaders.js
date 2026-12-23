/* UNIVERSE — GLSL shaders.
   All colour is linear HDR; tone mapping happens once, in `composite`. */
(() => {
  // Noise comes from one small tiling 3D texture (built in universe.js):
  // far cheaper on the GPU than computing noise per pixel.
  const NOISE = /* glsl */`
    uniform sampler3D uNoise;
    vec4 n4(vec3 p){ return texture(uNoise, p*.25)*2.-1.; }
    float n1(vec3 p){ return texture(uNoise, p*.25).r*2.-1.; }
    const mat3 R3 = mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
    float fbm(vec3 p,int o){
      float a=.5,s=0.;
      for(int i=0;i<o;i++){ s+=a*n1(p); p=R3*p*2.03+7.1; a*=.5; }
      return s;
    }
    float ridge(vec3 p,int o){
      float a=.5,s=0.;
      for(int i=0;i<o;i++){ float v=1.-abs(n1(p))*1.7; s+=a*v*v; p=R3*p*2.07+3.7; a*=.5; }
      return s;
    }`;

  // Screen-space ribbon: a line with a hot core, a soft halo and depth-of-field.
  const RIBBON = /* glsl */`
    uniform vec2 uRes; uniform float uFocus, uWidth;
    varying float vSide, vSoft;
    vec4 ribbon(vec3 a, vec3 b, float side, float w){
      vec4 va=modelViewMatrix*vec4(a,1.), vb=modelViewMatrix*vec4(b,1.);
      // keep points in front of the camera so the projection stays finite
      va.z=min(va.z,-.3); vb.z=min(vb.z,-.3);
      vec4 ca=projectionMatrix*va, cb=projectionMatrix*vb;
      vec2 d=(cb.xy/cb.w-ca.xy/ca.w)*uRes;
      float L=length(d); d = L>1e-5 ? d/L : vec2(1.,0.);
      float blur=clamp(abs(-va.z-uFocus)/uFocus-.12,0.,1.6);
      vSoft=1.+blur*2.6; vSide=side;
      ca.xy+=vec2(-d.y,d.x)*side*w*uWidth*vSoft/uRes*ca.w*2.;
      return ca;
    }`;
  const RIBBON_F = /* glsl */`
    varying float vSide, vSoft;
    float line(){
      float x=abs(vSide);
      float core=exp(-x*x*26.), halo=exp(-x*x*4.5)*(1.-x);
      return mix(core+.16*halo, halo*.8, clamp((vSoft-1.)*.6,0.,1.))/vSoft;
    }`;

  // 4D: slow double rotation, then projection of the 3-sphere into our space.
  const FOUR_D = /* glsl */`
    uniform float uT4;
    mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
    vec4 turn4(vec4 q){
      q.xw=rot(uT4*.61+.5)*q.xw;
      q.yz=rot(uT4*.37)*q.yz;
      q.zw=rot(sin(uT4*.23)*.6)*q.zw;
      return q;
    }
    // One Hopf fibre: a circle on the 3-sphere, linked through every other one.
    vec3 hopf(float eta,float xi,float t){
      vec4 q=vec4(cos(eta)*cos(xi+t),cos(eta)*sin(xi+t),sin(eta)*cos(t),sin(eta)*sin(t));
      q=turn4(q);
      return q.xyz/(1.045-q.w);
    }`;

  window.UNIVERSE_SHADERS = {
    fullscreenV: /* glsl */`
      varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=vec4(position.xy,1.,1.); }`,

    /* ---------- deep background ---------- */
    nebulaF: /* glsl */`
      varying vec2 vUv;
      uniform vec3 uR,uU,uF,uCam; uniform vec2 uTan; uniform float uTime;
      ${NOISE}
      void main(){
        vec2 s=vUv*2.-1.;
        vec3 d=normalize(uF+uR*s.x*uTan.x+uU*s.y*uTan.y);
        float t=uTime;
        // three sheets at different apparent distances: each gets its own parallax
        vec3 pf=d*2.1+uCam*.004;
        vec3 pm=d*2.9+uCam*.011+4.;
        vec3 pn=d*1.7+uCam*.024+9.;
        // slow churning: the domain itself is being warped over time
        vec3 w=n4(pf*.8+vec3(0.,t*.011,t*.007)).xyz;
        vec3 w2=n4(pm*1.3-w*.4+vec3(t*.013,0.,-t*.009)).yzw;

        vec3 N=normalize(vec3(.62,.70,-.30));           // plane of the galactic band
        float b=dot(d,N)+w.x*.17+w2.y*.07;
        float band=exp(-b*b*9.), core=exp(-b*b*42.);

        float far=fbm(pf*1.5+w*.9+vec3(t*.006),5);
        float mid=fbm(pm*1.2+w2*.8-vec3(0.,t*.009,0.),5);
        float fil=ridge(pm*.85+w*1.1+vec3(t*.005,0.,0.),5);
        float dust=smoothstep(.02,.5,fbm(pf*2.2-w2*.7+20.,5)+core*.22-.05);
        float veil=smoothstep(-.12,.6,fbm(pn+w*.6+vec3(0.,t*.014,0.),4));

        float dens=smoothstep(-.32,.55,far);
        vec3 col=vec3(.0022,.0036,.0078);
        vec3 ember=vec3(.62,.155,.035), gold=vec3(1.,.50,.17), pale=vec3(1.,.80,.55);
        vec3 blue=vec3(.035,.13,.34), teal=vec3(.02,.25,.27), green=vec3(.05,.27,.15);

        // warm galactic river
        float warm=band*dens;
        col+=ember*warm*.17;
        col+=gold*core*pow(dens,1.6)*.21;
        col+=pale*core*pow(fil,4.)*.23;
        // cool clouds either side
        float cool=(1.-band*.8);
        float side=smoothstep(-.5,.6,dot(d,vec3(.85,-.25,.1))+w.y*.6);
        float cl=smoothstep(-.12,.6,mid);
        col+=mix(blue,teal,side)*cl*cool*.30;
        col+=green*pow(cl,1.7)*smoothstep(.0,.6,w2.x+.18)*cool*.34;
        col+=mix(blue,teal,side)*pow(fil,5.)*cool*.55;
        col+=vec3(.10,.09,.26)*pow(cl,2.)*smoothstep(0.,.7,-w.z)*.20;
        // absorbing lanes + near veil
        col*=1.-dust*band*.80;
        col+=mix(vec3(.030,.034,.050),vec3(.055,.028,.018),band)*veil*.22;
        // slow light breathing across the clouds
        col*=1.+.16*sin(t*.11+far*7.+b*3.);
        gl_FragColor=vec4(1.7*col/(1.+dot(col,vec3(.5)))*step(0.,col),1.);
      }`,
    skyF: /* glsl */`
      varying vec2 vUv; uniform sampler2D uTex; uniform float uAmt;
      void main(){ gl_FragColor=vec4(texture2D(uTex,vUv).rgb*uAmt,1.); }`,

    /* ---------- stars: real positions in depth, so parallax is genuine ---------- */
    starsV: /* glsl */`
      attribute vec3 aCol; attribute vec3 aP; // size, phase, twinkle speed
      uniform float uTime,uPx,uAmt; varying vec3 vC;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;
        float tw=.76+.24*sin(uTime*aP.z+aP.y);
        float s=aP.x*uPx, c=max(s,1.4);
        gl_PointSize=c*2.2;
        vC=aCol*tw*uAmt*(s*s)/(c*c);
      }`,
    starsF: /* glsl */`
      varying vec3 vC;
      void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.)discard;
        gl_FragColor=vec4(vC*(exp(-r*9.)+.10*(1.-r)),1.); }`,

    /* ---------- dust around the camera, melting into soft discs when close ---------- */
    dustV: /* glsl */`
      attribute vec3 aP; uniform float uTime,uPx,uAmt; uniform vec3 uBox;
      varying vec4 vC; varying float vB;
      void main(){
        vec3 p=position*uBox+vec3(sin(uTime*.05+aP.y*6.),cos(uTime*.04+aP.x*9.),0.)*1.4
              +vec3(uTime*.22,uTime*.09,-uTime*.12)*(.5+aP.z);
        p=mod(p-cameraPosition,uBox)-uBox*.5+cameraPosition;
        vec4 mv=viewMatrix*vec4(p,1.); float z=-mv.z;
        gl_Position=projectionMatrix*mv;
        float near=smoothstep(12.,2.,z); vB=near;
        float s=(.05+.09*aP.x)*uPx*30./max(z,.5)*(1.+near*2.2);
        gl_PointSize=clamp(s,1.5,uPx*46.);
        float a=smoothstep(1.,4.,z)*(1.-smoothstep(uBox.z*.3,uBox.z*.5,z))/(1.+near*9.);
        float lit=1./(1.+dot(p,p)*.006);
        vC=vec4(mix(vec3(.28,.42,.62),vec3(1.,.62,.32),clamp(lit*1.5+aP.y*.3,0.,1.)),
                a*uAmt*(.35+lit)*(.6+.4*sin(uTime*(.4+aP.z)+aP.y*20.)));
      }`,
    dustF: /* glsl */`
      varying vec4 vC; varying float vB;
      void main(){ float r=length(gl_PointCoord*2.-1.); if(r>1.)discard;
        float g=mix(exp(-r*r*5.), smoothstep(1.,.72,r)*(.65+.35*r), vB);
        gl_FragColor=vec4(vC.rgb*vC.a*g,1.); }`,

    /* ---------- asteroid / ember belt with Keplerian shear ---------- */
    beltV: /* glsl */`
      attribute vec4 aP; // radius, angle, height, size
      uniform float uTime,uPx,uAmt; varying vec3 vC;
      void main(){
        float a=aP.y+uTime*2.6/pow(aP.x,1.5);
        vec3 p=vec3(cos(a)*aP.x,aP.z,sin(a)*aP.x);
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
        gl_PointSize=max(aP.w*uPx*34./-mv.z,1.4);
        vC=mix(vec3(.9,.52,.26),vec3(.30,.50,.62),fract(aP.w*37.))*uAmt*(.35+.65*fract(aP.y*91.));
      }`,

    /* ---------- the linked circles ---------- */
    fibreV: /* glsl */`
      attribute vec4 aF; // eta, xi, random, brightness
      uniform float uSpread,uScale,uTime; varying float vT,vA,vR; varying vec3 vP;
      ${RIBBON}${FOUR_D}
      void main(){
        // while blooming, fibres fan out from a few shared strands
        float eta=mix(.7854,aF.x,uSpread);
        float xi=mix(floor(aF.y/1.5708)*1.5708,aF.y,uSpread);
        float t=position.x*6.28319;
        vec3 a=hopf(eta,xi,t)*uScale, b=hopf(eta,xi,t+.012)*uScale;
        vT=position.x; vA=aF.w; vR=aF.z; vP=a;
        gl_Position=ribbon(a,b,position.y,1.);
      }`,
    fibreF: /* glsl */`
      varying float vT,vA,vR; varying vec3 vP; uniform float uAmt,uScale,uTime;
      ${RIBBON_F}
      void main(){
        float r=length(vP)/uScale;
        float fade=exp(-r*r*.055)*smoothstep(9.,4.,r);
        // light running along the thread
        float run=pow(.5+.5*sin((vT+vR)*6.28319*2.-uTime*(.35+vR*.4)),14.);
        vec3 c=mix(vec3(.40,.47,1.),vec3(.78,.86,1.),smoothstep(.2,1.5,r));
        c=mix(c,vec3(1.,.66,.40),smoothstep(.2,-2.2,vP.y/uScale)*.75);
        gl_FragColor=vec4(c*line()*fade*vA*(.55+1.6*run)*uAmt,1.);
      }`,
    beadsV: /* glsl */`
      attribute vec4 aF; attribute float aS;
      uniform float uSpread,uScale,uTime,uPx,uAmt,uFocus; varying vec3 vC; varying float vB;
      ${FOUR_D}
      void main(){
        float eta=mix(.7854,aF.x,uSpread), xi=mix(floor(aF.y/1.5708)*1.5708,aF.y,uSpread);
        vec3 p=hopf(eta,xi,aF.z*6.28319+uTime*(.03+.05*aF.w))*uScale;
        vec4 mv=modelViewMatrix*vec4(p,1.); float z=-mv.z;
        gl_Position=projectionMatrix*mv; if(z<1.) gl_Position=vec4(2.,2.,2.,1.);
        float blur=clamp(abs(z-uFocus)/uFocus-.15,0.,1.); vB=blur;
        gl_PointSize=clamp(aS*uPx*(2.2+blur*13.),1.5,uPx*34.);
        float r=length(p)/uScale;
        vC=mix(vec3(.62,.70,1.),vec3(1.,.84,.66),aF.w)*uAmt*exp(-r*r*.05)/(1.+blur*blur*34.);
      }`,

    /* ---------- point > line > square > cube > tesseract > 3-sphere ---------- */
    tessCommon: /* glsl */`
      uniform vec4 uGrow; uniform float uPress,uTS,uSpin;
      vec3 tess(vec4 q){
        q*=uGrow;
        q.xz=rot(uSpin)*q.xz; q.yz=rot(.42)*q.yz;
        q.xw=rot(uPress*.75+uSpin*.4*uGrow.w)*q.xw; q.zw=rot(uPress*.35)*q.zw;
        vec4 s=normalize(q+1e-5)*1.0;
        q=mix(q*.5,s,uPress);
        return q.xyz/(mix(1.9,1.10,uPress)-q.w)*mix(1.9,1.,uPress)*uTS;
      }`,
    edgeV(){ return /* glsl */`
      attribute vec4 aA,aB; attribute float aW; varying float vA;
      ${RIBBON}${FOUR_D}${this.tessCommon}
      void main(){
        vec4 p=mix(aA,aB,position.x), q=mix(aA,aB,position.x+.02);
        vec3 a=tess(p), b=tess(q);
        vA=aW<0.? uGrow.w : 1.;
        gl_Position=ribbon(a,b,position.y,1.7);
      }`; },
    edgeF: /* glsl */`
      varying float vA; uniform float uAmt; ${RIBBON_F}
      void main(){ gl_FragColor=vec4(vec3(.86,.94,1.)*line()*vA*uAmt,1.); }`,
    nodeV(){ return /* glsl */`
      attribute vec4 aA; uniform float uPx,uAmt; varying vec3 vC; varying float vB;
      ${FOUR_D}${this.tessCommon}
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(tess(aA),1.);
        gl_PointSize=uPx*46.*(1.-.5*uPress); vB=0.; vC=vec3(.86,.95,1.)*uAmt;
      }`; },
    glowF: /* glsl */`
      varying vec3 vC; varying float vB;
      void main(){ float r=length(gl_PointCoord*2.-1.); if(r>1.)discard;
        float g=exp(-r*r*22.)+.22*exp(-r*r*4.)*(1.-r);
        gl_FragColor=vec4(vC*mix(g,smoothstep(1.,.5,r),vB),1.); }`,

    /* ---------- sun ---------- */
    sphereV: /* glsl */`
      varying vec3 vO,vN,vW;
      void main(){ vO=position; vec4 w=modelMatrix*vec4(position*1.,1.); vW=w.xyz;
        vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
    sunF: /* glsl */`
      varying vec3 vO,vN,vW; uniform float uTime,uPulse,uAmt; ${NOISE}
      void main(){
        vec3 p=normalize(vO), V=normalize(cameraPosition-vW);
        float mu=clamp(dot(normalize(vN),V),0.,1.), t=uTime;
        vec3 w=n4(p*1.4+vec3(0.,t*.03,0.)).xyz;
        vec3 q=p*3.2+w*1.1;
        float big=fbm(q+vec3(t*.05,-t*.03,t*.02),4);
        float cells=ridge(p*6.5+w*1.7+vec3(-t*.05,t*.07,0.),4);   // convection
        float veins=pow(ridge(q*1.15-vec3(t*.04,0.,t*.05),4),3.);
        float spots=smoothstep(.20,.46,fbm(p*2.1-w*.5+vec3(t*.012)+11.,4));
        float h=.36+big*.95+(cells-.5)*.72+veins*.42;
        h=(h-.42)*1.5+.36; h*=1.-spots*.8;
        h=clamp(h,0.,1.4);
        vec3 c=mix(vec3(.42,.030,.003),vec3(1.35,.25,.022),smoothstep(0.,.42,h));
        c=mix(c,vec3(1.65,.52,.075),smoothstep(.35,.78,h));
        c=mix(c,vec3(2.7,1.75,.80),smoothstep(.75,1.25,h));
        c*=mix(.50,1.12,pow(mu,.55));                             // limb darkening
        c+=vec3(1.5,.34,.05)*pow(1.-mu,3.2)*1.1;                  // chromosphere rim
        gl_FragColor=vec4(c*uPulse*uAmt,1.);
      }`,
    billV: /* glsl */`
      varying vec2 vQ; uniform float uSize;
      void main(){ vQ=position.xy*2.;
        vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.); mv.xy+=position.xy*2.*uSize;
        gl_Position=projectionMatrix*mv; }`,
    coronaF: /* glsl */`
      varying vec2 vQ; uniform float uTime,uPulse,uAmt,uRad,uSize; ${NOISE}
      void main(){
        float q=length(vQ); if(q>1.)discard;
        float r=q*uSize/uRad, t=uTime; vec2 e=vQ/max(q,1e-4);
        float x=max(r-.97,0.);
        // streamers: noise that is stretched radially and flows outward
        vec3 w=n4(vec3(e*1.1,r*.35-t*.06)).xyz;
        float st=fbm(vec3(e*2.4+w.xy*.35,r*.42-t*.085),4);
        float fine=ridge(vec3(e*5.+w.yz*.4,r*.5-t*.12),3);
        float tongues=pow(clamp(ridge(vec3(e*2.2+w.xy*.5,r*1.5-t*.07)+5.,4),0.,1.),3.5);
        float ed=1.-smoothstep(.45,1.,q);
        float glow=exp(-x*3.1)*.62+.105/(1.+x*x*1.5);
        float stream=exp(-x*(1.25-st*1.1))*(.10+.62*max(st+.18,0.))*(.55+.7*fine);
        float flare=tongues*exp(-x*4.6)*1.7;
        vec3 c=vec3(1.,.44,.12)*glow+vec3(1.,.56,.22)*stream+vec3(1.7,.42,.07)*flare;
        c*=smoothstep(.90,1.0,r)*.9+.1;
        gl_FragColor=vec4(c*ed*uPulse*uAmt,1.);
      }`,

    /* ---------- planets ---------- */
    planetF: /* glsl */`
      varying vec3 vO,vN,vW;
      uniform int uType; uniform vec3 uA,uB,uC,uGlow; uniform float uTime,uSeed,uPulse,uAmt,uHover;
      ${NOISE}
      vec2 surf(vec3 p){ // x: height, y: secondary mask
        vec3 s=p+uSeed;
        if(uType==0){ // honey: slow viscous bands
          vec3 w=n4(s*1.1+uTime*.012).xyz;
          float b=sin((p.y+w.x*.16+w.y*.07*n1(s*3.))*15.)*.5+.5;
          return vec2(.25+.5*b+.35*fbm(s*3.+w,4), fbm(vec3(s.x*1.5,s.y*7.,s.z*1.5)+w,4));
        } else if(uType==1){ // cratered copper, half veiled
          float f=fbm(s*1.5,5), c=0.;
          for(int i=0;i<3;i++){ float k=2.2+float(i)*2.3; float v=n1(s*k+float(i)*9.);
            c+=(smoothstep(.34,.42,v)-smoothstep(.42,.60,v)*1.7)*.34/float(i+1); }
          return vec2(.5+f*1.1+c, fbm(s*3.7,4));
        } else if(uType==2){ // ocean parted by two diverging channels
          vec3 w=n4(s*1.3).xyz; float f=.5+fbm(s*1.35+w*.35,5)*1.25;
          float x=p.x+w.y*.13, y=p.y; float sp=smoothstep(-.35,.8,y)*.62;
          float path=min(abs(x-sp),abs(x+sp))+ (p.z<0.?.0:.0);
          return vec2(f, 1.-smoothstep(.015,.075,path));
        } else if(uType==3){ // dark crust with violet fissures
          float r=ridge(s*1.15+n4(s*.9).xyz*.45,5);
          return vec2(.35+fbm(s*2.4,4)*.8, smoothstep(.70,.93,r));
        }
        // 4: rose giant with one great eye
        vec3 w=n4(s*1.2+uTime*.01).xyz;
        vec3 E=normalize(vec3(.35,.10,.93)); vec3 d=p-E; d.y*=1.55; float k=length(d);
        float sw=exp(-k*k*9.);
        float b=sin((p.y+w.x*.07*(1.+sw*2.))*19.+sw*7.)*.5+.5;
        float eye=smoothstep(.36,.30,k)*(.45+.55*sin(k*62.-uTime*.35+atan(d.y,d.x)*2.));
        float pupil=smoothstep(.115,.075,k);
        return vec2(.30+.45*b*(1.-sw*.6)+.3*fbm(s*3.2+w,4)+eye*.35, eye-pupil*2.5);
      }
      void main(){
        vec3 p=normalize(vO), N=normalize(vN), V=normalize(cameraPosition-vW), L=normalize(-vW);
        vec2 h=surf(p);
        if(uType==1||uType==2||uType==3){ // relief
          vec3 T=normalize(cross(N,vec3(.02,1.,.01))), B=cross(N,T);
          vec3 to=normalize(cross(p,vec3(.02,1.,.01))), bo=cross(p,to);
          float e=.012, hx=surf(normalize(p+to*e)).x-h.x, hy=surf(normalize(p+bo*e)).x-h.x;
          N=normalize(N-(T*hx+B*hy)*(uType==2?3.:uType==1?3.4:6.)*.9);
        }
        float x=clamp(h.x,0.,1.);
        vec3 c=x<.5?mix(uA,uB,x*2.):mix(uB,uC,x*2.-1.);
        c*=.80+.55*(.5+fbm(p*11.+uSeed,4));                              // fine grain, visible in close-up
        vec3 em=vec3(0.); float spec=0.;
        if(uType==0) c*=.82+.45*h.y;
        if(uType==1) c*=.78+.6*h.y;
        if(uType==2){ float sea=smoothstep(.60,.48,h.x); c=mix(c,uA*(.7+.5*x),sea); spec=sea;
          c=mix(c,uC*1.1,h.y*.8); em=uGlow*h.y*.20;
          float cl=smoothstep(.06,.42,fbm(p*vec3(1.6,3.,1.6)+uSeed*2.+vec3(uTime*.012,0.,0.),5)); c=mix(c,vec3(.82,.93,1.),cl*.72); }
        if(uType==3){ em=uGlow*h.y*(1.15+.35*sin(uTime*.6+p.x*5.)); c*=1.-h.y*.6; }
        if(uType==4){ c=mix(c,uC,clamp(h.y,0.,1.)*.55); c*=mix(1.,.10,clamp(-h.y*.7,0.,1.)); }
        float nl=dot(N,L), dif=smoothstep(-.10,1.,nl);
        vec3 sun=vec3(1.,.87,.72)*2.0*uPulse;
        float fr=pow(1.-clamp(dot(normalize(vN),V),0.,1.),3.);
        vec3 col=c*(sun*dif+vec3(.040,.058,.095));
        col+=c*vec3(1.,.35,.12)*exp(-pow(nl*5.,2.))*.30;                  // warm terminator
        col+=spec*pow(max(dot(reflect(-L,N),V),0.),38.)*sun*.55;
        col+=uGlow*fr*(.12+.55*smoothstep(-.35,.7,dot(normalize(vN),L)))*(1.+uHover*.9);
        gl_FragColor=vec4((col+em)*uAmt,1.);
      }`,
    atmoF: /* glsl */`
      varying vec3 vO,vN,vW; uniform vec3 uGlow; uniform float uAmt,uHover,uPulse;
      void main(){
        vec3 v=normalize(vW-cameraPosition), N=normalize(vN);
        float d=clamp(dot(N,v),0.,1.);
        float a=pow(smoothstep(0.,.53,d),3.0);
        float lit=.28+.95*smoothstep(-.5,.8,dot(N,normalize(-vW)));
        gl_FragColor=vec4(uGlow*a*lit*(.50+uHover*.9)*uPulse*uAmt,1.);
      }`,
    ringF: /* glsl */`
      varying vec3 vO,vN,vW; uniform vec3 uGlow,uPos; uniform float uAmt,uPulse,uRad; ${NOISE}
      void main(){
        float r=length(vO.xy), x=(r-1.42)/.95;
        float g=.5+.5*n1(vec3(r*9.,.3,.7)); g*=.45+.75*(.5+.5*n1(vec3(r*31.,2.,1.)));
        float a=g*smoothstep(0.,.10,x)*smoothstep(1.,.72,x)*(1.-.85*smoothstep(.035,.0,abs(x-.62)));
        // planet's shadow falling across the ring
        vec3 L=normalize(vW), q=vW-uPos; float al=dot(q,L); float off=length(q-L*al);
        float sh=al>0.?smoothstep(uRad*.92,uRad*1.12,off):1.;
        gl_FragColor=vec4(mix(uGlow,vec3(1.,.82,.72),.45)*a*sh*uPulse*uAmt*.72,a*.8*uAmt);
      }`,
    orbitV: /* glsl */`
      uniform vec3 uP,uQ; uniform float uAx,uBx,uE; varying float vT;
      ${RIBBON}
      vec3 at(float t){ return uP*(cos(t)-uE)*uAx+uQ*sin(t)*uBx; }
      void main(){ float t=position.x*6.28319; vT=t;
        gl_Position=ribbon(at(t),at(t+.01),position.y,1.15); }`,
    orbitF: /* glsl */`
      varying float vT; uniform vec3 uColor; uniform float uHead,uDraw,uAmt,uHover,uTime,uGap;
      ${RIBBON_F}
      void main(){
        float back=mod(uHead-vT,6.28319);                // angle behind the planet
        float gap=smoothstep(uGap*.9,uGap*1.7,min(back,6.28319-back)); // stop short of the globe
        float trail=exp(-back*1.55);
        float drawn=smoothstep(uDraw*6.4,uDraw*6.4-.35,back);
        vec3 c=mix(vec3(.20,.42,.58),uColor,.25+.75*trail);
        float glint=pow(.5+.5*sin(vT*3.-uTime*.35),24.)*.35;
        gl_FragColor=vec4(c*line()*(.17+.62*trail*trail+.10*trail+glint+uHover*.55)*drawn*gap*uAmt,1.);
      }`,

    /* ---------- post ---------- */
    downF: /* glsl */`
      varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uPxl; uniform float uFirst;
      vec3 s(vec2 o){ vec3 c=min(texture2D(uTex,vUv+o*uPxl).rgb,vec3(24.));
        if(uFirst>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.10,1.1,l); } return c; }
      void main(){ vec3 c=s(vec2(0.))*4.+s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.))
        +(s(vec2(-2.,0.))+s(vec2(2.,0.))+s(vec2(0.,2.))+s(vec2(0.,-2.)))*.5;
        gl_FragColor=vec4(c/10.,1.); }`,
    upF: /* glsl */`
      varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uPxl; uniform float uGain;
      void main(){ vec3 c=texture2D(uTex,vUv).rgb*4.; vec2 e=uPxl;
        c+=(texture2D(uTex,vUv+vec2(e.x,0.)).rgb+texture2D(uTex,vUv-vec2(e.x,0.)).rgb+texture2D(uTex,vUv+vec2(0.,e.y)).rgb+texture2D(uTex,vUv-vec2(0.,e.y)).rgb)*2.;
        c+=texture2D(uTex,vUv+e).rgb+texture2D(uTex,vUv-e).rgb+texture2D(uTex,vUv+vec2(e.x,-e.y)).rgb+texture2D(uTex,vUv+vec2(-e.x,e.y)).rgb;
        gl_FragColor=vec4(c/16.*uGain,1.); }`,
    compositeF: /* glsl */`
      varying vec2 vUv; uniform sampler2D uTex,uBloom; uniform float uTime,uBloomAmt,uAsp;
      float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      vec3 aces(vec3 x){ return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){
        vec2 c=vUv-.5; float r2=dot(c*vec2(min(uAsp,1.6)/1.3,1.),c*vec2(min(uAsp,1.6)/1.3,1.));
        vec2 ca=c*r2*.006;                                // faint lens dispersion at the edges
        vec3 col=vec3(texture2D(uTex,vUv-ca).r,texture2D(uTex,vUv).g,texture2D(uTex,vUv+ca).b);
        col+=texture2D(uBloom,vUv).rgb*uBloomAmt;
        col*=1.-smoothstep(.12,.62,r2)*.62;
        col=aces(col*1.12);
        col=pow(col,vec3(1./2.2));
        col+=(hash(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.022; // film grain, also hides banding
        gl_FragColor=vec4(col,1.);
      }`
  };
})();
