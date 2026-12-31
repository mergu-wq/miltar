struct SceneUniforms {
  viewProjection: mat4x4<f32>,
  cameraPosition: vec4<f32>,
  lightDirection: vec4<f32>,
  lightColor: vec4<f32>,
  ambientColor: vec4<f32>,
};

@group(0) @binding(0) var<uniform> scene: SceneUniforms;

struct VertexInput {
  @location(0) position: vec3<f32>,
  @location(1) normal: vec3<f32>,
  @location(2) baseColor: vec3<f32>,
  @location(3) roughness: f32,
  @location(4) metallic: f32,
};

struct VertexOutput {
  @builtin(position) clipPosition: vec4<f32>,
  @location(0) worldPosition: vec3<f32>,
  @location(1) normal: vec3<f32>,
  @location(2) baseColor: vec3<f32>,
  @location(3) roughness: f32,
  @location(4) metallic: f32,
};

const PI: f32 = 3.14159265359;

@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var output: VertexOutput;
  output.clipPosition = scene.viewProjection * vec4<f32>(input.position, 1.0);
  output.worldPosition = input.position;
  output.normal = normalize(input.normal);
  output.baseColor = input.baseColor;
  output.roughness = input.roughness;
  output.metallic = input.metallic;
  return output;
}

// Small procedural value-noise functions provide material breakup without image textures.
fn hash31(p: vec3<f32>) -> f32 {
  var q = fract(p * 0.1031);
  q += vec3<f32>(dot(q, q.yxz + vec3<f32>(33.33)));
  return fract((q.x + q.y) * q.z);
}

fn noise3(p: vec3<f32>) -> f32 {
  let cell = floor(p);
  var local = fract(p);
  local = local * local * (vec3<f32>(3.0) - 2.0 * local);
  let n000 = hash31(cell + vec3<f32>(0.0, 0.0, 0.0));
  let n100 = hash31(cell + vec3<f32>(1.0, 0.0, 0.0));
  let n010 = hash31(cell + vec3<f32>(0.0, 1.0, 0.0));
  let n110 = hash31(cell + vec3<f32>(1.0, 1.0, 0.0));
  let n001 = hash31(cell + vec3<f32>(0.0, 0.0, 1.0));
  let n101 = hash31(cell + vec3<f32>(1.0, 0.0, 1.0));
  let n011 = hash31(cell + vec3<f32>(0.0, 1.0, 1.0));
  let n111 = hash31(cell + vec3<f32>(1.0, 1.0, 1.0));
  let nx00 = mix(n000, n100, local.x);
  let nx10 = mix(n010, n110, local.x);
  let nx01 = mix(n001, n101, local.x);
  let nx11 = mix(n011, n111, local.x);
  let nxy0 = mix(nx00, nx10, local.y);
  let nxy1 = mix(nx01, nx11, local.y);
  return mix(nxy0, nxy1, local.z);
}

fn triplanarNoise(position: vec3<f32>, normal: vec3<f32>, scale: f32) -> f32 {
  let weights = pow(abs(normalize(normal)), vec3<f32>(4.0));
  let total = max(weights.x + weights.y + weights.z, 0.0001);
  let alongX = noise3(vec3<f32>(0.0, position.y, position.z) * scale);
  let alongY = noise3(vec3<f32>(position.x, 0.0, position.z) * scale);
  let alongZ = noise3(vec3<f32>(position.x, position.y, 0.0) * scale);
  return (alongX * weights.x + alongY * weights.y + alongZ * weights.z) / total;
}

fn distributionGGX(nDotH: f32, roughness: f32) -> f32 {
  let alpha = roughness * roughness;
  let alphaSquared = alpha * alpha;
  let denominator = nDotH * nDotH * (alphaSquared - 1.0) + 1.0;
  return alphaSquared / max(PI * denominator * denominator, 0.0001);
}

fn geometrySchlickGGX(nDotV: f32, roughness: f32) -> f32 {
  let r = roughness + 1.0;
  let k = (r * r) / 8.0;
  return nDotV / max(nDotV * (1.0 - k) + k, 0.0001);
}

fn fresnelSchlick(cosTheta: f32, f0: vec3<f32>) -> vec3<f32> {
  return f0 + (vec3<f32>(1.0) - f0) * pow(1.0 - clamp(cosTheta, 0.0, 1.0), 5.0);
}

fn acesToneMap(color: vec3<f32>) -> vec3<f32> {
  let a = 2.51;
  let b = 0.03;
  let c = 2.43;
  let d = 0.59;
  let e = 0.14;
  return clamp((color * (a * color + vec3<f32>(b))) / (color * (c * color + vec3<f32>(d)) + vec3<f32>(e)), vec3<f32>(0.0), vec3<f32>(1.0));
}

@fragment
fn fragmentMain(input: VertexOutput) -> @location(0) vec4<f32> {
  let n = normalize(input.normal);
  let l = normalize(scene.lightDirection.xyz);
  let v = normalize(scene.cameraPosition.xyz - input.worldPosition);
  let h = normalize(v + l);
  let nDotL = max(dot(n, l), 0.0);
  let nDotV = max(dot(n, v), 0.001);
  let nDotH = max(dot(n, h), 0.0);
  let hDotV = max(dot(h, v), 0.0);

  // Layered noise gives the dark metal and polymer slightly different surface character.
  let broadGrain = triplanarNoise(input.worldPosition, n, 17.0);
  let fineGrain = triplanarNoise(input.worldPosition, n, 92.0);
  let surfaceColor = input.baseColor * (0.965 + broadGrain * 0.07);
  let roughness = clamp(input.roughness + (fineGrain - 0.5) * 0.075, 0.08, 1.0);
  let metallic = clamp(input.metallic, 0.0, 1.0);

  let f0 = mix(vec3<f32>(0.04), surfaceColor, metallic);
  let fresnel = fresnelSchlick(hDotV, f0);
  let distribution = distributionGGX(nDotH, roughness);
  let geometry = geometrySchlickGGX(nDotV, roughness) * geometrySchlickGGX(nDotL, roughness);
  let specular = (distribution * geometry * fresnel) / max(4.0 * nDotV * max(nDotL, 0.001), 0.001);
  let diffuseWeight = (vec3<f32>(1.0) - fresnel) * (1.0 - metallic);
  let diffuse = diffuseWeight * surfaceColor / PI;
  let keyLight = (diffuse + specular) * scene.lightColor.rgb * nDotL;

  // A broad cool fill keeps the shadow side readable while preserving contrast.
  let fillDirection = normalize(vec3<f32>(0.62, 0.26, -0.73));
  let fillAmount = max(dot(n, fillDirection), 0.0);
  let fillLight = surfaceColor * vec3<f32>(0.26, 0.31, 0.36) * fillAmount * (0.12 + (1.0 - metallic) * 0.12);

  // Hemisphere ambient and a restrained rim highlight create a studio-render feel.
  let hemisphere = mix(vec3<f32>(0.07, 0.08, 0.09), vec3<f32>(0.24, 0.26, 0.27), n.y * 0.5 + 0.5);
  let ambient = surfaceColor * (hemisphere + scene.ambientColor.rgb * 0.42) * (0.68 + 0.18 * (1.0 - roughness));
  let rimFactor = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  let rim = vec3<f32>(0.36, 0.43, 0.49) * rimFactor * 0.105 * (0.3 + metallic * 0.7);

  let linearColor = ambient + keyLight + fillLight + rim;
  let mapped = acesToneMap(linearColor * 1.2);
  let displayColor = pow(mapped, vec3<f32>(1.0 / 2.2));
  return vec4<f32>(displayColor, 1.0);
}