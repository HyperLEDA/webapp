## Heliocentric Line-of-sight Redshifts

This catalogue presents a compilation of galaxy redshifts, $z$, defined as

$$ z = \frac{\lambda - \lambda_0}{\lambda_0} = \frac{\nu_0 - \nu}{\nu},$$

where $\lambda$ and $\lambda_0$ refer to the observed and emitted (rest-frame) wavelengths, respectively, and $\nu$ and $\nu_0$ are the corresponding observed and emitted frequencies. The data are stored in velocity units of km/s as $cz$, where $c = 299792.458$ km/s is the speed of light. Redshifts are expressed in the heliocentric or barycentric reference frame, with corrections for the Earth's rotation and orbital motion applied. In many cases, the original publications do not explicitly specify which reference frame was used. Therefore, the distinction between heliocentric and barycentric values cannot always be established, and both are treated as equivalent for the purposes of this catalogue.

The observed redshift may include contributions from cosmological expansion, gravitational effects, and the peculiar motions of the source and observer. Gravitational redshift can generally be neglected in extragalactic astronomy because its contribution is usually very small. The cosmological redshift arises from the expansion of the Universe, whereas the peculiar-motion contributions are associated with the relative motions of the source and observer with respect to the local comoving frame. These contributions are related through the multiplicative relation

$$
1+z_\mathrm{obs} =
(1+z_\mathrm{pec,\odot})
(1+z_\mathrm{cos})
(1+z_\mathrm{pec,src}),
$$

where $z_\mathrm{obs}$ is the observed redshift, $z_\mathrm{cos}$ is the cosmological redshift, and $z_\mathrm{pec,\odot}$ and $z_\mathrm{pec,src}$ represent the relativistic Doppler contributions associated with the peculiar motions of the observer and source, respectively. The signs of the peculiar-motion terms are defined according to whether the corresponding motion produces a redshift or a blueshift.

## Radial Velocity

The relativistic Doppler effect describes the frequency shift caused by the relative radial motion of the source and observer in an inertial reference frame. The corresponding Doppler-equivalent radial velocity can be expressed in terms of the observed frequency or wavelength as

$$V = c \frac{\nu_0^2 - \nu^2}{\nu_0^2 + \nu^2} = c \frac{\lambda^2 - \lambda_0^2}{\lambda^2 + \lambda_0^2} = c \frac{(1+z)^2 - 1}{(1+z)^2 + 1}$$

Two commonly used conventions approximating this relation at small redshifts are the **optical** and **radio** conventions.

The **optical** convention is defined as

$$V_\mathrm{opt} = c \frac{\lambda - \lambda_0}{\lambda_0} = cz$$

At small redshifts, $z \ll 1$, the quantity $cz$ provides a good approximation to the radial velocity. Consequently, the term **radial velocity** is often used as a synonym for redshift expressed in velocity units. Many astronomical catalogues, databases, and surveys use the term **radial velocity** to refer to $cz$ in the nearby Universe. However, this interpretation cannot be applied to objects at high redshifts, where $cz$ is no longer a good approximation to the physical radial velocity.

The **radio** convention is defined as

$$V_\mathrm{rad} = c \frac{\nu_0 - \nu}{\nu_0}$$

Both conventions are widely used in astronomy. The **optical** convention is commonly adopted in extragalactic astronomy, whereas the **radio** convention remains particularly widespread in radio astronomy, especially in HI studies. Neither convention represents a physical velocity in the general relativistic or cosmological sense.

For consistency throughout **LEDA**, velocities in the **radio** convention are converted to the **optical** redshift convention according to

$$cz = \frac{V_\mathrm{rad}}{1 - V_\mathrm{rad}/c}.$$

## Hubble–Lemaître law and cosmological distances

Cosmological redshift is associated with the expansion of the Universe. In the framework of General Relativity, the increase in **proper distance**, $D_P$, between comoving objects is described by the metric expansion of space. The Hubble–Lemaître law relates the recession velocity to the proper distance between comoving objects at a given cosmic epoch:

$$v_{\mathrm{rec}}(t) = H(t) D_P(t),$$

where $H(t)$ is the Hubble parameter and $D_P$ is the proper distance at that epoch. At the present epoch, $t_0$, the Hubble constant is $H_0=H(t_0)$. For sufficiently small cosmological redshifts, the approximation $v_{\mathrm{rec}} \simeq cz$ holds, yielding the familiar relation

$$cz_\mathrm{cos} \simeq H_0 D_P,$$

where $z_\mathrm{cos}$ denotes the cosmological redshift, excluding the contributions from the peculiar motions of the source and observer. At higher redshifts, the linear approximation is no longer valid, and cosmological distances must be calculated within an adopted cosmological model.

Several distance measures are used in cosmology. The **proper distance**, $D_P$, is the physical distance between the observer and the source at a given cosmic epoch. The **luminosity distance**, $D_L$, relates the intrinsic luminosity of an object to its observed flux, while the **angular diameter distance**, $D_A$, relates its physical transverse size to its observed angular size.

These distances are related through the Etherington distance-duality relation:

$$ D_L = (1+z_\mathrm{obs})^2D_A. $$

In a spatially flat cosmological model, the proper distance at the present epoch coincides with the radial comoving distance, and the relations simplify to

$$ 
D_L = (1+z_\mathrm{cos})D_P,
\qquad
D_A = \frac{D_P}{1+z_\mathrm{cos}}.
$$

The distance catalogue in **LEDA** compiles independent distance measurements obtained using various methods, most of which are luminosity-distance measurements.
