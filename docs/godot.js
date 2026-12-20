// Godot 4 SpriteFrames with a relative sheet path, usable in any project folder.
function godotFrames(doc, rig, columns, loopOverride) {
  const {name, frames} = doc;
  const w = frames[0].rows[0].length, h = frames[0].rows.length;
  const loop = loopOverride ?? ["walk", "run", "idle"].includes(rig?.config?.motion);
  const textures = frames.map((_, i) => {
    const x = (i % columns) * w, y = Math.floor(i / columns) * h;
    return `[sub_resource type="AtlasTexture" id="AtlasTexture_${i}"]
atlas = ExtResource("1_sheet")
region = Rect2(${x}, ${y}, ${w}, ${h})
filter_clip = true`;
  });
  // At 100 FPS each duration unit is 10 ms, exactly one Dotmint timing step.
  const poses = frames.map((frame, i) => `{
"duration": ${frame.ms / 10},
"texture": SubResource("AtlasTexture_${i}")
}`);
  return `[gd_resource type="SpriteFrames" load_steps=${frames.length + 2} format=3]

[ext_resource type="Texture2D" path="./${name}.png" id="1_sheet"]

${textures.join("\n\n")}

[resource]
animations = [{
"frames": [${poses.join(", ")}],
"loop": ${loop},
"name": &"${name}",
"speed": 100.0
}]
`;
}
