# Radial Velocities in Different Reference Frames

This catalogue provides radial redshifts of galaxies corrected for the peculiar motion of the observer with respect to several reference frames. The velocities are expressed in km/s as $cz$, following the optical convention.

The corrections account for the motion of the Solar System relative to the selected reference frame. They are calculated using the relativistic Doppler formula and depends on the projection of the observer's velocity vector onto the line of sight to the galaxy. The correction accounts only for the solar motion. No correction for the peculiar motion of the source is applied, as this would require additional information about its dynamical environment and peculiar motionn. The resulting redshifts can be used to study galaxy motions and the local velocity field on different scales.

The underlying heliocentric redshifts and their definition are described in the [redshift catalogue documentation](../cz).

The catalogue includes velocities referred to the following reference frames:

- **Galactic Standard of Rest (GSR)** — the reference frame associated with the centre of the Milky Way.
- **Local Group (LG)** — the reference frame associated with the centroid of the Local Group.
- **Local Sheet (LS)** — the reference frame associated with the local sheet of galaxies surrounding the Local Group.
- **Cosmic Microwave Background (CMB)** — the reference frame in which the cosmic microwave background is isotropic.


------------------------

## Redshift decomposition and reference-frame corrections

The observed redshift may contain contributions from the cosmological expansion of the Universe and from the peculiar motions of both the source and the observer. Neglecting gravitational redshift, these contributions are related through the multiplicative relation

$$
1+z_{\mathrm{obs}} =
(1+z_{\mathrm{pec,\odot}})
(1+z_{\mathrm{cos}})
(1+z_{\mathrm{pec,src}}),
$$

where $z_{\mathrm{obs}}$ is the observed redshift, $z_{\mathrm{cos}}$ is the cosmological redshift, and $z_{\mathrm{pec,\odot}}$ and $z_{\mathrm{pec,src}}$ are the relativistic Doppler contributions associated with the peculiar motions of the observer (Solar System) and the source, respectively.

To express the redshift in a specific reference frame, the contribution of the peculiar motion of the Sun must be removed. The corrected redshift is therefore given by

$$
1+z_{\mathrm{cor}} = (1+z_{\mathrm{cos}}) (1+z_{\mathrm{pec,src}}) = \frac{1+z_{\mathrm{obs}}}{1+z_{\mathrm{pec,\odot}}}.
$$

The relativistic treatment of the Doppler effect requires only slightly more computational effort than the classical vector-addition approach. Therefore, LEDA usess the relativistic formula to calculate the radial-velocity correction, ensuring accurate account for the observer's motion without any significant increase in computational cost. 

Let $\boldsymbol{V}_{\odot}$ be the velocity of the observer relative to the adopted reference frame, and let $\boldsymbol{n}$ be the unit vector directed from the observer towards the galaxy. Then

$$
1+z_{\mathrm{pec,\odot}} =
\frac{1}{\gamma_{\odot} \left(1+\boldsymbol{\beta}_{\odot}\cdot\boldsymbol{n}\right)} =
\frac{\sqrt{1-\beta_{\odot}^2}}{\left(1+\boldsymbol{\beta}_{\odot}\cdot\boldsymbol{n}\right)}
$$

where

$$
\boldsymbol{\beta}_{\odot} =
\frac{\boldsymbol{V}_{\odot}}{c},
\qquad
\gamma_{\odot} =
\frac{1}{\sqrt{1-\beta_{\odot}^2}}.
$$

Here, $c$ is the speed of light. The sign convention is such that an observer moving towards the galaxy produces a blueshift.

In the non-relativistic limit, $V_{\odot}\ll c$, the correction reduces to the commonly used first-order approximation

$$
cz_{\mathrm{cor}}\simeq
cz_{\mathrm{obs}}+
\boldsymbol{V}_{\odot}\cdot\boldsymbol{n}.
$$

## Reference frames

The catalogue provides radial velocities corrected to the following reference frames:

### Galactic Standard of Rest (GSR)

The Galactic Standard of Rest is a reference frame centred on the Galactic centre. The correction accounts for the motion of the Sun relative to the Galactic centre, including its orbital motion around the centre of the Milky Way and its peculiar motion with respect to the Local Standard of Rest.


### Local Group (LG)

The Local Group reference frame is defined with respect to the centroid of the Local Group. The classical correction follows [Karachentsev & Makarov (1996)](https://scixplorer.org/abs/1996AJ....111..794K/abstract), who derived a Solar motion of $316\pm5$ km/s towards Galactic coordinates $l=93^\circ \pm 2^\circ$, $b=-4^\circ \pm 2^\circ$.


### Local Sheet (LS)

The Local Sheet is a flattened structure of nearby galaxies surrounding the Local Group. Galaxies within this structure exhibit relatively small peculiar velocities with respect to one another. [Tully et al. (2008)](https://scixplorer.org/abs/2008ApJ...676..184T/abstract) proposed using the Local Sheet as a reference frame for studies of the nearby velocity field. Their analysis gives a Solar motion of $318\pm20$ km/s towards Galactic coordinates $l=95^\circ \pm 4^\circ$, $b=-1^\circ \pm 4^\circ$. 


### Cosmic Microwave Background (CMB)

The CMB reference frame is defined by the isotropy of the cosmic microwave background radiation. 
The correction accounts for the Solar motion of $369.82 \pm 0.11$ km/s towards Galactic coordinates $l = 264.021^\circ \pm 0.011^\circ$ , $b = 48.253^\circ \pm 0.005^\circ$, as determined from the dipole anisotropy of the CMB [[Planck 2018 results. I. Overview and the cosmological legacy of Planck]](https://scixplorer.org/abs/2020A%26A...641A...1P/abstract).


## Data columns

| Name | Description | Unit | UCD |
|:---:|:---|:---:|:---|
| `pgc` | PGC identifier | | `meta.id;meta.main` |
| `frame` | Velocity reference frame | | `meta.code;pos.frame` |
| `v` | Radial velocity corrected for the observer's motion with respect to the specified reference frame | km/s | `phys.veloc;meta.main` |
| `e_v` | Uncertainty of the corrected radial velocity | km/s | `stat.error;phys.veloc` |
