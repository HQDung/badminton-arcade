// The fourth color component is a rigid-part ID, not opacity.
export const lagoonShader = {
  vertexSource: `
    precision highp float;
    attribute vec3 position;
    attribute vec3 normal;
    attribute vec4 color;
    uniform mat4 worldViewProjection, world;
    uniform float clock, struggle, clampClaws, tailFlick, bossStyle;
    varying vec3 albedo, face;
    varying float glow;
    mat2 turn(float a) {
      float c = cos(a), s = sin(a);
      return mat2(c,s,-s,c);
    }
    void main() {
      vec2 cell = floor(position.xy / 4.0 + 0.5);
      float id = cell.x - 4.0*cell.y;
      if (world[3].y < -15.) id = 16. + world[3].x * 0.25;
      bool swimming = id < 7. || id == 16. || id == 17. || id == 19.;
      vec3 p = position - vec3(cell*4.0,0.);
      vec3 n = normal;
      float phase = clock*6.0 + id*1.71;
      // Long koi sweeps, slow grouper dives, river sprints, 400 ms disco beats, and per-boss voyage styles.
      if (id == 3. || (id == 17. && bossStyle == 3.)) phase = 4.3*clock + 0.55*sin(clock*2.);
      if (id == 4. || (id == 17. && (bossStyle == 9. || bossStyle == 13.))) phase = 3.4*clock + struggle*sin(clock*5.);
      if (id == 5. || (id == 17. && (bossStyle == 5. || bossStyle == 14.))) phase = 8.5*clock + 1.1*sin(clock*3.);
      if (id == 6.) phase = clock*7.853982;
      if (id == 17. && (bossStyle == 11. || bossStyle == 12.)) phase = 5.2*clock + 0.7*sin(clock*2.4);
      if (id == 17. && bossStyle == 15.) phase = 3.8*clock + 0.85*sin(clock*1.8);
      float beat = sin(phase);
      if ((id == 3. || id == 17.) && (struggle > 0. || bossStyle == 12. || bossStyle == 15.)) {
        float amp = bossStyle == 12. ? 0.22 : bossStyle == 15. ? 0.26 : 0.18;
        float freq = bossStyle == 12. ? 4.2 : bossStyle == 15. ? 2.8 : 3.5;
        float wave = clock * (bossStyle == 5. ? 11. : 8.) + sin(clock*4.);
        p.z += amp * max(struggle, bossStyle == 12. || bossStyle == 15. ? 0.38 : 0.) * sin(wave + p.x * freq);
        if (id == 3. && struggle > 0.) beat = sin(wave - 1.2);
      }
      float joint = color.a;
      glow = 0.;
      if (joint == 1.) {
        float sweep = id == 17. && tailFlick > 0. ? sin(tailFlick*3.14159) : beat;
        mat2 tail = turn(sweep*(0.75+(id >= 3. ? struggle*0.35 : 0.)));
        p.xz = tail*(p.xz+vec2(0.7,0.))-vec2(0.7,0.);
        n.xz = tail*n.xz;
      } else if (joint == 2.) {
        mat2 fin = turn(0.16+0.38*sin(phase+1.4));
        p.xy = fin*(p.xy+vec2(0.1))+vec2(-0.1);
        n.xy = fin*n.xy;
      } else if (joint == 3.) {
        mat2 lid = turn(-0.54*pow(max(0.,sin(clock*3.0)),3.));
        p.yz = lid*(p.yz-vec2(0.22,-0.65))+vec2(0.22,-0.65);
        n.yz = lid*n.yz;
      } else if (joint == 4.) {
        p.xy = turn(clock*5.)*(p.xy-vec2(0.,1.37))+vec2(0.,1.37);
        glow = 0.42+0.25*beat;
      } else if (joint == 5.) {
        p.xy = turn(-clock*2.0)*p.xy;
        n.xy = turn(-clock*2.0)*n.xy;
      } else if (joint == 6.) {
        float arm = floor(p.x/0.42+0.5);
        p.y += 0.17*sin(phase+arm*1.8);
        p.x += 0.10*cos(phase+arm);
      } else if (joint == 7.) {
        p.x += 0.065*beat;
      } else if (joint == 8.) {
        glow = 0.38+0.26*beat;
      } else if (joint == 10.) {
        mat2 flap = turn(sign(p.x)*0.42*beat);
        p.yz = flap*p.yz;
        n.yz = flap*n.yz;
      } else if (joint == 11.) {
        float side = sign(p.x);
        vec2 hinge = vec2(side*0.77,-0.18);
        mat2 grab = turn(side*(0.21+0.26*beat+clampClaws*0.78));
        p.xy = grab*(p.xy-hinge)+hinge;
        n.xy = grab*n.xy;
      } else if (joint == 9. && clock > 0. && id < 16.) {
        float blink = smoothstep(0.988,1.0,cos(clock+id*2.4));
        float eyeY = id == 4. ? 0.14 : 0.08;
        p.y = mix(p.y,eyeY,blink*0.88);
      }
      mat2 yaw = turn(swimming ? 0.21+beat*0.18 : 0.3*sin(phase*0.5));
      #ifdef GEAR_ATLAS
        // Keep the same view across the frog, glove and claw pose cells.
        if (id >= 8.) yaw = turn(-0.07);
      #endif
      mat2 pitch = turn(swimming ? -0.16 : -0.24);
      p.xz = yaw*p.xz;
      n.xz = yaw*n.xz;
      p.yz = pitch*p.yz;
      n.yz = pitch*n.yz;
      if (id == 13.) {
        p.xy = turn(clock*2.0)*p.xy;
        n.xy = turn(clock*2.0)*n.xy;
      }
      if ((id >= 3. && id <= 6.) || id == 17.) {
        float tilt = id == 3. || (id == 17. && bossStyle == 3.) ? 0.14*sin(phase*0.5) :
          id == 4. || (id == 17. && bossStyle == 9.) ? -0.19*max(beat,0.) :
          id == 5. || (id == 17. && bossStyle == 5.) ? 0.11*cos(phase) :
          id == 17. && bossStyle == 14. ? 0.22*sin(phase*0.7) :
          id == 17. && bossStyle == 15. ? 0.18*sin(phase*0.6) : 0.14*beat;
        mat2 roll = turn(tilt*(1.+0.6*struggle));
        p.xy = roll*p.xy;
        n.xy = roll*n.xy;
      }
      face = n;
      albedo = color.rgb;
      gl_Position = worldViewProjection*vec4(p+vec3(cell*4.0,0.),1.);
    }`,
  fragmentSource: `
    precision highp float;
    varying vec3 albedo, face;
    varying float glow;
    uniform float night;
    void main() {
      vec3 n = normalize(face);
      vec3 key = normalize(vec3(-0.46,0.74,0.62));
      float diffuse = max(dot(n,key),0.);
      float rim = pow(1.-clamp(n.z,0.,1.),3.);
      float gloss = pow(max(dot(n,normalize(key+vec3(0.,0.,1.))),0.),24.);
      vec3 tint = mix(vec3(1.,0.94,0.88),vec3(0.68,0.92,1.15),night);
      vec3 c = albedo*(vec3(0.22,0.26,0.36)+tint*diffuse+glow);
      c += vec3(0.32,0.86,1.)*rim*max(n.y,0.)*0.62 + gloss*0.14;
      c *= 0.64+0.36*smoothstep(0.0,0.55,n.z);
      gl_FragColor = vec4(pow(max(c,vec3(0.)),vec3(0.4545)),1.);
    }`,
}
