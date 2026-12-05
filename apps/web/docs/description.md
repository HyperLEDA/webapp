## Overview

LEDA is a database and a collection of tools to study the physics of galaxies and cosmology.

## Data access

LEDA is compliant with [IVOA's TAP](https://www.ivoa.net/documents/TAP/) standard. The server is at `https://tap.${HOST}/tap`. To download data from a TAP-compliant server you can use a wide rande of tools, for example, [TOPCAT](https://www.star.bris.ac.uk/~mbt/topcat/). In Python you can do this with:
```python
from pyvo.dal import TAPService

tap = TAPService("https://tap.${HOST}/tap")
result = tap.search("SELECT TOP 10 * FROM leda.objects")
print(result.to_table())
```
