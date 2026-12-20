// Unity's text asset format. Only numeric geometry, generated IDs and the
// validated sprite name enter the importer settings and SpriteRenderer clip.
function unityAssets(zip, name, atlas) {
  function guid() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
  }

  // A fresh sheet identity per export prevents two packs with the same input
  // filename from stealing each other's references in a Unity project.
  const sheet = guid();
  const {size, dotmint} = atlas.meta;
  const {x, y} = dotmint.pivotNormalizedTopLeft;
  const pivot = "{x: " + x + ", y: " + (1-y) + "}";
  const sprites = atlas.frames.map(({frame, duration}, i) => {
    // File IDs are local to this sheet. Use Unity's traditional Sprite range.
    const id = 21300000 + i*2;
    return {id, duration, frame, key: name + "-" + String(i).padStart(3, "0"),
            ref: "{fileID: " + id + ", guid: " + sheet + ", type: 3}"};
  });
  const slices = sprites.map(({frame, key, id}) => `    - serializedVersion: 2
      name: ${key}
      rect:
        serializedVersion: 2
        x: ${frame.x}
        y: ${size.h-frame.y-frame.h}
        width: ${frame.w}
        height: ${frame.h}
      alignment: 9
      pivot: ${pivot}
      border: {x: 0, y: 0, z: 0, w: 0}
      outline: []
      physicsShape: []
      tessellationDetail: 0
      bones: []
      spriteID: ${guid()}
      internalID: ${id}
      vertices: []
      indices:
      edges: []
      weights: []`);
  const importer = `fileFormatVersion: 2
guid: ${sheet}
TextureImporter:
  internalIDToNameTable:
${sprites.map(s => "  - first:\n      213: " + s.id + "\n    second: " + s.key).join("\n")}
  externalObjects: {}
  serializedVersion: 12
  mipmaps:
    enableMipMap: 0
    sRGBTexture: 1
  isReadable: 0
  maxTextureSize: 2048
  textureSettings:
    serializedVersion: 2
    filterMode: 0
    aniso: 1
    mipBias: 0
    wrapU: 1
    wrapV: 1
    wrapW: 1
  nPOTScale: 0
  spriteMode: 2
  spriteExtrude: 1
  spriteMeshType: 0
  alignment: 9
  spritePivot: ${pivot}
  spritePixelsToUnits: 100
  spriteBorder: {x: 0, y: 0, z: 0, w: 0}
  spriteGenerateFallbackPhysicsShape: 0
  alphaUsage: 1
  alphaIsTransparency: 1
  textureType: 8
  textureShape: 1
  platformSettings:
  - serializedVersion: 3
    buildTarget: DefaultTexturePlatform
    maxTextureSize: 2048
    textureFormat: -1
    textureCompression: 0
    crunchedCompression: 0
    overridden: 0
  spriteSheet:
    serializedVersion: 2
    sprites:
${slices.join("\n")}
    outline: []
    physicsShape: []
    bones: []
    spriteID: ${guid()}
    internalID: 0
    secondaryTextures: []
    nameFileIdTable:
${sprites.map(s => "      " + s.key + ": " + s.id).join("\n")}
  userData:
  assetBundleName:
  assetBundleVariant:
`;
  zip.add(name + ".png.meta", importer);

  // An object-reference curve holds the last key for one sample. Repeat the
  // last sprite on the final 10 ms tick, preserving the full end-frame hold.
  let time = 0;
  const keys = sprites.map(({ref, duration}) => {
    const key = {time, ref};
    time += duration;
    return key;
  });
  keys.push({time: time-10, ref: sprites.at(-1).ref});
  const clip = `%YAML 1.1
%TAG !u! tag:unity3d.com,2011:
--- !u!74 &7400000
AnimationClip:
  m_ObjectHideFlags: 0
  m_CorrespondingSourceObject: {fileID: 0}
  m_PrefabInstance: {fileID: 0}
  m_PrefabAsset: {fileID: 0}
  m_Name: "${name}"
  serializedVersion: 6
  m_Legacy: 0
  m_Compressed: 0
  m_UseHighQualityCurve: 1
  m_RotationCurves: []
  m_CompressedRotationCurves: []
  m_EulerCurves: []
  m_PositionCurves: []
  m_ScaleCurves: []
  m_FloatCurves: []
  m_PPtrCurves:
  - curve:
${keys.map(k => "    - time: " + k.time/1000 + "\n      value: " + k.ref).join("\n")}
    attribute: m_Sprite
    path:
    classID: 212
    script: {fileID: 0}
  m_SampleRate: 100
  m_WrapMode: 0
  m_Bounds:
    m_Center: {x: 0, y: 0, z: 0}
    m_Extent: {x: 0, y: 0, z: 0}
  m_ClipBindingConstant:
    genericBindings:
    - serializedVersion: 2
      path: 0
      attribute: 0
      script: {fileID: 0}
      typeID: 212
      customType: 23
      isPPtrCurve: 1
      isIntCurve: 0
    pptrCurveMapping:
${keys.map(k => "    - " + k.ref).join("\n")}
  m_AnimationClipSettings:
    serializedVersion: 2
    m_AdditiveReferencePoseClip: {fileID: 0}
    m_AdditiveReferencePoseTime: 0
    m_StartTime: 0
    m_StopTime: ${time/1000}
    m_OrientationOffsetY: 0
    m_Level: 0
    m_CycleOffset: 0
    m_HasAdditiveReferencePose: 0
    m_LoopTime: ${dotmint.loop ? 1 : 0}
    m_LoopBlend: 0
    m_LoopBlendOrientation: 0
    m_LoopBlendPositionY: 0
    m_LoopBlendPositionXZ: 0
    m_KeepOriginalOrientation: 0
    m_KeepOriginalPositionY: 1
    m_KeepOriginalPositionXZ: 0
    m_HeightFromFeet: 0
    m_Mirror: 0
  m_EditorCurves: []
  m_EulerEditorCurves: []
  m_HasGenericRootTransform: 0
  m_HasMotionFloatCurves: 0
  m_Events: []
`;
  // Godot also claims .anim, with an incompatible binary format. Ignoring
  // this subdirectory lets both editors use the same sheet at the ZIP root.
  zip.add("Unity/.gdignore", "");
  zip.add("Unity/" + name + ".anim", clip);
}
