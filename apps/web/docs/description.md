## Overview

**LEDA (Library of Extragalactic Data)** is a comprehensive scientific resource that collects, cross-identifies, homogenizes, and analyzes observational data on extragalactic objects. It provides access to curated measurements, derived physical parameters, and online computational services, including tools for estimating Galactic extinction and calculating distances based on models of the peculiar velocity field. Together, these data products and computational tools support research in galaxy physics and cosmology.

## Data access

LEDA is compliant with [IVOA's TAP](https://www.ivoa.net/documents/TAP/) standard. The server is at `https://tap.${HOST}/tap`. To download data from a TAP-compliant server you can use a wide rande of tools, for example, [TOPCAT](https://www.star.bris.ac.uk/~mbt/topcat/). In Python you can do this with:
```python
from pyvo.dal import TAPService

tap = TAPService("https://tap.${HOST}/tap")
result = tap.search("SELECT TOP 10 * FROM leda.objects")
print(result.to_table())
```

## Acknowledging

If HyperLeda was helpful to your research, for example to prepare observations or astronomical papers, an acknowledgment would be appreciated: [Makarov et al. 2014, A&A, 570, A13](https://scixplorer.org/abs/2014A%26A...570A..13M/abstract).
