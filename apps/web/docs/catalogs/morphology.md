## Galaxy Morphology

This catalogue compiles morphological classifications of galaxies from published sources and modern classification projects. Its primary parameter is the numerical morphological type *T* on the extended Hubble–de Vaucouleurs sequence, based on the classification system adopted in the Third Reference Catalogue of Bright Galaxies (RC3).

Morphological type provides a broad description of a galaxy's structural properties, from elliptical and lenticular systems to spirals and irregular galaxies. It is used in LEDA to estimate various astrophysical parameters, including geometric and photometric corrections that depend on a galaxy's intrinsic shape and stellar population.

Individual morphological classifications are stored together with information about the method used to obtain them. The homogenized catalogue provides an averaged numerical morphological type for each galaxy, together with its lower and upper uncertainties.

## Morphological Classification

The numerical type *T* describes the position of a galaxy along the extended Hubble sequence, from early-type elliptical galaxies to late-type spirals and irregular systems. The sequence adopted in LEDA is based on the RC3 classification and includes additional types for compact elliptical and dwarf spheroidal galaxies.

| *T* | Morphological type | Description |
|:---:|:---:|:---|
| −6 | cE | Compact elliptical |
| −5 | E | Elliptical |
| −4 | cD | Giant elliptical with a sharp central profile and an extended, low-surface-brightness halo |
| −3 | S0⁻ | Early lenticular: dominant bulge, smooth disk, and little or no dust |
| −2 | S0⁰ | Intermediate lenticular: some disk structure, but no spiral arms |
| −1 | S0⁺ | Late lenticular: prominent disk structure and dust lanes, but no spiral arms |
| 0 | S0/a | Transition between lenticular and spiral galaxies |
| 1 | Sa | Tightly wound spiral arms and a prominent bulge |
| 2 | Sab | Intermediate between Sa and Sb |
| 3 | Sb | Moderately wound spiral arms and a prominent bulge |
| 4 | Sbc | Intermediate between Sb and Sc |
| 5 | Sc | Loosely wound, well-developed spiral arms and a relatively weak bulge |
| 6 | Scd | Intermediate between Sc and Sd |
| 7 | Sd | Loosely wound, weak spiral arms and a small bulge |
| 8 | Sdm | Intermediate between Sd and Sm |
| 9 | Sm | Very late spiral, with weak spiral structure and a very small bulge |
| 10 | Im | Irregular, including Magellanic and non-Magellanic systems |
| 11 | dSph | Dwarf spheroidal or dwarf elliptical |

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
