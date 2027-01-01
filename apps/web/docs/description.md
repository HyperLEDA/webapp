## Overview

**LEDA (Library of Extragalactic Data)** is a comprehensive scientific resource for studying galaxy physics and cosmology. It combines an extensive database of extragalactic objects and observational measurements with tools for data analysis and scientific applications.

The core principle of LEDA is to collect observational measurements from the scientific literature and modern astronomical surveys, cross-identify objects across different sources, and homogenize heterogeneous data to build a consistent description of each object. Alongside original measurements, LEDA provides curated data, derived physical parameters, and online computational services, including Galactic extinction estimates and distance calculations based on models of the peculiar velocity field.

LEDA continues the tradition of the landmark **Reference Catalogues of Bright Galaxies** (RC1, RC2, and RC3) compiled by Gérard de Vaucouleurs and collaborators, extending their approach by incorporating modern observations, methods, and knowledge.

## Data access

LEDA is compliant with [IVOA's TAP](https://www.ivoa.net/documents/TAP/) standard. The TAP server is available at `https://tap.${HOST}/tap`. 
LEDA can also be accessed directly from [Aladin Desktop](https://aladin.cds.unistra.fr/) in the **Data bases** section.
To download data from a TAP-compliant server you can use a wide range of tools, for example, [TOPCAT](https://www.star.bris.ac.uk/~mbt/topcat/). 
In Python, this can be done using [pyvo](https://pyvo.readthedocs.io/en/latest/) package:
```python
from pyvo.dal import TAPService

tap = TAPService("https://tap.${HOST}/tap")
result = tap.search("SELECT TOP 10 * FROM leda.objects")
print(result.to_table())
```

## Acknowledgments

If you use LEDA in your research, including for the preparation of observations or scientific publications, we kindly ask you to acknowledge its use and cite the following paper: [Makarov et al. 2014, A&A, 570, A13](https://scixplorer.org/abs/2014A%26A...570A..13M/abstract).

**Suggested acknowledgment:** 

We acknowledge the use of the LEDA database ([http://leda.sao.ru/](http://leda.sao.ru/)).

## History

The current **LEDA (Library of Extragalactic Data)** project is the continuation and further development of **HyperLEDA** ([Makarov et al. 2014](https://scixplorer.org/abs/2014A&A...570A..13M/abstract)). Its origins trace back to the **Lyon–Meudon Extragalactic Database** ([**LEDA**; Paturel et al. 1988](https://scixplorer.org/abs/1988ESOC...28..435P/abstract)), established in 1983, and **Hypercat**, which began as an observational catalogue of the kinematics of early-type galaxies ([Prugniel & Simien 1996](https://scixplorer.org/abs/1996A&A...309..749P/abstract)). The two databases were merged in 2000 to form **HyperLEDA**. The original **LEDA** database also served as a basis for the preparation of the **Third Reference Catalogue of Bright Galaxies** ([**RC3**; de Vaucouleurs et al. 1991](https://scixplorer.org/abs/1991rc3..book.....D/abstract)). 

Today, **LEDA** is maintained and further developed at **the Special Astrophysical Observatory of the Russian Academy of Sciences** ([**SAO RAS**](https://www.sao.ru/)).
