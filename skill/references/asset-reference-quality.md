# Asset reference quality and orthographic turnarounds

This reference adapts the 3D-relevant parts of the user-supplied
《AI提示词（游戏美术向）》 library. The original is a 2D image-generation prompt
collection; it is not a 3D model generator. Use these rules to prepare a clean
reference for Tripo **image-to-model** / **multiview-to-model**, and to improve
the structure of text-to-model prompts.

## Why a reference fails in image-to-3D

Image-to-3D reconstruction depends on depth cues in the image: the terminator
(the light/shadow boundary), edge contrast, and Lambertian diffuse shading.
A pretty image with soft lighting can be a poor 3D reference.

Avoid:

- depth of field, background blur, motion blur
- strong subsurface scattering (SSS), translucent/glowing edges
- rim-light spill that erases the silhouette
- dramatic shadows that hide part boundaries
- perspective distortion or a cropped subject
- busy background, ground shadow, props, text or watermarks
- reflective/transparent surfaces with no readable form

Prefer:

- matte, opaque, Lambertian-diffuse materials
- crisp terminator and sharp edge contrast
- plain neutral background (white for dark subjects, black for light subjects)
- isolated subject with no environment; soft contact shadow is optional
- complete silhouette, consistent scale, one clear view
- physically plausible materials and clean part boundaries

## Reference image checklist

For a single image-to-model reference:

1. One complete subject, not a collage or a scene.
2. Front, three-quarter, or side view; no extreme perspective.
3. Whole object in frame, including wheels, feet, hands and appendages.
4. Matte PBR materials; no SSS, glass caustics or transparent edges.
5. Clear separation between major parts (cab, body, wheels, limbs, clothing).
6. Plain background; no ground shadow, props, labels or text.
7. Resolution high enough to see seams and edges; no JPEG mush.
8. If the object is long (car, train), use a landscape crop; if tall
   (character, tower), use a portrait crop.

## Orthographic four-view sheet

When a user needs a reference sheet, generate four views in one row:

- View 1: strict front, 0°, symmetric
- View 2: exact right profile, +90°, flat 2D, one eye visible for characters
- View 3: strict back, 180°, symmetric
- View 4: exact left profile, 270°, mirrored from View 2, one eye visible

All views must have:

- strict orthographic projection, no perspective
- the same scale and bounding box, aligned on one horizontal baseline
- one subject only, isolated, no environment or props
- no ground shadow, drop shadow, floor AO, labels or text
- an aspect ratio that fits the subject: 21:9 for tall characters, 9:16 for
  long vehicles such as cars and trains
- a plain white or black studio background with crisp cutout edges
- cinematic but form-revealing studio light; keep critical edges readable

Prompt skeleton:

```text
Production 3D asset turnaround sheet, four strict orthographic views in one
horizontal row: front 0°, exact right profile +90°, back 180°, exact left
profile -90°. <Subject> with <parts and spatial relationships>. Strict 1:1
replica of the reference design; no added or removed parts. Matte PBR
materials, Lambertian shading, sharp terminator and edge contrast. Isolated
subject, no environment, no ground contact, no ground/drop shadow, no floor AO,
plain <white/black> background, no text or labels. Same scale and horizontal
baseline in all four views. <21:9 / 9:16>.
```

Negative prompt:

```text
perspective, perspective distortion, depth of field, blur, motion blur,
subsurface scattering, translucent edges, rim light spill, heavy cast shadow,
ground shadow, background, environment, props, extra objects, collage, text,
watermark, labels, cropped, inconsistent scale, merged parts
```

## Hard-surface four-view rules

For trains, vehicles, mechs, weapons, armor, industrial equipment:

- The reference is the sole design source. Do not invent parts or redesign the
  silhouette.
- Preserve the overall proportions, major components, openings, grooves, seams,
  connectors, panels and functional relationships.
- Rebuild materials as realistic hard-surface PBR: metal, paint, rubber,
  plastic, ceramic, glass, brushed/polished metal, industrial coating.
- Add restrained real-world microdetail: edge bevels, machining marks, casting
  grain, paint orange-peel, fine scratches, local wear, edge highlights, oil
  and dust. Do not exaggerate battle damage.
- If a region is unclear, make only the minimum plausible completion; do not
  change the design language.
- Use the same four-view/orthographic rules above; long objects use 9:16.

## Characters and component extraction

For a character turnaround, use a relaxed A-pose and a standard neutral resting
face: relaxed facial muscles, level eyebrows, natural open eyes, lips closed and
level, head level and gaze forward. Avoid smile/laugh/raised-brow expressions,
hair or clothing that crosses the face, and changing the reference proportions.

For a head-only asset, keep the head/neck silhouette, preserve the reference
eyebrows, proportions and jaw line, remove long hair/facial hair/skin blemishes
that block the form, and use a plain black or white studio background. For hair,
clothing, shoes, hands and accessories, generate the target component only and
remove the body/mannequin/support props. The component must keep the natural
volume and relaxed A-pose silhouette; clothing is a hollow shell, not a flat-lay.

| Component | Target only | Remove |
| --- | --- | --- |
| Hair | hair mesh, layered clumps, clear strand planes | head, face, ears, neck, body, clothes |
| Top garment | hollow garment shell with collar/cuff/hem | wearer, mannequin, hanger, arms, hands |
| Pants | hollow trouser shell, waistband and cuffs | body, legs, shoes |
| Shoes | one shoe pair mesh, sole and upper separate | feet, socks, legs |
| Accessories | one prop or attachment | body, other props |
| Hands | hand mesh only, separated fingers | forearm, sleeve, weapon |

Use an orthographic four-view for each component when consistency matters.
For Tripo, crop the generated sheet into separate front/right/back/left images
for `tripo_multiview_to_model`; do not pass the whole sheet as one image to
`tripo_image_to_model`.

## Using this with Tripo

- **Image-to-model**: use one clean front or three-quarter view. Crop the subject
  tightly; do not include the other views or a collage.
- **Multiview-to-model**: crop the four views into separate files; supply the
  required front plus at least one side/back image; preserve the same scale.
- **Text-to-model**: use the part structure from the hard-surface rules and the
  detailed prompt protocol in `text-to-model-quality.md`.
- **Complex mechanical object**: if a reference sheet cannot be produced, use a
  detailed text prompt with named parts and high HD/detailed settings; expect
  less fidelity than a clean multiview reference.
- **Components**: model hair, clothing, hands and large props separately when
  they would fuse into the body; assemble in Blender.

## Train reference example

A useful train reference is a **side or three-quarter view** of a complete
locomotive with a readable silhouette, plus optional front/back views for
multiview. Use 9:16 for a long train sheet, plain background, no ground shadow.

Ask for/describe:

- long streamlined body and clearly separated cab
- front windshield, headlights, nose, roof vents and pantograph
- side window rows, doors, livery and panel seams
- two separate bogies, eight visible wheels, suspension and couplers
- dark undercarriage and glass; metallic painted body
- every part distinct and connected; no fused or blurred geometry
- isolated object, no ground, no people, no text

For text-to-model, use the fuller train prompt in
`text-to-model-quality.md`. For image-to-model, use a single clean side or
three-quarter crop; for multiview, crop front/right/back/left views.

## Source

Adapted from the user-provided Feishu document 《AI提示词（游戏美术向）》.
The original credits its author's Bilibili space:
https://space.bilibili.com/265616968 . The document is an image-generation
prompt collection; this reference keeps only the 3D-relevant form, shading,
view and component rules. Image-generation tool recommendations in the original
(for example GPT-Image or Banana) are not part of this plugin.
