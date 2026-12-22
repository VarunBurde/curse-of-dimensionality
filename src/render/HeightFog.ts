import * as THREE from 'three';

/** Height fog on top of three's distance fog, for every fogged material: ground well below the eye
 * and far off across it (not straight down: top-down views stay clear) sinks into mist, so a climb reads in layers of depth instead of one flat haze. */
THREE.ShaderChunk.fog_pars_vertex = THREE.ShaderChunk.fog_pars_vertex.replace(
  'varying float vFogDepth;',
  'varying float vFogDepth;\n\tvarying float vFogRise;\n\tvarying float vFogFlat;'
);
THREE.ShaderChunk.fog_vertex = THREE.ShaderChunk.fog_vertex.replace(
  'vFogDepth = - mvPosition.z;',
  // Height relative to the eye: the view rotation is orthonormal, so its transpose takes view space back to world axes.
  'vFogDepth = - mvPosition.z;\n\tvec3 fogWorld = transpose( mat3( viewMatrix ) ) * mvPosition.xyz;\n\tvFogRise = fogWorld.y;\n\tvFogFlat = length( fogWorld.xz );'
);
THREE.ShaderChunk.fog_pars_fragment = THREE.ShaderChunk.fog_pars_fragment.replace(
  'varying float vFogDepth;',
  'varying float vFogDepth;\n\tvarying float vFogRise;\n\tvarying float vFogFlat;'
);
THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace(
  'gl_FragColor.rgb = mix(',
  `float fogBelow = clamp( ( - vFogRise - 3.0 ) / 28.0, 0.0, 1.0 );
	float fogMist = 0.8;
	#ifndef FOG_EXP2
		if ( fogFar > 900.0 ) fogMist = 0.15; // the open world: from its peaks the whole land is seen
	#endif
	fogFactor = max( fogFactor, fogBelow * smoothstep( 25.0, 110.0, vFogFlat ) * fogMist );
	gl_FragColor.rgb = mix(`
);
