# Text-to-model quality

Text-to-model degrades into a fused, abstract blob when the prompt is only a
noun. The generator needs a readable structure: one subject, a silhouette, named
parts, spatial relations, materials and a view. A bare prompt is not a fidelity
request; it leaves nearly every decision to the model.

## Protocol

1. **Fix the subject and count.** One train, one car, one building, one character.
   Do not mix a scene, a ground plane or several unrelated objects into a single
   model.
2. **Describe the silhouette and proportions.** Long/low/wide; cab position;
   nose shape; wheel count; roof height.
3. **Name every major part and where it connects.** For a train: body, cab,
   windshield, headlights, doors, side windows, roof equipment/pantograph,
   bogies, wheels, suspension, couplers, panels. Say that the parts are distinct
   but connected into one object.
4. **Specify materials and color blocking.** Painted metal, glass, rubber,
   black undercarriage, livery strips, roughness. This prevents the texture stage
   from smearing colors across the whole mesh.
5. **Set realism/style and one view.** "Realistic industrial design, orthographic
   three-quarter view, isolated on a plain background, no ground."
6. **Add the negative prompt** (HD only): blurry, merged/fused parts, abstract
   shape, low detail, distorted proportions, duplicate/missing wheels, background,
   ground, people, text, toy-like.
7. **Use quality settings**, not the lowest-poly defaults.

## Prompt template

```text
One <subject>, <count>, centered, isolated on a plain background, no ground,
<view>. Silhouette and proportions: <...>. Parts, all distinct and connected:
<part 1>, <part 2>, ... in <spatial relation>. Materials and colors: <...>.
Style: <realistic / stylized / industrial design>, clean hard-surface topology,
crisp panel seams. Single object only; no background, no ground, no people,
no text, no unrelated props.
```

Keep the prompt within the schema's 1–2000 code points. Detail is not the same as
adding unrelated objects: every sentence must describe the requested subject.

## Train example

Prompt:

```text
One modern electric passenger train locomotive, centered, isolated on a plain
background, no ground, orthographic three-quarter view. Long streamlined body
with a clearly separated driver cab at the front, large front windshield, two
round headlights, a defined nose, side windows in a row, passenger doors,
roof-mounted ventilation and a pantograph, two separate bogies with eight visible
wheels, suspension arms, front and rear couplers, thin panel seams and a red and
white livery over brushed metal with dark glass and a black undercarriage. All
parts are distinct, correctly proportioned and connected into one train; clean
hard-surface topology. Realistic industrial design. No background, no ground,
no people, no text.
```

Negative prompt:

```text
blurry, merged, fused, abstract, low detail, distorted proportions, duplicate
wheels, missing windows, flat blob, toy-like, background, ground, people, text
```

Suggested call shape (use the live schema; omit unsupported fields):

```json
{
  "prompt_text": "<the expanded prompt>",
  "negative_prompt": "blurry, merged, fused, abstract, low detail, distorted, duplicate parts, background, ground",
  "family": "hd",
  "model_version": "<current HD version, for example v3.5-20261108>",
  "texture": true,
  "pbr": true,
  "texture_quality": "detailed",
  "geometry_quality": "detailed",
  "quad": false,
  "generate_parts": false,
  "idempotency_key": "<stable key>"
}
```

Omit `face_limit` to use the chosen HD version's detailed default (HD v3.5
detailed defaults to 5,000,000). If you set it explicitly, use the high end of
that version's schema range; never use a 5k Smart Mesh budget for a detailed
mechanical object.

Do not use `smart_mesh` for a detailed train, vehicle, mech, building or other
hard-surface object unless the user explicitly wants a low-poly/game-ready asset.
Smart Mesh defaults to a small face budget and produces the rough result this
reference is meant to prevent. `generate_parts` requires `texture=false`; do not
enable it just to get a textured train.

## Literal prompts and cost

- If the user supplied exact prompt text and asked to use it verbatim, preserve
  it; do not silently rewrite it. Otherwise expand a short concept and briefly
  report the key structure in the reply.
- HD + detailed texture/geometry + a raised face limit may consume more credits
  than low-poly defaults. State that before submitting when the user is
  cost-sensitive; do not claim an exact charge from the prompt alone.
- Prefer image-to-model or multiview when the user can provide a clean front/side
  reference; text-only generation cannot infer hidden mechanical structure.
- For image-to-model references, use the orthographic and matte-shading rules in
  [Asset reference quality](asset-reference-quality.md). A reference sheet must
  be cropped into separate views for multiview; pass only one clean view to
  image-to-model.
- For the finished model, save with `tripo_download_model` so the preferred
  download format is applied.
