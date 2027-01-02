## Galaxy Morphology

This catalogue compiles morphological classifications of galaxies from published sources and modern classification projects. Its primary parameter is the numerical morphological type *T* on the extended Hubble–de Vaucouleurs sequence, based on the classification system adopted in the Third Reference Catalogue of Bright Galaxies (RC3).

Morphological type provides a broad description of a galaxy's structural properties, from elliptical and lenticular systems to spirals and irregular galaxies. It is used in LEDA to estimate various astrophysical parameters, including geometric and photometric corrections that depend on a galaxy's intrinsic shape and stellar population.

Individual morphological classifications are stored together with information about the method used to obtain them. The homogenized catalogue provides an averaged numerical morphological type for each galaxy, together with its lower and upper uncertainties.

## Morphological Classification

The numerical type *T* describes the position of a galaxy along the extended Hubble sequence, from early-type elliptical galaxies to late-type spirals and irregular systems. The sequence adopted in LEDA is based on the RC3 classification and includes additional types for compact elliptical and dwarf spheroidal galaxies.

| *T* | Morphological type | Description |
|:---:|:---:|:---|
| -6 | cE   | Compact elliptical galaxy. |
| -5 | E    | Elliptical galaxy. Smooth, structureless light distribution with a relatively steep intensity gradient. |
| -4 | cD   | Giant elliptical galaxy. Sharp central profile and a very extended, low-surface-brightness halo. |
| -3 | S0⁻  | Early lenticular galaxy. Dominant bulge, with no visible structure in the disk and little or no dust. |
| -2 | S0⁰  | Intermediate lenticular galaxy. Some structure in the disk, but no spiral arms, small amounts of dust. |
| -1 | S0⁺  | Late lenticular galaxy. Clear structure in disk but no arms, thin dust lanes. |
|  0 | S0/a | Transition between lenticular and spiral galaxies. Very tightly wound arms, a very prominent bulge, and little dust. |
|  1 | Sa   | Spiral galaxy. Tightly wound spiral arms, a very prominent bulge, low amounts of dust. |
|  2 | Sab  | Spiral galaxy. Quite tightly wound spiral arms, a prominent bulge, low amounts of dust. |
|  3 | Sb   | Spiral galaxy. Quite tightly wound spiral arms, a prominent bulge, strong dust lanes. |
|  4 | Sbc  | Spiral galaxy. Quite loosely wound spiral arms, a medium-sized bulge, dust lanes. |
|  5 | Sc   | Spiral galaxy. Grand design spiral structure, a fairly weak bulge, dust lanes. |
|  6 | Scd  | Spiral galaxy. Loosely wound and weak spiral arms, a weak bulge, scattered dust. |
|  7 | Sd   | Spiral galaxy. Loosely wound and very weak spiral arms, a weak bulge, scattered dust. |
|  8 | Sdm  | Spiral galaxy. Very loosely wound spiral arms, a very weak bulge, low amounts of dust. |
|  9 | Sm   | Spiral galaxy. Some indication of spiral arms, a very weak bulge, low amounts of dust. |
| 10 | Ir   | Irregular galaxy, including Magellanic and non-Magellanic types. No spiral arms, no bulge, irregular light distribution, low surface brightness, may host a bar. |
| 11 | dSph | Dwarf spheroidal galaxy. Regular, low-surface-brightness profile with no spiral arms, may contain a compact nucleus. |

The numerical index *T* represents the morphological stage only. The full de Vaucouleurs classification also distinguishes the bar family and the inner-ring or spiral-arm variety; these features are not included in the numerical morphology parameter currently provided in the homogenized catalogue.

The $T=-6$ and $T=11$ types are extensions of the standard sequence adopted in LEDA to accommodate compact elliptical and dwarf spheroidal galaxies, respectively.


## Morphological Measurements and Homogenization

The compilation includes morphological classifications obtained using different approaches:

- **Expert classifications** — detailed visual classifications based on established morphological schemes.
- **Citizen-science classifications** — visual classifications provided by participants in projects such as Galaxy Zoo.
- **Machine-learning classifications** — automated classifications based on image analysis and machine-learning algorithms.
- **Parametric classifications** — estimates based on photometric and structural parameters.
- **Nonparametric classifications** — estimates based on statistical measurements of galaxy images.
- **Kinematic classifications** — classifications based on the observed kinematic properties of galaxies.
- **Simplified classifications** — coarse morphological descriptions, such as early-type/late-type or elliptical/spiral.

Each individual estimate is associated with a classification method and may include lower and upper uncertainties. These estimates are combined to obtain a homogenized numerical morphological type for each galaxy. The resulting catalogue provides the averaged type *T*, together with its lower and upper uncertainties.

The homogenized values are intended to provide a consistent morphological parameter for statistical studies and for use in calculating other astrophysical parameters within LEDA.
