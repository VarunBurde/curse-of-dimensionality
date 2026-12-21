import * as THREE from 'three';

/** Height fog on top of three's distance fog, for every fogged material: far ground well below the
 * eye sinks into mist, so a climb reads in layers of depth instead of one flat haze. */
THREE.ShaderChunk.fog_pars_vertex = THREE.ShaderChunk.fog_pars_vertex.replace(
  'varying float vFogDepth;',
  'varying float vFogDepth;\n\tvarying float vFogRise;'
);
THREE.ShaderChunk.fog_vertex = THREE.ShaderChunk.fog_vertex.replace(
  'vFogDepth = - mvPosition.z;',
  // Height relative to the eye: the view rotation is orthonormal, so its transpose takes view space back to world axes.
  'vFogDepth = - mvPosition.z;\n\tvFogRise = ( transpose( mat3( viewMatrix ) ) * mvPosition.xyz ).y;'
);
THREE.ShaderChunk.fog_pars_fragment = THREE.ShaderChunk.fog_pars_fragment.replace(
  'varying float vFogDepth;',
  'varying float vFogDepth;\n\tvarying float vFogRise;'
);
THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace(
  'gl_FragColor.rgb = mix(',
  `float fogBelow = clamp( ( - vFogRise - 3.0 ) / 28.0, 0.0, 1.0 );
	fogFactor = max( fogFactor, fogBelow * smoothstep( 12.0, 90.0, vFogDepth ) * 0.8 );
	gl_FragColor.rgb = mix(`
);
