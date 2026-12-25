// The fourth color component is a rigid-part ID, not opacity.
export const lagoonShader = {
  vertexSource: `
    precision highp float;
    attribute vec3 position;
    attribute vec3 normal;
    attribute vec4 color;
    #ifdef FISH_RIG
    attribute float fishSegment;
    uniform vec4 rigPivotAngles[48], rigAxisParents[48];
    uniform vec3 rigRoots[7];
    vec3 jointRotate(vec3 v, vec3 axis, float a) {
      return v*cos(a)+cross(axis,v)*sin(a)+axis*dot(axis,v)*(1.-cos(a));
    }
    #else
    const float fishSegment=0.;
    #endif
    uniform mat4 worldViewProjection, world;
    uniform float clock, struggle, clampClaws, tailFlick, bossStyle, valveHeat, gearStep, platesLeft, sailLift, armSpread;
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
      if (id == 17. && bossStyle == 16.) phase = 3.6*clock + 0.5*sin(clock*1.9);
      if (id == 17. && bossStyle == 17.) phase = 4.8*clock;
      if (id == 17. && bossStyle == 18.) phase = 4.2*clock + 0.4*sin(clock*1.6);
      if (id == 17. && bossStyle == 19.) phase = 5.0*clock + 0.75*sin(clock*2.1);
      if (id == 17. && bossStyle == 20.) phase = 3.5*clock + 0.55*sin(clock*1.5);
      float beat = sin(phase);
      if ((id == 3. || id == 17.) && (struggle > 0. || bossStyle == 12. || bossStyle == 15.) && bossStyle < 16.) {
        float amp = bossStyle == 12. ? 0.22 : bossStyle == 15. ? 0.26 : 0.18;
        float freq = bossStyle == 12. ? 4.2 : bossStyle == 15. ? 2.8 : 3.5;
        float wave = clock * (bossStyle == 5. ? 11. : 8.) + sin(clock*4.);
        p.z += amp * max(struggle, bossStyle == 12. || bossStyle == 15. ? 0.38 : 0.) * sin(wave + p.x * freq);
        if (id == 3. && struggle > 0.) beat = sin(wave - 1.2);
      }
      float joint = color.a;
      vec3 matColor = color.rgb;
      glow = 0.;
      if (fishSegment < .5 && joint == 1.) {
        float sweep = id == 17. && tailFlick > 0. ? sin(tailFlick*3.14159) : beat;
        mat2 tail = turn(sweep*(0.75+(id >= 3. ? struggle*0.35 : 0.)));
        p.xz = tail*(p.xz+vec2(0.7,0.))-vec2(0.7,0.);
        n.xz = tail*n.xz;
      } else if (fishSegment < .5 && joint == 2.) {
        if (id == 17. && bossStyle == 19.) {
          float w = clamp((p.y - 0.15) / 0.7, 0., 1.);
          p.y += (0.16 * sailLift + (clock > 0. ? 0.04 * beat : 0.)) * w;
        } else {
          mat2 fin = turn(0.16+0.38*sin(phase+1.4));
          p.xy = fin*(p.xy+vec2(0.1))+vec2(-0.1);
          n.xy = fin*n.xy;
        }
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
      } else if (fishSegment < .5 && joint == 7.) {
        p.x += 0.065*beat;
      } else if (joint == 8.) {
        glow = 0.38+0.26*beat;
      } else if (joint == 10.) {
        if (id == 17. && bossStyle == 18.) {
          float w = clamp((-p.x - 0.35) / 1.0, 0., 1.);
          p.y += 0.22 * w * (clock > 0. ? beat : 0.);
        } else {
          mat2 flap = turn(sign(p.x)*0.42*beat);
          p.yz = flap*p.yz;
          n.yz = flap*n.yz;
        }
      } else if (joint == 11.) {
        float side = sign(p.x);
        vec2 hinge = vec2(side*0.77,-0.18);
        mat2 grab = turn(side*(0.21+0.26*beat+clampClaws*0.78));
        p.xy = grab*(p.xy-hinge)+hinge;
        n.xy = grab*n.xy;
      } else if (joint == 12.) {
        if (id == 17. && bossStyle == 16.) {
          if (valveHeat >= 0.995) {
            matColor = vec3(1.0, 0.11, 0.03);
            glow = 0.48 + (clock > 0. ? 0.18 * beat : 0.);
          } else if (valveHeat >= 0.6) {
            float k = clamp((valveHeat - 0.6) / 0.4, 0., 1.);
            matColor = mix(vec3(1.0, 0.44, 0.05), vec3(1.0, 0.22, 0.03), k);
            glow = 0.22 + 0.18 * k;
          } else if (valveHeat > 0.05) {
            matColor = mix(matColor, vec3(0.95, 0.42, 0.08), valveHeat * 0.4);
          }
        }
      } else if (joint == 13. || joint == 14.) {
        if (id == 17. && bossStyle == 17.) {
          vec2 gp = p.xy - vec2(-0.12, 0.0);
          float gr = length(gp);
          float ga = degrees(atan(gp.y, gp.x));
          float targetAng = mod(gearStep * 60.0 + 180.0, 360.0) - 180.0;
          float diff = abs(mod(ga - targetAng + 540.0, 360.0) - 180.0);
          if (gr > 0.46 && diff <= 16.0) {
            matColor = vec3(0.16, 0.22, 0.34);
            glow = 0.22;
          } else if (joint == 14.) {
            matColor = vec3(0.64, 0.26, 0.055);
          }
        }
      } else if (joint == 15.) {
        if (id == 17. && bossStyle == 20. && p.y > 0.10) {
          float grp = p.x < -0.15 ? 0. : p.x <= 0.15 ? 1. : 2.;
          if (grp >= platesLeft) matColor = vec3(0.22, 0.04, 0.58);
        }
      } else if (joint >= 16. && joint <= 19.) {
        float pair = joint - 16.;
        float outerFirst = abs(pair - 1.5) > 1. ? clamp(armSpread * 1.3, 0., 1.) : clamp((armSpread - 0.18) * 1.22, 0., 1.);
        float sway = clock > 0. ? (1. - 0.4 * outerFirst) * 2.5 * sin(phase + pair * 1.2) : 0.;
        float deg = (-15. + pair * 10.) * outerFirst + sway;
        float w = clamp((-0.12 - p.y) / 0.85, 0., 1.);
        mat2 fan = turn(radians(deg * w));
        p.xy = fan * (p.xy - vec2(0., -0.12)) + vec2(0., -0.12);
        n.xy = fan * n.xy;
      } else if (joint == 9. && clock > 0. && id < 16.) {
        float blink = smoothstep(0.988,1.0,cos(clock+id*2.4));
        float eyeY = id == 4. ? 0.14 : 0.08;
        p.y = mix(p.y,eyeY,blink*0.88);
      }
      #ifdef FISH_RIG
      if (fishSegment > .5) {
        int segment=int(fishSegment+.5);
        for (int depth=0;depth<4;depth++) {
          if (segment>0) {
            vec3 pivot=rigPivotAngles[segment].xyz;
            p=pivot+jointRotate(p-pivot,rigAxisParents[segment].xyz,rigPivotAngles[segment].w);
            n=jointRotate(n,rigAxisParents[segment].xyz,rigPivotAngles[segment].w);
            segment=int(rigAxisParents[segment].w+.5);
          }
        }
        vec3 root=rigRoots[int(id+.5)];
        p.xy=turn(root.x+root.y)*p.xy;n.xy=turn(root.x+root.y)*n.xy;
        p.y+=root.z;
      }
      #endif
      mat2 yaw = turn(swimming ? 0.21+(fishSegment > .5 ? 0. : beat*0.18) : 0.3*sin(phase*0.5));
      if (id == 17. && bossStyle >= 16.) {
        yaw = turn(clock > 0. ? 0.16 + beat * 0.10 : 0.0);
      }
      #ifdef GEAR_ATLAS
        // Keep the same view across the frog, glove and claw pose cells.
        if (id >= 8.) yaw = turn(-0.07);
      #endif
      mat2 pitch = turn(swimming ? -0.16 : -0.24);
      if (id == 17. && bossStyle >= 16.) pitch = turn(clock > 0. ? -0.12 : 0.0);
      p.xz = yaw*p.xz;
      n.xz = yaw*n.xz;
      p.yz = pitch*p.yz;
      n.yz = pitch*n.yz;
      if (id == 13.) {
        p.xy = turn(clock*2.0)*p.xy;
        n.xy = turn(clock*2.0)*n.xy;
      }
      if ((fishSegment < .5 && id >= 3. && id <= 6.) || id == 17.) {
        float tilt = id == 3. || (id == 17. && bossStyle == 3.) ? 0.14*sin(phase*0.5) :
          id == 4. || (id == 17. && bossStyle == 9.) ? -0.19*max(beat,0.) :
          id == 5. || (id == 17. && bossStyle == 5.) ? 0.11*cos(phase) :
          id == 17. && bossStyle == 14. ? 0.22*sin(phase*0.7) :
          id == 17. && bossStyle == 15. ? 0.18*sin(phase*0.6) :
          id == 17. && bossStyle >= 16. ? (clock > 0. ? 0.08*sin(phase*0.6) : 0.0) : 0.14*beat;
        mat2 roll = turn(tilt*(1.+0.6*struggle));
        p.xy = roll*p.xy;
        n.xy = roll*n.xy;
      }
      face = n;
      albedo = matColor;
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
