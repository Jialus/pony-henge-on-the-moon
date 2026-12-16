# Confetti

Run the Vite dev server from the project root and open /confetti/.
Rebuild the sculpt from the project root using Blender 4.4 and gltfpack 1.3.

```sh
blender -b --factory-startup --python-exit-code 1 -P confetti/sculpt.py
gltfpack -i artwork/Confetti.glb -o confetti/pony.glb -cc -ce ext -kn -km -vpf -si 0.21 -se 0.0015
```

The Blender file contains the molded pony, saddle, hardware, and gold leaf.
The browser adds the stand, jewelry, textiles and suspension. The hidden
spring dimensions and the unseen side are interpretations of the photo.

For future ponies, check the silhouette in profile and three-quarter views.
Keep the bridge of the nose tapered, the cheek and jaw distinct, and the
shoulder, tucked flank and haunch readable under the molded finish. Match
the proportions of each reference before adding surface decoration.
