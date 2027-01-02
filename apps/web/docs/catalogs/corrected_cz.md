## Radial Velocities in Different Reference Frames

This catalogue provides redshifts of objects corrected for the observer's motion with respect to several reference frames. The redshifts are expressed in km/s as $cz$, following the optical convention.

The corrections account for the motion of the Solar System relative to the selected reference frame using the relativistic Doppler formula. No correction for the source's peculiar motion is applied, as this would require additional information about its dynamical environment, such as its membership in a galaxy group or cluster. The resulting redshifts can be used to study galaxy motions and the local velocity field on different scales.

The underlying heliocentric redshifts and their definition are described in the [redshift catalogue documentation](../overview/cz).

The catalogue includes velocities referred to the following reference frames:

- **Galactic Standard of Rest (GSR)** — the reference frame defined with respect to the center of the Milky Way.
- **Local Group (LG)** — the reference frame associated with the centroid of the Local Group.
- **Local Sheet (LS)** — the reference frame associated with the local sheet of galaxies in the vicinity of the Local Group.
- **Cosmic Microwave Background (CMB)** — the reference frame in which the cosmic microwave background is isotropic.


------------------------

## Redshift decomposition and reference-frame corrections

The observed redshift may contain contributions from the cosmological expansion of the Universe and from the peculiar motions of both the source and the observer. Neglecting gravitational redshift, these contributions are related through the multiplicative relation

$$
1+z =
(1+z_{\odot})
(1+z_{\mathrm{cos}})
(1+z_{\mathrm{src}}),
$$

where $z$ is the observed redshift, $z_{\mathrm{cos}}$ is the cosmological redshift, and $z_{\odot}$ and $z_{\mathrm{src}}$ are the relativistic Doppler contributions associated with the peculiar motions of the observer (the Solar System) and the source, respectively.

To express the redshift in a specific reference frame, the contribution of the peculiar motion of the Sun must be removed. The corrected redshift is therefore given by

$$
1+z_{\mathrm{cor}} = (1+z_{\mathrm{cos}}) (1+z_{\mathrm{src}}) = \frac{1+z}{1+z_{\odot}}.
$$

The relativistic treatment of the Doppler effect requires only slightly more computational effort than the classical vector-addition approach. Therefore, LEDA uses the relativistic formula to calculate the radial-velocity correction, ensuring an accurate account of the observer's motion without any significant increase in computational cost. 

Let $\boldsymbol{V}_{\odot}$ be the velocity of the observer relative to the adopted reference frame, and let $\boldsymbol{n}$ be the unit vector directed from the observer towards the galaxy. Then

$$
1+z_{\odot} =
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

In the non-relativistic and low-redshift limit, $V_{\odot} \ll c$ and $z \ll 1$, the correction reduces to the commonly used first-order approximation

$$
cz_{\mathrm{cor}} \simeq cz + \boldsymbol{V}_{\odot}\cdot\boldsymbol{n}.
$$


## Reference frames

| Reference frame | Solar velocity | l | b | Reference |
|:---|:---:|:---:|:---:|:---|
| | km s⁻¹ | deg | deg | |
| GSR | 251.0 | 87.83 | +1.95 | [Akhmetov et al. (2024)](https://scixplorer.org/abs/2024MNRAS.530..710A/abstract) |
| LG (classical) | 316 ± 5 | 93 ± 2 | −4 ± 2 | [Karachentsev & Makarov (1996)](https://scixplorer.org/abs/1996AJ....111..794K/abstract) |
| LG (revised) | 301.3 ± 3.3 | 94.0 ± 0.7 | −2.7 ± 0.3 | [Makarov et al. (2025)](https://scixplorer.org/abs/2025A%26A...698A.178M/abstract) |
| LS | 318 ± 20 | 95 ± 4 | −1 ± 4 | [Tully et al. (2008)](https://scixplorer.org/abs/2008ApJ...676..184T/abstract) |
| CMB | 369.82 ± 0.11 | 264.021 ± 0.011 | +48.253 ± 0.005 | [Planck 2018 results](https://scixplorer.org/abs/2020A%26A...641A...1P/abstract) |

The two LG entries represent alternative estimates of the Solar motion relative to the Local Group.
