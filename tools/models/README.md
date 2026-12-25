# 3D t-shirt models for the 360° renders

`tools/render360.py` renders the homepage turntable from one of these models
(`--model`, default `tools/models/tee/tee.glb`). They are build inputs only and
are never served to visitors.

| Folder | Model | Source | License |
| --- | --- | --- | --- |
| `tee/` | Crew-neck tee, ghost-mannequin drape, 10.5k vertices, tiled jersey normal map + baked AO | `client/public/shirt_baked.glb` in [accodes21/tshirt3d](https://github.com/accodes21/tshirt3d) | MIT (`tee/LICENSE`). The same file is reused across many open-source tee customizers; its original author is not credited in that repo. |
| `tee-vneck-clo/` | Slim V-neck tee simulated in CLO, 55k vertices, sewn neck rib | `shirt.glb` in [prashant3285/garment](https://github.com/prashant3285/garment) | MIT (`tee-vneck-clo/LICENSE`), authored by the repo owner in CLO |

Any glTF/GLB tee can be used instead: it should face -Y after import (glTF
front = +Z), be one or more meshes, and have its neckline at the top. Bought
models with a commercial license drop in the same way.

Lighting reflections use Blender's bundled `studio.exr` (CC0, HDRI Haven).
