# The real airway of the navigator: how `web/src/airway_real.js` is made

`web/src/airway_real.js` is a generated file. These scripts make it; they are not part of the app's build.

Source data: the AeroPath dataset, case 7, file `7_CT_HR_label_airways.nii.gz` (the airway segmentation only).
"AeroPath: An airway segmentation benchmark dataset with challenging pathology", https://arxiv.org/abs/2311.01138 ,
https://zenodo.org/records/10069289 , licence CC BY 4.0. The data file is not kept in this repository.

Steps (Python 3 with numpy, scipy and scikit-image):

1. `ingest.py`: readers (NIfTI, STL, X3D) and the centreline tree.
2. `build_real.py`: `L = build(path)` resamples the mask to 0.45 mm, smooths it, keeps thin bronchi open as round tubes
   along the real centreline and finds the trachea, the main bronchi and the lobes; `W = wall_stage(L, L["central"])`
   adds the wall, the faint cartilage relief, the open tracheal inlet (105 mm above the carina) and the open branch ends;
   `mesh_of(W["F"], L["lo"], L["h"])` gives the hollow model (the same one that is printed as the phantom).
3. `app_pack.py`: `map_tree(L)` gives every real branch one of the navigator's airway ids by fitting each real division
   to the drawn tree of anatomy.js; `make_paths` makes the centreline path of each id; `pack_mesh` thins the mesh and
   orders its triangles by id; `landmark_affine` fits the drawn frame to the real one for the vessels; `write_js` writes
   the module. The mesh in the app is thinned with cells of 1.05 mm (inner wall) and 1.9 mm (outer wall).

4. `vessels.py`: the textbook vessels of the mediastinum laid out on this airway. `layout(L, W, paths, nodes_json)`
   writes each vessel's course as rules on the airway's own landmarks, gives it a round calibre (published means for
   the aorta, the main pulmonary artery and the pulmonary veins), and relaxes it clear of the airway wall, of the node
   spheres and of the other vessels; `export` gives the control points. `app_pack.revise_js(old, new, layout)` puts
   them into the module (`R.vessels`, `R.blobs`, the node positions) without touching its mesh. The vessels are not
   taken from the scan.
5. `vessel_parts.py`: the same vessels as printable parts that fit around the printed airway (not used by the app).

The names of the segments come from that automatic fit and have still to be checked by a clinician. The lymph nodes are
the navigator's own 21 positions moved onto the real wall; they are teaching positions, not that patient's nodes.
